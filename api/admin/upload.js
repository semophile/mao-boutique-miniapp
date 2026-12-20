import { randomUUID } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { body, checked, db, endpoint, imagePath, method, publicImageUrl } from '../../server/db.js';
import { requireAdmin } from '../../server/auth.js';
export default endpoint(async (req,res) => {
  method(req,['POST','DELETE']); requireAdmin(req);
  res.setHeader('Cache-Control','no-store');
  if (req.method === 'DELETE') {
    const {url} = body(req); const path = imagePath(url);
    if (!path || !path.startsWith('manual/')) throw Object.assign(new Error('Некорректное изображение.'),{status:400});
    const references = checked(await db().from('mao_products').select('id').contains('images',JSON.stringify([url])).is('deleted_at',null).limit(1));
    if (references.length) throw Object.assign(new Error('Фотография используется в товаре.'),{status:409});
    checked(await db().storage.from('mao-products').remove([path]));
    return res.json({ok:true});
  }
  const {data,mimeType} = body(req); const ext = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[mimeType];
  if (!ext || typeof data !== 'string' || data.length > 4_000_000) throw Object.assign(new Error('Выберите JPEG, PNG или WebP до 3 МБ.'),{status:400});
  const bytes = Buffer.from(data.replace(/^data:[^;]+;base64,/,''),'base64');
  const valid = ext === 'jpg' ? bytes[0]===255 && bytes[1]===216 : ext === 'png' ? bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP';
  if (!valid) throw Object.assign(new Error('Файл не является изображением указанного формата.'),{status:400});
  const path = `manual/${randomUUID()}.${ext}`;
  checked(await db().storage.from('mao-products').upload(path,bytes,{contentType:mimeType,cacheControl:'31536000'}));
  res.json({url:publicImageUrl(path)});
});
