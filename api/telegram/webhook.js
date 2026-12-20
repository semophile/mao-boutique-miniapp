import { env } from '../../server/env.js';
import { createHash, timingSafeEqual } from 'node:crypto';
import { isAdmin as hasAdminAccess } from '../../server/auth.js';
import { body, checked, db, endpoint, method, publicImageUrl } from '../../server/db.js';
import { parsePost, sourceKey } from '../../server/parser.js';
import { telegram, telegramPhoto } from '../../server/telegram.js';

export default endpoint(async (req,res) => {
  method(req,['POST']);
  const secret = env.TELEGRAM_WEBHOOK_SECRET;
  const supplied = req.headers['x-telegram-bot-api-secret-token'];
  if (!secret || typeof supplied !== 'string' || !timingSafeEqual(createHash('sha256').update(secret).digest(),createHash('sha256').update(supplied).digest())) throw Object.assign(new Error('Forbidden'),{status:403});
  const update = body(req);
  const message = update.message || update.edited_message;
  if (!Number.isSafeInteger(update.update_id)) return res.json({ok:true});
  if (!message || message.chat?.type !== 'private') return res.json({ok:true});
  const botId = Number(env.TELEGRAM_BOT_TOKEN.split(':')[0]);
  if (checked(await db().from('mao_telegram_updates').select('update_id').eq('bot_id',botId).eq('update_id',update.update_id).maybeSingle())) return res.json({ok:true});
  const text = message.caption || message.text || '';
  if (/^\/start(?:\s|$)/.test(text)) {
    const url = env.APP_URL;
    await telegram('sendMessage',{chat_id:message.chat.id,text:'máo preloved boutique\nэкспериментальный шоп по продаже исключительного оригинального винтажа\nоткройте букетик,чтобы посмотреть наличие и товары подзаказ<3',...(url ? {reply_markup:{inline_keyboard:[[{text:'Открыть бутик',web_app:{url}}]]}} : {})});
  } else {
    if (!hasAdminAccess(message.from?.id)) return res.json({ok:true});
    const post = parsePost(text);
    const photos = message.photo;
    const isForwarded = message.forward_origin || message.forward_from_chat || message.forward_date;
    if (!isForwarded || (!post.status && !message.media_group_id)) {
      if (!message.media_group_id) await telegram('sendMessage',{chat_id:message.chat.id,text:'Перешлите пост из канала с #наруках или #подзаказ. Цена — отдельной строкой, например 17.500.'});
    } else {
      const key = sourceKey(message);
      let image = null;
      if (photos?.length) {
        const photo = photos.at(-1);
        // Deterministic immutable path makes concurrent webhook retries safe.
        const path = `telegram/${createHash('sha256').update(key).digest('hex')}/${photo.file_unique_id.replace(/[^a-z0-9_-]/ig,'')}.jpg`;
        const uploaded = await db().storage.from('mao-products').upload(path,await telegramPhoto(photo.file_id),{contentType:'image/jpeg',cacheControl:'31536000',upsert:false});
        if (uploaded.error && !/already exists|duplicate/i.test(uploaded.error.message)) throw uploaded.error;
        image = publicImageUrl(path);
      }
      checked(await db().rpc('mao_import_post',{p_source_key:key,p_post:post,p_image:image}));
      // Only the caption creates a receipt; album photos remain silent.
      // Receipt is sent after persistence and before update completion so a
      // network retry may resend a receipt but never duplicates the product.
      if (post.status) await telegram('sendMessage',{chat_id:message.chat.id,text:`Добавлено: ${post.title}\n${post.status==='available'?'В наличии':'Под заказ'}${post.price!==null?' · '+post.price.toLocaleString('ru-RU')+' ₽':''}`,reply_to_message_id:message.message_id});
    }
  }
  checked(await db().from('mao_telegram_updates').upsert({bot_id:botId,update_id:update.update_id},{onConflict:'bot_id,update_id',ignoreDuplicates:true}));
  res.json({ok:true});
});

