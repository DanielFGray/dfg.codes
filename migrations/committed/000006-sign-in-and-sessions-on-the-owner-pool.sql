--! Previous: sha1:de8100b94d8b3ffe1198860bc9154796f5260a4a
--! Hash: sha1:13d195deb2f521d48b8715f99efbc0a8e0cf3b9a
--! Message: sign in and sessions on the owner pool

--! split: 1-current.sql
-- Signing in and sessions run on the owner's pool (PgRootDB in server/db.ts), so the visitor
-- no longer needs functions that act with the owner's rights for them.
drop function if exists auth.sign_in_github(text, text, text, text, text, timestamptz);
drop function if exists auth.find_session(text, text);
drop function if exists auth.sign_out(text);

-- Finds or creates the user of a GitHub account. input_username is already normalized; when it
-- is taken, the user gets -2, -3, ... appended within the 32-character limit. It runs with its
-- caller's rights. Only the owner's pool calls it: the visitor has no usage on schema hidden.
create or replace function hidden.link_or_register_github(
  input_provider_user_id text,
  input_username text,
  input_avatar_url text
) returns auth.users as $$
declare
  linked auth.users;
  attempt integer := 1;
  suffix text := '';
begin
  select users.* into linked
  from auth.oauth_accounts oauth
  join auth.users users on users.id = oauth.user_id
  where oauth.provider = 'github'
    and oauth.provider_user_id = input_provider_user_id;

  if found then
    return linked;
  end if;

  while exists (
    select 1 from auth.users
    where users.username = (left(input_username, 32 - length(suffix)) || suffix)::citext
  ) loop
    attempt := attempt + 1;
    suffix := '-' || attempt;
  end loop;

  insert into auth.users (username, avatar_url)
  values (left(input_username, 32 - length(suffix)) || suffix, input_avatar_url)
  returning * into linked;

  insert into auth.oauth_accounts (provider, provider_user_id, user_id)
  values ('github', input_provider_user_id, linked.id);

  return linked;
end;
$$ language plpgsql volatile set search_path = pg_catalog, public, pg_temp;

revoke all on function hidden.link_or_register_github(text, text, text) from public;
