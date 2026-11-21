import test from 'node:test';
import assert from 'node:assert/strict';
import {validBlobUrl,validBlobPath,normalizeArticle,imageRefs,MAX_UPLOAD,MAX} from '../validation.js';
import {hashPassword,checkPassword,articleId,tokenHash,randomToken} from '../security.js';
const id='1234567890abcdef1234567890abcdef';
const url=`https://abc123def.public.blob.vercel-storage.com/nippon-hakken/${id}.png`;
const STORE='abc123def';
const article=()=>({t:'Um texto do Japão',c:'historia',s:'Resumo',b:`Texto\n[[imagem:${url}|Legenda]]\nOutra linha`,r:'Fonte',cover:url,gallery:[{src:url,caption:'Foto'}]});
test('URL restrita a Blob conhecido e caminhos seguros',()=>{
 assert.equal(validBlobUrl(url,STORE),true);
 assert.equal(validBlobPath('nippon-hakken/'+id+'.png'),true);
 assert.equal(validBlobPath('nippon-hakken/../secret.png'),false);
 for(const value of ['javascript:alert(1)','/media/'+id+'.png',`https://evil.example.com/nippon-hakken/${id}.png`,url+'?download=1',url+'#x',url.replace('https:','http:'),url.replace('abc123def.public','other.public'),url.replace('png','svg')])
   assert.equal(validBlobUrl(value,STORE),false,value);
});
test('URL do Blob aceita o BLOB_STORE_ID real com prefixo store_ e maiúsculas',()=>{
  const image = 'https://xhep1fpupfb0k1zn.public.blob.vercel-storage.com/nippon-hakken/1234567890abcdef1234567890abcdef.jpg';
  const storedId = 'store_XHep1FpupFB0k1zN';
  assert.equal(validBlobUrl(image, storedId), true);
  assert.equal(validBlobUrl(image, 'store_OutraStore99'), false);
  assert.equal(validBlobUrl(image + '?download=1', storedId), false);
  assert.equal(normalizeArticle({...article(), cover:image, gallery:[{src:image,caption:'Foto'}], b:`Texto\n[[imagem:${image}|Legenda]]`}, storedId).cover, image);
});
test('artigos aceitam capa, galeria e marcadores válidos',()=>{
 const a=normalizeArticle(article(),STORE);
 assert.equal(a.c,'historia');assert.equal(imageRefs(a).length,1);
 assert.equal(a.gallery[0].caption,'Foto');
 assert.ok(MAX_UPLOAD>=8_000_000);
});
test('entradas de artigo inválidas são rejeitadas',()=>{
 assert.throws(()=>normalizeArticle({...article(),cover:'javascript:alert(1)'},STORE));
 assert.throws(()=>normalizeArticle({...article(),gallery:[{src:'https://evil.example.com/x',caption:'x'}]},STORE));
 assert.throws(()=>normalizeArticle({...article(),c:'inventada'},STORE));
 assert.throws(()=>normalizeArticle({...article(),b:`[[imagem:${url}|${'a'.repeat(181)}]]`},STORE));
 assert.throws(()=>normalizeArticle({...article(),b:'x'.repeat(MAX.b+1)},STORE));
 assert.throws(()=>normalizeArticle({...article(),gallery:Array.from({length:31},()=>({src:url,caption:''}))},STORE));
});
test('Matérias extensas: aceita textos de até 200 mil caracteres',()=>{
  assert.equal(MAX.b,200000);
  for(const length of [30949,100000,MAX.b]){
    const original='A'.repeat(length);
    const saved=normalizeArticle({...article(),b:original},STORE);
    assert.equal(saved.b.length,length);
  }
  assert.throws(()=>normalizeArticle({...article(),b:'A'.repeat(MAX.b+1)},STORE),/muito grande/);
});
test('senha scrypt com salt, sessão hash e IDs aleatórios',()=>{
 const password='UmaSenhaDeTesteMuitoForte!';
 const hash=hashPassword(password);
 assert.equal(checkPassword(password,hash),true);
 assert.equal(checkPassword('incorreta',hash),false);
 assert.notEqual(hash,hashPassword(password));
 assert.throws(()=>hashPassword('fraca'));
 const token=randomToken();assert.match(token,/^[a-f0-9]{64}$/);
 assert.match(tokenHash(token),/^[a-f0-9]{64}$/);
 assert.match(articleId('História do Japão'),/^historia-do-japao-[a-f0-9]{10}$/);
});

test('Cultura Pop aceita somente quatro subcategorias específicas',()=>{
 const types=['anime-manga','jogos','vtubers','musica'];
 for(const sub of types){
   const a=normalizeArticle({...article(),c:'cultura-pop',sub},STORE);
   assert.equal(a.c,'cultura-pop');
   assert.equal(a.sub,sub);
   assert.equal(a.cover,url);
 }
 for(const sub of ['', 'anime', 'j-pop', 'outros', 12, null]){
   assert.throws(()=>normalizeArticle({...article(),c:'cultura-pop',sub},STORE),/subcategoria/i);
 }
});

test('Matérias antigas continuam válidas e categorias tradicionais não recebem subcategoria',()=>{
 for(const c of ['historia','curiosidades','culinaria','folclore']){
   const a=normalizeArticle({...article(),c},STORE);
   assert.equal(a.c,c);
   assert.equal(a.sub,'');
   assert.throws(()=>normalizeArticle({...article(),c,sub:'jogos'},STORE),/Subcategoria/);
 }
});
