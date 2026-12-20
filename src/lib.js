export const tg = () => window.Telegram?.WebApp?.initData ? window.Telegram.WebApp : undefined;
export function haptic(kind='selection') { try { const h=tg()?.HapticFeedback; if(h) kind==='selection'?h.selectionChanged():h.impactOccurred('light'); else if(navigator.vibrate) navigator.vibrate(8); } catch {} }
export async function request(path,options={}) { const r=await fetch(path,{...options,headers:{'Content-Type':'application/json','X-Telegram-Init-Data':tg()?.initData||'',...options.headers}}); const data=await r.json().catch(()=>({})); if(!r.ok) throw new Error(data.error||'Не удалось выполнить запрос. Попробуйте ещё раз.'); return data; }
export const money = value => value==null?'Цена по запросу':new Intl.NumberFormat('ru-RU').format(value)+' ₽';
export function purchaseLink(product,username,platform='') {
  const productUrl=new URL('https://mao-preloved-boutique.vercel.app/');
  productUrl.searchParams.set('product',product.id);
  const message=`Привет! Хочу купить «${product.title}».\n${productUrl.href}`;
  const recipient=username.trim().replace(/^@/,'');
  // iOS's directed message composer creates a chat with initialTextInputState.
  // A plain peer navigation can reopen an existing chat without applying a draft.
  if (platform==='ios') return `https://t.me/msg?to=${encodeURIComponent('@'+recipient)}&text=${encodeURIComponent(message)}`;
  // Encode spaces as %20 for native Telegram URL parsers, rather than form '+'.
  return `https://t.me/${recipient}?text=${encodeURIComponent(message)}`;
}
export function openPurchase(event,product,username) {
  haptic('light');
  const app=tg();
  if (!app?.openTelegramLink) return;
  try {
    app.openTelegramLink(purchaseLink(product,username,app.platform));
    event.preventDefault();
    // Let Telegram complete chat resolution and apply its draft before navigating.
  } catch {
    // Keep the anchor's ordinary HTTPS navigation when the bridge fails.
  }
}
export const demoData={categories:[{id:'bags',name:'Сумки'},{id:'jewelry',name:'Украшения'}],contactUsername:'meowmyaomiaumjaumiyavmiauwmeo',products:[{id:'demo-bag',title:'George Gina Lucy candy nurse',description:'Все дополнительные фото и замеры можно уточнить у продавца.',price:12000,condition:'9.5/10',status:'available',category_id:'bags',images:['/reference-bag.png'],demoCrop:'bag',created_at:'2026-10-05'},{id:'demo-orb',title:'Vivienne Westwood Orb',description:'Все дополнительные фото и замеры можно уточнить у продавца.',price:17500,condition:'10/10',status:'preorder',category_id:'jewelry',images:['/reference-necklace.png'],demoCrop:'necklace',created_at:'2026-10-04'}]};
