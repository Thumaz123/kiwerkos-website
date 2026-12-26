'use strict';
{
 const playIcon='<svg class="icon" aria-hidden="true"><use href="#play"/></svg>';
 const turnIcon='<svg class="icon" aria-hidden="true"><use href="#arrow"/></svg>';
 const swap=$('#swap');
 swap.innerHTML='<span>Video vom Treffen <b>· 16 Sek.</b></span><span class="circle">'+playIcon+'</span>';
 swap.ariaLabel='Video vom Stammtisch abspielen, 16 Sekunden';
 swap.onclick=()=>$('.real .watch').click();
 tv.onclick=()=>{if(section===0)swap.click()};
 const album={
  label:'KIWERK OS · Stammtisch',
  frames:[
   [gallery+'runde-neu.webp','Die Runde in Osnabrück','','Gruppenfoto vom KIWERK-Stammtisch im Raum Newton'],
   [root+'meeting-preview/group.webp','Ein weiterer Abend','','Gruppenfoto einer weiteren Runde beim KIWERK-Stammtisch']
  ],
  swaps:['Zweites Foto','Erstes Foto']
 };
 function photoButton(i){
  const [file,,,alt]=album.frames[i];
  const button=document.createElement('button');
  button.setAttribute('aria-haspopup','dialog');
  button.ariaLabel='Gruppenfoto '+(i+1)+' von 2 vergrößern';
  button.innerHTML='<img alt=""><span aria-hidden="true">↗</span>';
  const img=button.querySelector('img');
  img.src=file;
  img.alt=alt;
  button.onclick=()=>showFrame(i,album);
  return button;
 }
 display.removeAttribute('aria-hidden');
 display.inert=true;
 const cover=photoButton(0);
 cover.querySelector('span').textContent='1 / 2  ↗';
 display.replaceChildren(cover);
 const collage=$('#rueckblick figure');
 collage.className='collage';
 collage.replaceChildren(photoButton(1),photoButton(0));
 collage.querySelector('img').loading='lazy';
 $('#group .watch').remove();

 // Lokale, redaktionelle Einblicke. Keine Verbindung zu den gezeigten Anwendungen.
 const stories=[
  {
   label:'Multi-Agenten-System',note:'Claude Code übergibt an Codex',title:'„Codex, du bist dran.“',
   text:'Mitten im Projekt ist das Kontingent von Claude Code aufgebraucht. Wer macht weiter? Im Beispielchat der Product Factory antwortet Codex direkt.',
   frames:[
    ['factory-team.png','Ein Fehler im Test','Was passiert, wenn jemand eine leere Datei hochlädt? Der Prüfer fragt nach. Claude Code übernimmt die Korrektur.','Chat der Product Factory. Der Reviewer bittet darum, leere Dateien abzufangen. Claude Code übernimmt.'],
    ['factory-wechsel.png','Schichtwechsel','Claude Code hat sein Kontingent verbraucht. „Verstanden, ich mache weiter“, antwortet Codex. Beide Ausschnitte stammen aus dem Testchat der Product Factory.','Claude Code schreibt „Codex, du bist dran.“ Codex antwortet „Verstanden, ich mache weiter.“']
   ]
  },
  {
   label:'Klecksi',note:'Ein Kinderspiel mit KI',title:'Frag die Buchfigur',
   text:'Klecksi ist ein Kinderspiel zu einer Buchreihe. Die Kinder stellen den Figuren eigene Fragen. Mithilfe von KI antworten die Figuren. Hier siehst du ein erfundenes Gespräch.',
   frames:[
    ['klecksi-frage.svg','Das Kind fragt','Im Spiel begegnet das Kind einer Figur aus dem Buch und kann ihr eine eigene Frage stellen.','Beispiel für eine Kinderfrage an eine Buchfigur. „Wo geht’s hin?“'],
    ['klecksi-antwort.svg','Die Buchfigur antwortet','Eine KI formuliert die Antwort der Figur. Sie kann auch zurückfragen. Die Skizzen und der Dialog sind zur Veranschaulichung erfunden.','Beispiel für die Antwort einer Buchfigur. „Ans Meer. Kommst du mit?“']
   ],
   open:'Dialog lesen',swaps:['Antwort lesen','Zur Frage']
  },
  {
   label:'Wardrobe AI',note:'Vom Schrank zum Outfit',title:'Was ziehe ich an?',
   text:'Du fotografierst deinen Schrank und wählst „Büro“. Wardrobe AI schlägt dir ein Outfit vor. Die Nummern zeigen, welche vier Teile zusammenpassen.',
   frames:[
    ['wardrobe-schrank.webp','Dein Kleiderschrank','Fürs Büro wählt die App vier der zehn Beispielteile aus. Die Bilder sind KI-generiert und zeigen die Auswahl aus dem Prototyp.','Offener Kleiderschrank mit acht Teilen auf Bügeln und zwei Paar Schuhen. Die vier ausgewählten Teile sind nummeriert.'],
    ['wardrobe-buero.webp','Dein Outfit fürs Büro','Kombiniere das weiße Hemd mit der dunklen Jacke und der schwarzen Stoffhose. Die schwarzen Sneaker machen den Look etwas lockerer.','Die vier Teile als Büro-Outfit nebeneinander auf hellem Leinen. Fotorealistische Visualisierung der Empfehlung.']
   ],
   open:'Outfit ansehen',swaps:['Zum Outfit','Zum Schrank']
  }
 ];
 // Die Koordinaten beziehen sich auf dieselben vier Teile in beiden Bildern.
 const outfit=[
  ['Weißes Hemd',[14,42],[27,27]],
  ['Dunkle Jacke',[54,37],[10,56]],
  ['Schwarze Hose',[88,46],[60,45]],
  ['Schwarze Sneaker',[73,89],[82,61]]
 ];
 const garmentList=$('#ansicht .garments');
 for(const [name] of outfit){
  const item=document.createElement('li');
  item.textContent=name;
  garmentList.append(item);
 }
 function markOutfit(area,which){
  area.replaceChildren(...outfit.map((piece,i)=>{
   const [x,y]=piece[which+1];
   const marker=document.createElement('span');
   marker.textContent=i+1;
   marker.style.left=x+'%';
   marker.style.top=y+'%';
   return marker;
  }));
 }
 const options=all('[data-project]');
 const viewer=$('#ansicht');
 const zoom=$('#ansicht .zoom');
 function focusDetail(active){
  zoom.setAttribute('aria-pressed',String(active));
  zoom.textContent=active?'Ganzes Bild':'Detail';
  $('#ansicht .detailbild').classList.toggle('nah',active);
 }
 zoom.onclick=()=>focusDetail(zoom.getAttribute('aria-pressed')!=='true');
 const actions=document.createElement('div');
 actions.className='actions';
 actions.innerHTML='<button class="try" aria-haspopup="dialog"><svg class="icon" aria-hidden="true"><use href="#out"/></svg>Bilder ansehen</button><button class="other"><span class="circle">'+turnIcon+'</span>Anderes Projekt</button>';
 const kicker=document.createElement('div');
 kicker.className='kicker';
 $('#group .copy').prepend(kicker);
 $('#group .copy').append(actions);
 let current=0,frame=0,openSeries;
 function showFrame(which,story=viewer.open?openSeries:stories[current]){
  openSeries=story;
  frame=which;
  const wardrobe=story===stories[2];
  zoom.hidden=!wardrobe||frame!==0;
  focusDetail(false);
  viewer.toggleAttribute('data-wardrobe',wardrobe);
  garmentList.hidden=!wardrobe;
  const pins=$('#ansicht .pins');
  if(wardrobe)markOutfit(pins,frame);
  else pins.replaceChildren();
  const [file,name,caption,alt]=story.frames[frame];
  const image=viewer.querySelector('img');
  image.src=story===album?file:gallery+'projekte/'+file;
  image.alt=alt;
  $('#serie').textContent=story.label;
  $('#ansicht figcaption b').textContent=(frame+1)+' / 2 · '+name;
  $('#ansicht figcaption span').textContent=caption;
  $('#ansicht .wechsel').textContent=story.swaps?.[frame]||(frame?'Erstes Bild':'Zweites Bild');
  if(!viewer.open)viewer.showModal();
 }
 $('#ansicht .wechsel').onclick=()=>showFrame(1-frame);
 viewer.onkeydown=e=>{
  if(['ArrowRight','ArrowLeft'].includes(e.key)&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
   e.preventDefault();
   showFrame(1-frame);
  }
 };
 viewer.onclick=e=>{
  const r=viewer.getBoundingClientRect();
  if(e.target===viewer&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))viewer.close();
 };
 $('.try').onclick=()=>showFrame(0);
 $('.other').onclick=()=>go(2);
 const panels=all('.screen').map((el,i)=>{
  el.removeAttribute('aria-hidden');
  el.inert=true;
  const button=document.createElement('button');
  button.setAttribute('aria-haspopup','dialog');
  button.innerHTML='<img alt=""><span class="pins" aria-hidden="true"></span>';
  button.onclick=()=>showFrame(i);
  el.replaceChildren(button);
  return button;
 });
 function choose(index){
  current=index;
  const story=stories[index];
  options.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
  kicker.textContent='0'+(index+1)+' / 03  ·  '+story.label;
  $('#group h2').textContent=story.title;
  $('#group p').textContent=story.text;
  $('.try').lastChild.textContent=story.open||'Bilder ansehen';
  panels.forEach((button,i)=>{
   const [file,name]=story.frames[i];
   button.ariaLabel=story.label+' · '+name+' vergrößern';
   button.querySelector('img').src=gallery+'projekte/'+file;
   const pins=button.querySelector('.pins');
   if(index===2)markOutfit(pins,i);
   else pins.replaceChildren();
  });

 }
 options.forEach((btn,i)=>{
  const label=btn.querySelector('span');
  label.textContent=stories[i].label;
  const note=document.createElement('small');
  note.textContent=stories[i].note;
  label.append(note);
  btn.onclick=()=>go(3+i);
 });
 showStory=choose;
 const labels=['Start','Ablauf','Projekte',...stories.map(story=>story.label),'Treffen'];
 $('#stations').replaceChildren(...labels.map((label,i)=>{
  const button=document.createElement('button');
  button.ariaLabel=label;
  button.onclick=()=>go(i);
  return button;
 }));
 choose(0);
 shownStory=3;
 ride.classList.add('projektfolge');
 function followLink(){
  const target={'#projekte':2,'#ideen':2,'#praxis':2,'#beispiele':2,'#anwendungen':2,'#treffen':lastStop,'#willkommen':0}[location.hash];
  if(target!==undefined)go(target);
 }
 addEventListener('hashchange',followLink);followLink();
 for(const el of all('header nav button,#navigation nav button')){
  if(el.dataset.go==='1'){
   if(el.closest('header')){
    el.textContent='Projekte';
    el.onclick=()=>go(2);
   }else el.textContent='Ablauf';
  }else if(el.dataset.go==='2'){
   el.textContent='Projekte';
  }else if(el.dataset.go==='3'){
   el.onclick=()=>{
    nav.close();
    clearTimeout(settle);
    flight=null;
    const target=$('#rueckblick');
    target.tabIndex=-1;
    target.focus({preventScroll:true});
    target.scrollIntoView({behavior:calm.matches?'instant':'smooth'});
   };
  }
 }
}
