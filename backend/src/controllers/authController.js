const crypto = require('node:crypto');
const { HttpError } = require('../middleware/errorHandler');

function pinsMatch(providedPin, expectedPin) {
  const a = Buffer.from(providedPin, 'utf8');
  const b = Buffer.from(expectedPin, 'utf8');
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * POST /api/auth/login
 * Validates faculty name and access PIN against process.env.ADMIN_PIN (fallback: '2026').
 */
async function facultyLogin(req, res, next) {
  try {
    const rawName = req.body?.name;
    const rawPin = req.body?.pin;

    const name = typeof rawName === 'string' ? rawName.trim() : '';
    const pin = rawPin !== undefined && rawPin !== null ? String(rawPin).trim() : '';

    if (!name) {
      throw new HttpError(400, 'Faculty name is required.');
    }
    if (!pin) {
      throw new HttpError(400, 'Access PIN is required.');
    }

    const expectedPin = String(process.env.ADMIN_PIN || '2026').trim();
    if (!pinsMatch(pin, expectedPin)) {
      throw new HttpError(401, 'Invalid Access PIN. Access denied.');
    }

    res.status(200).json({ ok: true, name });
  } catch (err) {
    next(err);
  }
}

module.exports = { facultyLogin };
