import { body, checked, db, endpoint, method, uuid } from '../../server/db.js';
import { requireAdmin } from '../../server/auth.js';
export default endpoint(async (req,res) => {
  method(req,['POST','PATCH','DELETE']); requireAdmin(req);
  res.setHeader('Cache-Control','no-store');
  const id = req.method !== 'POST' ? uuid(req.query.id) : null;
  if (req.method === 'DELETE') { checked(await db().from('mao_categories').delete().eq('id',id)); return res.json({ok:true}); }
  const data = body(req); const name = String(data.name || '').trim().slice(0,80);
  if (!name) throw Object.assign(new Error('Введите название категории.'),{status:400});
  const values = {name,sort_order:Number.isInteger(data.sort_order)?data.sort_order:0};
  res.json(checked(await (id ? db().from('mao_categories').update(values).eq('id',id) : db().from('mao_categories').insert(values)).select().single()));
});
