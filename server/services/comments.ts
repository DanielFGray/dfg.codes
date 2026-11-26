import { onSqlState } from "@danielfgray/stompbox/db";
import { Forbidden } from "@danielfgray/stompbox/http";
import { Context, Effect, Layer, Option, Schema } from "effect";
import { SqlClient } from "effect/sql/SqlClient";

import {
  type ArticleSlug,
  type Comment,
  CommentList,
  CommentStats,
  type CreateCommentInput,
  TopPostsList,
} from "../../src/services/discussion.js";
import {
  CommentAlreadyDeleted,
  CommentNotFound,
  ParentCommentNotFound,
} from "../../src/services/discussion-errors.js";
import { query, withAuthContext } from "../db.js";
import { requireSession } from "../discussion/request-context.js";

// Each row is one function result. The functions return JSON, so the row's declared type names
// the JSON the Schema decodes.
const ThreadedCommentsRow = Schema.Struct({ threaded_comments: CommentList });
const CommentStatsRow = Schema.Struct({ comments_stats: CommentStats.fields.countsBySlug });
const TopPostsRow = Schema.Struct({ top_posts: TopPostsList });
const CreatedCommentRow = Schema.Struct({
  comment_id: Schema.Finite,
  body: Schema.String,
  created_at: Schema.Date,
});
const CommentOwnerRow = Schema.Struct({
  comment_id: Schema.Finite,
  user_id: Schema.String,
  deleted_at: Schema.NullOr(Schema.Date),
});
const DeletedCommentRow = Schema.Struct({ comment_id: Schema.Finite });

/** Comment threads, stats and moderation. Queries run as the request's visitor on the shared pool. */
export class Comments extends Context.Service<Comments>()("dfg.codes/comments", {
  make: Effect.gen(function* () {
    const authed = withAuthContext(yield* SqlClient);

    return {
      getThreadedComments: Effect.fn("Comments.getThreadedComments")(function* (slug: ArticleSlug) {
        return yield* authed(
          query.one(ThreadedCommentsRow, (db) =>
            db.selectNoFrom((eb) =>
              eb
                .fn<typeof CommentList.Encoded>("threaded_comments", [eb.val(slug)])
                .as("threaded_comments"),
            ),
          ),
        ).pipe(Effect.map((row) => row.threaded_comments));
      }),

      getCommentStats: authed(
        query.one(CommentStatsRow, (db) =>
          db.selectNoFrom((eb) =>
            eb
              .fn<typeof CommentStats.fields.countsBySlug.Encoded>("comments_stats", [])
              .as("comments_stats"),
          ),
        ),
      ).pipe(Effect.map((row) => new CommentStats({ countsBySlug: row.comments_stats }))),

      getTopPosts: authed(
        query.one(TopPostsRow, (db) =>
          db.selectNoFrom((eb) =>
            eb.fn<typeof TopPostsList.Encoded>("top_posts", []).as("top_posts"),
          ),
        ),
      ).pipe(Effect.map((row) => row.top_posts)),

      createComment: Effect.fn("Comments.createComment")(function* (input: CreateCommentInput) {
        const session = yield* requireSession;
        const created = yield* authed(
          query.one(CreatedCommentRow, (db) =>
            db
              .insertInto("comments")
              .values({
                body: input.body,
                parent_id: input.parent_id,
                slug: input.slug,
                user_id: session.user.user_id,
              })
              .returning(["comment_id", "body", "created_at"]),
          ),
        ).pipe(
          // A foreign key failure on this insert means the parent comment is missing.
          onSqlState({
            "23503": () =>
              new ParentCommentNotFound({ message: "The parent comment does not exist" }),
          }),
        );
        return {
          body: created.body,
          children: [],
          comment_id: created.comment_id,
          created_at: created.created_at.toISOString(),
          user: session.user,
        } satisfies Comment;
      }),

      deleteComment: Effect.fn("Comments.deleteComment")(function* (commentId: number) {
        const session = yield* requireSession;
        return yield* authed(
          Effect.gen(function* () {
            const deleted = yield* query.maybe(DeletedCommentRow, (db) =>
              db
                .updateTable("comments")
                .set((eb) => ({ deleted_at: eb.fn("now", []) }))
                .where("comment_id", "=", commentId)
                .where("user_id", "=", session.user.user_id)
                .where("deleted_at", "is", null)
                .returning("comment_id"),
            );

            if (Option.isSome(deleted)) {
              return;
            }

            const comment = yield* query.maybe(CommentOwnerRow, (db) =>
              db
                .selectFrom("comments")
                .select(["comment_id", "user_id", "deleted_at"])
                .where("comment_id", "=", commentId),
            );

            if (Option.isNone(comment)) {
              return yield* new CommentNotFound({ message: "The comment does not exist" });
            }

            if (comment.value.user_id !== session.user.user_id) {
              return yield* new Forbidden({
                message: "You are not allowed to delete this comment",
                reason: "access_denied",
              });
            }

            return yield* new CommentAlreadyDeleted({
              message: "The comment has already been deleted",
            });
          }).pipe(Effect.withSpan("Comments.deleteComment.transaction")),
        );
      }),
    };
  }),
}) {
  static readonly layer = Layer.effect(this, this.make);
}
