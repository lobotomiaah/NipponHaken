import {upload} from '@vercel/blob/client';
const CATS={curiosidades:{n:"Curiosidades",k:"文",c:["#b3202a","#6e1219"],d:"Costumes, etiqueta, festivais e peculiaridades do cotidiano."},culinaria:{n:"Culinária",k:"食",c:["#a0702b","#5a3d14"],d:"Receitas, ingredientes, chás e a cultura à mesa."},folclore:{n:"Folclore",k:"妖",c:["#3d3f6b","#1c1d38"],d:"Yokais, lendas, espíritos e contos populares."},historia:{n:"História",k:"史",c:["#7a2e2e","#3a1515"],d:"De Jomon ao Japão contemporâneo."},"cultura-pop":{n:"Cultura Pop",k:"楽",c:["#85415f","#40233f"],d:"Animes, mangás, jogos, VTubers e música japonesa."}};
const POP_SUBCATS={"anime-manga":{n:"Anime e Mangá",d:"Animes, mangás, estúdios e a indústria da animação japonesa."},jogos:{n:"Jogos",d:"Videogames, consoles e desenvolvedoras japonesas."},vtubers:{n:"VTubers",d:"Criadores virtuais e a cultura das transmissões digitais."},musica:{n:"Música",d:"J-pop, J-rock, Vocaloid e outras expressões musicais."}};
// Nippon Hakken 3 — UI pública + editor. Nenhuma senha ou permissão fica aqui.
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const validMedia=s=>{
  if(typeof s!=='string'||s.length>320)return false;
  try{const u=new URL(s);return u.protocol==='https:' && /^[a-z0-9-]+\.public\.blob\.vercel-storage\.com$/.test(u.hostname)&&/^\/nippon-hakken\/[a-f0-9]{32}\.(?:jpg|png|webp)$/.test(u.pathname)&&!u.search&&!u.hash;}catch{return false;}
};
const fmt=d=>new Date(d+'T12:00').toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'});
const rt=a=>Math.max(1,Math.round(a.b.split(/\s+/).length/200));
let A=[],auth={authenticated:false},qs='',pg=1,admEdit=null;
let editorCover='',editorGallery=[],uploading=0;
const MAX={t:180,s:500,b:200000,r:10000};
async function api(path,{method='GET',data,blob}={}){
  const headers={};
  if(method!=='GET'&&auth.csrf)headers['X-CSRF-Token']=auth.csrf;
  if(data!==undefined)headers['Content-Type']='application/json';
  if(blob)headers['Content-Type']=blob.type;
  const response=await fetch(path,{method,headers,credentials:'same-origin',body:blob||(data===undefined?undefined:JSON.stringify(data))});
  const result=await response.json().catch(()=>({}));
  if(!response.ok){if(response.status===401){auth={authenticated:false};}throw Error(result.error||`Erro HTTP ${response.status}`);}
  return result;
}
async function refresh(){
 const [articles,session]=await Promise.all([api('/api/articles'),api('/api/session')]);
 A=articles.articles;auth=session;
}
function errorMessage(message){const el=$('#editor-status')||$('#login-status');if(el){el.textContent=message;el.hidden=false;}else alert(message);}
function art(a,w){
  if(validMedia(a.cover))return `<img class="article-cover" src="${esc(a.cover)}" alt="Capa: ${esc(a.t)}" loading="lazy">`;
  const C=CATS[a.c],id='g'+a.id.replace(/\W/g,'')+(w||'');
  return `<svg viewBox="0 0 400 220" role="img" aria-label="Ilustração: ${esc(C.n)}"><defs>
  <linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.c[0]}"><stop offset="1" stop-color="${C.c[1]}"></linearGradient></defs>
  <rect width="400" height="220" fill="url(#${id})"/><circle cx="310" cy="80" r="46" fill="#fff" opacity=".14"/>
  <rect x="10" y="10" width="380" height="200" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>
  <rect x="16" y="16" width="368" height="188" fill="none" stroke="#fff" stroke-opacity=".3"/>
  <text x="30" y="150" font-size="120" fill="#fff" fill-opacity=".92" font-family="Shippori Mincho,serif" font-weight="700">${C.k}</text></svg>`;
}
    const subtype=a=>a.c==='cultura-pop'&&POP_SUBCATS[a.sub]?` <span class="subtag">· ${POP_SUBCATS[a.sub].n}</span>`:'';
    const card=(a)=>`<a class="card" href="#a-${a.id}">${art(a)}<div class="b">
    <div class="meta">
      <span class="tag">${CATS[a.c]?.n||""}</span>${subtype(a)} &nbsp;${fmt(a.d)} &nbsp;${rt(a)} min de leitura</div>
      <h3>${esc(a.t)}</h3>
      <div class="meta">${esc(a.s)}</div>
    </div>
  </a>`;
  const sorted=()=>[...A].sort((x,y)=>y.d.localeCompare(x.d));
  const PS=6;
  function paginate(list,base){const tot=Math.ceil(list.length/PS)||1;pg=Math.min(pg,tot);
  const sl=list.slice((pg-1)*PS,pg*PS);
  return `<div class="g g3">${sl.map(card).join("")||"<p>Nenhum artigo encontrado. Tente outra palavra ou escolha uma categoria.</p>"}</div>`+(tot>1?`<div class="pg">${Array.from({length:tot},(_,i)=>`<button data-pg="${i+1}" class="${i+1==pg?"on":""}" aria-label="Página ${i+1}">${i+1}</button>`).join("")}</div>`:"")}
  function chips(cur){return `<div class="chips">
  <a class="chip ${cur==="todas"?"on":""}" href="#busca">Todas</a>${Object.entries(CATS).map(([k,v])=>`<a class="chip ${cur===k?"on":""}" href="#cat-${k}">${v.n}</a>`).join("")}</div>`}
  function popChips(cur){return `<div class="pop-filters"><p class="meta pop-filters-title">Explore a Cultura Pop:</p><div class="chips subchips" aria-label="Subcategorias de Cultura Pop">
    <a class="chip ${!cur?"on":""}" href="#cat-cultura-pop">Todas</a>
    ${Object.entries(POP_SUBCATS).map(([k,v])=>`<a class="chip ${cur===k?"on":""}" href="#pop-${k}">${v.n}</a>`).join("")}</div></div>`;}
  const hero=`<div class="hero">
  <svg viewBox="0 0 1200 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <circle cx="880" cy="230" r="140" fill="#b3202a"/>
    <path d="M0 520V400l180-70 140 60 160-110 180 120 200-90 190 80 150-50v280z" fill="currentColor" opacity=".08"/>
    <g fill="none" stroke="currentColor" stroke-opacity=".16" stroke-width="2">${[0,1,2,3].map(i=>`<path d="M-30 ${440+i*20} q40 -50 80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0"/>`).join("")}</g>
    <text x="1010" y="120" font-size="110" fill="currentColor" opacity=".55" font-family="Shippori Mincho,serif" font-weight="700" style="writing-mode:vertical-rl">日本</text>
  </svg>
  <div class="in">
    <h1>Descubra o Japão além do cartão-postal</h1>
    <p>Curiosidades, culinária, folclore, história e cultura pop, com contexto e fontes para quem está começando e para quem já ama o país.</p>
    <a class="btn" href="#cat-curiosidades">Explorar artigos</a>
    <a class="btn o" href="#busca">Ver todos</a>
  </div>
</div>`;
// Monta a página inicial.
function home(){const s=sorted(),pop=[...A].sort((x,y)=>(y.p||0)-(x.p||0)).slice(0,4);
return hero+`<section class="intro">
<div class="w">
  <h2 class="serif" style="font-size:1.7rem;margin-bottom:12px">Um espaço para conhecer o Japão com calma</h2>
  <p>O Nippon Hakken (日本発見, “descoberta do Japão”) reúne textos acessíveis e cuidadosos sobre cultura japonesa. Cada artigo cita as fontes, evita generalizações sobre a sociedade japonesa e busca explicar o contexto histórico por trás de cada tema.</p>
</div>
</section>
<section>
  <div class="w">
    <div class="sh">
      <h2>Em destaque</h2>
    </div>
    <div class="g g3">${A.filter(a=>a.f).slice(0,3).map(card).join("")}</div>
  </div>
</section>
<section style="padding-top:0">
  <div class="w">
    <div class="sh">
      <h2>Explore por categoria</h2>
    </div>
    <div class="g g4">${Object.entries(CATS).map(([k,v])=>`<a class="card cat" href="#cat-${k}">
      <div class="k">${v.k}</div>
      <h3>${v.n}</h3>
      <div class="meta">${v.d}</div>
    </a>`).join("")}</div>
  </div>
</section>
<section style="padding-top:0">
  <div class="w two">
    <div>
      <div class="sh">
        <h2>Últimas publicações</h2>
        <a href="#busca">Ver todas</a>
      </div>${s.slice(0,4).map(a=>`<a class="row" href="#a-${a.id}">
      <span>${art(a,"r")}</span>
      <div>
        <div class="meta">
          <span class="tag">${CATS[a.c]?.n}</span>${subtype(a)} &nbsp;${fmt(a.d)}</div>
          <h3 style="font-size:1.1rem">${esc(a.t)}</h3>
        </div>
      </a>`).join("")}</div>
      <aside>
        <div class="sh">
          <h2>Mais lidos</h2>
        </div>
        <ol class="pop">${pop.map(a=>`<li>
          <a class="serif" href="#a-${a.id}">${esc(a.t)}</a>
          <div class="meta">${rt(a)} min de leitura</div>
        </li>`).join("")}</ol>
      </aside>
    </div>
  </section>
  <section style="padding-top:0">
    <div class="w">${nl()}</div>
  </section>`}
  function nl(){return `<div class="nl">
  <div>
    <h2>Receba novos artigos por e-mail</h2>
    <p style="margin:6px 0 0">Um resumo curto, sem spam.</p>
  </div>
  <form id="nf">
    <input type="email" required placeholder="seu@email.com" aria-label="E-mail">
    <button>Assinar</button>
  </form>
</div>`}
function list(title,description,l,cur,selectedSub=''){return `<section>
<div class="w">
  <h1 style="font-size:2.2rem">${title}</h1>
  <p class="meta" style="margin:6px 0 20px">${description}</p>${chips(cur)}${cur==='cultura-pop'?popChips(selectedSub):''}${paginate(l)}${nl()}</div>
</section>`}
function photoFigure(src,caption=''){
  return `<figure class="inline-photo"><img src="${esc(src)}" alt="${esc(caption||'Fotografia da matéria')}" loading="lazy">${caption?`<figcaption>${esc(caption)}</figcaption>`:''}</figure>`;
}
function post(a){
  const C=CATS[a.c];
  let content='';
  for(const line of a.b.split('\n')){
    const trimmed=line.trim();if(!trimmed)continue;
    if(trimmed.startsWith('## ')){content+=`<h2>${esc(trimmed.slice(3))}</h2>`;continue;}
    const inline=/^\[\[imagem:(https:\/\/[^|\]\n]+)(?:\|([^\]\n]{0,180}))?\]\]$/.exec(trimmed);
    if(inline&&validMedia(inline[1])){content+=photoFigure(inline[1],inline[2]||'');continue;}
    content+=`<p>${esc(trimmed)}</p>`;
  }
  const related=A.filter(x=>x.id!==a.id).sort((x,y)=>Number(y.c===a.c)-Number(x.c===a.c)).slice(0,3);
  const gallery=(a.gallery||[]).filter(g=>validMedia(g.src));
  return `<article class="post"><a class="tag" href="#cat-${esc(a.c)}">${C.n}</a>
  ${a.c==='cultura-pop'&&POP_SUBCATS[a.sub]?`<a class="post-subcategory" href="#pop-${a.sub}">${POP_SUBCATS[a.sub].n}</a>`:''}
  <h1>${esc(a.t)}</h1><div class="meta">${fmt(a.d)} &nbsp; ${rt(a)} min de leitura</div>
  <figure>${art(a,'hero')}</figure>${content}
  ${gallery.length?`<section class="post-gallery"><h2>Galeria de imagens</h2><div class="gallery-grid">${gallery.map(g=>photoFigure(g.src,g.caption)).join('')}</div></section>`:''}
  <div class="refs"><h2 class="serif">Referências e fontes</h2><ul>${a.r.split('\n').filter(Boolean).map(r=>`<li>${esc(r)}</li>`).join('')}</ul></div></article>
  <section><div class="w"><div class="sh"><h2>Artigos relacionados</h2></div><div class="g g3">${related.map(card).join('')}</div></div></section>`;
}
function login(){return `<section class="ad"><div class="w login-box"><h1>Área administrativa</h1>
<p class="meta">Entre com o usuário e a senha configurados no servidor.</p>
<form id="login-form" autocomplete="on"><label for="username">Usuário</label><input id="username" name="username" autocomplete="username" required maxlength="32">
<label for="password">Senha</label><input id="password" name="password" type="password" autocomplete="current-password" required>
<button class="btn login-submit" type="submit">Entrar</button><p id="login-status" role="alert" class="form-status" hidden></p></form></div></section>`;}
function coverPreview(){return editorCover?`<img src="${esc(editorCover)}" alt="Prévia da capa">`:'<span>Sem capa: será exibida a ilustração da categoria.</span>';}
function galleryPreview(){
  if(!editorGallery.length)return '<p class="meta">Nenhuma imagem na galeria. Você pode selecionar várias de uma vez.</p>';
  return editorGallery.map((g,i)=>`<div class="gallery-edit-item">
    <img src="${esc(g.src)}" alt="Imagem ${i+1}">
    <label for="caption-${i}">Legenda</label><input id="caption-${i}" data-caption="${i}" value="${esc(g.caption)}" maxlength="180" placeholder="Legenda opcional">
    <div class="gallery-actions"><button type="button" data-insert="${i}">Inserir no texto</button><button type="button" data-up="${i}" ${i===0?'disabled':''}>↑</button><button type="button" data-down="${i}" ${i===editorGallery.length-1?'disabled':''}>↓</button><button type="button" data-remove="${i}">Remover</button></div>
  </div>`).join('');
}
function admin(){
  const e=admEdit?A.find(x=>x.id===admEdit):null;
  return `<section class="ad"><div class="w" style="max-width:880px"><div class="admin-head"><div><h1>Painel editorial</h1><p class="meta">Conectado como <strong>${esc(auth.username)}</strong> · Conteúdo salvo no servidor.</p></div><button type="button" id="logout" class="btn o">Sair</button></div>
  <label for="at">Título</label><input id="at" maxlength="180" value="${e?esc(e.t):''}">
  <label for="ac">Categoria</label><select id="ac">${Object.entries(CATS).map(([k,v])=>`<option value="${k}" ${e&&e.c===k?'selected':''}>${v.n}</option>`).join('')}</select>
  <div id="subcat-wrapper" ${e?.c==='cultura-pop'?'':'hidden'}><label for="asub">Subcategoria de Cultura Pop</label><select id="asub"><option value="">Selecione a subcategoria</option>${Object.entries(POP_SUBCATS).map(([k,v])=>`<option value="${k}" ${e?.sub===k?'selected':''}>${v.n}</option>`).join('')}</select><p class="meta">Escolha onde a matéria aparecerá dentro de Cultura Pop.</p></div>
  <label for="as">Resumo</label><input id="as" maxlength="500" value="${e?esc(e.s):''}">
  <label for="ab">Texto</label><p class="meta">Use <code>## Subtítulo</code> para criar subtítulos. Para imagens entre parágrafos, use o botão <strong>Inserir no texto</strong> em uma foto da galeria.</p>
  <textarea id="ab" maxlength="${MAX.b}" aria-describedby="body-counter">${e?esc(e.b):''}</textarea>
  <p class="meta editor-char-counter" id="body-counter" aria-live="off"></p>
  <label for="cover-file">Imagem de capa (JPG, PNG ou WebP)</label><input id="cover-file" type="file" accept="image/jpeg,image/png,image/webp"><p class="meta">Até 8 MB por foto. A imagem é enviada ao servidor e pode ser acessada por visitantes.</p>
  <div class="image-preview" id="cover-preview">${coverPreview()}</div><button class="btn o" id="cover-remove" type="button">Remover capa</button>
  <label for="gallery-files">Galeria de imagens</label><input id="gallery-files" type="file" accept="image/jpeg,image/png,image/webp" multiple>
  <p class="meta">Escolha várias fotos. Você pode organizar a ordem, adicionar legendas e inserir cada foto no meio do texto.</p>
  <div class="gallery-editor" id="gallery-preview">${galleryPreview()}</div>
  <label for="ar">Referências (uma por linha)</label><textarea id="ar" style="min-height:90px" maxlength="10000">${e?esc(e.r):''}</textarea>
  <p id="editor-status" role="status" class="form-status" hidden></p>
  <div class="editor-actions"><button class="btn" id="asv" type="button">${e?'Salvar alterações':'Publicar artigo'}</button>
  ${e?'<button class="btn o" id="acn" type="button">Cancelar edição</button>':''}
  <button class="btn o" id="aex" type="button">Exportar JSON</button></div>
  <div class="import-box"><label for="aimport">Importar matérias de um JSON antigo (opcional)</label>
  <input id="aimport" type="file" accept="application/json,.json"><p class="meta">Importação adiciona cópias, sem apagar artigos atuais. Faça uma exportação de backup antes.</p></div>
  <h2 class="serif" style="margin-top:32px;font-size:1.3rem">Artigos (${A.length})</h2>
  ${sorted().map(a=>`<div class="li"><span>${esc(a.t)}</span><span><button type="button" data-e="${esc(a.id)}">Editar</button><button type="button" data-x="${esc(a.id)}">Excluir</button></span></div>`).join('')}
  </div></section>`;
}
function beginEdit(id){admEdit=id;const e=A.find(a=>a.id===id);editorCover=e?.cover||'';editorGallery=(e?.gallery||[]).map(g=>({...g}));}
function route(){
  const r=(location.hash||'#inicio').slice(1),app=$('#app');let h;
  document.querySelectorAll('nav a[data-r]').forEach(a=>a.classList.toggle('on',a.dataset.r===r||(r.startsWith('pop-')&&a.dataset.r==='cat-cultura-pop')));
  $('#nv').classList.remove('open');
  if(r.startsWith('a-')){const a=A.find(x=>x.id===r.slice(2));h=a?post(a):list('Artigo não encontrado','Ele pode ter sido removido.',sorted(),'todas');document.title=(a?a.t:'Nippon Hakken')+' | Nippon Hakken';}
  else if(r.startsWith('cat-')){const k=r.slice(4),C=CATS[k];h=C?list(C.n,C.d,sorted().filter(a=>a.c===k),k):list('Categoria não encontrada','',[],'todas');document.title=(C?C.n:'Nippon Hakken')+' | Nippon Hakken';}
  else if(r.startsWith('pop-')){const k=r.slice(4),sub=POP_SUBCATS[k];h=sub?list('Cultura Pop — '+sub.n,sub.d,sorted().filter(a=>a.c==='cultura-pop'&&a.sub===k),'cultura-pop',k):list('Subcategoria não encontrada','',[],'todas');document.title=(sub?sub.n+' | Cultura Pop':'Nippon Hakken')+' | Nippon Hakken';}
  else if(r==='busca'){const l=sorted().filter(a=>(a.t+a.s+a.b+(CATS[a.c]?.n||'')+(POP_SUBCATS[a.sub]?.n||'')).toLowerCase().includes(qs.toLowerCase()));h=list(qs?`Resultados para “${esc(qs)}”`:'Todos os artigos',`${l.length} artigo(s)`,l,'todas');}
  else if(r==='admin'){h=auth.authenticated?admin():login();document.title='Painel editorial | Nippon Hakken';}
  else{h=home();document.title='Nippon Hakken 日本発見 — Blog de cultura japonesa';}
  app.innerHTML=h;wire();
}
async function uploadFile(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Escolha apenas JPG, PNG ou WebP.');
  if(file.size>8*1024*1024||file.size<30)throw Error('A imagem deve ter até 8 MB e não pode estar vazia.');
  // Confere se o navegador consegue decodificar a imagem ANTES de enviá-la.
  if(typeof createImageBitmap==='function'){
    let bitmap;
    try{bitmap=await createImageBitmap(file);if(bitmap.width*bitmap.height>32e6||bitmap.width>10000||bitmap.height>10000)throw Error('Imagem com resolução grande demais.');}
    catch(e){throw Error(e.message.includes('grande')?e.message:'Não foi possível abrir esta imagem. Use outro JPG, PNG ou WebP válido.');}
    finally{bitmap?.close();}
  }
  // Upload direto para o Blob: não passa o arquivo pelo limite de 4,5 MB da Function.
  const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type];
  const bytes=new Uint8Array(16);crypto.getRandomValues(bytes);
  const id=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  const item=await upload(`nippon-hakken/${id}.${ext}`,file,{
    access:'public',handleUploadUrl:'/api/uploads/handle',
    clientPayload:JSON.stringify({csrf:auth.csrf})
  });
  if(!validMedia(item.url))throw Error('A imagem foi enviada, mas o endereço recebido é inválido.');
  return item.url;
}
function insertAtCursor(textarea,value){
  const start=textarea.selectionStart,end=textarea.selectionEnd;
  const before=textarea.value.slice(0,start),after=textarea.value.slice(end);
  const prefix=before&&!before.endsWith('\n')?'\n':'';
  const suffix=after&&!after.startsWith('\n')?'\n':'';
  const inserted=prefix+value+'\n'+suffix;
  textarea.value=before+inserted+after;
  textarea.dispatchEvent(new Event('input',{bubbles:true}));
  textarea.focus();textarea.setSelectionRange(start+inserted.length,start+inserted.length);
}
function updateGalleryPreview(){const p=$('#gallery-preview');if(p){p.innerHTML=galleryPreview();wireGallery();}}
function wireGallery(){
  document.querySelectorAll('[data-caption]').forEach(inp=>inp.oninput=()=>{editorGallery[Number(inp.dataset.caption)].caption=inp.value;});
  document.querySelectorAll('[data-insert]').forEach(btn=>btn.onclick=()=>{
    const g=editorGallery[Number(btn.dataset.insert)];
    // Legenda permanece escapada pelo renderizador do artigo.
    const caption=g.caption.replace(/[\]\n|]/g,' ').slice(0,180);
    insertAtCursor($('#ab'),`[[imagem:${g.src}|${caption}]]`);
  });
  document.querySelectorAll('[data-remove]').forEach(btn=>btn.onclick=()=>{editorGallery.splice(Number(btn.dataset.remove),1);updateGalleryPreview();});
  document.querySelectorAll('[data-up]').forEach(btn=>btn.onclick=()=>{const i=Number(btn.dataset.up);[editorGallery[i],editorGallery[i-1]]=[editorGallery[i-1],editorGallery[i]];updateGalleryPreview();});
  document.querySelectorAll('[data-down]').forEach(btn=>btn.onclick=()=>{const i=Number(btn.dataset.down);[editorGallery[i],editorGallery[i+1]]=[editorGallery[i+1],editorGallery[i]];updateGalleryPreview();});
}
async function exportArticles(){
 const blob=new Blob([JSON.stringify(A,null,2)],{type:'application/json;charset=utf-8'});
 const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='nippon-hakken-artigos.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function importArticles(file){
 if(file.size>20*1024*1024)throw Error('JSON grande demais (máximo 20 MB).');
 const items=JSON.parse(await file.text());if(!Array.isArray(items)||items.length>100)throw Error('Importe um array JSON com até 100 artigos.');
 let created=0,errors=0;
 for(const old of items){
   try{
    let cover=validMedia(old.cover)?old.cover:'';
    if(typeof old.img==='string'&&old.img.startsWith('data:image/jpeg;base64,')){
      const bytes=atob(old.img.slice('data:image/jpeg;base64,'.length));
      const buffer=Uint8Array.from(bytes,c=>c.charCodeAt(0));
      cover=await uploadFile(new File([buffer],'capa.jpg',{type:'image/jpeg'}));
    }
    const cleanBody=typeof old.b==='string'?old.b.replace(/\[\[imagem:\/media\/[^\]\n]+\]\]/g,''):old.b;
    const data={t:old.t,c:old.c,sub:old.c==='cultura-pop'?(old.sub||''):'',s:old.s||'',b:cleanBody,r:old.r||'',cover,gallery:Array.isArray(old.gallery)?old.gallery.filter(g=>validMedia(g?.src)):[]};
    await api('/api/articles',{method:'POST',data});created++;
   }catch(e){console.warn('Artigo ignorado na importação:',e);errors++;}
 }
 await refresh();beginEdit(null);route();errorMessage(`Importação concluída: ${created} incluído(s), ${errors} ignorado(s).`);
}
function wire(){
  document.querySelectorAll('[data-pg]').forEach(b=>b.onclick=()=>{pg=+b.dataset.pg;route();scrollTo(0,0);});
  const nf=$('#nf');if(nf)nf.onsubmit=e=>{e.preventDefault();nf.textContent='Formulário demonstrativo: nenhuma inscrição foi enviada.';};
  const loginForm=$('#login-form');
  if(loginForm)loginForm.onsubmit=async e=>{
   e.preventDefault();const btn=loginForm.querySelector('button');btn.disabled=true;
   try{auth=await api('/api/login',{method:'POST',data:{username:$('#username').value.trim(),password:$('#password').value}});beginEdit(null);route();}
   catch(err){errorMessage(err.message);}finally{btn.disabled=false;}
  };
  const logout=$('#logout');if(logout)logout.onclick=async()=>{
   try{await api('/api/logout',{method:'POST'});auth={authenticated:false};beginEdit(null);route();}
   catch(err){errorMessage(err.message);}
  };
  const save=$('#asv');if(!save)return;
  const textArea=$('#ab'),bodyCounter=$('#body-counter');
  const updateBodyCounter=()=>{
    bodyCounter.textContent=`${textArea.value.length.toLocaleString('pt-BR')} / ${MAX.b.toLocaleString('pt-BR')} caracteres`;
  };
  textArea.addEventListener('input',updateBodyCounter);
  updateBodyCounter();
  const category=$('#ac'),subWrap=$('#subcat-wrapper'),subSelect=$('#asub');
  category.onchange=()=>{const pop=category.value==='cultura-pop';subWrap.hidden=!pop;subSelect.required=pop;if(!pop)subSelect.value='';};
  category.onchange();
  $('#cover-remove').onclick=()=>{editorCover='';$('#cover-preview').innerHTML=coverPreview();};
  $('#cover-file').onchange=async e=>{
    const f=e.target.files?.[0];if(!f)return;uploading++;save.disabled=true;
    try{editorCover=await uploadFile(f);$('#cover-preview').innerHTML=coverPreview();errorMessage('Capa enviada. Salve a matéria para publicar a alteração.');}
    catch(err){errorMessage(err.message);}finally{uploading--;save.disabled=uploading>0;e.target.value='';}
  };
  $('#gallery-files').onchange=async e=>{
    const files=[...e.target.files];if(!files.length)return;
    if(files.length+editorGallery.length>30){errorMessage('Máximo de 30 imagens na galeria.');return;}
    uploading++;save.disabled=true;
    try{
      let done=0;for(const f of files){const src=await uploadFile(f);editorGallery.push({src,caption:''});done++;updateGalleryPreview();}
      errorMessage(`${done} imagem(ns) enviadas. Agora você pode inserir fotos entre os parágrafos ou salvar a galeria.`);
    }catch(err){errorMessage(err.message);}finally{uploading--;save.disabled=uploading>0;e.target.value='';}
  };
  wireGallery();
  save.onclick=async()=>{
    if(uploading)return errorMessage('Termine de enviar as fotos antes de salvar.');
    const data={t:$('#at').value.trim(),c:$('#ac').value,sub:$('#ac').value==='cultura-pop'?$('#asub').value:'',s:$('#as').value.trim(),b:$('#ab').value.trim(),r:$('#ar').value.trim(),cover:editorCover,gallery:editorGallery};
    if(data.c==='cultura-pop'&&!POP_SUBCATS[data.sub])return errorMessage('Escolha uma das quatro subcategorias de Cultura Pop.');
    if(!data.t||!data.b||Object.keys(MAX).some(k=>data[k].length>MAX[k]))return errorMessage('Confira os campos e seus limites de tamanho.');
    save.disabled=true;
    try{
      const result=await api(admEdit?`/api/articles/${admEdit}`:'/api/articles',{method:admEdit?'PUT':'POST',data});
      await refresh();beginEdit(null);route();location.hash=`a-${result.article.id}`;
    }catch(err){errorMessage(err.message);}finally{save.disabled=false;}
  };
  $('#aex').onclick=exportArticles;
  $('#aimport').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{await importArticles(file);}catch(err){errorMessage(err.message);}e.target.value='';};
  const cancel=$('#acn');if(cancel)cancel.onclick=()=>{beginEdit(null);route();};
  document.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>{beginEdit(b.dataset.e);route();scrollTo(0,0);});
  document.querySelectorAll('[data-x]').forEach(b=>b.onclick=async()=>{
    if(!confirm('Excluir este artigo? Esta alteração será feita no servidor.'))return;
    try{await api(`/api/articles/${b.dataset.x}`,{method:'DELETE'});await refresh();beginEdit(null);route();}
    catch(err){errorMessage(err.message);}
  });
}
$('#q').addEventListener('keydown',e=>{if(e.key==='Enter'){qs=e.target.value.trim();pg=1;location.hash==='#busca'?route():location.hash='busca';}});
$('#mb').onclick=()=>$('#nv').classList.toggle('open');
$('#th').onclick=()=>{const d=document.documentElement,dark=d.dataset.theme?d.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;d.dataset.theme=dark?'light':'dark';try{localStorage.setItem('nsk-theme',d.dataset.theme);}catch{}};
try{const t=localStorage.getItem('nsk-theme');if(t)document.documentElement.dataset.theme=t;}catch{}
addEventListener('hashchange',()=>{pg=1;route();scrollTo(0,0);});
refresh().then(route).catch(err=>{$('#app').innerHTML=`<section><div class="w"><h1>Não foi possível conectar ao servidor</h1><p>${esc(err.message)}</p><p>Execute <code>npm run dev</code> e abra <code>http://localhost:3000</code>. O Live Server da porta 5500 não fornece o backend necessário.</p></div></section>`;});
