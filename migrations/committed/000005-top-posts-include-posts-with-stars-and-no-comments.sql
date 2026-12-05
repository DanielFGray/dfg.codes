--! Previous: sha1:da305fb0013037f9b196facb1f3f597939ea5cba
--! Hash: sha1:de8100b94d8b3ffe1198860bc9154796f5260a4a
--! Message: top posts include posts with stars and no comments

--! split: 1-current.sql
-- top_posts lists every post with a comment or a star, ranked by one score: a comment counts
-- five times a star. It used to start from the comment counts, so a post with stars and no
-- comments never appeared.
--
-- CREATE OR REPLACE keeps the owner and the grants but resets every attribute the new text
-- leaves out, so security definer and the search_path from 000003 and 000004 are restated.
create or replace function public.top_posts()
returns json
language sql
stable
security definer
set search_path = hidden, public, pg_catalog, pg_temp
as $$
  with comment_counts as (
    select c.slug, count(*)::integer as comment_count
    from public.comments c
    where c.deleted_at is null
    group by c.slug
  ),
  like_totals as (
    select l.slug, coalesce(sum(l.votes), 0)::integer as total_votes
    from hidden.likes l
    group by l.slug
  ),
  post_stats as (
    select
      slug,
      coalesce(comment_counts.comment_count, 0) as comment_count,
      coalesce(like_totals.total_votes, 0) as total_votes
    from comment_counts
    full join like_totals using (slug)
  ),
  latest_comments as (
    select distinct on (c.slug)
      c.slug,
      c.comment_id,
      c.body,
      c.created_at,
      c.updated_at,
      p.username,
      coalesce(p.avatar_url::text, '') as avatar_url,
      coalesce(reply_to.username::text, '') as replying_to_username,
      coalesce(reply_to.avatar_url::text, '') as replying_to_avatar_url
    from public.comments c
    join public.profiles p on p.user_id = c.user_id
    left join public.comments parent on parent.comment_id = c.parent_id
    left join public.profiles reply_to on reply_to.user_id = parent.user_id
    where c.deleted_at is null
    order by c.slug, c.created_at desc
  )
  select coalesce(
    json_agg(
      json_build_object(
        'slug', post_stats.slug,
        'comment_count', post_stats.comment_count,
        'total_votes', post_stats.total_votes,
        'latest_comment', case
          when latest_comments.comment_id is null then null
          else json_build_object(
            'comment_id', latest_comments.comment_id,
            'user', json_build_object(
              'username', latest_comments.username,
              'avatarUrl', latest_comments.avatar_url
            ),
            'replying_to', json_build_object(
              'username', latest_comments.replying_to_username,
              'avatarUrl', latest_comments.replying_to_avatar_url
            ),
            'slug', latest_comments.slug,
            'body', latest_comments.body,
            'created_at', latest_comments.created_at,
            'updated_at', latest_comments.updated_at
          )
        end
      )
      order by
        post_stats.comment_count * 5 + post_stats.total_votes desc,
        post_stats.slug asc
    ),
    '[]'::json
  )
  from post_stats
  left join latest_comments on latest_comments.slug = post_stats.slug
  where post_stats.comment_count + post_stats.total_votes > 0
$$;
