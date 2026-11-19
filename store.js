// Postgres (Neon) via HTTP; sem arquivos SQLite no filesystem efêmero da Vercel.
import {neon} from '@neondatabase/serverless';
import {randomToken,tokenHash,SESSION_TTL_MS,articleId} from './security.js';
import {normalizeArticle,ARTICLE_ID} from './validation.js';
let sqlClient;
export function sql(){
  if(!process.env.DATABASE_URL)throw Error('Configure DATABASE_URL nas variáveis de ambiente.');
  return sqlClient ||= neon(process.env.DATABASE_URL);
}
function fromRow(x){return {id:x.id,t:x.title,c:x.category,d:x.published,f:x.featured,p:x.popularity,s:x.summary,b:x.body,r:x.refs,cover:x.cover,gallery:x.gallery};}
export async function getArticles(){return (await sql()`SELECT * FROM articles ORDER BY published DESC, id DESC`).map(fromRow);}
export async function getArticle(id){const rows=await sql()`SELECT * FROM articles WHERE id=${id}`;return rows[0]?fromRow(rows[0]):null;}
export async function createArticle(input){
  const a=normalizeArticle(input),id=articleId(a.t),d=new Date().toISOString().slice(0,10);
  await sql()`INSERT INTO articles (id,title,category,published,featured,popularity,summary,body,refs,cover,gallery)
    VALUES (${id},${a.t},${a.c},${d},0,0,${a.s},${a.b},${a.r},${a.cover},${JSON.stringify(a.gallery)}::jsonb)`;
  return getArticle(id);
}
export async function updateArticle(id,input){
  if(!ARTICLE_ID.test(id))return null;
  const a=normalizeArticle(input);
  const rows=await sql()`UPDATE articles SET title=${a.t},category=${a.c},summary=${a.s},body=${a.b},refs=${a.r},cover=${a.cover},gallery=${JSON.stringify(a.gallery)}::jsonb
    WHERE id=${id} RETURNING *`;
  return rows[0]?fromRow(rows[0]):null;
}
export async function deleteArticle(id){
  if(!ARTICLE_ID.test(id))return false;
  const rows=await sql()`DELETE FROM articles WHERE id=${id} RETURNING id`;
  return !!rows.length;
}
export async function findAdmin(username){const rows=await sql()`SELECT password_hash FROM admins WHERE username=${username}`;return rows[0]||null;}
export async function createSession(username){
  const token=randomToken(),csrf=randomToken(),expires=Date.now()+SESSION_TTL_MS;
  await sql()`INSERT INTO sessions(token_hash,username,csrf,expires) VALUES (${tokenHash(token)},${username},${csrf},${expires})`;
  return {token,csrf,expires,username};
}
export async function findSession(token){
  if(!/^[a-f0-9]{64}$/.test(token||''))return null;
  const rows=await sql()`SELECT username,csrf,expires FROM sessions WHERE token_hash=${tokenHash(token)} AND expires>${Date.now()}`;
  return rows[0]||null;
}
export async function revokeSession(token){
  if(/^[a-f0-9]{64}$/.test(token||''))await sql()`DELETE FROM sessions WHERE token_hash=${tokenHash(token)}`;
}
export async function blocked(ipKey){
  const rows=await sql()`SELECT attempts, expires FROM login_limits WHERE key=${ipKey}`;
  return rows.length>0 && Number(rows[0].attempts)>=5 && Number(rows[0].expires)>Date.now();
}
export async function failLogin(ipKey){
  const now=Date.now(),until=now+15*60*1000;
  await sql()`INSERT INTO login_limits(key,attempts,expires) VALUES(${ipKey},1,${until})
   ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN login_limits.expires>${now} THEN login_limits.attempts+1 ELSE 1 END,
   expires=CASE WHEN login_limits.expires>${now} THEN login_limits.expires ELSE ${until} END`;
}
export async function resetLogin(ipKey){await sql()`DELETE FROM login_limits WHERE key=${ipKey}`;}
