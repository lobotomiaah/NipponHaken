// Express exportado para a Vercel Function; sem .listen() em produção.
import express from 'express';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {head} from '@vercel/blob';
import {handleUpload} from '@vercel/blob/client';
import {
  getArticles,createArticle,updateArticle,deleteArticle,findAdmin,
  createSession,findSession,revokeSession,blocked,failLogin,resetLogin
} from './store.js';
import {checkPassword} from './security.js';
import {MAX_UPLOAD,IMAGE_TYPES,validBlobPath,validBlobUrl,normalizeArticle,imageRefs} from './validation.js';

const app=express();
app.disable('x-powered-by');
app.set('trust proxy',false);
const isProduction=process.env.NODE_ENV==='production';
const cookieName=isProduction?'__Host-nh_session':'nh_session';
const origin=process.env.PUBLIC_ORIGIN || (isProduction?'':'http://localhost:3000');
// JSON de artigos pode chegar a 200 mil caracteres. Outras rotas
// (login, sessão e autorização de upload) conservam limite pequeno.
const normalJson=express.json({limit:'64kb',type:'application/json'});
const articleJson=express.json({limit:'2mb',type:'application/json'});
const noCache=(req,res,next)=>{res.set('Cache-Control','no-store');next();};
class HttpError extends Error{constructor(code,msg){super(msg);this.status=code;}}
function cookie(req){
  const part=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='));
  return part?part.slice(cookieName.length+1):'';
}
function setCookie(res,value,age){
  res.setHeader('Set-Cookie',`${cookieName}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${isProduction?'; Secure':''}`);
}
function requireOrigin(req){
  // PUBLIC_ORIGIN: a origem real do domínio do blog, sem / final.
  if(!origin)throw new HttpError(503,'Configure PUBLIC_ORIGIN no ambiente de produção.');
  if(req.get('origin')!==origin)throw new HttpError(403,'Origem não autorizada. Confira PUBLIC_ORIGIN.');
}
async function requireAuth(req){
  const session=await findSession(cookie(req));
  if(!session)throw new HttpError(401,'Entre com usuário e senha.');
  return session;
}
function requireWrite(req,session){
  requireOrigin(req);
  if(typeof req.get('x-csrf-token')!=='string'||req.get('x-csrf-token')!==session.csrf)
    throw new HttpError(403,'Token de segurança inválido. Atualize a página.');
}
function asyncRoute(f){return (req,res,next)=>Promise.resolve(f(req,res,next)).catch(next);}
function validateForm(form){
  if(!form||typeof form!=='object'||Array.isArray(form))throw new HttpError(400,'Dados inválidos.');
  try{return normalizeArticle(form);}catch(err){throw new HttpError(400,err.message);}
}
async function verifyImages(article){
  const images=imageRefs(article);
  // Quando a Vercel Blob confirma o objeto, não confiamos apenas na URL fornecida pelo navegador.
  await Promise.all(images.map(async url=>{
    if(!validBlobUrl(url))throw new HttpError(400,'Imagem não pertence ao armazenamento do blog.');
    const ext=new URL(url).pathname.split('.').at(-1);
    const mime=ext==='jpg'?'image/jpeg':`image/${ext}`;
    let blob;
    try{blob=await head(url);}catch{throw new HttpError(400,'Uma das imagens não foi encontrada no Blob.');}
    if(!blob||blob.url!==url||blob.contentType!==mime||blob.size>MAX_UPLOAD||blob.size<30)
      throw new HttpError(400,'Uma das imagens é inválida.');
  }));
}
app.use((req,res,next)=>{
  res.set({
    'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
    'Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=()'
  });
  next();
});
app.use('/api',noCache);
app.use('/api',(req,res,next)=>{
  const isArticleWrite=(req.method==='POST'&&req.path==='/articles') ||
    (req.method==='PUT'&&/^\/articles\/[a-z0-9-]{1,80}$/.test(req.path));
  return (isArticleWrite?articleJson:normalJson)(req,res,next);
});
app.get('/api/articles',asyncRoute(async(req,res)=>res.json({articles:await getArticles()})));
app.get('/api/session',asyncRoute(async(req,res)=>{
  const session=await findSession(cookie(req));
  res.json(session?{authenticated:true,username:session.username,csrf:session.csrf}:{authenticated:false});
}));
app.post('/api/login',asyncRoute(async(req,res)=>{
  requireOrigin(req);
  const username=typeof req.body?.username==='string'?req.body.username:'';
  const password=typeof req.body?.password==='string'?req.body.password:'';
  const remote=String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].slice(0,128);
  const key=createHash('sha256').update(`${remote}\0${username.toLowerCase()}`).digest('hex');
  if(await blocked(key))throw new HttpError(429,'Muitas tentativas. Aguarde 15 minutos.');
  const validName=/^[a-zA-Z0-9._-]{3,32}$/.test(username);
  const admin=validName?await findAdmin(username):null;
  // Hash sentinela evita revelar por tempo se um usuário existe.
  const dummy='scrypt$32768$1b8f4f85cb1ff5a0ae2f3019c48a192c$'+('a'.repeat(128));
  const ok=checkPassword(password,admin?.password_hash||dummy);
  if(!ok){await failLogin(key);throw new HttpError(401,'Usuário ou senha inválidos.');}
  await resetLogin(key);
  await revokeSession(cookie(req));
  const session=await createSession(username);
  setCookie(res,session.token,8*3600);
  res.json({authenticated:true,username,csrf:session.csrf});
}));
app.post('/api/logout',asyncRoute(async(req,res)=>{
  const session=await requireAuth(req);requireWrite(req,session);
  await revokeSession(cookie(req));setCookie(res,'',0);res.json({ok:true});
}));
app.post('/api/articles',asyncRoute(async(req,res)=>{
  const sess=await requireAuth(req);requireWrite(req,sess);
  const a=validateForm(req.body);await verifyImages(a);
  res.status(201).json({article:await createArticle(a)});
}));
app.put('/api/articles/:id',asyncRoute(async(req,res)=>{
  const sess=await requireAuth(req);requireWrite(req,sess);
  const a=validateForm(req.body);await verifyImages(a);
  const article=await updateArticle(req.params.id,a);
  if(!article)throw new HttpError(404,'Artigo não encontrado.');
  res.json({article});
}));
app.delete('/api/articles/:id',asyncRoute(async(req,res)=>{
  const sess=await requireAuth(req);requireWrite(req,sess);
  if(!await deleteArticle(req.params.id))throw new HttpError(404,'Artigo não encontrado.');
  res.json({ok:true});
}));
app.post('/api/uploads/handle',asyncRoute(async(req,res)=>{
  // O SDK verifica o callback do Blob. A geração do token exige login + CSRF.
  const data=await handleUpload({
    body:req.body,request:req,
    onBeforeGenerateToken:async(pathname,clientPayload)=>{
      const session=await requireAuth(req);
      requireOrigin(req);
      let payload={};try{payload=JSON.parse(clientPayload||'{}');}catch{}
      if(payload.csrf!==session.csrf)throw new HttpError(403,'Token de envio inválido.');
      if(!validBlobPath(pathname)||pathname.length>100)throw new HttpError(400,'Nome de imagem inválido.');
      const ext=pathname.split('.').at(-1);
      const type=ext==='jpg'?'image/jpeg':`image/${ext}`;
      if(!Object.hasOwn(IMAGE_TYPES,type))throw new HttpError(415,'Tipo de imagem inválido.');
      return {
        allowedContentTypes:[type], maximumSizeInBytes:MAX_UPLOAD, addRandomSuffix:false,
        tokenPayload:JSON.stringify({user:session.username})
      };
    },
    onUploadCompleted:async()=>{
      // O conteúdo é verificado via head() ao salvar o artigo.
      // O callback também é originado por Vercel Blob, não pelo editor.
    }
  });
  res.json(data);
}));
app.use('/api',(req,res)=>res.status(404).json({error:'Rota não encontrada.'}));
// Funciona localmente; na Vercel, os arquivos de public/ são servidos pelo CDN.
app.use(express.static(join(dirname(fileURLToPath(import.meta.url)),'public'),{index:'index.html',dotfiles:'deny'}));
app.use((error,req,res,next)=>{
  if(res.headersSent)return next(error);
  const status=error instanceof HttpError?error.status:(error?.type==='entity.too.large'?413:(error?.type==='entity.parse.failed'?400:500));
  if(status>=500)console.error('Falha no servidor:',error);
  res.status(status).json({error:status===500?'Erro interno do servidor.':(error instanceof HttpError?error.message:'Corpo da requisição inválido ou muito grande.')});
});

export default app;
// Somente em execução local: a Vercel importa o app automaticamente.
if(!process.env.VERCEL){
  const port=Number(process.env.PORT||3000);
  app.listen(port,'127.0.0.1',()=>console.log(`Nippon Hakken em http://localhost:${port}`));
}
