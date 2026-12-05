-- The workshop and its customer use the local time at the Swedish workshop.
alter table public.workshop_responses
  add column if not exists available_from_local timestamp(0) without time zone;
