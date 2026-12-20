import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { validateInitData, requireAdmin, isAdmin } from '../server/auth.js';
import { env } from '../server/env.js';
import { parsePost, sourceKey, cleanDescription } from '../server/parser.js';
import { normalizeDescription } from '../shared/product-text.js';

test('description hides the exact repeated price and keeps dimensions and other amounts',()=>{
  for(const line of ['17.500','17 500 ₽','Цена: 17,500 руб.','17500'])assert.equal(normalizeDescription('Размер 38\n'+line+'\nДоставка 500 ₽',17500),'Размер 38\nДоставка 500 ₽');
  assert.equal(normalizeDescription('17.500',null),'17.500');
  assert.equal(parsePost('Пальто\ncond 9/10\n17.500\n#подзаказ').description,'Пальто\ncond 9/10');
});

test('edited descriptions discard outer empty lines and preserve readable paragraphs',()=>{
  assert.equal(cleanDescription('\n\n  Размер XS–L\n\n\n\nСостояние хорошее\n \n\n\n'),'Размер XS–L\n\nСостояние хорошее');
  assert.equal(cleanDescription(' \n\n '),'');
});

const token = 'test-token';
test('multiple admins require a valid signature and exact ID match',()=>{
  const previousIds=env.TELEGRAM_ADMIN_IDS, previousToken=env.TELEGRAM_BOT_TOKEN;
  env.TELEGRAM_ADMIN_IDS='839767456,7902016873';env.TELEGRAM_BOT_TOKEN=token;
  const date=Math.floor(Date.now()/1000);
  try {
    for (const id of [839767456,7902016873]) assert.equal(requireAdmin({headers:{'x-telegram-init-data':signed(id,date)}}).id,id);
    assert.equal(isAdmin(790201687),false);
    assert.throws(()=>requireAdmin({headers:{'x-telegram-init-data':signed(123456,date)}}),{status:403});
    assert.throws(()=>requireAdmin({headers:{'x-telegram-init-data':signed(7902016873,date).replace('Test','Fake')}}),{status:401});
  } finally { if(previousIds===undefined)delete env.TELEGRAM_ADMIN_IDS;else env.TELEGRAM_ADMIN_IDS=previousIds;if(previousToken===undefined)delete env.TELEGRAM_BOT_TOKEN;else env.TELEGRAM_BOT_TOKEN=previousToken; }
});
function signed(user=839767456,date=1000) {
  const params = new URLSearchParams({auth_date:String(date),user:JSON.stringify({id:user,first_name:'Test'}),query_id:'a'});
  const data = [...params].sort(([a],[b]) => a.localeCompare(b)).map(([k,v])=>`${k}=${v}`).join('\n');
  const secret = createHmac('sha256','WebAppData').update(token).digest();
  params.set('hash',createHmac('sha256',secret).update(data).digest('hex')); return params.toString();
}
test('auth accepts Telegram HMAC and rejects forgery, stale and future data',()=>{
  assert.equal(validateInitData(signed(),token,1001).id,839767456);
  assert.throws(()=>validateInitData(signed().replace('Test','Fake'),token,1001));
  assert.throws(()=>validateInitData(signed(),token,100000));
  assert.throws(()=>validateInitData(signed(839767456,1100),token,1000));
  assert.throws(()=>validateInitData('hash=abc',token,1000));
});
test('parses both owner examples including dotted price and condition',()=>{
  const a = parsePost('Vivienne Westwood Orb\ncond 10/10\n\n17.500\nвсе доп.фото,замеры в комментариях <3\nпо поводу покупки - @meowmyaomiaumjaumiyavmiauwmeo\n#подзаказ');
  assert.equal(a.title,'Vivienne Westwood Orb'); assert.equal(a.price,17500); assert.equal(a.condition,'10/10'); assert.equal(a.status,'preorder'); assert.equal(a.contact_username,'meowmyaomiaumjaumiyavmiauwmeo');
  assert.equal(a.description.includes('по поводу покупки'),false);
  assert.equal(a.description.includes('@meowmyaomiaumjaumiyavmiauwmeo'),false);
  assert.equal(a.description.includes('#подзаказ'),false);
  assert.equal(a.description.includes('все доп.фото,замеры в комментариях <3'),true);
  const b = parsePost('George Gina Lucy candy nurse\ncond 9.5/10\n12,000 ₽\n#наруках');
  assert.equal(b.status,'available'); assert.equal(b.price,12000); assert.equal(b.condition,'9.5/10');
  assert.equal(b.description.includes('#наруках'),false);
  assert.equal(parsePost('Без хештега\n10/10').status,null); assert.equal(parsePost('Без цены\n#подзаказ').price,null);
});
test('album grouping survives photo ordering and single forwards have stable original identity',()=>{
  assert.equal(sourceKey({chat:{id:42},media_group_id:'abc',message_id:3}),sourceKey({chat:{id:42},media_group_id:'abc',message_id:4}));
  assert.equal(sourceKey({chat:{id:42},message_id:5,forward_origin:{type:'channel',chat:{id:-100},message_id:77}}),'channel:-100:77');
});
