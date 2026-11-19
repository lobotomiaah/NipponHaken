// npm run admin — cria/atualiza credenciais sem exibir a senha no terminal.
import { stdin, stdout } from 'node:process';
import { sql } from '../store.js';
import {hashPassword} from '../security.js';

function ask(prompt,{secret=false}={}){
  if(!stdin.isTTY)throw Error('Execute em um terminal interativo.');
  stdout.write(prompt);stdin.setRawMode(true);stdin.resume();
  let answer='';
  return new Promise((resolve,reject)=>{
    const cleanup=()=>{stdin.off('data',onData);stdin.setRawMode(false);stdin.pause();stdout.write('\n');};
    const onData=(chunk)=>{
      for(const char of chunk.toString('utf8')){
        if(char==='\u0003'){cleanup();reject(Error('Operação cancelada.'));return;}
        if(char==='\r'||char==='\n'){cleanup();resolve(answer);return;}
        if(char==='\u007f'||char==='\b'){
          if(answer.length){answer=answer.slice(0,-1);if(!secret)stdout.write('\b \b');}
          continue;
        }
        if(!/[\x00-\x1f]/.test(char)&&answer.length<256){answer+=char;if(!secret)stdout.write(char);}
      }
    };
    stdin.on('data',onData);
  });
}
try{
  const username=(await ask('Usuário administrador (3-32 caracteres, letras/números/._-): ')).trim();
  if(!/^[a-zA-Z0-9._-]{3,32}$/.test(username))throw Error('Usuário inválido.');
  const password=await ask('Senha (mínimo 12 caracteres): ',{secret:true});
  const confirmation=await ask('Repita a senha: ',{secret:true});
  if(password!==confirmation)throw Error('As senhas não conferem.');
  if(password.length<12||password.length>128)throw Error('Use uma senha com 12 a 128 caracteres.');
  const hash=hashPassword(password);
  await sql()`INSERT INTO admins(username,password_hash) VALUES (${username},${hash}) ON CONFLICT(username) DO UPDATE SET password_hash=excluded.password_hash`;
  await sql()`DELETE FROM sessions WHERE username=${username}`;
  console.log(`Conta ${username} configurada. As sessões anteriores foram encerradas.`);
}catch(err){console.error(err.message);process.exitCode=1;}

