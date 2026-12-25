-- The bank: one strongbox for each account, shared by its characters. Saved together with whoever used it,
-- in one go, so a crash can neither lose a thing nor leave two of it.
alter table public.accounts add column bank jsonb not null default '{}'::jsonb;
create function public.keep_account(who uuid, strongbox jsonb, people jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  update public.accounts set bank = strongbox where id = who;
  update public.characters c set profile = q -> 'profile', updated_at = now()
    from jsonb_array_elements(people) q where c.id = (q ->> 'id')::uuid and c.account = who;
end $$;
revoke all on function public.keep_account(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.keep_account(uuid, jsonb, jsonb) to service_role;
