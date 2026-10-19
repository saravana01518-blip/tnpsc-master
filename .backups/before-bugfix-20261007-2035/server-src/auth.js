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

export function issueToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '30d'
  });
}

function readToken(req) {
  const header = req.get('authorization') || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

/** Rejects the request unless it carries a valid token. */
export function requireAuth(req, res, next) {
  const token = readToken(req);
  if (!token) return res.status(401).json({ error: 'Sign in to continue.' });
  try {
    req.userId = jwt.verify(token, process.env.JWT_SECRET).sub;
    next();
  } catch {
    res.status(401).json({ error: 'Session expired. Sign in again.' });
  }
}

/** Sets req.userId when a valid token is present; never rejects. */
export function optionalAuth(req, _res, next) {
  const token = readToken(req);
  if (token) {
    try {
      req.userId = jwt.verify(token, process.env.JWT_SECRET).sub;
    } catch {
      /* browse as a guest */
    }
  }
  next();
}

/**
 * Rejects the request unless the signed-in user is an ADMIN.
 *
 * The role is read from the database on every call rather than carried in the
 * token: a token lives 30 days, so a revoked admin would keep their access for
 * the rest of it. One indexed lookup by primary key is cheap next to that.
 */
export async function requireAdmin(req, res, next) {
  try {
    const user = await col('users').findOne(
      { _id: req.userId },
      { projection: { role: 1, status: 1 } }
    );
    if (!user || user.role !== 'ADMIN') {
      // Deliberately the same shape a learner gets, so the endpoint does not
      // confirm to a non-admin that an admin API exists.
      return res.status(403).json({ error: 'Not allowed.' });
    }
    if (user.status === 'SUSPENDED') {
      return res.status(403).json({ error: 'This account is suspended.' });
    }
    next();
  } catch (err) {
    next(err);
  }
}
