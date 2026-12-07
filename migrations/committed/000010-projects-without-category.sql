--! Previous: sha1:9ed8bbfe72c8ce09ed4462f8de8f9db4527a3695
--! Hash: sha1:b0cf1cf21390f4c15fd5a8a6b1e8877dadfb8075
--! Message: projects without category

--! split: 1-current.sql
-- Projects have no category: the site lists every public repository, and a project's tags
-- (its GitHub topics) do the grouping. The search column is generated from the others, so
-- it is rebuilt without the category.
alter table public.projects drop column if exists search;
alter table public.projects drop column if exists category;
alter table public.projects add column search tsvector not null generated always as (
  public.search_vector(variadic array[name, description] || tags)
) stored;
create index projects_search_idx on public.projects using gin (search);

-- Replaces every project with `projects`, a JSON array of { name, description, tags }.
create or replace function hidden.replace_projects(projects jsonb) returns void
language plpgsql volatile
set search_path = public, pg_catalog, pg_temp
as $$
begin
  delete from public.projects;
  insert into public.projects (name, description, tags)
    select p.name, p.description, coalesce(p.tags, '{}')
    from jsonb_to_recordset(projects) as p(name text, description text, tags text[]);
  refresh materialized view hidden.search_words;
end
$$;
