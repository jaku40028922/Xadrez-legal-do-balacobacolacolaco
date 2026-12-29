import {Chess} from '/lib/chess.js';
const NAME={p:'peão',n:'cavalo',b:'bispo',r:'torre',q:'dama',k:'rei'};
const T={
 zuleide:{n:'Vó Zuleide',pitch:1.25,rate:.92,skin:'#e8b796',hair:'#dcd8ea',coat:'#c2558a',extra:'<circle cx="60" cy="18" r="13" fill="#dcd8ea"/><g fill="none" stroke="#4a3b55" stroke-width="2"><circle cx="49" cy="55" r="9"/><circle cx="71" cy="55" r="9"/><path d="M58 55h4"/></g>',
  good:['Ai que orgulho da vovó!','Isso, meu bem, muito bonito.'],ok:['Tá direitinho, meu anjo.','Serve, mas come um bolinho e pensa mais.'],bad:['Menino, o que foi isso?','Na minha época isso dava chinelada no tabuleiro.']},
 boris:{n:'Mestre Bóris',pitch:.55,rate:.85,skin:'#d9a78a',hair:'#3b3346',coat:'#3d4a63',extra:'<path d="M38 70q22-10 44 0q-4 30-22 32q-18-2-22-32z" fill="#3b3346"/>',
  good:['Correto. Muito correto.','Aceitável para um campeão.'],ok:['Jogável. Sem brilho.','Há ideias melhores.'],bad:['Lamentável.','O tabuleiro chora em silêncio.']},
 tico:{n:'Professor Tico',pitch:1.6,rate:1.2,skin:'#a9704f',hair:'#221a1a',coat:'#e58f2a',extra:'<path d="M32 40q4-34 30-30q28-2 26 30q-28-14-56 0z" fill="#d93f3f"/><path d="M84 36h20v6H82z" fill="#d93f3f"/>',
  good:['AÍ SIM! Que lance, parceiro!','Amassou demais!'],ok:['Suave, segue o jogo!','De boa, mas dá pra mais!'],bad:['Eita, deu ruim!','Não, não, não, volta isso!']},
 clank:{n:'Clanker 3000',pitch:.1,rate:1,skin:'#9fb4c7',hair:'#667a90',coat:'#566b82',extra:'<path d="M60 24V6" stroke="#667a90" stroke-width="4"/><circle cx="60" cy="7" r="6" fill="#ffc857"/><rect x="38" y="46" width="44" height="18" rx="6" fill="#142033"/><circle cx="49" cy="55" r="4" fill="#4ff0d0"/><circle cx="71" cy="55" r="4" fill="#4ff0d0"/>',
  good:['Bip. Desempenho humano surpreendente.','Aprovado pelos meus circuitos.'],ok:['Bip. Lance processado. Mediano.','Eficiência razoável, unidade de carbono.'],bad:['Alerta! Erro humano detectado.','Meus circuitos sentiram dor.']}};
const WHY={brilliant:'É um sacrifício que funciona.',great:'Era praticamente o único lance que segurava tudo.',best:'É o lance que o motor escolheria.',excellent:'Quase idêntico ao melhor.',good:'Mantém a posição saudável.',book:'É teoria de abertura conhecida.',inaccuracy:'Deixou escapar um pouco de vantagem.',mistake:'Piorou bastante a sua posição.',miss:'O adversário errou e você não aproveitou.',blunder:'Entregou muita coisa de uma vez.'};
const $=id=>document.getElementById(id),pick=(a,i)=>a[i%a.length];
let who='zuleide',voice=localStorage.voice!=='0',auto=false,state=null,last='';
function explain(){
  const {history,view,grades,bests}=state,m=history[view-1],g=grades[view-1],t=T[who];
  const mood=['brilliant','great','best','excellent'].includes(g)?'good':['good','book'].includes(g)?'ok':'bad';
  const act=m.san.includes('#')?'Xeque-mate!':m.san.startsWith('O-O')?'Rocou, o rei foi se proteger.':`${m.color==='w'?'As brancas':'As pretas'} levaram ${NAME[m.piece]} para ${m.to}${m.captured?', capturando '+NAME[m.captured]:''}${m.san.includes('+')?', com xeque':''}.`;
  let tip='';const b=bests[view-1];
  if(b&&(mood==='bad'||g==='good')){try{const c=new Chess(m.before),x=c.move({from:b.slice(0,2),to:b.slice(2,4),promotion:b[4]});if(x.san!==m.san)tip=` Melhor era ${NAME[x.piece]} em ${x.to}.`}catch{}}
  if(mood==='bad'){const r=new Chess(m.after).moves({verbose:true}).find(x=>x.to===m.to&&x.captured);if(r)tip+=` Cuidado: a peça em ${m.to} pode ser capturada.`}
  return {mood,text:`${pick(t[mood],view)} ${act} ${m.san.includes('#')?'Fim de papo.':WHY[g]}${tip}`};
}
function face(){const t=T[who],bot=who==='clank';
  const shade=(d,f)=>`<path d="${d}" fill="${f}"/>`;
  const arm=(cls,d,x)=>`<g class="arm ${cls}"><path d="${d}" fill="none" stroke="${t.coat}" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(${x} 150)"><circle r="10" fill="${t.skin}"/><path d="M-6-6v-8M0-8v-9M6-6v-8" stroke="${t.skin}" stroke-width="5" stroke-linecap="round"/></g></g>`;
  $('avatar').innerHTML=`<svg viewBox="0 0 200 200" role="img" aria-label="${t.n}">
  <defs><radialGradient id="lit" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></radialGradient></defs>
  <circle cx="100" cy="100" r="88" fill="${t.coat}" opacity=".2"/><ellipse cx="100" cy="194" rx="66" ry="6" fill="#0005"/>
  <g class="body">${shade('M52 195q2-68 48-68t48 68z',t.coat)}${shade('M52 195q2-68 48-68t48 68z','url(#lit)')}${shade('M82 130l18 24 18-24z','#f6f1ff')}${shade('M95 138h10l5 26-10 10-10-10z',who==='zuleide'?'#ffc857':'#2b2748')}
  <rect x="89" y="112" width="22" height="24" rx="8" fill="${t.skin}"/>
  <g class="head">${bot?'':`<circle cx="57" cy="80" r="10" fill="${t.skin}"/><circle cx="143" cy="80" r="10" fill="${t.skin}"/>`}
  <g transform="translate(16 20) scale(1.4)"><circle cx="60" cy="56" r="34" fill="${t.skin}"/><circle cx="60" cy="56" r="34" fill="url(#lit)"/>${shade('M27 52q0-32 33-32t33 32q-12-20-33-18t-33 18z',t.hair)}
  ${bot?'':`<g class="eyes"><ellipse cx="49" cy="55" rx="5.5" ry="6" fill="#fff"/><ellipse cx="71" cy="55" rx="5.5" ry="6" fill="#fff"/><g class="iris" fill="#1d1a31"><circle cx="49" cy="56" r="3"/><circle cx="71" cy="56" r="3"/></g></g><path d="M60 59q5 8-1 9" fill="none" stroke="#0004" stroke-width="2" stroke-linecap="round"/><g fill="#ff5d7a" opacity=".3"><circle cx="39" cy="68" r="5"/><circle cx="81" cy="68" r="5"/></g>`}
  ${t.extra}
  <g stroke="${bot?'#4ff0d0':who==='zuleide'?'#8d86a8':t.hair}" stroke-width="3.5" stroke-linecap="round"><path class="brow l" d="M42 44q7-4 13 0"/><path class="brow r" d="M65 44q6-4 13 0"/></g>
  <path class="smile" d="M49 74q11 10 22 0" fill="none" stroke="#7a2638" stroke-width="3" stroke-linecap="round"/><path class="frown" d="M50 80q10-9 20 0" fill="none" stroke="#7a2638" stroke-width="3" stroke-linecap="round"/><ellipse class="mouth" cx="60" cy="77" rx="8" ry="4" fill="#7a2638"/></g></g>
  ${arm('left','M66 150Q40 160 42 150',42)}${arm('right','M134 150Q160 160 158 150',158)}</g></svg>`}
let timer;
function say(){
  const box=$('coach'),{mood,text}=explain();
  speechSynthesis?.cancel();clearTimeout(timer);box.className=mood;void box.offsetWidth;box.classList.add('talk');$('bubble').textContent=text;
  const done=()=>{box.classList.remove('talk');if(auto&&state.view<state.history.length)timer=setTimeout(()=>state.go(state.view+1),700);else if(auto){auto=false;$('play').textContent='▶ Aula completa'}};
  const read=Math.max(2500,text.length*65);
  if(!voice||!window.speechSynthesis){timer=setTimeout(done,read);return}
  const u=new SpeechSynthesisUtterance(text),t=T[who],pt=speechSynthesis.getVoices().filter(v=>v.lang.startsWith('pt'));
  u.lang='pt-BR';u.pitch=t.pitch;u.rate=t.rate;
  const male=/daniel|antonio|felipe|ricardo|male/i,fem=/maria|francisca|luciana|female/i;
  u.voice=pt.find(v=>(who==='zuleide'?fem:male).test(v.name))||pt[0]||null;
  let ended=false;const end=()=>{if(ended)return;ended=true;clearTimeout(timer);done()};
  u.onend=end;u.onerror=end;timer=setTimeout(end,read*2);speechSynthesis.speak(u);
}
window.aula=s=>{state=s;const on=s.grades.length>0;$('coach').hidden=!on;
  if(!on){auto=false;last='';clearTimeout(timer);window.speechSynthesis?.cancel();return}
  if(!$('avatar').firstChild)face();
  if(!s.view){$('bubble').textContent='Clique num lance ou em Aula completa.';return}
  const key=s.view+who+s.history[s.view-1].after;if(key!==last){last=key;say()}};
$('pick').innerHTML=Object.entries(T).map(([k,t])=>`<option value="${k}">${t.n}</option>`).join('');
$('pick').onchange=e=>{who=e.target.value;face();last='';window.aula(state)};
$('mute').onclick=()=>{voice=!voice;localStorage.voice=voice?'1':'0';$('mute').textContent=voice?'🔊':'🔇';last='';window.aula(state)};
$('mute').textContent=voice?'🔊':'🔇';
$('prev').onclick=()=>state.go(Math.max(1,state.view-1));
$('next').onclick=()=>state.go(Math.min(state.history.length,state.view+1));
$('play').onclick=()=>{auto=!auto;$('play').textContent=auto?'⏸ Pausar':'▶ Aula completa';if(auto){last='';state.go(1)}};
