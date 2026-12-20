import { body, checked, db, endpoint, imagePath, method, removeUnusedImages, uuid } from '../../server/db.js';
import { requireAdmin } from '../../server/auth.js';
import { cleanDescription } from '../../server/parser.js';
export default endpoint(async (req,res) => {
  method(req,['POST','PATCH','DELETE']); requireAdmin(req);
  res.setHeader('Cache-Control','no-store');
  const id = req.method !== 'POST' ? uuid(req.query.id) : null;
  if (req.method === 'DELETE') {
    const old = checked(await db().from('mao_products').select('images').eq('id',id).single());
    checked(await db().from('mao_products').update({deleted_at:new Date().toISOString(),images:[]}).eq('id',id));
    // Paths are unique per product or upload. Only this bucket is ever touched.
    await removeUnusedImages(old.images);
    return res.json({ok:true});
  }
  const data = body(req);
  const title = String(data.title || '').trim().slice(0,180);
  if (!title || !['available','preorder'].includes(data.status)) throw Object.assign(new Error('Укажите название и вкладку товара.'),{status:400});
  const price = data.price == null || data.price === '' ? null : Number(data.price);
  if (price !== null && (!Number.isFinite(price) || price < 0 || price > 1e9)) throw Object.assign(new Error('Некорректная цена.'),{status:400});
  const images = Array.isArray(data.images) ? data.images.slice(0,10) : [];
  if (images.some(s => !imagePath(s))) throw Object.assign(new Error('Загрузите фотографии через приложение.'),{status:400});
  const values = {title,status:data.status,price,description:cleanDescription(String(data.description || ''),price).slice(0,10000),condition:String(data.condition || '').slice(0,40),category_id:data.category_id ? uuid(data.category_id) : null,images,contact_username:String(data.contact_username || '').replace(/^@/,'').replace(/[^a-z0-9_]/ig,'').slice(0,32) || null};
  const previous = id ? checked(await db().from('mao_products').select('images').eq('id',id).is('deleted_at',null).single()) : null;
  const saved = checked(await (id ? db().from('mao_products').update(values).eq('id',id).is('deleted_at',null) : db().from('mao_products').insert(values)).select().single());
  if (previous) await removeUnusedImages(previous.images.filter(url => !images.includes(url)));
  res.json(saved);
});
