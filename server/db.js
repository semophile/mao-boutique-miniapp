import { env } from './env.js';
import { createClient } from '@supabase/supabase-js';
let client;
export function db() {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw Object.assign(new Error('Каталог ещё подключается. Попробуйте позже.'), { status: 503 });
  return client ||= createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}
export function checked(result) { if (result.error) throw result.error; return result.data; }
export async function catalog() {
  const [p,c] = await Promise.all([db().from('mao_products').select('id,title,description,price,condition,status,category_id,images,contact_username,created_at').is('deleted_at',null).not('status','is',null).order('created_at',{ascending:false}).limit(1000), db().from('mao_categories').select('*').order('sort_order').order('name')]);
  return { products: checked(p), categories: checked(c), contactUsername: env.SHOP_CONTACT_USERNAME || 'meowmyaomiaumjaumiyavmiauwmeo' };
}
export function endpoint(handler) {
  return async (req,res) => {
    try { await handler(req,res); }
    catch(e) {
      // Log location and error type without error messages that could contain
      // private Telegram URLs or database details.
      if (!e.status) console.error(e.name || 'ServerError',e.code || '',e.stack?.split('\n').slice(1).join('\n') || '');
      res.status(e.status || 500).json({ error: e.status ? e.message : 'Не удалось выполнить действие. Попробуйте ещё раз.' });
    }
  };
}
export function method(req, allowed) { if (!allowed.includes(req.method)) throw Object.assign(new Error('Метод не поддерживается.'),{status:405}); }
export function body(req) { try { return typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}; } catch { throw Object.assign(new Error('Некорректные данные.'),{status:400}); } }
export function uuid(value) { if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value || '')) throw Object.assign(new Error('Некорректный идентификатор.'),{status:400}); return value; }
export function publicImageUrl(path) { return db().storage.from('mao-products').getPublicUrl(path).data.publicUrl; }
export function imagePath(url) {
  const prefix = `${env.SUPABASE_URL}/storage/v1/object/public/mao-products/`;
  return typeof url === 'string' && url.startsWith(prefix) ? decodeURIComponent(url.slice(prefix.length)) : null;
}
export async function removeUnusedImages(urls) {
  const unused = await Promise.all([...new Set(urls)].map(async url => {
    const path = imagePath(url);
    if (!path) return null;
    const references = checked(await db().from('mao_products').select('id').contains('images',JSON.stringify([url])).is('deleted_at',null).limit(1));
    return references.length ? null : path;
  }));
  const paths = unused.filter(Boolean);
  if (paths.length) checked(await db().storage.from('mao-products').remove(paths));
}
