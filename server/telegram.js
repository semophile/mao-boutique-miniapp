import { env } from './env.js';
import { Buffer } from 'node:buffer';
export async function telegram(method, data) {
  const token = env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error('Telegram is not configured');
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(20000)});
  const result = await response.json();
  if (!result.ok) throw new Error('Telegram request failed');
  return result.result;
}
export async function telegramPhoto(fileId) {
  const info = await telegram('getFile',{file_id:fileId});
  const response = await fetch(`https://api.telegram.org/file/bot${env.TELEGRAM_BOT_TOKEN}/${info.file_path}`,{signal:AbortSignal.timeout(20000)});
  if (!response.ok || Number(response.headers.get('content-length')) > 10485760) throw new Error('Photo download failed');
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > 10485760) throw new Error('Photo too large');
  return bytes;
}
