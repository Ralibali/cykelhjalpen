-- Databastest för kedjan ärende → offert → val → betalning → kontaktuppgifter.
--
-- Körs av scripts/db/replay-migrations.sh mot en databas byggd som
-- produktionen (Lovables migrationer + installationsfilen). Allt sker i en
-- transaktion som rullas tillbaka. Ett misslyckat test avbryter med ett fel
-- som börjar med "TEST:".
--
-- Täcker reglerna som brutits förut: verkstäder får inte godkänna sig själva
-- eller markera offerter som betalda, Stripe-webhooken och gratisleads måste
-- kunna sätta paid = true, och kundens kontaktuppgifter syns bara för den
-- verkstad som vunnit och betalat.

\set ON_ERROR_STOP 1
begin;

-- Hjälptabeller som alla roller i testet får läsa och skriva.
create temp table t_req (id uuid, view_token uuid) on commit drop;
create temp table t_req2 (id uuid, view_token uuid) on commit drop;
create temp table t_win (winner_workshop_id uuid, already_chosen boolean) on commit drop;
create temp table t_free (remaining_free_leads integer, already_processed boolean) on commit drop;
create temp table t_before (free_leads_remaining integer) on commit drop;
grant all on t_req, t_req2, t_win, t_free, t_before to public;

-- Fyra verkstadskonton och en admin.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@verkstad.test'),
  ('00000000-0000-0000-0000-0000000000b1', 'b@verkstad.test'),
  ('00000000-0000-0000-0000-0000000000c1', 'c@verkstad.test'),
  ('00000000-0000-0000-0000-0000000000d1', 'd@verkstad.test'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@cykelhjalpen.test');

insert into public.profiles (id, email, role)
values ('00000000-0000-0000-0000-0000000000ad', 'admin@cykelhjalpen.test', 'admin')
on conflict (id) do update set role = 'admin';

-- 1. En verkstad som registrerar sig kan inte godkänna sig själv eller ge sig gratisleads.
set local role authenticated;
set local request.jwt.claims to '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000a1"}';
insert into public.workshops (id, user_id, company_name, email, city, approved, free_leads_remaining)
values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'Verkstad A', 'a@verkstad.test', 'Linköping', true, 50);
reset role;

do $$ begin
  if (select approved from public.workshops where id = '00000000-0000-0000-0000-00000000000a') then
    raise exception 'TEST: verkstaden kunde godkänna sig själv vid registrering';
  end if;
  if (select free_leads_remaining from public.workshops where id = '00000000-0000-0000-0000-00000000000a') <> 0 then
    raise exception 'TEST: verkstaden kunde ge sig själv gratisleads';
  end if;
end $$;

-- Resten av verkstäderna skapas som service_role (som register-workshop gör).
set local role service_role;
set local request.jwt.claims to '{"role":"service_role"}';
insert into public.workshops (id, user_id, company_name, email, city) values
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000b1', 'Verkstad B', 'b@verkstad.test', 'Linköping'),
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-0000000000c1', 'Verkstad C', 'c@verkstad.test', 'Linköping'),
  ('00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-0000000000d1', 'Verkstad D', 'd@verkstad.test', 'Linköping');
reset role;

-- 2. Admin godkänner alla; A får en gratislead.
set local role authenticated;
set local request.jwt.claims to '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000ad"}';
update public.workshops set approved = true where id in (
  '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b',
  '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d');
update public.workshops set free_leads_remaining = 1 where id = '00000000-0000-0000-0000-00000000000a';
reset role;

do $$ begin
  if (select count(*) from public.workshops where approved) <> 4 then
    raise exception 'TEST: admin kunde inte godkänna verkstäderna';
  end if;
end $$;

-- 3. En godkänd verkstad kan inte ändra sina skyddade fält.
insert into t_before
select free_leads_remaining from public.workshops where id = '00000000-0000-0000-0000-00000000000b';

set local role authenticated;
set local request.jwt.claims to '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000b1"}';
update public.workshops
   set free_leads_remaining = 99, stripe_customer_id = 'cus_fusk', company_name = 'Verkstad B AB'
 where id = '00000000-0000-0000-0000-00000000000b';
reset role;

do $$
declare w public.workshops%rowtype;
begin
  select * into w from public.workshops where id = '00000000-0000-0000-0000-00000000000b';
  if w.free_leads_remaining <> (select free_leads_remaining from t_before) or w.stripe_customer_id is not null then
    raise exception 'TEST: verkstaden kunde ändra gratisleads eller Stripe-kund';
  end if;
  if w.company_name <> 'Verkstad B AB' then
    raise exception 'TEST: verkstaden kunde inte ändra sitt företagsnamn';
  end if;
end $$;

-- 4. Kunden skickar in ett ärende. Bara servern (service_role) får anropa RPC:n.
do $$ begin
  set local role anon;
  begin
    perform public.submit_bike_repair_request('Elcykel', 'Punktering', 'Bakdäcket läcker', '', '58222', 'normal',
      true, false, 'Kund', 'kund@test.se', '', 'Linköping', 'sv');
    raise exception 'TEST: anon kunde skapa ärende utan Turnstile-kontroll';
  exception when insufficient_privilege then null;
  end;
  reset role;
end $$;

set local role service_role;
set local request.jwt.claims to '{"role":"service_role"}';
insert into t_req
select * from public.submit_bike_repair_request('Elcykel', 'Punktering', 'Bakdäcket läcker', '', '58222', 'normal',
  true, false, 'Kund Kundsson', 'Kund@Test.se', '0701234567', 'Linköping', 'sv');
update public.bike_repair_requests set admin_status = 'approved' where id = (select id from t_req);
reset role;

do $$ begin
  if (select customer_email from public.bike_repair_requests where id = (select id from t_req)) <> 'kund@test.se' then
    raise exception 'TEST: kundens e-post sparades inte med små bokstäver';
  end if;
end $$;

-- 5. Anon och verkstäder utan betald offert ser inte kundens uppgifter.
do $$
declare n int;
begin
  set local role anon;
  set local request.jwt.claims to '{"role":"anon"}';
  select count(*) into n from public.bike_repair_requests;
  reset role;
  if n <> 0 then raise exception 'TEST: anon kan läsa ärenden'; end if;

  set local role authenticated;
  set local request.jwt.claims to '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000b1"}';
  select count(*) into n from public.bike_repair_requests;
  reset role;
  if n <> 0 then raise exception 'TEST: verkstad utan betald offert kan läsa kundens uppgifter'; end if;
end $$;

-- 6. En verkstad kan inte skapa en offert som redan är betald eller vunnen.
set local role authenticated;
set local request.jwt.claims to '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000b1"}';
insert into public.workshop_responses (request_id, workshop_id, message, estimated_price_min, estimated_price_max, status, paid, used_free_lead)
values ((select id from t_req), '00000000-0000-0000-0000-00000000000b', 'Byter slang', 250, 350, 'won', true, true);
reset role;

do $$
declare r public.workshop_responses%rowtype;
begin
  select * into r from public.workshop_responses where workshop_id = '00000000-0000-0000-0000-00000000000b';
  if r.paid or r.used_free_lead or r.status not in ('draft', 'pending_payment') then
    raise exception 'TEST: verkstaden kunde skapa en betald/vunnen offert (paid=%, status=%)', r.paid, r.status;
  end if;
end $$;

-- 7. Servern skickar offerterna som submit-bike-response gör: utkast först,
--    sedan status sent. Max tre per ärende.
set local role service_role;
set local request.jwt.claims to '{"role":"service_role"}';
update public.workshop_responses set status = 'sent' where workshop_id = '00000000-0000-0000-0000-00000000000b';
insert into public.workshop_responses (request_id, workshop_id, message, estimated_price_min, estimated_price_max, status) values
  ((select id from t_req), '00000000-0000-0000-0000-00000000000a', 'Kan ta den i dag', 300, 300, 'draft');
update public.workshop_responses set status = 'sent' where workshop_id = '00000000-0000-0000-0000-00000000000a';
reset role;

do $$ begin
  if (select status from public.bike_repair_requests where id = (select id from t_req)) <> 'has_offers' then
    raise exception 'TEST: ärendet fick inte status has_offers efter första offerten';
  end if;
end $$;

set local role service_role;
set local request.jwt.claims to '{"role":"service_role"}';
insert into public.workshop_responses (request_id, workshop_id, message, status) values
  ((select id from t_req), '00000000-0000-0000-0000-00000000000c', 'Pris efter besiktning', 'draft');
update public.workshop_responses set status = 'sent' where workshop_id = '00000000-0000-0000-0000-00000000000c';
reset role;

do $$ begin
  if (select status from public.bike_repair_requests where id = (select id from t_req)) <> 'closed_for_responses' then
    raise exception 'TEST: ärendet stängdes inte efter tre offerter';
  end if;
  begin
    set local role service_role;
    set local request.jwt.claims to '{"role":"service_role"}';
    insert into public.workshop_responses (request_id, workshop_id, message, status) values
      ((select id from t_req), '00000000-0000-0000-0000-00000000000d', 'En fjärde', 'draft');
    update public.workshop_responses set status = 'sent' where workshop_id = '00000000-0000-0000-0000-00000000000d';
    reset role;
    raise exception 'TEST: en fjärde offert gick igenom';
  exception when raise_exception then
    reset role;
    if sqlerrm <> 'bike_request_full' then raise; end if;
  end;
end $$;

-- 8. Kunden väljer B. Övriga förlorar, ärendet blir klart, ett nytt val stoppas.
set local role service_role;
set local request.jwt.claims to '{"role":"service_role"}';
insert into t_win
select * from public.choose_bike_winner((select id from t_req),
  (select id from public.workshop_responses where workshop_id = '00000000-0000-0000-0000-00000000000b'));
reset role;

do $$
declare again record;
begin
  if (select winner_workshop_id from t_win) <> '00000000-0000-0000-0000-00000000000b' or (select already_chosen from t_win) then
    raise exception 'TEST: choose_bike_winner gav fel vinnare';
  end if;
  if (select status from public.workshop_responses where workshop_id = '00000000-0000-0000-0000-00000000000b') <> 'won' then
    raise exception 'TEST: vinnande offert fick inte status won (skyddstriggern återställde den?)';
  end if;
  if exists (select 1 from public.workshop_responses where request_id = (select id from t_req)
             and workshop_id <> '00000000-0000-0000-0000-00000000000b' and status <> 'lost') then
    raise exception 'TEST: förlorande offerter fick inte status lost';
  end if;
  if (select status from public.bike_repair_requests where id = (select id from t_req)) <> 'completed' then
    raise exception 'TEST: ärendet fick inte status completed';
  end if;

  set local role service_role;
  set local request.jwt.claims to '{"role":"service_role"}';
  select * into again from public.choose_bike_winner((select id from t_req),
    (select id from public.workshop_responses where workshop_id = '00000000-0000-0000-0000-00000000000b'));
  if not again.already_chosen then raise exception 'TEST: samma val två gånger gav inte already_chosen'; end if;
  begin
    perform public.choose_bike_winner((select id from t_req),
      (select id from public.workshop_responses where workshop_id = '00000000-0000-0000-0000-00000000000a'));
    raise exception 'TEST: kunden kunde välja en andra vinnare';
  exception when raise_exception then
    if sqlerrm <> 'winner_already_chosen' then raise; end if;
  end;
  reset role;
end $$;

-- 9. Vinnaren kan inte markera sin offert som betald själv.
set local role authenticated;
set local request.jwt.claims to '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000b1"}';
do $$ begin
  update public.workshop_responses set paid = true where workshop_id = '00000000-0000-0000-0000-00000000000b';
exception when raise_exception then null; -- skyddstriggern får också stoppa med fel
end $$;
reset role;

do $$ begin
  if (select paid from public.workshop_responses where workshop_id = '00000000-0000-0000-0000-00000000000b') then
    raise exception 'TEST: vinnaren kunde markera offerten som betald utan Stripe';
  end if;
end $$;

-- 10. Stripe-webhooken (service_role) sätter paid = true och det står kvar.
set local role service_role;
set local request.jwt.claims to '{"role":"service_role"}';
update public.workshop_responses set paid = true, stripe_payment_intent_id = 'pi_test'
 where workshop_id = '00000000-0000-0000-0000-00000000000b';
update public.workshops set stripe_customer_id = 'cus_test' where id = '00000000-0000-0000-0000-00000000000b';
reset role;

do $$ begin
  if not (select paid from public.workshop_responses where workshop_id = '00000000-0000-0000-0000-00000000000b') then
    raise exception 'TEST: webhooken kunde inte sätta paid = true (skyddstriggern återställde den)';
  end if;
  if (select stripe_customer_id from public.workshops where id = '00000000-0000-0000-0000-00000000000b') is distinct from 'cus_test' then
    raise exception 'TEST: webhooken kunde inte spara stripe_customer_id';
  end if;
end $$;

-- 11. Nu, och först nu, ser vinnaren kundens uppgifter. Förloraren gör det inte.
do $$
declare n int;
begin
  set local role authenticated;
  set local request.jwt.claims to '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000b1"}';
  select count(*) into n from public.bike_repair_requests where customer_phone = '0701234567';
  reset role;
  if n <> 1 then raise exception 'TEST: vinnaren ser inte kundens uppgifter efter betalning'; end if;

  set local role authenticated;
  set local request.jwt.claims to '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000a1"}';
  select count(*) into n from public.bike_repair_requests;
  reset role;
  if n <> 0 then raise exception 'TEST: förlorande verkstad ser kundens uppgifter'; end if;
end $$;

-- 12. Gratislead: nytt ärende där A vinner och betalar med sin gratislead.
set local role service_role;
set local request.jwt.claims to '{"role":"service_role"}';
insert into t_req2
select * from public.submit_bike_repair_request('Racer', 'Växlar', 'Växlarna hoppar', '', '58223', 'normal',
  true, false, 'Kund Två', 'tva@test.se', '', 'Linköping', 'sv');
update public.bike_repair_requests set admin_status = 'approved' where id = (select id from t_req2);
insert into public.workshop_responses (request_id, workshop_id, message, status) values
  ((select id from t_req2), '00000000-0000-0000-0000-00000000000a', 'Justerar växlar', 'draft');
update public.workshop_responses set status = 'sent' where request_id = (select id from t_req2);
select already_chosen as req2_already_chosen from public.choose_bike_winner((select id from t_req2),
  (select id from public.workshop_responses where request_id = (select id from t_req2))) \gset
insert into t_free
select * from public.settle_winner_free_lead(
  (select id from public.workshop_responses where request_id = (select id from t_req2)),
  '00000000-0000-0000-0000-00000000000a');
reset role;

do $$
declare r public.workshop_responses%rowtype; again record;
begin
  select * into r from public.workshop_responses where request_id = (select id from t_req2);
  if not r.paid or not r.used_free_lead then
    raise exception 'TEST: gratisleaden betalade inte offerten (paid=%, used_free_lead=%)', r.paid, r.used_free_lead;
  end if;
  if (select free_leads_remaining from public.workshops where id = '00000000-0000-0000-0000-00000000000a') <> 0 then
    raise exception 'TEST: gratisleaden drogs inte från verkstaden';
  end if;
  if (select remaining_free_leads from t_free) <> 0 or (select already_processed from t_free) then
    raise exception 'TEST: settle_winner_free_lead gav fel svar';
  end if;
  if not exists (select 1 from public.lead_charges where response_id = r.id and status = 'free_lead' and amount = 0) then
    raise exception 'TEST: ingen lead_charges-rad för gratisleaden';
  end if;

  set local role service_role;
  set local request.jwt.claims to '{"role":"service_role"}';
  select * into again from public.settle_winner_free_lead(r.id, '00000000-0000-0000-0000-00000000000a');
  reset role;
  if not again.already_processed then
    raise exception 'TEST: en andra avräkning av samma gratislead gick igenom';
  end if;
end $$;

rollback;
\echo 'Betalflödet: alla tester gick igenom.'
