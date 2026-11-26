import { onSqlState } from "@danielfgray/stompbox/db";
import { Context, Effect, Layer, Schema } from "effect";
import { SqlClient } from "effect/sql/SqlClient";

import { type ArticleSlug, Likes, type SendLikeInput } from "../../src/services/discussion.js";
import { InvalidVoteCount } from "../../src/services/discussion-errors.js";
import { query, withAuthContext } from "../db.js";

// Each row is one function result: the function returns JSON the Schema decodes.
const LikesRow = (name: "get_likes" | "like_post") => Schema.Struct({ [name]: Likes });

/** Likes on a post. Queries run as the request's visitor on the shared pool. */
export class PostLikes extends Context.Service<PostLikes>()("dfg.codes/postLikes", {
  make: Effect.gen(function* () {
    const authed = withAuthContext(yield* SqlClient);

    return {
      getLikes: Effect.fn("PostLikes.getLikes")(function* (slug: ArticleSlug) {
        return yield* authed(
          query.one(LikesRow("get_likes"), (db) =>
            db.selectNoFrom((eb) =>
              eb.fn<typeof Likes.Encoded>("get_likes", [eb.val(slug)]).as("get_likes"),
            ),
          ),
        ).pipe(Effect.map((row) => row.get_likes));
      }),

      sendLike: Effect.fn("PostLikes.sendLike")(function* (input: SendLikeInput) {
        return yield* authed(
          query.one(LikesRow("like_post"), (db) =>
            db.selectNoFrom((eb) =>
              eb
                .fn<typeof Likes.Encoded>("like_post", [
                  eb.val(input.post),
                  eb.val(input.requested_votes),
                ])
                .as("like_post"),
            ),
          ),
        ).pipe(
          // The votes column's check constraint refuses a count outside 0 to 10.
          onSqlState({
            "23514": () => new InvalidVoteCount({ message: "Votes must stay between 0 and 10" }),
          }),
          Effect.map((row) => row.like_post),
        );
      }),
    };
  }),
}) {
  static readonly layer = Layer.effect(this, this.make);
}
