import test from 'node:test';
import assert from 'node:assert/strict';
import {purchaseLink,openPurchase} from '../src/lib.js';

test('iPhone opens the directed composer with the seller and complete initial message',()=>{
  const oldWindow=globalThis.window;
  const product={id:'ios-product',title:'Винтажный пуховик'};
  let opened;
  globalThis.window={Telegram:{WebApp:{initData:'test',platform:'ios',openTelegramLink:url=>opened=url}}};
  try {
    openPurchase({preventDefault(){}},product,'@manager');
    const url=new URL(opened);
    assert.equal(url.pathname,'/msg');
    assert.equal(url.searchParams.get('to'),'@manager');
    assert.equal(url.searchParams.get('text'),'Привет! Хочу купить «Винтажный пуховик».\nhttps://mao-preloved-boutique.vercel.app/?product=ios-product');
    assert.equal(url.searchParams.has('url'),false);
    assert.equal(purchaseLink(product,'manager','android').startsWith('https://t.me/manager?text='),true);
  } finally {if(oldWindow===undefined)delete globalThis.window;else globalThis.window=oldWindow;}
});

test('purchase preserves the UTF-8 draft for native URL parsing without closing the resolving view',()=>{
  const product={id:'product-123',title:'Сумка & кольцо + «винтаж»'};
  const url=purchaseLink(product,' @seller ');
  const draft=decodeURIComponent(url.split('?text=')[1]);
  assert.equal(draft,'Привет! Хочу купить «Сумка & кольцо + «винтаж»».\nhttps://mao-preloved-boutique.vercel.app/?product=product-123');
  assert.equal(url.includes('+'),false);
  const oldWindow=globalThis.window;
  const calls=[];let prevented=false;
  globalThis.window={Telegram:{WebApp:{initData:'test',openTelegramLink:(...args)=>calls.push(args),close:()=>assert.fail('Must not cancel pending chat resolution')}}};
  try {
    openPurchase({preventDefault:()=>prevented=true},product,'seller');
    assert.deepEqual(calls,[[url]]);assert.equal(prevented,true);
    prevented=false;window.Telegram.WebApp.openTelegramLink=()=>{throw new Error('Unavailable')};
    openPurchase({preventDefault:()=>prevented=true},product,'seller');
    assert.equal(prevented,false);
  } finally {if(oldWindow===undefined)delete globalThis.window;else globalThis.window=oldWindow;}
});
