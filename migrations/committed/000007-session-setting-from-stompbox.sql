--! Previous: sha1:13d195deb2f521d48b8715f99efbc0a8e0cf3b9a
--! Hash: sha1:6c8781fb248952ba233c6c489023f6b159801173
--! Message: session setting from stompbox

--! split: 1-current.sql
-- stompbox's Visitor.run binds the request's session to my.session_id.
create or replace function auth.current_session_id() returns text as $$
  select nullif(current_setting('my.session_id', true), '')
$$ language sql stable;
