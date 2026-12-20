import { env } from './env.js';
import { Buffer } from 'node:buffer';
import { createHmac, timingSafeEqual } from 'node:crypto';

export function validateInitData(raw, token, now = Math.floor(Date.now() / 1000)) {
  if (!raw || !token || raw.length > 16000) throw Object.assign(new Error('Откройте приложение через Telegram.'), { status: 401 });
  const params = new URLSearchParams(raw);
  const hash = params.get('hash');
  if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) throw Object.assign(new Error('Недействительная сессия.'), { status: 401 });
  params.delete('hash');
  const check = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k,v]) => `${k}=${v}`).join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  const expected = createHmac('sha256', secret).update(check).digest();
  if (!timingSafeEqual(Buffer.from(hash, 'hex'), expected)) throw Object.assign(new Error('Недействительная сессия.'), { status: 401 });
  const date = Number(params.get('auth_date'));
  if (!Number.isFinite(date) || date > now + 30 || now - date > 86400) throw Object.assign(new Error('Сессия истекла. Откройте приложение заново.'), { status: 401 });
  let user;
  try { user = JSON.parse(params.get('user')); } catch { throw Object.assign(new Error('Недействительная сессия.'), { status: 401 }); }
  if (!user?.id) throw Object.assign(new Error('Недействительная сессия.'), { status: 401 });
  return user;
}

export function isAdmin(userId) {
  const ids = (env.TELEGRAM_ADMIN_IDS || env.TELEGRAM_ADMIN_ID || '839767456').split(',').map(id => id.trim());
  return ids.includes(String(userId));
}

export function requireAdmin(req) {
  const user = validateInitData(req.headers['x-telegram-init-data'], env.TELEGRAM_BOT_TOKEN);
  if (!isAdmin(user.id)) throw Object.assign(new Error('Доступ только для администратора.'), { status: 403 });
  return user;
}
