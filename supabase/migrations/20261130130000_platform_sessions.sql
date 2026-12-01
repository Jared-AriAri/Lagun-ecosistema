-- Deploy the updated mobile, web and TV clients before applying this migration.
-- Existing authenticated sessions claim their slot when their updated client opens.
begin;

create schema if not exists lagun_private;
revoke all on schema lagun_private from public;

create table lagun_private.platform_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('mobile', 'web', 'tv')),
  session_id uuid not null unique references auth.sessions(id) on delete cascade,
  primary key (user_id, platform)
);
revoke all on lagun_private.platform_sessions from public, anon, authenticated;

create function public.lagun_claim_platform_session(p_platform text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  current_session_id uuid := (auth.jwt() ->> 'session_id')::uuid;
  registered_platform text;
begin
  if current_user_id is null or current_session_id is null
     or p_platform is null or p_platform not in ('mobile', 'web', 'tv') then
    return false;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(current_user_id::text, 0));
  if not exists (
    select 1 from auth.sessions s
    where s.id = current_session_id and s.user_id = current_user_id
      and (s.not_after is null or s.not_after > now())
  ) then
    return false;
  end if;

  delete from lagun_private.platform_sessions p
  using auth.sessions s
  where p.user_id = current_user_id and p.session_id = s.id
    and s.not_after <= now();

  select p.platform into registered_platform
  from lagun_private.platform_sessions p
  where p.user_id = current_user_id and p.session_id = current_session_id;
  if found then
    return registered_platform = p_platform;
  end if;

  insert into lagun_private.platform_sessions (user_id, platform, session_id)
  values (current_user_id, p_platform, current_session_id)
  on conflict (user_id, platform) do nothing;
  return found;
end;
$$;

create function public.lagun_has_platform_session()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from lagun_private.platform_sessions p
    join auth.sessions s on s.id = p.session_id
    where p.user_id = auth.uid() and p.session_id = (auth.jwt() ->> 'session_id')::uuid
      and (s.not_after is null or s.not_after > now())
  );
$$;

revoke all on function public.lagun_claim_platform_session(text) from public, anon;
revoke all on function public.lagun_has_platform_session() from public, anon;
grant execute on function public.lagun_claim_platform_session(text) to authenticated;
grant execute on function public.lagun_has_platform_session() to authenticated;

-- Keep the existing authorization rules and require admission in addition to them.
do $$
declare
  target record;
begin
  for target in
    select n.nspname, c.relname
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where c.relrowsecurity and (
      (n.nspname = 'public' and c.relname in (
        'profiles', 'news_categories', 'news_articles', 'news_article_versions',
        'profile_change_requests', 'audit_logs', 'reviews', 'game_genres',
        'user_telemetry_metrics', 'device_sync', 'contact_messages', 'support_tickets'
      )) or (n.nspname = 'storage' and c.relname = 'objects')
    )
  loop
    execute format(
      'create policy lagun_platform_session_required on %I.%I as restrictive for all to authenticated using ((select public.lagun_has_platform_session())) with check ((select public.lagun_has_platform_session()))',
      target.nspname, target.relname
    );
  end loop;
end;
$$;

commit;
