import {defineConfig} from 'vite';
export default defineConfig({server:{proxy:{'/api':{target:'https://pttikflyfnurpmzujzhk.supabase.co',changeOrigin:true,rewrite:path=>'/functions/v1/mao-api'+path}}}});
