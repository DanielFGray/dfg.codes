import type { DatabaseError } from "@danielfgray/stompbox/db";
import type { Forbidden, Unauthorized } from "@danielfgray/stompbox/http";
import { Context, Effect, Option, Schema as S } from "effect";

import type {
  CommentAlreadyDeleted,
  CommentNotFound,
  InvalidRedirect,
  InvalidVoteCount,
  OAuthFailed,
  ParentCommentNotFound,
} from "./discussion-errors.js";

export type CreateCommentError = DatabaseError | ParentCommentNotFound | Unauthorized;
export type DeleteCommentError =
  | CommentAlreadyDeleted
  | CommentNotFound
  | DatabaseError
  | Forbidden
  | Unauthorized;

export const ArticleSlug = S.String;
export type ArticleSlug = S.Schema.Type<typeof ArticleSlug>;

export class AuthUser extends S.Class<AuthUser, { readonly brand: unique symbol }>("AuthUser")({
  user_id: S.String,
  username: S.String,
  avatar_url: S.String,
}) {}

export class AuthSession extends S.Class<AuthSession, { readonly brand: unique symbol }>(
  "AuthSession",
)({
  user: AuthUser,
}) {}

/**
 * The decoded comment tree the API hands to clients: `user` is the branded
 * `AuthUser`. Leaf field types derive from the schemas, so this cannot drift
 * from them.
 */
export interface Comment {
  readonly comment_id: S.Schema.Type<typeof S.Finite>;
  readonly user: S.Schema.Type<typeof AuthUser>;
  readonly body: S.Schema.Type<typeof S.String>;
  readonly created_at: S.Schema.Type<typeof S.String>;
  readonly children: ReadonlyArray<Comment>;
}

/** The wire form of a comment: `user` is plain data, not the branded class. */
export interface CommentEncoded {
  readonly comment_id: S.Codec.Encoded<typeof S.Finite>;
  readonly user: S.Codec.Encoded<typeof AuthUser>;
  readonly body: S.Codec.Encoded<typeof S.String>;
  readonly created_at: S.Codec.Encoded<typeof S.String>;
  readonly children: ReadonlyArray<CommentEncoded>;
}

// The self-reference is constrained at the suspension, decoded and encoded, so
// the struct's type follows from its fields without a cast.
export const Comment: S.Codec<Comment, CommentEncoded> = S.Struct({
  comment_id: S.Finite,
  user: AuthUser,
  body: S.String,
  created_at: S.String,
  children: S.Array(S.suspend((): S.Codec<Comment, CommentEncoded> => Comment)),
}).annotate({ identifier: "dfg/discussion/Comment" });

export class CommentStats extends S.Class<CommentStats, { readonly brand: unique symbol }>(
  "CommentStats",
)({
  countsBySlug: S.Record(ArticleSlug, S.Finite),
}) {}

export class CreateCommentInput extends S.Class<
  CreateCommentInput,
  { readonly brand: unique symbol }
>("CreateCommentInput")({
  slug: ArticleSlug,
  body: S.String,
  parent_id: S.NullOr(S.Finite),
}) {}

export class Likes extends S.Class<Likes, { readonly brand: unique symbol }>("Likes")({
  total: S.Finite,
  available: S.Finite,
  max: S.Finite,
}) {}

export class LatestCommentUser extends S.Class<
  LatestCommentUser,
  { readonly brand: unique symbol }
>("LatestCommentUser")({
  username: S.String,
  avatarUrl: S.String,
}) {}

export class TopPostLatestComment extends S.Class<
  TopPostLatestComment,
  { readonly brand: unique symbol }
>("TopPostLatestComment")({
  comment_id: S.Finite,
  user: LatestCommentUser,
  replying_to: LatestCommentUser,
  slug: ArticleSlug,
  body: S.String,
  created_at: S.String,
  updated_at: S.String,
}) {}

export class TopPosts extends S.Class<TopPosts, { readonly brand: unique symbol }>("TopPosts")({
  slug: ArticleSlug,
  comment_count: S.Finite,
  total_votes: S.Finite,
  latest_comment: S.optional(TopPostLatestComment),
}) {}

export const CommentList = S.Array(Comment);
export const TopPostsList = S.Array(TopPosts);

export class SendLikeInput extends S.Class<SendLikeInput, { readonly brand: unique symbol }>(
  "SendLikeInput",
)({
  post: ArticleSlug,
  requested_votes: S.Finite,
}) {}

export interface AuthServiceShape {
  getSession: Effect.Effect<Option.Option<AuthSession>>;
  requireSession: Effect.Effect<AuthSession, Unauthorized>;
  createGitHubAuthorizationUrl(
    redirectTo: string,
  ): Effect.Effect<URL, InvalidRedirect | OAuthFailed>;
  signOut: Effect.Effect<void, DatabaseError>;
}

export class AuthService extends Context.Service<AuthService, AuthServiceShape>()(
  "dfg.codes/discussion/AuthService",
) {}

export interface RequestIdentityServiceShape {
  getActorId: Effect.Effect<string, Unauthorized>;
}

export class RequestIdentityService extends Context.Service<
  RequestIdentityService,
  RequestIdentityServiceShape
>()("dfg.codes/discussion/RequestIdentityService") {}

export interface CommentsServiceShape {
  getThreadedComments(slug: ArticleSlug): Effect.Effect<ReadonlyArray<Comment>, DatabaseError>;
  getCommentStats: Effect.Effect<CommentStats, DatabaseError>;
  getTopPosts: Effect.Effect<ReadonlyArray<TopPosts>, DatabaseError>;
  createComment(input: CreateCommentInput): Effect.Effect<Comment, CreateCommentError>;
  deleteComment(comment_id: number): Effect.Effect<void, DeleteCommentError>;
}

export class CommentsService extends Context.Service<CommentsService, CommentsServiceShape>()(
  "dfg.codes/discussion/CommentsService",
) {}

export interface PostLikesServiceShape {
  getLikes(slug: ArticleSlug): Effect.Effect<Likes, DatabaseError>;
  sendLike(input: SendLikeInput): Effect.Effect<Likes, DatabaseError | InvalidVoteCount>;
}

export class PostLikesService extends Context.Service<PostLikesService, PostLikesServiceShape>()(
  "dfg.codes/discussion/PostLikesService",
) {}
