--! Previous: sha1:3277c77e7df431b5029d82f7312b0d6eff3840c6
--! Hash: sha1:9ed8bbfe72c8ce09ed4462f8de8f9db4527a3695
--! Message: project tags

--! split: 1-current.sql
-- Project tags: a project's GitHub topics, searched as a post's tags are. The search column
-- is generated from the others, so it is rebuilt to take the tags in.
alter table public.projects drop column if exists search;
alter table public.projects add column if not exists tags text[] not null default '{}';
alter table public.projects add column search tsvector not null generated always as (
  public.search_vector(variadic array[name, description, category] || tags)
) stored;
create index projects_search_idx on public.projects using gin (search);

-- Replaces every project with `projects`, a JSON array of { name, description, category, tags }.
create or replace function hidden.replace_projects(projects jsonb) returns void
language plpgsql volatile
set search_path = public, pg_catalog, pg_temp
as $$
begin
  delete from public.projects;
  insert into public.projects (name, description, category, tags)
    select p.name, p.description, p.category, coalesce(p.tags, '{}')
    from jsonb_to_recordset(projects) as p(name text, description text, category text, tags text[]);
  refresh materialized view hidden.search_words;
end
$$;
