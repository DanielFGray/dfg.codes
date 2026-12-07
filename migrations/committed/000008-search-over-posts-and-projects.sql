--! Previous: sha1:6c8781fb248952ba233c6c489023f6b159801173
--! Hash: sha1:3277c77e7df431b5029d82f7312b0d6eff3840c6
--! Message: search over posts and projects

--! split: 1-current.sql
-- Search over posts and projects.
--
-- The server owns both tables' contents: it replaces the posts from the MDX files at startup
-- and the projects from GitHub each time its project cache refreshes, through the
-- hidden.replace_* functions on the owner's pool. The visitor only reads, through
-- public.search.

drop function if exists public.search(text);
drop function if exists hidden.replace_posts(jsonb);
drop function if exists hidden.replace_projects(jsonb);
drop function if exists public.search_corrections(text);
drop materialized view if exists hidden.search_words;
drop table if exists public.posts;
drop table if exists public.projects;
drop function if exists public.search_vector(text[]);
drop function if exists public.search_text(text);

-- Text as search reads it, for documents and queries alike. Postgres keeps
-- `Array.prototype.reduce` and `postgres.garden` as one word each, so every run of
-- punctuation becomes a space.
create function public.search_text(input text) returns text
language sql immutable parallel safe
return regexp_replace(lower(input), '[^[:alnum:]]+', ' ', 'g');

-- A document's words twice: English stems, so `testing` finds `tests`, and the words as
-- written, so a prefix such as `postg` finds `postgres`. Null parts are skipped.
create function public.search_vector(variadic parts text[]) returns tsvector
language sql immutable parallel safe
return to_tsvector('english', public.search_text(array_to_string(parts, ' ')))
    || to_tsvector('simple', public.search_text(array_to_string(parts, ' ')));

create table public.posts (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  description text,
  tags text[] not null default '{}',
  published_on date not null,
  body text not null,
  search tsvector not null generated always as (
    public.search_vector(variadic array[title, description, body] || tags)
  ) stored
);

comment on table public.posts is
  'The blog posts. The server replaces every row from the MDX files when it starts.';

create table public.projects (
  name text primary key,
  description text,
  category text not null,
  search tsvector not null generated always as (
    public.search_vector(name, description, category)
  ) stored
);

comment on table public.projects is
  'The advertised projects, merged with GitHub. The server replaces every row when its GitHub cache refreshes.';

create index posts_search_idx on public.posts using gin (search);
create index projects_search_idx on public.projects using gin (search);

-- Every word that can match, for typo correction. The replace functions refresh it. A
-- materialized view ignores row-level security, so it stays in hidden, and the visitor reaches
-- it only through search_corrections.
create materialized view hidden.search_words as
  select word from ts_stat($q$
    select search from public.posts union all select search from public.projects
  $q$);

create index search_words_trgm_idx on hidden.search_words using gin (word gin_trgm_ops);

-- The indexed words closest to `word`, when `word` has four or more letters and no document
-- contains it; empty for any other word. Candidates are trigram-similar (pg_trgm's threshold)
-- and within two letters of its length, so `postrges` does not reach `post`; of those, only
-- the most similar are kept, ties included, so one typo does not widen into a dozen words.
create function public.search_corrections(word text) returns setof text
language sql stable security definer
set search_path = hidden, public, pg_catalog, pg_temp
as $$
  with candidates as (
    select s.word, similarity(s.word, search_corrections.word) as score
      from hidden.search_words s
     where length(search_corrections.word) >= 4
       and not exists (select from hidden.search_words e where e.word = search_corrections.word)
       and s.word % search_corrections.word
       and abs(length(s.word) - length(search_corrections.word)) <= 2
  )
  select c.word from candidates c where c.score = (select max(score) from candidates)
$$;

-- The posts and projects that match every word of the query. The last word also matches as a
-- prefix, since it may be half typed. A word of four or more letters that no document
-- contains matches its closest indexed words instead (search_corrections), so `postrges`
-- finds `postgres`. Stop words such as `the` are dropped, and a query of stop words alone
-- matches nothing.
create function public.search(query text)
returns table (kind text, key text)
language sql stable
set search_path = public, pg_catalog, pg_temp
as $$
  with words as (
    select w.word, w.n = max(w.n) over () as last
    from regexp_split_to_table(btrim(public.search_text(query)), ' ') with ordinality as w(word, n)
    where w.word <> ''
  ),
  alternatives as (
    select concat_ws(' | ',
      case when w.last then w.word || ':*' else w.word end,
      (select string_agg(c, ' | ') from public.search_corrections(w.word) c)
    ) as alternatives
    from words w
  ),
  matching as (
    select to_tsquery('english', string_agg('(' || a.alternatives || ')', ' & ')) as q
    from alternatives a
  )
  select 'post', p.slug from public.posts p, matching m
   where numnode(m.q) > 0 and p.search @@ m.q
  union all
  select 'project', r.name from public.projects r, matching m
   where numnode(m.q) > 0 and r.search @@ m.q
$$;

-- Replaces every post with `posts`, a JSON array of
-- { slug, title, description, tags, published_on, body }.
create function hidden.replace_posts(posts jsonb) returns void
language plpgsql volatile
set search_path = public, pg_catalog, pg_temp
as $$
begin
  delete from public.posts;
  insert into public.posts (slug, title, description, tags, published_on, body)
    select p.slug, p.title, p.description, coalesce(p.tags, '{}'), p.published_on, p.body
    from jsonb_to_recordset(posts)
      as p(slug text, title text, description text, tags text[], published_on date, body text);
  refresh materialized view hidden.search_words;
end
$$;

-- Replaces every project with `projects`, a JSON array of { name, description, category }.
create function hidden.replace_projects(projects jsonb) returns void
language plpgsql volatile
set search_path = public, pg_catalog, pg_temp
as $$
begin
  delete from public.projects;
  insert into public.projects (name, description, category)
    select p.name, p.description, p.category
    from jsonb_to_recordset(projects) as p(name text, description text, category text);
  refresh materialized view hidden.search_words;
end
$$;

revoke execute on function hidden.replace_posts(jsonb) from public;
revoke execute on function hidden.replace_projects(jsonb) from public;

-- The schema's default privileges grant the visitor writes on every table in public. Only
-- the owner writes these.
revoke insert, update, delete, truncate on public.posts, public.projects from :DATABASE_VISITOR;

alter table public.posts enable row level security;
alter table public.posts force row level security;
create policy posts_select on public.posts for select to :DATABASE_VISITOR using (true);
create policy posts_owner_manage on public.posts for all to :DATABASE_OWNER using (true) with check (true);

alter table public.projects enable row level security;
alter table public.projects force row level security;
create policy projects_select on public.projects for select to :DATABASE_VISITOR using (true);
create policy projects_owner_manage on public.projects for all to :DATABASE_OWNER using (true) with check (true);
