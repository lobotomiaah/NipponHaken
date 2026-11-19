// Funções sem dependências externas: testáveis sem credenciais.
export const MAX = {t:180, s:500, b:30000, r:10000};
export const CATEGORIES = new Set(['curiosidades','culinaria','folclore','historia']);
export const ARTICLE_ID = /^[a-z0-9-]{1,80}$/;
export const MAX_UPLOAD = 8 * 1024 * 1024;
export const IMAGE_TYPES = {'image/png':'png','image/jpeg':'jpg','image/webp':'webp'};
const PATH_RE = /^\/nippon-hakken\/[a-f0-9]{32}\.(?:png|jpg|webp)$/;

export function validBlobUrl(value, storeId = process.env.BLOB_STORE_ID) {
  if (typeof value !== 'string' || value.length > 320) {
    return false;
  }

  if (typeof storeId !== 'string') {
    return false;
  }

  // A variável BLOB_STORE_ID utiliza o prefixo "store_",
  // mas o domínio público do Blob não utiliza esse prefixo.
  const blobId = storeId.replace(/^store_/i, '').toLowerCase();

  if (!/^[a-z0-9-]{4,100}$/.test(blobId)) {
    return false;
  }

  try {
    const u = new URL(value);

    return (
      u.protocol === 'https:' &&
      u.hostname === `${blobId}.public.blob.vercel-storage.com` &&
      u.username === '' &&
      u.password === '' &&
      u.port === '' &&
      u.search === '' &&
      u.hash === '' &&
      PATH_RE.test(u.pathname)
    );
  } catch {
    return false;
  }
}
export function validBlobPath(path){return typeof path==='string'&&PATH_RE.test('/'+path.replace(/^\//,''));}
export function normalizeArticle(x, storeId=process.env.BLOB_STORE_ID){
  if(!x || typeof x!=='object' || Array.isArray(x))throw Error('Artigo inválido.');
  const a={};
  for(const [k,max] of Object.entries(MAX)){
    if(typeof x[k]!=='string'||x[k].length>max)throw Error(`O campo ${k} é inválido ou muito grande.`);
    a[k]=x[k].trim();
  }
  if(!a.t || !a.b)throw Error('Preencha título e texto.');
  if(!CATEGORIES.has(x.c))throw Error('Categoria inválida.');
  a.c=x.c;
  a.cover=x.cover==null?'':x.cover;
  if(typeof a.cover!=='string'||(a.cover&&!validBlobUrl(a.cover,storeId)))throw Error('Capa inválida. Escolha uma imagem enviada ao seu Blob.');
  if(!Array.isArray(x.gallery)||x.gallery.length>30)throw Error('Limite de 30 fotos na galeria.');
  a.gallery=x.gallery.map(g=>{
    if(!g||typeof g!=='object'||Array.isArray(g)||!validBlobUrl(g.src,storeId)||typeof g.caption!=='string'||g.caption.length>180)throw Error('Imagem ou legenda inválida.');
    return {src:g.src,caption:g.caption.trim()};
  });
  const refs=[...a.b.matchAll(/\[\[imagem:([^\]\n]+)\]\]/g)];
  for(const [,v] of refs){
    const idx=v.indexOf('|'),src=idx===-1?v:v.slice(0,idx),caption=idx===-1?'':v.slice(idx+1);
    if(!validBlobUrl(src,storeId)||caption.length>180)throw Error('Marcador de foto inválido. Use Inserir no texto.');
  }
  return a;
}
export function imageRefs(a){
  const refs=[a.cover,...a.gallery.map(g=>g.src)];
  for(const [,v] of a.b.matchAll(/\[\[imagem:([^\]\n]+)\]\]/g))refs.push(v.split('|')[0]);
  return [...new Set(refs.filter(Boolean))];
}
