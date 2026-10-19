import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { col } from './db.js';

const ROUNDS = 12;

export function hashPassword(plain) {
  return bcrypt.hash(plain, ROUNDS);
}

export function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

/**
 * A real bcrypt hash of a random string, compared against when the account
 * does not exist. Without it an unknown email answered in a few milliseconds
 * and a real one in ~250ms, so timing told an attacker which accounts exist
 * -- defeating the deliberately identical error message.
 */
const DUMMY_HASH = bcrypt.hashSync(`no-such-user-${Math.random()}`, ROUNDS);
export function burnPasswordCheck(plain) {
  return bcrypt.compare(plain, DUMMY_HASH);
}

export function issueToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '30d'
  });
}

function readToken(req) {
  const header = req.get('authorization') || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

function verifyToken(token) {
  // Pinned so a token can never choose its own algorithm.
  return jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }).sub;
}

/** The account behind a token, or null when it was deleted or suspended. */
async function liveAccount(userId) {
  const user = await col('users').findOne({ _id: userId }, { projection: { role: 1, status: 1 } });
  if (!user || user.status === 'SUSPENDED') return { user, ok: false };
  return { user, ok: true };
}

/**
 * Rejects the request unless it carries a valid token for an account that
 * still exists and is not suspended.
 *
 * The account is read on every request. A token lives 30 days, and checking
 * only its signature meant a suspended learner kept full access -- and a
 * deleted one could still start quizzes -- until it expired. One lookup by
 * primary key is cheap next to that.
 *
 * A suspended account gets 401, not 403: the app treats 401 as "signed out"
 * and returns to the login screen, where signing in again then explains the
 * suspension. A 403 would leave them inside the app with every call failing.
 */
export async function requireAuth(req, res, next) {
  const token = readToken(req);
  if (!token) return res.status(401).json({ error: 'Sign in to continue.' });
  let userId;
  try {
    userId = verifyToken(token);
  } catch {
    return res.status(401).json({ error: 'Session expired. Sign in again.' });
  }
  try {
    const { user, ok } = await liveAccount(userId);
    if (!ok) {
      return res.status(401).json({
        error: user ? 'This account has been suspended.' : 'Session expired. Sign in again.'
      });
    }
    req.userId = userId;
    req.userRole = user.role ?? 'LEARNER';
    next();
  } catch (err) {
    next(err);
  }
}

/** Sets req.userId when a valid token for a live account is present; never rejects. */
export async function optionalAuth(req, _res, next) {
  const token = readToken(req);
  if (!token) return next();
  try {
    const userId = verifyToken(token);
    if ((await liveAccount(userId)).ok) req.userId = userId;
  } catch {
    /* browse as a guest */
  }
  next();
}

/**
 * Rejects the request unless the signed-in user is an ADMIN. Runs after
 * requireAuth, which has already read the account and refused a suspended
 * one, so the role it loaded is current.
 */
export function requireAdmin(req, res, next) {
  if (req.userRole !== 'ADMIN') {
    // Deliberately the same shape a learner gets, so the endpoint does not
    // confirm to a non-admin that an admin API exists.
    return res.status(403).json({ error: 'Not allowed.' });
  }
  next();
}
