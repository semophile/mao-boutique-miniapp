import { createClient } from '@supabase/supabase-js';
import { env } from '../../../server/env.js';
import catalog from '../../../api/catalog.js';
import admin from '../../../api/admin/index.js';
import products from '../../../api/admin/products.js';
import categories from '../../../api/admin/categories.js';
import upload from '../../../api/admin/upload.js';
import webhook from '../../../api/telegram/webhook.js';

// Reuse the exact tested Node handlers. Deno supplies the Supabase keys;
// shop-specific secrets are read with service-role access from a locked table.
const configClient = createClient(env.SUPABASE_URL!,env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
let loadedAt = 0;
let loading: Promise<void> | null = null;
async function loadConfig() {
  if (Date.now()-loadedAt < 60000) return;
  if (loading) return loading;
  loading = (async () => {
    const {data,error} = await configClient.from('mao_config').select('values').eq('id',true).single();
    if (error) throw new Error('Configuration unavailable');
    for (const key of ['TELEGRAM_BOT_TOKEN','TELEGRAM_WEBHOOK_SECRET','TELEGRAM_ADMIN_ID','TELEGRAM_ADMIN_IDS','APP_URL','SHOP_CONTACT_USERNAME']) {
      if (typeof data.values[key] === 'string') env[key] = data.values[key];
    }
    loadedAt = Date.now();
  })();
  try { await loading; } finally { loading = null; }
}

const routes = {'/api/catalog':catalog,'/api/admin':admin,'/api/admin/products':products,'/api/admin/categories':categories,'/api/admin/upload':upload,'/api/telegram/webhook':webhook};
const cors = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type,x-telegram-init-data,x-telegram-bot-api-secret-token','Access-Control-Allow-Methods':'GET,POST,PATCH,DELETE,OPTIONS'};
Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response(null,{status:204,headers:cors});
  const url = new URL(request.url);
  const path = url.pathname.substring(url.pathname.indexOf('/mao-api')+'/mao-api'.length).replace(/\/$/,'');
  const handler = routes[path as keyof typeof routes];
  if (!handler) return new Response(JSON.stringify({error:'Не найдено.'}),{status:404,headers:{...cors,'Content-Type':'application/json'}});
  try {
    await loadConfig();
    if (Number(request.headers.get('content-length')) > 4_100_000) return new Response(JSON.stringify({error:'Файл слишком большой.'}),{status:413,headers:{...cors,'Content-Type':'application/json'}});
    let requestBody = {};
    if (!['GET','HEAD'].includes(request.method)) {
      const raw = await request.text();
      if (raw.length > 4_100_000) return new Response(JSON.stringify({error:'Файл слишком большой.'}),{status:413,headers:{...cors,'Content-Type':'application/json'}});
      try { requestBody = raw ? JSON.parse(raw) : {}; } catch { return new Response(JSON.stringify({error:'Некорректные данные.'}),{status:400,headers:{...cors,'Content-Type':'application/json'}}); }
    }
    let status = 200;
    let result: unknown = {error:'Не удалось выполнить действие.'};
    const headers = new Headers({...cors,'Content-Type':'application/json'});
    const res = {
      status(value: number) {status=value;return this;},
      setHeader(key:string,value:string) {headers.set(key,value);},
      json(value:unknown) {result=value;return this;},
    };
    await handler({method:request.method,headers:Object.fromEntries(request.headers.entries()),query:Object.fromEntries(url.searchParams.entries()),body:requestBody},res);
    return new Response(JSON.stringify(result),{status,headers});
  } catch {
    return new Response(JSON.stringify({error:'Каталог ещё подключается. Попробуйте позже.'}),{status:503,headers:{...cors,'Content-Type':'application/json'}});
  }
});
