import { normalizeDescription } from '../shared/product-text.js';

export function cleanDescription(text = '',price=null) {
  const lines = text.split(/\r?\n/);
  const purchaseContact = /^\s*(?:по\s+(?:поводу|вопросам)\s+покупки|для\s+покупки|покупка|контакт(?:ы)?)[^\n]*@[a-z0-9_]{5,32}[^\n]*$/i;
  return normalizeDescription(lines.filter(line => !purchaseContact.test(line)).map(line => line.replace(/#(?:подзаказ|наруках)(?=\s|$|[.,!;:])/giu,'')).join('\n'),price);
}

export function parsePost(text = '') {
  const status = /#наруках\b/iu.test(text) || /#наруках(?=\s|$)/iu.test(text) ? 'available' : /#подзаказ(?=\s|$)/iu.test(text) ? 'preorder' : null;
  const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const title = lines.find(s => !s.startsWith('#')) || 'Новая вещь';
  const priceLine = lines.find(s => /^\d[\d\s.,]*(?:\s*(?:₽|руб\.?|rub))?$/i.test(s));
  const price = priceLine ? Number(priceLine.replace(/(?:₽|руб\.?|rub)/ig, '').replace(/[\s.,]/g, '')) : null;
  const condition = text.match(/(?:cond(?:ition)?|состояние)\s*[:—-]?\s*(\d+(?:[.,]\d+)?\s*\/\s*10)/i)?.[1]?.replace(',', '.') || '';
  const contact = text.match(/(?:по поводу покупки[^@]*|покупк[^@]*|контакт[^@]*)@([a-z0-9_]{5,32})/i)?.[1] || null;
  return { title: title.slice(0, 180), description: cleanDescription(text,price).slice(0, 10000), price: Number.isFinite(price) ? price : null, condition, status, contact_username: contact };
}

export function sourceKey(message) {
  // Telegram exposes no original album ID. Forwarded album uses the receiving
  // media_group_id; single forwards deduplicate by original channel/message.
  if (message.media_group_id) return `album:${message.chat.id}:${message.media_group_id}`;
  const origin = message.forward_origin;
  if (origin?.type === 'channel') return `channel:${origin.chat.id}:${origin.message_id}`;
  if (message.forward_from_chat && message.forward_from_message_id) return `channel:${message.forward_from_chat.id}:${message.forward_from_message_id}`;
  return `message:${message.chat.id}:${message.message_id}`;
}
