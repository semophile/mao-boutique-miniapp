import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises';
const files = [];
for (const folder of ['api','server','shared']) {
  async function scan(path) {
    for (const entry of await readdir(path,{withFileTypes:true})) {
      const name = `${path}/${entry.name}`;
      if (entry.isDirectory()) await scan(name);
      else if (name.endsWith('.js')) files.push({name,content:await readFile(name,'utf8')});
    }
  }
  await scan(folder);
}
for (const name of ['supabase/functions/mao-api/index.ts','supabase/functions/mao-api/deno.json']) files.push({name,content:await readFile(name,'utf8')});
await mkdir('work',{recursive:true});
await writeFile('work/edge-deploy.json',JSON.stringify({project_id:process.env.SUPABASE_PROJECT_REF || 'pttikflyfnurpmzujzhk',name:'mao-api',entrypoint_path:'supabase/functions/mao-api/index.ts',import_map_path:'supabase/functions/mao-api/deno.json',verify_jwt:false,files},null,2));
console.log('work/edge-deploy.json готов. JWT выключен: admin initData и webhook secret проверяются обработчиками; catalog публичный.');
