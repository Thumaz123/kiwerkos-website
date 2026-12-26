'use strict';
const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)];
const nextLabels=['Zum Ablauf','Projekte wählen','Zum KI-Team','Klecksi','Wardrobe AI','Zum Treffen','Rückblick'];
const compact=matchMedia('(max-aspect-ratio:1/1), (max-width:720px)');
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const world=$('#world'), ride=$('#fahrt'), stage=$('.stage'), shade=$('#shade');
const room=$('#room'), ctx=room.getContext('2d',{alpha:false}), glass=$('#glass'), gx=glass.getContext('2d');
const paper=$('#paper'), display=$('#computer'), tv=$('#tv'), date=$('#date');
const pages=[$('#entry'),$('#project'),$('#flip'),$('#group'),date];
const root='assets/images/',gallery='assets/werkstatt/';
const booking=$('#entry .ticket');
for(const link of all('.ticket')){
 link.href=booking.href;
 link.firstChild.textContent=booking.firstChild.textContent;
}
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
const between=(a,b,x)=>ease(clamp((x-a)/(b-a)));
const nav=$('#navigation'),film=$('#film'),video=$('video');
$('.menu').onclick=()=>nav.showModal();
for(const dialog of [nav,film])dialog.onclick=e=>{
 const r=dialog.getBoundingClientRect();
 if(e.target===dialog&&(e.clientX<r.x||e.clientX>r.right||e.clientY<r.y||e.clientY>r.bottom))dialog.close();
};
all('.watch').forEach(btn=>btn.onclick=()=>{film.showModal();video.play().catch(()=>{});});
film.onclose=()=>video.pause();
film.oncancel=()=>video.pause();
all('dialog .close').forEach(button=>button.onclick=()=>button.closest('dialog').close());
document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause()});

// Originale Bildfolgen, jeweils nur eine Auflösung und ein kleines Fenster im Speicher.
let w,h,portrait,source,sw,sh,cache,stamp=0,painted=0,lastWanted=0;
let pos=0,goal=0,section=-1,flight=null,raf=0,settle,focusAtEnd=false;
let dx=0,dy=0,mx=0,my=0;
const stops=[16,49,85,121,157];
const lastStop=6;
const camera=at=>at<=3?at:3+Math.max(0,at-(lastStop-1));
let showStory,shownStory=-1,activeStep=-1;
const rail=$('.rail');
function load(n){
 if(cache.has(n))return cache.get(n);
 const pic=new Image(), record={pic,ready:false};
 const version=stamp;
 cache.set(n,record);
 pic.decoding='async';
 pic.onload=async()=>{
  try{await pic.decode()}catch{}
  record.ready=true;
  if(version===stamp&&Math.abs(n-lastWanted)<Math.abs(painted-lastWanted))request();
 };
 pic.onerror=()=>{if(version===stamp&&n===lastWanted)$('#error').hidden=false};
 pic.src=frameSource(n)+'frame-'+String(n).padStart(4,'0')+'.webp';
 return record;
}
function get(n){
 const dir=n<lastWanted?-1:1;
 lastWanted=n;
 const best=load(n);
 if(!calm.matches&&(flight||Math.abs(pos-Math.round(pos))>.01)){
  for(let k=1;k<=5;k++)if(n+k*dir<=157&&n+k*dir>=16)load(n+k*dir);
 }
 if(cache.size>24)for(const id of cache.keys())if(Math.abs(id-n)>10)cache.delete(id);
 if(best.ready)return n;
 let found=painted;
 for(const [id,r] of cache)if(r.ready&&(!found||Math.abs(id-n)<Math.abs(found-n)))found=id;
 return found;
}
function reflection(n){
 const version=stamp;
 const img=new Image();
 gx.clearRect(0,0,sw,sh);
 if(![16,121,157].includes(n))return;
 img.onload=()=>{
  if(painted!==n||stamp!==version)return;
  const [screen,,,left,right]=geometry(n);
  gx.save();gx.beginPath();
  for(const quad of n===121?[left,right]:[screen]){
   quad.forEach(([x,y],i)=>i?gx.lineTo(x,y):gx.moveTo(x,y));gx.closePath();
  }
  gx.clip();gx.drawImage(img,...frameRect(n));gx.restore();
 };
 img.src=frameSource(n)+'glass-'+String(n).padStart(4,'0')+'.webp';
}
// Beide Kameras haben denselben Standpunkt mit unterschiedlichem Bildausschnitt.
// Die obere Laptopkante ist in beiden Projektionen vermessen. Damit passt die
// Querformat-Aufnahme bis zum Schwenk aus dem TV nahtlos ins mobile Koordinatensystem.
const opening=[];
for(let n=16;n<44;n++){
 const [tvWide,laptop]=flaechen.breit[n],mobile=flaechen.hoch[n];
 const [a,b]=laptop,[c,d]=mobile[1];
 const scale=(d[0]-c[0])/(b[0]-a[0]);
 const x=c[0]-scale*a[0],y=c[1]-scale*a[1];
 const screen=tvWide.map(([u,v])=>[x+scale*u,y+scale*v]);
 opening[n]={rect:[x,y,1280*scale,720*scale],planes:[screen,...mobile.slice(1)]};
}
function frameSource(n){return portrait&&opening[n]?root+'home-rebuild/':source}
function frameRect(n){return portrait&&opening[n]?opening[n].rect:[0,0,sw,sh]}
function geometry(n){return portrait?(opening[n]?.planes||flaechen.hoch[n]):flaechen.breit[n]}
// Homographie der vorhandenen KIWERK-Bildschirme. DOM-Schaltflächen bleiben echte Trefferflächen.
function place(el,points,width,height){
 if(!points){el.hidden=true;return}
 const [[x,y],[a,b],[c,d],[e,f]]=points;
 const den=(a-c)*(f-d)-(e-c)*(b-d);
 if(Math.abs(den)<.001){el.hidden=true;return}
 const u=((x-a+c-e)*(f-d)-(y-b+d-f)*(e-c))/den;
 const v=((y-b+d-f)*(a-c)-(x-a+c-e)*(b-d))/den;
 el.hidden=false;
 el.style.transform='matrix3d('+[(a-x+u*a)/width,(b-y+u*b)/width,0,u/width,(e-x+v*e)/height,(f-y+v*f)/height,0,v/height,0,0,1,0,x,y,0,1].join(',')+')';
}
function cutPaper(el,cut){
 if(!cut){el.style.clipPath='';return}
 const [top,x,y,left]=cut;
 el.style.clipPath=`polygon(0 0,100% 0,100% ${top}%,${x}% ${y}%,${left}% 100%,0 100%)`;
}
function drawFrame(n){
 if(!n||painted===n)return;
 painted=n;room.dataset.frame=n;
 $('#error').hidden=true;
 ctx.fillStyle='#151310';ctx.fillRect(0,0,sw,sh);
 ctx.drawImage(cache.get(n).pic,...frameRect(n));
 const [monitor,laptop,board,left,right,frontLid,backLid]=geometry(n);
 // Der originale TV verschwindet beim Schwenk hinter der Kamera.
 place(tv,n<44?monitor:null,960,540);
 place(paper,board,680,850);
 cutPaper(paper,frontLid);
 cutPaper(paper.firstElementChild,backLid);
 place(display,laptop,960,590);
 for(const [el,q] of [[$('#people'),left],[$('#conversation'),right]])place(el,q,720,442);
 reflection(n);
}
function init(){
 const wasPortrait=portrait;
 w=stage.clientWidth;h=stage.clientHeight;portrait=compact.matches;
 const folder=portrait?'board/':w<=1024?'mobile/':'';
 const base=root+'home-rebuild/'+folder;
 if(base!==source){
  source=base;sw=portrait?720:1280;sh=portrait?1280:720;
  world.style.width=sw+'px';world.style.height=sh+'px';
  tv.style.width='960px';tv.style.height='540px';
  for(const c of [room,glass]){c.width=sw;c.height=sh}
  stamp++;cache=new Map();painted=0;
 }
 if(wasPortrait!==undefined&&wasPortrait!==portrait&&pos>0)ride.classList.add('tour');
 request();
}
function pose(i){
 const full=Math.max(w/sw,h/sh);
 if(portrait){
  const entry=Math.min(w/470,Math.max(w/620,h/895));
  const lap=Math.max(w/714,Math.min(w/505,h/810));
  const pad=Math.min(w/430,Math.max(0.61,(h-280)/480));
  const group=Math.max(w/716,h/1390);
  return [
   [entry,w/2-380*entry,Math.min(.263*h,h-430)-332*entry],
   [lap,w/2-364*lap,.313*h-334*lap],
   [pad,w/2-369*pad,.338*h-300*pad],
   [group,w/2-360*group,.32*h-330*group],
   [full,w/2-360*full,.45*h-496*full]
  ][i];
 }
 const hero=Math.max(w/1190,h/765);
 const lap=Math.max(w/1260,h/795);
 const pad=Math.min(w/935,h/903);
 const together=Math.min(w/1220,h/682);
 return [
  [hero,.714*w-716*hero,.34*h-261*hero],
  [lap,.681*w-793*lap,.465*h-393*lap],
  [pad,.682*w-752*pad,.48*h-320*pad],
  [together,w/2-640*together,.305*h-228*together],
  [full*.87,w/2-640*full*.87,h/2-360*full*.87]
 ][i];
}
function draw(track){
 // Die drei Projekte teilen sich denselben Kamerastand am Tisch.
 // Der direkte Weg vom Flipchart überspringt die übrigen Projekte.
 const direct=flight?.selected;
 const pos=direct ? 2+(track-2)/(direct-2) : camera(track);
 const step=direct&&pos>=2.5?direct:direct?2:Math.round(track);
 const story=direct||clamp(step,3,lastStop-1);
 if(showStory&&story!==shownStory){
  showStory(story-3);
  shownStory=story;
 }
 const i=Math.min(3,Math.floor(pos)), part=pos-i;
 const t=between(.15,i===3?.7:.85,part),open=i===3?between(.72,.995,part):0;
 const desired=Math.round(mix(stops[i],stops[i+1],t));
 const n=get(desired);
 if(n)drawFrame(n);
 const start=pose(i),end=pose(i+1);
 let [scale,x,y]=start.map((a,j)=>mix(a,end[j],t));
 // Letzte Annäherung an das Glas. Der Inhalt bleibt beim Übergang im DOM.
 const zoom=mix(1,portrait?3.12:1.56,open);
 const focusY=portrait?496:360;
 x-=(zoom-1)*scale*sw/2;y-=(zoom-1)*scale*focusY;
 scale*=zoom;
 const hover=1-between(0,.27,pos);
 x+=dx*hover;y+=dy*hover;
 tv.style.setProperty('--glint',55+dx*3+'%');
 world.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+scale+')';
 const toScreen=([a,b])=>[a*scale+x,b*scale+y];
 const active=Math.round(pos),dist=Math.abs(pos-active);
 const reading=!direct&&track>3&&track<lastStop-1;
 const visible=reading?1-between(.22,.50,Math.abs(track-step)):1-between(.14,.36,dist);
 // Im Raumbild stehen bereits Texte. Nur der Inhalt darf ausblenden,
 // die dunkle Fläche darunter bleibt in jedem Einzelbild deckend.
 for(const content of all('.screen button'))content.style.opacity=reading?visible:1;
 const nearGroup=between(2.22,2.95,pos);
 const shadeEnd=1-between(3.21,3.8,pos);
 const base='21,19,16';
 const black=a=>'rgba('+base+','+a+')';
 const gradient=(angle,stops)=>'linear-gradient('+angle+'deg,'+stops.map(([a,b])=>black(a)+' '+b+'%').join(',')+')';
 const boardView=1-between(0,.65,Math.abs(2-pos));
 const laptopView=1-between(0,.65,Math.abs(1-pos));
 const left=Math.max(0,100*x/w)+.35;
 const side=portrait?'':','+gradient(90,[[1,left],[.93*(1-nearGroup),Math.max(left+1,23)],[.72*(1-nearGroup),36],[.05,52],[0,71]]);
 const [,startY,,length]=frameRect(n);
 const top=Math.max(0,100*(y+startY*scale)/h)+.5;
 const floor=Math.min(100,((startY+length)*scale+y)/h*100-1);
 const foot=Math.min(floor-4,portrait?mix(49+9*laptopView,71,boardView):mix(94,66,nearGroup));
 const light=gradient(180,[[1,Math.max(top,9*laptopView)],[.05,Math.max(top+10,portrait?16:21)],[0,Math.min(foot-9,portrait?32+8*laptopView+22*boardView:58-10*nearGroup+16*boardView)],[.94,foot],[1,Math.min(foot+16,floor)]]);
 const edge=gradient(90,[[1,left-1],[0,left+5],[0,Math.min(94,(x+sw*scale)/w*100-6)],[1,Math.min(102,(x+sw*scale)/w*100)]]);
 shade.style.background=light+(portrait?'':side)+','+edge;
 shade.style.opacity=shadeEnd;
 $('#tone').style.opacity=shadeEnd;
 if(pos>=3.15&&n>=121&&geometry(n)[0]){
  const corners=geometry(n)[0].map(toScreen);
  const fit=Math.min(w/sw,(h-(portrait?92:105))/sh);
  const final=[[0,0],[sw,0],[sw,sh],[0,sh]].map(([u,v])=>[w/2+(u-sw/2)*fit,h/2+(v-sh/2)*fit]);
  const last=between(0,1,open);
  const coords=corners.map((q,id)=>q.map((v,k)=>{
   const center=k?h*.5:w*.5;
   const unzoomed=(v-center)/zoom+center;
   return mix(unzoomed,final[id][k],last);
  }));
  place(date,coords,sw,sh);
  date.style.setProperty('--bleed',open*open*600+'px');
  date.style.opacity=clamp((pos-3.15)*9);
  $('.scene').style.opacity=1-last;
  stage.style.background='#191c1e';
 }else{date.hidden=true;$('.scene').style.opacity=1;stage.style.background=''}
 pages.slice(0,4).forEach((page,j)=>{
  page.style.opacity=j===active?visible:0;
  if(!calm.matches)page.style.transform='translateY('+clamp((j-pos)*60,-22,22)+'px)';
 });
 if(activeStep!==step||section!==active){
  activeStep=step;
  section=active;
  $('#next span').textContent=nextLabels[step];
  all('#stations button').forEach((el,j)=>{if(j===step)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current')});
 }
 pages.forEach((p,j)=>p.inert=section!==j||visible<.5);
 paper.inert=!(active===2&&visible>=.5&&n===85||!portrait&&active===0&&n===16);
 display.inert=!(active===1&&visible>=.5&&n===49);
 for(const panel of all('.screen'))panel.inert=!(active===3&&visible>=.5&&n===121);
 rail.inert=pos<.24;rail.style.opacity=between(.25,.55,pos);
 $('#stations').style.setProperty('--progress',track*100/lastStop+'%');
 if(focusAtEnd&&!flight&&Math.abs(track-goal)<.01){
  focusAtEnd=false;
  (section===2?$('#paper h2'):pages[section].querySelector('h1,h2')).focus({preventScroll:true});
 }
}
const range=()=>ride.offsetHeight-stage.offsetHeight;
function tick(now){
 raf=0;
 if(flight){
  const q=clamp((now-flight.start)/flight.duration);
  pos=goal=mix(flight.from,flight.to,ease(q));
  window.scrollTo(0,range()*pos/lastStop);
  if(q===1)flight=null;
 }else if(calm.matches)pos=goal;
 else pos+=clamp((goal-pos)*.19,-.137,.137);
 if(Math.abs(pos-goal)<.001)pos=goal;
 dx+=(mx-dx)*.11;dy+=(my-dy)*.11;
 draw(pos);
 if(flight||pos!==goal||Math.abs(dx-mx)+Math.abs(dy-my)>.1)request();
}
function request(){if(!raf)raf=requestAnimationFrame(tick)}
function stop(){
 if(flight){flight=null;focusAtEnd=false;onScroll()}
}
function onScroll(){
 $('header').classList.toggle('solid',scrollY>range()+20);
 if(flight||range()<=0)return;
 // Auch ein schneller Rückweg aus dem frei scrollbaren Bereich endet am Termin.
 if(fromBelow&&scrollY<range()-.5){scrollTo(0,range());return}
 const at=clamp(scrollY/range()*lastStop,0,lastStop);
 const target=calm.matches?Math.round(at):at;
 if(Math.abs(target-goal)<.002)return;
 goal=target;
 clearTimeout(settle);
 // Ruheposition ohne Eingriff in die native Scrollposition.
 settle=setTimeout(()=>{if(!flight){goal=Math.round(goal);request()}},205);
 request();
}
function go(next){
 fromBelow=false;nav.close();clearTimeout(settle);
 if(next>lastStop){document.querySelector('#rueckblick').scrollIntoView({behavior:calm.matches?'instant':'smooth'});return}
 next=clamp(next,0,lastStop);
 const selected=(pos===2&&next>=3&&next<lastStop?next:next===2&&Number.isInteger(pos)&&pos>=3&&pos<lastStop?pos:null);
 if(portrait&&!calm.matches)ride.classList.toggle('tour',next!==0||pos!==0);
 focusAtEnd=true;
 if(calm.matches||scrollY>range()+20||(!selected&&Math.abs(pos-next)>1.05)){
  flight=null;
  pos=goal=next;scrollTo(0,range()*pos/lastStop);
 }else{
  flight={from:pos,to:next,start:performance.now(),selected,duration:next===lastStop?1650:next===0?970:camera(pos)===3&&camera(next)===3?480:1270};
  load(stops[camera(next)]);
 }
 if(next===0&&portrait){ride.classList.remove('tour');flight=null;pos=goal=0;scrollTo(0,0)}
 request();
}
all('[data-go]').forEach(el=>el.onclick=e=>{e.preventDefault();go(+el.dataset.go===4?lastStop:+el.dataset.go)});
$('#back').onclick=()=>go(activeStep-1);
$('#next').onclick=()=>go(activeStep+1);
addEventListener('scroll',onScroll,{passive:true});
// Im Rundgang übernimmt eine vertikale Geste genau eine Fahrt. Erst der
// nächste Kontakt darf die nächste Station ansteuern, auch bei langem Nachlauf.
let swipe=null,fromBelow=false;
addEventListener('pointerdown',e=>{
 if(e.pointerType==='mouse'){fromBelow=false;stop()}
},{passive:true});
addEventListener('touchstart',e=>{
 swipe=null;
 if(e.touches.length!==1||$('dialog[open]')||window.visualViewport?.scale>1.01)return;
 fromBelow=scrollY>range()+2;
 if(fromBelow||range()<=0)return;
 const finger=e.touches[0];
 swipe={x:finger.clientX,y:finger.clientY,step:Math.max(0,activeStep),used:!!flight};
},{passive:true});
addEventListener('touchmove',e=>{
 if(!swipe||e.touches.length!==1||window.visualViewport?.scale>1.01)return;
 const dx=swipe.x-e.touches[0].clientX,dy=swipe.y-e.touches[0].clientY;
 if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)&&!swipe.used){swipe=null;return}
 if(e.cancelable)e.preventDefault();
 if(swipe.used||Math.abs(dy)<32)return;
 swipe.used=true;
 const next=swipe.step+Math.sign(dy);
 if(!flight&&next>=0)go(next);
},{passive:false});
for(const type of ['touchend','touchcancel'])addEventListener(type,()=>{swipe=null},{passive:true});
// Ein Mausradimpuls startet die komplette Fahrt. Nachlauf gehört zur selben Geste.
let lastWheel=-Infinity,wheelSum=0,wheelUsed=false;
addEventListener('wheel',e=>{
 if(e.ctrlKey||e.metaKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY)||$('dialog[open]'))return;
 fromBelow=false;
 const end=range();
 if(end<=0)return;
 const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
 // Beim Zurückrollen aus dem Rückblick am Termin anhalten.
 if(scrollY>end+2){
  if(scrollY+delta<=end+2){
   e.preventDefault();
   lastWheel=performance.now();wheelUsed=true;
   scrollTo(0,end);
  }
  return;
 }
 e.preventDefault();
 const now=performance.now();
 if(now-lastWheel>240){wheelUsed=false;wheelSum=0}
 lastWheel=now;
 if(flight){wheelUsed=true;return}
 if(wheelUsed)return;
 wheelSum+=delta;
 if(Math.abs(wheelSum)<30)return;
 wheelUsed=true;
 const next=Math.max(0,activeStep)+Math.sign(wheelSum);
 if(next>=0)go(next);
},{passive:false});
addEventListener('keydown',e=>{
 if($('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey)return;
 fromBelow=false;
 if(['PageUp','PageDown','ArrowDown','ArrowUp','Home','End',' '].includes(e.key))stop();
 if(scrollY<=range()+5&&['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();go(activeStep+(e.key==='ArrowRight'?1:-1));
 }
});
addEventListener('pointermove',e=>{
 if(portrait||calm.matches||pos>.1||e.pointerType!=='mouse'||scrollY>40)return;
 mx=(.5-e.clientX/w)*17;my=(.5-e.clientY/h)*10;request();
},{passive:true});
addEventListener('resize',init);
calm.onchange=()=>{stop();pos=goal=Math.round(pos);init();scrollTo(0,range()*pos/lastStop)};
init();onScroll();
