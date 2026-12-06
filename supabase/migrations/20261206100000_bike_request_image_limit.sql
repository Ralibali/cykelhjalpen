-- PostgREST uploads run at READ COMMITTED. Serialize the final count and
-- insert per request, after the file has been uploaded to object storage.
create or replace function public.enforce_bike_request_image_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.request_id = old.request_id then
    return new;
  end if;

  perform id from public.bike_repair_requests
   where id = new.request_id
   for no key update;

  if (select count(*) from public.bike_request_images where request_id = new.request_id) >= 4 then
    raise exception using errcode = '23514', message = 'bike_request_image_limit';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_bike_request_image_limit() from public, anon, authenticated;
drop trigger if exists enforce_bike_request_image_limit on public.bike_request_images;
create trigger enforce_bike_request_image_limit
before insert or update of request_id on public.bike_request_images
for each row execute function public.enforce_bike_request_image_limit();
