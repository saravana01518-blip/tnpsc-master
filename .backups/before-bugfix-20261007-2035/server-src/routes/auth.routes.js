import { Router } from 'express';
import * as users from '../repositories/users.js';
import { issueToken, verifyPassword, requireAuth } from '../auth.js';

export const authRoutes = Router();

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE = /^[0-9]{10}$/;

// The registration screen collects name, email, mobile, target exam, password.
authRoutes.post('/register', async (req, res, next) => {
  try {
    const fullName = (req.body.fullName || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();
    const mobile = (req.body.mobile || '').replace(/\D/g, '');
    const { password, targetExamId } = req.body;

    if (!fullName) return res.status(400).json({ error: 'Enter your name.' });
    if (!EMAIL.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (!MOBILE.test(mobile)) return res.status(400).json({ error: 'Enter a 10-digit mobile number.' });
    if (!password || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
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
    const identifier = (req.body.identifier || '').trim().toLowerCase();
    const { password } = req.body;
    const record = await users.findForLogin(identifier);

    // Same message either way: don't reveal which accounts exist.
    const failed = { error: 'Those details do not match an account.' };
    if (!record) return res.status(401).json(failed);
    if (!(await verifyPassword(password || '', record.passwordHash))) {
      return res.status(401).json(failed);
    }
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
