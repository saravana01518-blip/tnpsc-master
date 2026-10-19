import { Router } from 'express';
import * as users from '../repositories/users.js';
import { col } from '../db.js';
import { issueToken, verifyPassword, burnPasswordCheck, requireAuth } from '../auth.js';
import { loginBlockedFor, recordLoginFailure, clearLoginFailures } from '../rateLimit.js';

export const authRoutes = Router();

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE = /^[0-9]{10}$/;

/**
 * Anything that is not a string becomes ''. A number, object or array in a
 * field used to reach `.trim()` and crash the request with a 500; now it simply
 * fails validation like an empty field.
 */
const str = (v) => (typeof v === 'string' ? v : '');

// bcrypt only reads the first 72 bytes, so a longer password would be
// silently truncated: two passwords sharing those bytes would both log in.
const PASSWORD_MAX_BYTES = 72;

// The registration screen collects name, email, mobile, target exam, password.
authRoutes.post('/register', async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const fullName = str(body.fullName).trim();
    const email = str(body.email).trim().toLowerCase();
    const mobile = users.normalizeMobile(str(body.mobile));
    const password = str(body.password);
    const targetExamId = body.targetExamId == null || body.targetExamId === '' ? null : str(body.targetExamId);

    if (!fullName) return res.status(400).json({ error: 'Enter your name.' });
    if (fullName.length > 100) return res.status(400).json({ error: 'Name must be 100 characters or fewer.' });
    if (!EMAIL.test(email) || email.length > 254) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (!MOBILE.test(mobile)) return res.status(400).json({ error: 'Enter a 10-digit mobile number.' });
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }
    if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) {
      return res.status(400).json({ error: 'Password is too long. Use 72 characters or fewer.' });
    }
    // An exam that does not exist left the learner's home screen empty with
    // no explanation; refuse it here instead.
    if (targetExamId !== null && !(await col('exams').findOne({ _id: targetExamId }, { projection: { _id: 1 } }))) {
      return res.status(400).json({ error: 'Choose a valid exam.' });
    }
    if (await users.emailOrMobileTaken(email, mobile)) {
      return res.status(409).json({ error: 'That email or mobile is already registered.' });
    }

    const user = await users.createUser({ fullName, email, mobile, password, targetExamId });
    res.status(201).json({ token: issueToken(user.id), user });
  } catch (err) {
    next(err);
  }
});

// One field takes either the email or the mobile, as the login screen does.
authRoutes.post('/login', async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const raw = str(body.identifier).trim();
    // A mobile is matched the way it was stored at registration: digits only,
    // without +91 or a leading 0. Typing "98765 43210" used to fail here even
    // though the same text registered fine.
    const identifier = raw.includes('@') ? raw.toLowerCase() : users.normalizeMobile(raw) || raw.toLowerCase();
    const password = str(body.password);
    const ip = req.ip ?? 'unknown';

    const wait = loginBlockedFor(ip, identifier);
    if (wait) {
      return res
        .status(429)
        .json({ error: `Too many attempts. Try again in ${wait} minute${wait === 1 ? '' : 's'}.` });
    }

    const record = identifier ? await users.findForLogin(identifier) : null;

    // Same message either way: don't reveal which accounts exist. The dummy
    // comparison keeps an unknown account as slow as a wrong password, so the
    // timing does not reveal it either.
    const failed = { error: 'Those details do not match an account.' };
    if (!record) {
      await burnPasswordCheck(password);
      recordLoginFailure(ip, identifier);
      return res.status(401).json(failed);
    }
    if (!(await verifyPassword(password, record.passwordHash))) {
      recordLoginFailure(ip, identifier);
      return res.status(401).json(failed);
    }
    clearLoginFailures(identifier);
    // Checked after the password so a wrong guess cannot be used to discover
    // which accounts are suspended.
    if (record.status === 'SUSPENDED') {
      return res.status(403).json({ error: 'This account has been suspended.' });
    }

    const { passwordHash, ...user } = record;
    res.json({ token: issueToken(user.id), user });
  } catch (err) {
    next(err);
  }
});

authRoutes.get('/me', requireAuth, async (req, res, next) => {
  try {
    res.json({ user: await users.findById(req.userId) });
  } catch (err) {
    next(err);
  }
});
