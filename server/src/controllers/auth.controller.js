import bcrypt from "bcryptjs";

import {
  createUser,
  findByEmail,
  findByUsername,
  findById,
} from "../models/user.model.js";
import { signToken, authCookieOptions, AUTH_COOKIE } from "../utils/auth.js";

const USERNAME_RE = /^[a-zA-Z0-9_]{3,32}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Shape a DB user row into a safe object (never leak password_hash). */
function publicUser(row) {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    rating: row.rating,
    created_at: row.created_at,
  };
}

export async function register(req, res, next) {
  try {
    const username = (req.body.username || "").trim();
    const email = (req.body.email || "").trim().toLowerCase();
    const password = req.body.password || "";

    // --- Validation ---
    if (!USERNAME_RE.test(username)) {
      return res.status(400).json({
        error: "Username must be 3–32 chars: letters, numbers, underscore.",
      });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ error: "A valid email is required." });
    }
    if (password.length < 8) {
      return res
        .status(400)
        .json({ error: "Password must be at least 8 characters." });
    }

    // --- Uniqueness checks ---
    if (await findByEmail(email)) {
      return res.status(409).json({ error: "Email is already registered." });
    }
    if (await findByUsername(username)) {
      return res.status(409).json({ error: "Username is already taken." });
    }

    // --- Hash + persist ---
    const passwordHash = await bcrypt.hash(password, 10);
    const id = await createUser({ username, email, passwordHash });
    const user = await findById(id);

    // Issue session cookie so registration logs you straight in.
    const token = signToken({ id: user.id, username: user.username });
    res.cookie(AUTH_COOKIE, token, authCookieOptions());

    return res.status(201).json({ user: publicUser(user) });
  } catch (err) {
    // Handle the race where two requests insert the same value at once.
    if (err.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ error: "Username or email is already taken." });
    }
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const email = (req.body.email || "").trim().toLowerCase();
    const password = req.body.password || "";

    if (!email || !password) {
      return res
        .status(400)
        .json({ error: "Email and password are required." });
    }

    const row = await findByEmail(email);
    // Use the same generic message whether the email or password is wrong,
    // so we don't reveal which emails are registered.
    const ok = row && (await bcrypt.compare(password, row.password_hash));
    if (!ok) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const token = signToken({ id: row.id, username: row.username });
    res.cookie(AUTH_COOKIE, token, authCookieOptions());

    return res.json({ user: publicUser(row) });
  } catch (err) {
    next(err);
  }
}

export function logout(req, res) {
  res.clearCookie(AUTH_COOKIE, { ...authCookieOptions(), maxAge: undefined });
  return res.json({ ok: true });
}

/** Returns the currently authenticated user (requireAuth runs first). */
export async function me(req, res, next) {
  try {
    const user = await findById(req.user.id);
    if (!user) return res.status(404).json({ error: "User not found." });
    return res.json({ user: publicUser(user) });
  } catch (err) {
    next(err);
  }
}
