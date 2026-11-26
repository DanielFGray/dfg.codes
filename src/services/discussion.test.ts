import { Schema as S } from "effect";
import { describe, expectTypeOf, it } from "vitest";

import { AuthUser, Comment, CommentEncoded } from "./discussion.js";

// The Comment codec is the wire contract for the discussion endpoints, so both
// of its sides are worth pinning: a client decodes responses into the branded
// AuthUser class, while the wire carries plain user data.
describe("Comment schema types", () => {
  it("decodes the user as the branded AuthUser", () => {
    expectTypeOf<S.Schema.Type<typeof Comment>>().toEqualTypeOf<Comment>();
    expectTypeOf<Comment["user"]>().toEqualTypeOf<AuthUser>();
  });

  it("encodes the user as plain data, not the branded class", () => {
    expectTypeOf<S.Codec.Encoded<typeof Comment>>().toEqualTypeOf<CommentEncoded>();
    expectTypeOf<S.Codec.Encoded<typeof Comment>["user"]>().not.toEqualTypeOf<AuthUser>();
  });

  it("recurses with the same split on children", () => {
    expectTypeOf<Comment["children"][number]>().toEqualTypeOf<Comment>();
    expectTypeOf<S.Codec.Encoded<typeof Comment>["children"][number]>()
      .toEqualTypeOf<CommentEncoded>();
  });
});
