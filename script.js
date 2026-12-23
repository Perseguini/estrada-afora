const c = document.getElementById('tela').getContext('2d');
const CHAO = 390;

// FASES: chao = [início, fim]; plat = [x, y]; cones = [x, mínimo, máximo]
const FASES = [
  { nome:'Saída da cidade', ceu:'#8ecae6',
    chao:[[0,700],[800,1500],[1600,2400]],
    plat:[[350,300],[1000,300],[1180,220],[1900,300]],
    cones:[[550,450,680],[1300,900,1450],[2100,1800,2200]] },
  { nome:'Serra', ceu:'#f4a261',
    chao:[[0,500],[610,1000],[1120,1400],[1520,2000],[2110,2800]],
    plat:[[250,300],[700,290],[1180,300],[1650,290],[1820,210],[2350,300]],
    cones:[[800,650,960],[1700,1550,1960],[2300,2150,2500],[2550,2450,2680]] },
  { nome:'Noite na rodovia', ceu:'#3d348b',
    chao:[[0,400],[520,800],[930,1200],[1330,1650],[1770,2100],[2230,3000]],
    plat:[[200,300],[600,290],[1020,300],[1420,290],[1850,300],[2400,290],[2580,210]],
    cones:[[650,540,760],[1050,950,1160],[1500,1350,1610],[1950,1790,2060],[2450,2300,2650],[2700,2600,2850]] }
];

let fase, vidas, moedas, estado = 'inicio', j, cones, itens, fim, cam, t = 0;
const tecla = {};

function carregar(){
  const f = FASES[fase];
  fim = f.chao[f.chao.length-1][1] - 150;
  cones = f.cones.map(([x,a,b]) => ({x,a,b,v:1.3+fase*0.4,vivo:true}));
  itens = [];
  f.plat.forEach(([x,y]) => [20,60,100].forEach(d => itens.push({x:x+d,y:y-25})));
  f.chao.slice(1).forEach(([x]) => itens.push({x:x-55,y:280}));
  nascer();
}
function nascer(){ j = {x:60,y:CHAO-46,w:28,h:46,vx:0,vy:0,solo:true,lado:1}; cam = 0; }
function novo(){ fase = 0; vidas = 3; moedas = 0; carregar(); }
// ---------- SONS (gerados pelo navegador, sem arquivos) ----------
let audio, mudo = false;
function nota(freq, dur, atraso=0, tipo='square', fim=freq){
  if(!audio || mudo) return;
  const ini = audio.currentTime + atraso, o = audio.createOscillator(), g = audio.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(freq, ini);
  o.frequency.exponentialRampToValueAtTime(fim, ini+dur);
  g.gain.setValueAtTime(0.08, ini);
  g.gain.exponentialRampToValueAtTime(0.001, ini+dur);
  o.connect(g).connect(audio.destination);
  o.start(ini); o.stop(ini+dur);
}
const sons = {
  pulo:  () => nota(260,0.18,0,'square',620),
  moeda: () => { nota(990,0.08); nota(1320,0.18,0.07); },
  pisar: () => nota(200,0.15,0,'triangle',60),
  morte: () => [520,390,290,180].forEach((f,i) => nota(f,0.18,i*0.14,'sawtooth',f*0.7)),
  fase:  () => [523,659,784,1047].forEach((f,i) => nota(f,0.16,i*0.1))
};

// ---------- MORTE: partículas, giro e tremor ----------
let particulas = [], morte = 0, tremor = 0;
function explodir(x,y,cores,n){
  for(let i=0;i<n;i++) particulas.push({x,y,vx:Math.random()*10-5,vy:Math.random()*-9,
    vida:40+Math.random()*30,r:2+Math.random()*4,cor:cores[i%cores.length]});
}
function perder(){
  estado = 'morrendo'; morte = 90; tremor = 20; vidas--;
  j.y = Math.min(j.y, 420); j.vy = -13;
  explodir(j.x+14, j.y+20, ['#d62828','#fca311','#fff'], 45);
  sons.morte();
}

function atualizar(){
  t++;
  tremor *= 0.9;
  particulas.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.35; p.vida--; });
  particulas = particulas.filter(p => p.vida > 0);
  if(estado === 'morrendo'){
    j.vy += 0.55; j.y += j.vy;
    if(--morte <= 0){
      if(vidas <= 0) estado = 'derrota';
      else { nascer(); estado = 'jogo'; }
    }
    return;
  }
  if(estado !== 'jogo') return;
  const f = FASES[fase];
  j.vx = (tecla.dir?4.5:0) - (tecla.esq?4.5:0);
  if(j.vx) j.lado = Math.sign(j.vx);
  if(tecla.pulo && j.solo){ j.vy = -12.5; j.solo = false; sons.pulo(); }
  j.vy = Math.min(j.vy+0.6, 12);
  j.x = Math.max(0, j.x+j.vx);
  const antes = j.y + j.h;
  j.y += j.vy; j.solo = false;
  const pisos = f.chao.map(([a,b]) => [a,b,CHAO]).concat(f.plat.map(([x,y]) => [x,x+120,y]));
  for(const [a,b,y] of pisos){
    if(j.vy >= 0 && antes <= y && j.y+j.h >= y && j.x+j.w > a && j.x < b){ j.y = y-j.h; j.vy = 0; j.solo = true; }
  }
  if(j.y > 450) return perder();
  for(const k of cones){
    if(!k.vivo) continue;
    k.x += k.v;
    if(k.x < k.a || k.x > k.b) k.v *= -1;
    if(j.x+j.w > k.x+4 && j.x < k.x+26 && j.y+j.h > CHAO-30){
      if(j.vy > 0 && antes <= CHAO-18){ k.vivo = false; j.vy = -9; sons.pisar(); explodir(k.x+15,CHAO-15,['#f3722c','#fff'],18); }
      else return perder();
    }
  }
  itens = itens.filter(m => {
    const pegou = m.x > j.x-9 && m.x < j.x+j.w+9 && m.y > j.y-9 && m.y < j.y+j.h+9;
    if(pegou){ moedas++; sons.moeda(); explodir(m.x,m.y,['#ffd60a','#fff'],8); }
    return !pegou;
  });
  if(j.x > fim){
    sons.fase();
    if(fase < FASES.length-1){ fase++; carregar(); estado = 'proxima'; }
    else estado = 'vitoria';
  }
  cam = Math.max(0, Math.min(j.x-300, fim+150-800));
}

function ret(x,y,w,h,cor){ c.fillStyle = cor; c.fillRect(x,y,w,h); }
function bola(x,y,r,cor){ c.fillStyle = cor; c.beginPath(); c.arc(x,y,r,0,7); c.fill(); }
function texto(s,x,y,tam,alinha='center'){
  c.font = `bold ${tam}px Segoe UI, sans-serif`; c.textAlign = alinha;
  c.lineWidth = 4; c.strokeStyle = '#14213d'; c.strokeText(s,x,y);
  c.fillStyle = '#fff'; c.fillText(s,x,y);
}

// bloco com face de cima e lateral, para dar profundidade
function poli(cor,pts){ c.fillStyle = cor; c.beginPath(); pts.forEach(([x,y]) => c.lineTo(x,y)); c.fill(); }
function bloco(x,y,w,h,frente,topo,lado,p=16){
  poli(topo,[[x,y],[x+p,y-p],[x+w+p,y-p],[x+w,y]]);
  poli(lado,[[x+w,y],[x+w+p,y-p],[x+w+p,y+h-p],[x+w,y+h]]);
  ret(x,y,w,h,frente);
}
function degrade(y1,y2,a,b){ const g = c.createLinearGradient(0,y1,0,y2); g.addColorStop(0,a); g.addColorStop(1,b); return g; }
function sombra(x,y,r){ c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x,y,r,r/3.5,0,0,7); c.fill(); }

function desenhar(){
  const f = FASES[fase];
  ret(0,0,800,450,degrade(0,450,f.ceu,'#fde8c8'));
  bola(680,90,38,'rgba(255,240,180,.9)');
  // montanhas em 3 camadas: as mais distantes andam mais devagar
  [[0.1,180,'#8d99ae'],[0.25,240,'#5c7a89'],[0.45,310,'#386641']].forEach(([v,topo,cor]) => {
    for(let i=-1;i<6;i++){
      const x = i*240 - (cam*v)%240;
      poli(cor,[[x-60,450],[x+120,topo],[x+300,450]]);
      poli('rgba(0,0,0,.15)',[[x+120,topo],[x+300,450],[x+150,450]]);
    }
  });
  c.save();
  c.translate(-cam + (Math.random()-.5)*tremor, (Math.random()-.5)*tremor);
  f.chao.forEach(([a,b]) => {
    bloco(a,CHAO,b-a,70,degrade(CHAO,450,'#495057','#16181b'),'#6c757d','#212529');
    for(let x=a+10;x<b-40;x+=70) poli('#ffd60a',[[x+6,CHAO-10],[x+42,CHAO-10],[x+36,CHAO-5],[x,CHAO-5]]);
  });
  f.plat.forEach(([x,y]) => bloco(x,y,120,18,degrade(y,y+18,'#b5723a','#6f4518'),'#e0b084','#5a3510',12));
  itens.forEach(m => {
    const giro = Math.abs(Math.sin(t/12 + m.x)), y = m.y + Math.sin(t/15 + m.x)*3;
    [['#b07d00',11,3],['#ffd60a',11,0],['#fff3a0',5,0]].forEach(([cor,r,d]) => {
      c.fillStyle = cor; c.beginPath(); c.ellipse(m.x+d,y,r*giro+1,r,0,0,7); c.fill();
    });
  });
  cones.filter(k => k.vivo).forEach(k => {
    sombra(k.x+17,CHAO-2,18);
    poli('#f3722c',[[k.x+15,CHAO-34],[k.x+15,CHAO-3],[k.x+2,CHAO-3]]);
    poli('#b5460f',[[k.x+15,CHAO-34],[k.x+28,CHAO-3],[k.x+15,CHAO-3]]);
    ret(k.x+8,CHAO-18,14,5,'#fff');
    bloco(k.x,CHAO-5,28,5,'#f3722c','#ff9f5a','#b5460f',5);
  });
  // caminhão da chegada
  sombra(fim+75,CHAO-2,85);
  bloco(fim+42,CHAO-85,90,64,degrade(CHAO-85,CHAO-20,'#fff','#adb5bd'),'#fff','#868e96');
  bloco(fim+5,CHAO-64,37,43,degrade(CHAO-64,CHAO-20,'#ef233c','#8d0801'),'#ff6b6b','#6a040f',10);
  ret(fim+10,CHAO-58,20,15,'#a8dadc');
  [22,68,112].forEach(d => { bola(fim+d,CHAO-12,13,'#111'); bola(fim+d,CHAO-12,5,'#ced4da'); });
  // caminhoneiro
  if(j.solo && estado !== 'morrendo') sombra(j.x+16,j.y+j.h,18);
  c.save();
  c.translate(j.x+14,j.y+23);
  if(estado === 'morrendo') c.rotate((90-morte)*0.25);
  c.translate(-14,-23);
  const p = j.vx && j.solo ? (Math.floor(t/6)%2)*5 : 0;
  bloco(3,34,9,12-p,'#1d3557','#457b9d','#0b1a30',4);
  bloco(16,34,9,7+p,'#1d3557','#457b9d','#0b1a30',4);
  bloco(0,17,28,19,degrade(17,36,'#ef233c','#8d0801'),'#ff6b6b','#6a040f',6);
  bloco(5,3,18,15,'#f1c27d','#ffdca8','#c68642',4);
  bloco(4,0,20,6,'#14213d','#3a506b','#000',5);
  ret(j.lado>0?20:-2,4,10,3,'#14213d');
  if(estado === 'morrendo') texto('x x',14,14,11);
  else ret(j.lado>0?17:8,8,3,3,'#000');
  c.restore();
  particulas.forEach(p => bola(p.x,p.y,p.r,p.cor));
  c.restore();
  if(morte > 75 && estado === 'morrendo') ret(0,0,800,450,`rgba(214,40,40,${(morte-75)/25})`);

  texto(`Vidas: ${vidas}   Moedas: ${moedas}`,15,30,20,'left');
  texto(`Fase ${fase+1}: ${f.nome}`,785,30,20,'right');
  const msg = {inicio:['Estrada Afora','Chegue até o caminhão. Pule em cima dos cones!'],
    proxima:['Fase concluída!','Próxima: '+f.nome],
    derrota:['Fim de viagem','Suas vidas acabaram'],
    vitoria:['Entrega feita!',`Você juntou ${moedas} moedas`]}[estado];
  if(msg){
    ret(0,0,800,450,'rgba(20,33,61,.75)');
    texto(msg[0],400,180,48); texto(msg[1],400,235,22); texto('Toque na tela ou aperte espaço',400,310,18);
  }
}

function continuar(){
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  audio.resume();
  if(estado === 'jogo' || estado === 'morrendo') return;
  if(estado === 'derrota' || estado === 'vitoria') novo();
  estado = 'jogo';
}
const mapa = {ArrowLeft:'esq',ArrowRight:'dir',ArrowUp:'pulo',' ':'pulo'};
addEventListener('keydown', e => {
  const k = mapa[e.key]; if(!k) return;
  e.preventDefault(); tecla[k] = true;
  if(k === 'pulo' && !e.repeat) continuar();
});
addEventListener('keyup', e => { if(mapa[e.key]) tecla[mapa[e.key]] = false; });
addEventListener('blur', () => Object.keys(tecla).forEach(k => tecla[k] = false));
document.querySelectorAll('[data-t]').forEach(b => {
  const solta = () => tecla[b.dataset.t] = false;
  b.addEventListener('pointerdown', e => { e.preventDefault(); tecla[b.dataset.t] = true; if(b.dataset.t==='pulo') continuar(); });
  ['pointerup','pointercancel','pointerleave'].forEach(ev => b.addEventListener(ev, solta));
  b.addEventListener('contextmenu', e => e.preventDefault());
});
document.getElementById('tela').addEventListener('pointerdown', continuar);

const botaoSom = document.getElementById('som');
botaoSom.addEventListener('click', () => {
  mudo = !mudo;
  botaoSom.textContent = mudo ? '🔇 Som desligado' : '🔊 Som ligado';
  botaoSom.blur();
});

let ultimo = 0, sobra = 0;
function loop(agora){
  sobra += Math.min(agora-ultimo, 100); ultimo = agora;
  while(sobra >= 1000/60){ atualizar(); sobra -= 1000/60; }
  desenhar();
  requestAnimationFrame(loop);
}
novo();
requestAnimationFrame(loop);
