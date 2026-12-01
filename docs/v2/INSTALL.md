# Installera det som saknas i produktionsdatabasen

## Läget

Lovable kör bara migrationer som Lovable själv skapar. 21 filer kom in via
GitHub och har inget Lovable-syskon. De har aldrig körts i produktion:

- hela V2 (filerna från 30 augusti till 2 september),
- offertlänk via SMS (`20260906_workshop_magic_quote.sql`),
- arbetsorder (`20260907155729_v2_workshop_service_orders.sql`),
- cron-hemligheten (`20261001090000_cron_secret_header.sql`),
- antal öppna ärenden per stad (`20261001100000_cykel_open_request_counts.sql`).

Det syns i koden: commit 14457a6 fick ta bort V2-kolumner ur verkstadens
dashboard eftersom produktionen saknar dem, och QA-rapporten från 8 oktober
hittade inte `v2_reviews`.

Följder i dag:

- Påminnelserna till kunder som har offerter men inte valt verkstad
  (`bike-choice-reminders`) är inte schemalagda. Kunden får offerterna men
  ingen påminnelse, så färre väljer och färre verkstäder betalar.
- Arbetsorder, offertlänk via SMS och antal öppna ärenden på
  `/for-cykelverkstader` fungerar inte.
- V2 ligger i koden men kan inte slås på.

Appen klarar sig utan filerna. Den märker att tabellerna saknas och gör som
förut.

Hela listan med kontroller finns i `supabase/install/manifest.json`.

## Så installerar du

1. **Merga PR:en med den här filen.** Den innehåller en ändring i
   `bike-choice-reminders` som måste vara ute innan jobbet börjar köra (se
   nedan). Lovable deployar edge-funktionerna när main synkas. Kontrollera i
   Supabase → Edge Functions att `bike-choice-reminders` är uppdaterad i dag.
   Annars: `supabase functions deploy bike-choice-reminders`.
2. **Kör `supabase/checks/produktionsstatus.sql`** i Supabase → SQL Editor.
   Filen läser bara. Spara svaret. Rader med status Saknas ska installeras.
3. **Bestäm stadsstatus** (se nästa avsnitt).
4. **Kör `supabase/install/installera-saknade-migrationer.sql`** i SQL Editor.
   Du kan också be Lovable köra filen som en migration.
5. **Kör statusfilen igen.** Alla rader under "1 migration" ska vara
   Installerad.

Installationsfilen är ett enda block. Går något fel ändras ingenting, och
felmeddelandet säger vilken fil som stoppade. Filer som redan finns hoppar den
över, så den går att köra igen. Säger den "Delvis installerad" har någon kört
delar för hand. Stanna då och titta på raden i statusfilen.

## Stadsstatus avgör vilka ärenden som godkänns direkt

När V2 finns styr tabellen `v2_city_configs` om ett nytt ärende publiceras
direkt. Det gäller från första ärendet efter installationen och är inte
kopplat till någon flagga. Filen lägger in fyra städer:

| Stad | Status | Nytt ärende |
| --- | --- | --- |
| Linköping | ACTIVE | Som i dag (se nedan) |
| Norrköping | SUPPLY_BUILDING | Går alltid till manuell granskning |
| Uppsala | LIMITED | Publiceras direkt, även utan verkstad |
| Lund | LIMITED | Publiceras direkt, även utan verkstad |

Övriga städer har ingen rad och följer dagens regel.

Avsnitt 4 i statusfilen visar godkända verkstäder per stad. Har Uppsala eller
Lund ingen verkstad får kunden där ett mejl om att ärendet skickats till
verkstäder, men ingen svarar. Vill du behålla dagens regel tills det finns
verkstäder, kör efter installationen:

```sql
update public.v2_city_configs
   set state = 'ACTIVE', auto_approve_requests = true, updated_at = now()
 where city_slug in ('uppsala', 'lund');
```

ACTIVE betyder dagens regel: ärendet publiceras direkt bara om en godkänd
verkstad i staden har lämnat offert de senaste 30 dagarna. Annars väntar det
på manuell granskning.

Med PR #43 mergad kan du byta status under Admin → Funktioner (V2) i stället.
Sidan visar samma regel i klartext och varnar för städer utan verkstad.

## Vad som ändras direkt

- **Kunder får påminnelser om att välja verkstad.** `bike-choice-reminders`
  körs varje timme: SMS när offerterna är klara, mejl efter två dygn, SMS dagen
  innan de går ut och ett slutmejl efter fem dygn. Varje steg har ett eget
  fönster. Ärenden som stängdes för mer än fem dygn sedan sätts till
  `choice_expired` utan utskick, och slutmejlet går bara ut de två första
  dygnen efter att fönstret stängt. Den första körningen skickar alltså inget
  till kunder med gamla ärenden.
- **Fem nya cron-jobb.** Utöver påminnelserna: `offer-reminder-cron-daily`
  (Updro: notiser i appen om obesvarade offerter) och tre V2-jobb som inte gör
  något förrän deras flaggor slås på. `v2-stalled-winner-recovery-daily`
  skriver dock verkstädernas `onboarding_state` även med flaggan av. Det syns
  inte för någon. `close-stale-bike-requests-hourly` fanns redan och får bara
  nya headers.
- **Nya kolumner** på `workshops`, `workshop_responses` och
  `bike_repair_requests`. Alla har standardvärden. Två nya triggers: en sätter
  `won_at` när en offert vinner, en ger verkstaden en adress (slug) när den
  säger ja till en publik profil.
- **Arbetsorder och antal öppna ärenden** börjar fungera.
- **Alla V2-flaggor och `workshop_magic_quote` är avstängda.** Inget annat
  ändras förrän du slår på en flagga.

## Använd inte `supabase db push`

CLI:t kör alla filer som saknas i Supabases migrationslogg. Där saknas även de
äldre GitHub-filerna som Lovable redan kört i egen version. CLI:t skulle då
skriva över Lovables versioner med de äldre. Exempel:
`20260806_pay_per_win.sql` saknar Lovables `app.grant_leads`, som
gratisleadsen behöver. Kör installationsfilen i stället.

## Cron-hemligheten (rekommenderas)

Cron-funktionerna tar emot anrop utan inloggning. Med en delad hemlighet
släpper de bara igenom cron-jobben:

1. I SQL Editor: `select vault.create_secret('<lång slumpad sträng>', 'edge_cron_secret');`
2. I terminalen: `supabase secrets set CRON_SECRET=<samma sträng>`

Innan båda är gjorda fungerar allt som förut.

## Slå på V2

Flaggorna ligger i `v2_feature_flags`. Varje flagga har en grind i
[CONTRACTS.md](CONTRACTS.md) §7 som säger när den får slås på. Börja med det
som hjälper kedjan kund → verkstad:

1. `v2.liquidity.winner_reminders` – påminner verkstaden som vunnit men inte
   betalat, och låter kunden välja om när verkstaden inte svarar.
2. `v2.liquidity.zero_quote_rescue` – knuffar verkstäder när ett ärende inte
   fått någon offert. Kör funktionen med `{"dry_run": true}` först.
3. `v2.reviews.outcome_lifecycle` och `v2.reviews.verified_reviews` – utfall
   och recensioner efter jobbet.

Flaggorna slår du på under Admin → Funktioner (V2) (PR #43), som visar
grinden för varje flagga. SMS-offertlänken finns också under Admin → verkstad
→ SMS-offert.

## När nya migrationer kommer via GitHub

CI-jobbet "Database migrations" kör tre saker mot Postgres 16:

1. alla migrationer i ordning,
2. Lovables migrationer och sedan installationsfilen två gånger,
3. databastesterna i `supabase/tests/` mot databasen från steg 2.

Skriver du en migration som Lovable inte kör: lägg till den i
`supabase/install/manifest.json` med en kontroll som bara den filen
uppfyller, och kör `bun run db:install:build`. CI stoppar om filerna inte
stämmer med manifestet.

Lokalt (kräver `psql` och en tom Postgres):

```sh
PGHOST=localhost PGUSER=postgres PGPASSWORD=postgres scripts/db/replay-migrations.sh
```

Steg 1 är inte en kopia av produktionen. Där skriver GitHub-filerna över
Lovables versioner av samma funktioner. Därför körs testerna mot steg 2.
