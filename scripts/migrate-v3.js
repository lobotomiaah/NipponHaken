// Migração opcional: importa articles e imagens de uma pasta local Nippon Hakken v3.
// Uso: npm run migrate:v3 -- "C:\\caminho\\nippon_hakken_v3"
import {DatabaseSync} from 'node:sqlite';
import {readFile,stat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
import {put} from '@vercel/blob';
import {sql} from '../store.js';
import {normalizeArticle,validBlobUrl,MAX_UPLOAD,ARTICLE_ID} from '../validation.js';

const dir=process.argv[2];
if(!dir)throw Error('Informe a pasta da versão v3: npm run migrate:v3 -- "CAMINHO_DA_PASTA"');
if(!process.env.BLOB_STORE_ID||!process.env.BLOB_READ_WRITE_TOKEN||!process.env.DATABASE_URL)throw Error('Preencha as credenciais em .env.local.');
const folder=resolve(dir);
const db=new DatabaseSync(join(folder,'data','nippon.sqlite'),{readOnly:true});
let rows;
try{rows=db.prepare('SELECT * FROM articles ORDER BY published, id').all();}
finally{db.close();}
const oldRe=/^\/media\/[0-9a-f]{32}\.(?:jpg|png|webp)$/;
const mapping=new Map();
async function migrateImage(path){
 if(typeof path!=='string'||!oldRe.test(path))return '';
 if(mapping.has(path))return mapping.get(path);
 const file=join(folder,'uploads',path.slice('/media/'.length));
 try{
  const info=await stat(file);
  if(info.size<30||info.size>MAX_UPLOAD)throw Error('tamanho inválido');
  const ext=path.split('.').at(-1),contentType=ext==='jpg'?'image/jpeg':`image/${ext}`;
  const buffer=await readFile(file);
  const name=randomBytes(16).toString('hex')+'.'+ext;
  const blob=await put(`nippon-hakken/${name}`,buffer,{access:'public',addRandomSuffix:false,contentType});
  if(!validBlobUrl(blob.url))throw Error('URL retornada pelo armazenamento é inesperada');
  mapping.set(path,blob.url);
  return blob.url;
 }catch(err){console.warn(`Imagem ${path} ignorada: ${err.message}`);mapping.set(path,'');return '';}
}
let imported=0,errors=0;
for(const row of rows){
 try{
  if(!ARTICLE_ID.test(row.id))throw Error('ID inválido');
  const sourceGallery=JSON.parse(row.gallery||'[]');
  const cover=await migrateImage(row.cover);
  const gallery=[];
  for(const g of sourceGallery){
   const src=await migrateImage(g.src);
   if(src)gallery.push({src,caption:String(g.caption||'').slice(0,180)});
  }
  let body=String(row.body||'');
  const matches=[...body.matchAll(/\[\[imagem:(\/media\/[a-f0-9]{32}\.(?:jpg|png|webp))(?:\|([^\]\n]{0,180}))?\]\]/g)];
  for(const m of matches){
   const src=await migrateImage(m[1]);
   body=body.replace(m[0],src?`[[imagem:${src}|${m[2]||''}]]`:'');
  }
  const a=normalizeArticle({t:row.title,c:row.category,s:row.summary,b:body,r:row.refs,cover,gallery});
  const date=/^\d{4}-\d\d-\d\d$/.test(row.published)?row.published:new Date().toISOString().slice(0,10);
  const p=Number.isInteger(row.popularity)?row.popularity:0,f=row.featured?1:0;
  await sql()`INSERT INTO articles(id,title,category,published,featured,popularity,summary,body,refs,cover,gallery)
   VALUES (${row.id},${a.t},${a.c},${date},${f},${p},${a.s},${a.b},${a.r},${a.cover},${JSON.stringify(a.gallery)}::jsonb)
   ON CONFLICT(id) DO UPDATE SET title=EXCLUDED.title,category=EXCLUDED.category,published=EXCLUDED.published,
    featured=EXCLUDED.featured,popularity=EXCLUDED.popularity,summary=EXCLUDED.summary,body=EXCLUDED.body,
    refs=EXCLUDED.refs,cover=EXCLUDED.cover,gallery=EXCLUDED.gallery`;
  imported++;
 }catch(err){console.error(`Erro ao importar ${row.id}: ${err.message}`);errors++;}
}
console.log(`Migração concluída: ${imported} matérias importadas, ${errors} falharam, ${[...mapping.values()].filter(Boolean).length} fotos copiadas.`);
console.log('Confira as matérias no site antes de apagar a pasta local original.');
