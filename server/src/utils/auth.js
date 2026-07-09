import jwt from "jsonwebtoken";

/** Name of the cookie that holds the JWT. */
export const AUTH_COOKIE = "token";

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret === "replace_with_a_long_random_secret") {
    throw new Error(
      "JWT_SECRET is not set. Copy .env.example to .env and set a real secret."
    );
  }
  return secret;
}

/** Sign a JWT for the given user. Keep the payload minimal. */
export function signToken(user) {
  return jwt.sign({ sub: user.id, username: user.username }, getSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

/** Verify a token string, returning its decoded payload (throws if invalid). */
export function verifyToken(token) {
  return jwt.verify(token, getSecret());
}

/**
 * Cookie options for the auth cookie.
 *  - httpOnly: JavaScript can't read it → mitigates XSS token theft
 *  - sameSite 'lax': sent on top-level navigations, blocks most CSRF
 *  - secure: HTTPS-only in production
 */
export function authCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
    path: "/",
  };
}
