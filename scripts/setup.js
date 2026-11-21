// Execute uma única vez após criar DATABASE_URL: npm run setup.
import {readFile} from 'node:fs/promises';
import {sql} from '../store.js';
const db=sql();
if(!process.env.DATABASE_URL)throw Error('Configure DATABASE_URL.');
await db`CREATE TABLE IF NOT EXISTS admins (
 username text PRIMARY KEY,
 password_hash text NOT NULL
)`;
await db`CREATE TABLE IF NOT EXISTS sessions (
 token_hash text PRIMARY KEY,
 username text NOT NULL REFERENCES admins(username) ON DELETE CASCADE,
 csrf text NOT NULL,
 expires bigint NOT NULL
)`;
await db`CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions(expires)`;
await db`CREATE TABLE IF NOT EXISTS login_limits (
 key text PRIMARY KEY,
 attempts integer NOT NULL DEFAULT 0,
 expires bigint NOT NULL
)`;
await db`CREATE TABLE IF NOT EXISTS articles (
 id text PRIMARY KEY,
 title text NOT NULL,
 category text NOT NULL,
 published text NOT NULL,
 featured integer NOT NULL DEFAULT 0,
 popularity integer NOT NULL DEFAULT 0,
 summary text NOT NULL,
 body text NOT NULL,
 refs text NOT NULL,
 cover text NOT NULL DEFAULT '',
 gallery jsonb NOT NULL DEFAULT '[]'::jsonb
)`;
// Migração segura: bancos existentes ganham a nova coluna sem apagar artigos ou fotos.
await db`ALTER TABLE articles ADD COLUMN IF NOT EXISTS subcategory text NOT NULL DEFAULT ''`;
const path=new URL('../seed.json',import.meta.url);
const seed=JSON.parse(await readFile(path,'utf8'));
for(const a of seed){
  await db`INSERT INTO articles(id,title,category,published,featured,popularity,summary,body,refs,cover,gallery)
    VALUES (${a.id},${a.t},${a.c},${a.d},${a.f||0},${a.p||0},${a.s},${a.b},${a.r},'', '[]'::jsonb)
    ON CONFLICT(id) DO NOTHING`;
}
console.log(`Banco configurado (incluindo Cultura Pop). ${seed.length} artigos iniciais verificados sem sobrescrever matérias existentes.`);
