import {randomBytes,scryptSync,timingSafeEqual,createHash,randomUUID} from 'node:crypto';
export const tokenHash = token =>createHash('sha256').update(token).digest('hex');
export const randomToken = ()=>randomBytes(32).toString('hex');
export function hashPassword(password){
  if(typeof password!=='string'||password.length<12||password.length>128)throw Error('A senha precisa ter de 12 a 128 caracteres.');
  const salt=randomBytes(16),hash=scryptSync(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024});
  return `scrypt$32768$${salt.toString('hex')}$${hash.toString('hex')}`;
}
export function checkPassword(password,stored){
  try{
    const [kind,n,salt,hash]=String(stored).split('$');
    if(kind!=='scrypt'||n!=='32768'||!/^[a-f0-9]{32}$/.test(salt)||!/^[a-f0-9]{128}$/.test(hash)||typeof password!=='string'||password.length>128)return false;
    return timingSafeEqual(scryptSync(password,Buffer.from(salt,'hex'),64,{N:32768,r:8,p:1,maxmem:64*1024*1024}),Buffer.from(hash,'hex'));
  }catch{return false;}
}
export const SESSION_TTL_MS=8*60*60*1000;
export function articleId(title){
  const slug=title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,45)||'artigo';
  return `${slug}-${randomUUID().replace(/-/g,'').slice(0,10)}`;
}
