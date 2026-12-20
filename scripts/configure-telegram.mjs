const {TELEGRAM_BOT_TOKEN, APP_URL, TELEGRAM_WEBHOOK_SECRET} = process.env;
if (!TELEGRAM_BOT_TOKEN || !APP_URL || !TELEGRAM_WEBHOOK_SECRET) throw new Error('Set TELEGRAM_BOT_TOKEN, APP_URL, TELEGRAM_WEBHOOK_SECRET first. Generate a secret with node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');
if (!/^https:\/\//.test(APP_URL)) throw new Error('APP_URL must use HTTPS');
for (const [method,payload] of [
  ['setWebhook',{url:`${APP_URL.replace(/\/$/,'')}/api/telegram/webhook`,secret_token:TELEGRAM_WEBHOOK_SECRET,allowed_updates:['message','edited_message'],drop_pending_updates:false,max_connections:4}],
  ['setChatMenuButton',{menu_button:{type:'web_app',text:'Открыть бутик',web_app:{url:APP_URL}}}],
  ['setMyCommands',{commands:[{command:'start',description:'Открыть бутик / добавить пост'}]}],
]) {
  const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/${method}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const result = await response.json();
  if (!result.ok) throw new Error(`${method} failed: ${result.error_code}`);
  console.log(`${method}: OK`);
}
