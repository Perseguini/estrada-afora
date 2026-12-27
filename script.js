const CHAO = 390, S = 1/40, $ = s => document.querySelector(s);

// x em pixels. b: buracos [início,largura] | p: plataformas [x,y] | m: plataforma móvel (início do buraco de 280)
const FASES = [
 {nome:'Saída da cidade', ceu:'#8ecae6', fim:2200, dica:'Muro no caminho? Aperte E (ou 2D/3D) para passar pelo lado. Bata nas caixas por baixo!',
  b:[[700,100],[1500,110]], p:[[350,300],[1000,300],[1800,300]], cone:[550,1250,1900]},
 {nome:'Canteiro de obras', ceu:'#ffd6a5', fim:2500, dica:'Novo: pregos no chão. Pule por cima.',
  b:[[600,120],[1400,130]], p:[[900,300],[1070,220],[1900,300]], prego:[420,950,1200,1750,2150], cone:[1050,2000]},
 {nome:'Serra', ceu:'#f4a261', fim:2900, dica:'Novo: pneus rolando na sua direção.',
  b:[[500,120],[1100,130],[2000,130]], p:[[700,300],[1650,290],[1820,210]], pneu:[950,1800,2600], cone:[800,2350], prego:[1450]},
 {nome:'Ponte quebrada', ceu:'#90be6d', fim:3000, dica:'Novo: espere a plataforma azul chegar perto.',
  b:[[1500,130]], m:[500,1900], p:[[1100,300],[2500,300]], cone:[1200,2500], prego:[320,1700,2400]},
 {nome:'Pedágio', ceu:'#577590', fim:3200, dica:'Novo: cancelas-prensa. Passe quando subirem.',
  b:[[900,130],[2100,140]], p:[[1500,300],[2500,300]], prensa:[500,1250,1750,2450,2800], pneu:[1900], cone:[700,2900]},
 {nome:'Noite na rodovia', ceu:'#241e4e', fim:3800, dica:'Tudo junto. Boa sorte!',
  b:[[450,140],[1700,140],[3100,140]], m:[900,2300], p:[[200,300],[1400,290],[2900,300]],
  cone:[700,2100,3400], pneu:[1550,2900], prensa:[1300,2750,3550], prego:[300,1950,2650,3350]}
];
const NIVEIS = {facil:{nome:'Fácil',vidas:5,v:.7}, normal:{nome:'Normal',vidas:3,v:1}, dificil:{nome:'Difícil',vidas:2,v:1.45}};

let nivel = 'normal', fase = 0, liberada = 0, vidas = 3, moedas = 0, estado = 'menu', t = 0, inv = 0;
let j, mundo, chaos, moveis, inimigos, itens, fim, ponto, bandeira, particulas = [], coyote = 0, buffer = 0;
try{ liberada = +localStorage.getItem('estradaFase') || 0; }catch(e){}
const tecla = {};
let v3d = false, mix = 0, muros = [], lado3d;
let turbo = 0, caixas = [];
const CAIXAS = [[220,900],[250,1700],[300,1500],[200,1350],[300,1650],[600,2100]];
const MUROS = [1130,1650,1380,950,1080,2200];
function virar(){
  if(estado !== 'jogo') return;
  v3d = !v3d; j.z = 0; for(const k in tecla) tecla[k] = false;
  document.body.classList.toggle('em3d',v3d); melodia(v3d?[330,494,659]:[659,494,330],'triangle');
}

// ---------- CENA 3D ----------
const R = new THREE.WebGLRenderer({canvas:$('#tela'), antialias:true});
R.setPixelRatio(Math.min(devicePixelRatio,2)); R.setSize(960,540,false);
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45,16/9,.1,200);
const hemi = new THREE.HemisphereLight(0xffffff,0x445533,.7), sol = new THREE.DirectionalLight(0xfff2d0,.85);
sol.castShadow = true; sol.shadow.mapSize.set(2048,2048);
Object.assign(sol.shadow.camera,{left:-18,right:18,top:14,bottom:-10});
cena.add(hemi,sol,sol.target);

function malha(geo,cor,x=0,y=0,z=0,pai=mundo){
  const m = new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:cor,roughness:.7,flatShading:true}));
  m.position.set(x,y,z); m.castShadow = m.receiveShadow = true; pai.add(m); return m;
}
const caixa = (w,h,d,cor,x,y,z,pai) => malha(new THREE.BoxGeometry(w,h,d),cor,x,y,z,pai);
const cil = (r1,r2,h,cor,x,y,z,pai,n=16) => malha(new THREE.CylinderGeometry(r1,r2,h,n),cor,x,y,z,pai);
const grupo = (pai=mundo) => { const g = new THREE.Group(); pai.add(g); return g; };
const roda = (x,y,z,r,pai) => { cil(r,r,.3,'#111',x,y,z,pai).rotation.x = Math.PI/2; cil(r/2.5,r/2.5,.34,'#ced4da',x,y,z,pai).rotation.x = Math.PI/2; };

// caminhoneiro
const boneco = new THREE.Group(), corpo = grupo(boneco); cena.add(boneco);
const pernas = [-.16,.16].map(x => { const q = grupo(corpo); q.position.set(x,-.15,0); caixa(.22,.45,.3,'#1d3557',0,-.2,0,q); return q; });
caixa(.65,.5,.45,'#ef233c',0,.1,0,corpo); caixa(.45,.38,.4,'#f1c27d',0,.55,0,corpo);
caixa(.5,.14,.45,'#14213d',0,.78,0,corpo); caixa(.25,.06,.4,'#14213d',.32,.73,0,corpo);
caixa(.05,.08,.08,'#000',.25,.58,.1,corpo);

function carregar(){
  const f = FASES[fase];
  if(mundo){ cena.remove(mundo); mundo.traverse(o => { if(o.geometry){ o.geometry.dispose(); o.material.dispose(); } }); }
  mundo = new THREE.Group(); cena.add(mundo); particulas = [];
  cena.background = new THREE.Color(f.ceu); cena.fog = new THREE.Fog(f.ceu,22,70);
  const noite = fase === 5; hemi.intensity = noite?.45:.7; sol.intensity = noite?.5:.85;
  fim = f.fim; ponto = 60; chaos = []; moveis = []; inimigos = []; itens = [];
  const buracos = f.b.concat((f.m||[]).map(x => [x,280])).sort((a,b) => a[0]-b[0]);
  let ini = -400;
  buracos.concat([[fim+500,0]]).forEach(([x,w]) => {
    chaos.push([ini,x]); const L = (x-ini)*S, cx = (x+ini)/2*S;
    caixa(L,3,4,'#343a40',cx,-1.5,0); caixa(L,.12,4.4,'#6c757d',cx,-.05,0);
    for(let a=ini+30;a<x-50;a+=90) caixa(1,.02,.14,'#ffd60a',a*S+.5,.02,.4);
    ini = x+w;
  });
  const moeda = (x,y) => { const g = grupo(); g.position.set(x*S,(CHAO-y)*S,0); cil(.25,.25,.08,'#ffd60a',0,0,0,g).rotation.x = Math.PI/2; itens.push({x,y,g}); };
  f.p.forEach(([x,y]) => { caixa(3,.35,2,'#b5723a',(x+60)*S,(CHAO-y)*S-.18,0); [20,60,100].forEach(d => moeda(x+d,y-25)); });
  f.b.forEach(([x,w]) => [0,w/2,w].forEach((d,i) => moeda(x+d,i===1?270:310)));
  (f.m||[]).forEach((x,i) => moveis.push({a:x,x,fx:i*2,g:caixa(110*S,.35,2.4,'#219ebc',0,-.18,0)}));
  const novo = (tipo,x,g) => { const k = {tipo,x,o:x,v:1.3,g,vivo:true}; g.position.x = x*S; inimigos.push(k); };
  (f.cone||[]).forEach(x => { const g = grupo(); malha(new THREE.ConeGeometry(.38,.9,20),'#f3722c',0,.5,0,g); cil(.24,.28,.14,'#fff',0,.4,0,g); caixa(.85,.1,.85,'#f3722c',0,.05,0,g); novo('cone',x,g); });
  (f.pneu||[]).forEach(x => { const g = grupo(); g.position.y = .5; malha(new THREE.TorusGeometry(.35,.16,10,24),'#161616',0,0,0,g); caixa(.6,.1,.1,'#adb5bd',0,0,0,g); novo('pneu',x,g); });
  (f.prego||[]).forEach(x => { const g = grupo(); for(let a=0;a<4;a++) [-.5,.5].forEach(z => malha(new THREE.ConeGeometry(.13,.4,8),'#dee2e6',a*.28-.42,.2,z,g)); novo('prego',x,g); });
  (f.prensa||[]).forEach(x => { const g = grupo(); caixa(1.2,2.4,2,'#d62828',0,1.2,0,g); caixa(1.3,.25,2.1,'#ffd60a',0,.12,0,g); [-1.2,1.2].forEach(z => caixa(.2,6,.2,'#495057',x*S,3,z)); novo('prensa',x,g); });
  // muro de carga: fecha a pista em 2D, mas tem passagem lateral em 3D
  muros = [MUROS[fase]].map(x => { const lado = fase%2 ? -1 : 1;
    for(let a=0;a<7;a++) for(let b=0;b<3;b++) caixa(.72,.9,.96,(a+b)%2?'#8d5524':'#a86b32',(x+15)*S,.46+a*.93,lado*(-1.7+b),mundo);
    const seta = malha(new THREE.ConeGeometry(.3,.7,4),'#2dc653',(x-10)*S,.6,lado*1.5); seta.rotation.z = -Math.PI/2;
    return {x,lado}; });
  lado3d = grupo();
  for(let x=0;x<fim*S+25;x+=6){ cil(.06,.08,3,'#adb5bd',x,1.5,3.2,lado3d); caixa(.2,.15,.8,'#ffd60a',x,3,2.9,lado3d); caixa(3,.5,.15,'#dee2e6',x,.3,-2.6,lado3d); }
  // caixas de carga: a primeira de cada fase dá turbo, a outra dá moedas
  caixas = CAIXAS[fase].map((x,i) => { const g = grupo(); g.position.set((x+20)*S,(CHAO-255)*S,0);
    caixa(1,.75,1,i?'#c68642':'#219ebc',0,0,0,g); caixa(1.05,.14,1.05,'#ffd60a',0,0,0,g);
    return {x,g,cafe:!i,cheia:true}; });
  bandeira = grupo(); bandeira.position.set(fim/2*S,0,-1.6); cil(.06,.06,2.4,'#fff',0,1.2,0,bandeira); bandeira.pano = caixa(.8,.5,.05,'#adb5bd',.4,2.1,0,bandeira);
  // caminhão da chegada
  const cm = grupo(); cm.position.x = (fim+60)*S;
  caixa(.9,1.3,1.8,'#ef233c',0,1.05,0,cm); caixa(.5,.45,1.82,'#a8dadc',-.23,1.35,0,cm); caixa(2.6,1.7,1.9,'#f8f9fa',1.9,1.4,0,cm);
  [0,1.2,2.7].forEach(x => [-.9,.9].forEach(z => roda(x,.4,z,.4,cm)));
  // cenário com profundidade: árvores, prédios e montanhas
  for(let x=-10,i=0;x<fim*S+25;x+=3.5,i++){
    if(fase===0 || noite){ const h = 2+(i*7%5); caixa(2,h,2,noite?'#3a3a6a':'#adb5bd',x,h/2-1.5,-7-(i%3)); caixa(.4,.4,.1,'#ffd60a',x,h-2.2,-5.9-(i%3)); }
    else { cil(.15,.2,1.6,'#6f4518',x,-.6,-4-(i%3)); malha(new THREE.ConeGeometry(.9,2.2,7),'#2d6a4f',x,1,-4-(i%3)); }
    if(i%3===0) malha(new THREE.ConeGeometry(8,9+i%4*2,5),noite?'#2b2d55':'#5c7a89',x,0,-24-(i%2)*8);
  }
  caixa(fim*S+80,.2,40,noite?'#1b263b':'#386641',fim*S/2,-3.2,-18);
  nascer();
}
function nascer(){ turbo = 0; v3d = false; document.body.classList.remove('em3d'); j = {z:0,x:ponto,y:CHAO-46,w:28,h:46,vy:0,solo:true,lado:1}; inv = 90; }

// ---------- SONS ----------
let audio, mudo = false;
function nota(f,d=.15,atraso=0,tipo='square'){
  if(!audio || mudo) return;
  const i = audio.currentTime+atraso, o = audio.createOscillator(), g = audio.createGain();
  o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(.07,i); g.gain.exponentialRampToValueAtTime(.001,i+d);
  o.connect(g).connect(audio.destination); o.start(i); o.stop(i+d);
}
const melodia = (fs,tipo) => fs.forEach((f,i) => nota(f,.16,i*.1,tipo));

// ---------- TELAS ----------
function menu(titulo,msg,botoes,escolhas){
  const m = $('#menu'); m.hidden = false;
  m.innerHTML = `<h1>${titulo}</h1><div>${msg}</div>`;
  const linha = lista => { const d = document.createElement('div'); d.className = 'linha'; m.append(d);
    lista.forEach(([txt,acao,ativo,off]) => { const b = document.createElement('button'); b.textContent = txt; b.onclick = acao; b.disabled = !!off; if(ativo) b.className = 'ativo'; d.append(b); }); };
  if(escolhas){
    linha(Object.entries(NIVEIS).map(([k,n]) => [`${n.nome} (${n.vidas} vidas)`, () => { nivel = k; inicio(); }, k===nivel]));
    linha(FASES.map((f,i) => [`${i+1}. ${f.nome}`, () => iniciar(i), false, i>liberada]));
  }
  linha(botoes);
}
function inicio(){ estado = 'menu'; menu('Estrada Afora 3D','Chegue até o caminhão. Escolha a dificuldade e a fase:',[],true); }
function iniciar(i){
  audio = audio || new (window.AudioContext||window.webkitAudioContext)(); audio.resume();
  fase = i; vidas = NIVEIS[nivel].vidas; moedas = 0; carregar(); apresentar();
}
function apresentar(){ estado = 'aviso'; menu(`Fase ${fase+1}: ${FASES[fase].nome}`,FASES[fase].dica,[['Jogar',jogar],['Menu',inicio]]); }
function jogar(){ estado = 'jogo'; $('#menu').hidden = true; document.activeElement.blur(); }
function pausar(){ if(estado === 'jogo'){ estado = 'pausa'; menu('Pausado','',[['Continuar',jogar],['Menu',inicio]]); } else if(estado === 'pausa') jogar(); }

function explodir(x,y,cor,n){
  for(let i=0;i<n;i++) particulas.push({g:caixa(.14,.14,.14,cor,x*S,(CHAO-y)*S,0),vx:Math.random()*.2-.1,vy:Math.random()*.2,vida:40});
}
function perder(){
  if(inv > 0 && j.y < 450) return;
  vidas--; explodir(j.x+14,j.y+20,'#ef233c',30); melodia([390,290,180],'sawtooth');
  if(vidas > 0) return nascer();
  estado = 'fim'; menu('Fim de viagem','Suas vidas acabaram.',[['Tentar esta fase',() => iniciar(fase)],['Menu',inicio]]);
}

// ---------- LÓGICA ----------
function atualizar(){
  particulas.forEach(p => { p.g.position.x += p.vx; p.g.position.y += p.vy; p.vy -= .01; if(--p.vida <= 0) mundo.remove(p.g); });
  particulas = particulas.filter(p => p.vida > 0);
  if(estado !== 'jogo') return;
  t++; inv--;
  const vel = NIVEIS[nivel].v;
  moveis.forEach(m => { const antes = m.x; m.x = m.a+85 + Math.sin(t*.022*vel+m.fx)*80; m.dx = m.x-antes; m.g.position.x = (m.x+55)*S; });
  const frente = v3d ? tecla.cima : tecla.dir, tras = v3d ? tecla.baixo : tecla.esq;
  if(turbo > 0) turbo--;
  const passoX = turbo ? 6.5 : 4.5, dx = (frente?passoX:0)-(tras?passoX:0), xVelho = j.x;
  if(v3d) j.z = Math.max(-1.9,Math.min(1.9,j.z+((tecla.dir?1:0)-(tecla.esq?1:0))*.09));
  if(dx) j.lado = Math.sign(dx);
  // tolerância na borda (coyote) e pulo apertado um pouco antes (buffer)
  coyote = j.solo ? 7 : coyote-1; buffer--;
  if(buffer > 0 && coyote > 0){ j.vy = -12.5; coyote = buffer = 0; nota(520,.15); }
  j.vy = Math.min(j.vy+.6,12); j.x = Math.max(0,j.x+dx);
  for(const m of muros){
    const dentro = a => a+j.w > m.x && a < m.x+30, livre = v3d && j.z*m.lado > .95;
    if(!dentro(j.x) || livre) continue;
    if(v3d && dentro(xVelho)) j.z = m.lado*.96;
    else j.x = xVelho+j.w/2 < m.x+15 ? m.x-j.w : m.x+30;
  }
  const antes = j.y+j.h; j.y += j.vy; j.solo = false;
  const pisos = chaos.map(([a,b]) => [a,b,CHAO]).concat(FASES[fase].p.map(([x,y]) => [x,x+120,y]), moveis.map(m => [m.x,m.x+110,CHAO,m.dx]));
  for(const [a,b,y,leva] of pisos) if((!v3d || y === CHAO || Math.abs(j.z) < 1.25) && j.vy >= 0 && antes <= y && j.y+j.h >= y && j.x+j.w > a && j.x < b){ j.y = y-j.h; j.vy = 0; j.solo = true; j.x += leva||0; }
  for(const c of caixas){
    if((v3d && Math.abs(j.z) > .7) || j.x+j.w <= c.x || j.x >= c.x+40) continue;
    if(j.vy < 0 && antes-j.h >= 270 && j.y <= 270){ // cabeçada por baixo
      j.y = 270; j.vy = 1;
      if(!c.cheia) continue;
      c.cheia = false; c.g.children[0].material.color.set('#6c757d'); explodir(c.x+20,235,'#ffd60a',16);
      if(c.cafe){ turbo = 360; melodia([523,659,784,1047,1319]); } else { moedas += 5; melodia([1100,1400]); }
    } else if(j.vy >= 0 && antes <= 240 && j.y+j.h >= 240){ j.y = 240-j.h; j.vy = 0; j.solo = true; }
  }
  if(j.y > 470) return perder();
  for(const k of inimigos){
    let meia = 14, topo = CHAO-30, base = CHAO;
    if(k.tipo === 'cone'){ k.x += k.v*vel; if(Math.abs(k.x-k.o) > 90){ k.x = k.o+Math.sign(k.x-k.o)*90; k.v *= -1; } }
    if(k.tipo === 'pneu'){ k.x -= 2.4*vel; if(k.x < k.o-280) k.x = k.o+200; k.g.rotation.z += .12*vel; topo = CHAO-36; }
    if(k.tipo === 'prego'){ meia = 20; topo = CHAO-14; }
    if(k.tipo === 'prensa'){ const alto = Math.max(0,Math.min(1,Math.sin(t*.035*vel+k.o)+.5))*130; base = CHAO-alto; topo = base-96; meia = 24; k.g.position.y = alto*S; }
    k.g.position.x = k.x*S;
    if(v3d && Math.abs(j.z) > {cone:.65,pneu:.55,prego:.8,prensa:1.25}[k.tipo]) continue;
    if(!k.vivo || j.x+j.w <= k.x-meia || j.x >= k.x+meia || j.y+j.h <= topo || j.y >= base) continue;
    if(turbo){ if(k.tipo !== 'prensa' && k.tipo !== 'prego'){ k.vivo = false; k.g.visible = false; explodir(k.x,CHAO-15,'#f3722c',14); } continue; }
    if(k.tipo === 'cone' && j.vy > 0 && antes <= CHAO-14){ k.vivo = false; k.g.visible = false; j.vy = -9; nota(150,.15,0,'triangle'); explodir(k.x,CHAO-15,'#f3722c',14); }
    else if(inv <= 0) return perder();
  }
  itens = itens.filter(m => {
    const pegou = (!v3d || Math.abs(j.z) < .7) && m.x > j.x-10 && m.x < j.x+j.w+10 && m.y > j.y-10 && m.y < j.y+j.h+10;
    if(pegou){ moedas++; mundo.remove(m.g); nota(1100,.12); }
    return !pegou;
  });
  if(ponto === 60 && j.x > fim/2 && j.solo && chaos.some(([a,b]) => j.x > a && j.x < b-30)){ ponto = fim/2; bandeira.pano.material.color.set('#2dc653'); melodia([660,880]); }
  if(j.x > fim){
    melodia([523,659,784,1047]);
    liberada = Math.max(liberada,Math.min(fase+1,FASES.length-1));
    try{ localStorage.setItem('estradaFase',liberada); }catch(e){}
    if(fase < FASES.length-1){ fase++; carregar(); apresentar(); }
    else { estado = 'fim'; menu('Entrega feita!',`Você juntou ${moedas} moedas.`,[['Menu',inicio]]); }
  }
}

function desenhar(){
  const x = j.x*S, camX = Math.max(8,x+3);
  mix += ((v3d?1:0)-mix)*.12;
  const L = THREE.MathUtils.lerp, y = (CHAO-j.y-j.h)*S, z = j.z*mix;
  boneco.position.set(x+.35,y+.6,z); lado3d.visible = mix > .5;
  boneco.visible = inv <= 0 || inv%10 < 6;
  corpo.rotation.y += ((v3d?0:j.lado>0?-.35:Math.PI+.35)-corpo.rotation.y)*.2;
  const passo = (v3d?tecla.cima||tecla.baixo||tecla.dir||tecla.esq:tecla.dir||tecla.esq) && j.solo && estado === 'jogo' ? Math.sin(t*.35)*.7 : 0;
  pernas[0].rotation.z = passo; pernas[1].rotation.z = -passo;
  itens.forEach(m => m.g.rotation.y += .05);
  cam.position.set(L(camX-3,x-7,mix),L(5,y*.5+4.5,mix),L(13,z*.6,mix)); cam.lookAt(L(camX,x+5,mix),L(1.8,y*.5+.8,mix),z*.4*mix);
  sol.position.set(camX-6,14,9); sol.target.position.set(camX,0,0);
  $('#vidas').textContent = '❤'.repeat(Math.max(0,vidas));
  $('#moedas').textContent = (turbo ? `⚡ ${Math.ceil(turbo/60)}s  ` : '')+`🪙 ${moedas}`;
  $('#nomeFase').textContent = `Fase ${fase+1}/${FASES.length}`;
  $('#progresso i').style.width = Math.min(100,j.x/fim*100)+'%';
  R.render(cena,cam);
}

// ---------- CONTROLES ----------
const mapa = {arrowleft:'esq',a:'esq',arrowright:'dir',d:'dir',arrowup:'cima',w:'cima',arrowdown:'baixo',s:'baixo',' ':'pulo'};
function aperta(k){ tecla[k] = true; if(k === 'pulo' || (k === 'cima' && !v3d)) buffer = 8; }
addEventListener('keydown', e => {
  const n = e.key.toLowerCase();
  if(n === 'p' || n === 'escape') return pausar();
  if(n === 'e' && !e.repeat) return virar();
  if(estado !== 'jogo' || !mapa[n]) return;
  e.preventDefault(); if(!e.repeat) aperta(mapa[n]);
});
addEventListener('keyup', e => { const k = mapa[e.key.toLowerCase()]; if(k) tecla[k] = false; });
addEventListener('blur', () => { for(const k in tecla) tecla[k] = false; if(estado === 'jogo') pausar(); });
document.querySelectorAll('[data-t]').forEach(b => {
  b.addEventListener('pointerdown', e => { e.preventDefault(); aperta(b.dataset.t); });
  ['pointerup','pointercancel','pointerleave'].forEach(ev => b.addEventListener(ev, () => tecla[b.dataset.t] = false));
  b.addEventListener('contextmenu', e => e.preventDefault());
});
$('#pausa').onclick = e => { e.target.blur(); pausar(); };
$('#virar').onclick = e => { e.target.blur(); virar(); };
$('#som').onclick = e => { mudo = !mudo; e.target.textContent = mudo?'🔇':'🔊'; e.target.blur(); };

let ultimo = 0, sobra = 0;
function loop(agora){
  sobra += Math.min(agora-ultimo,100); ultimo = agora;
  while(sobra >= 1000/60){ atualizar(); sobra -= 1000/60; }
  desenhar(); requestAnimationFrame(loop);
}
carregar(); inicio(); requestAnimationFrame(loop);
