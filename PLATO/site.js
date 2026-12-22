'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const svg=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const text=(s,val)=>$(s).textContent=val;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const tasks=[
 ['flower','Flower insertion','10×','10×'],
 ['tie','Cable-tie threading','30×','6×'],
 ['belt','Conveyor sorting','2×','5×'],
 ['hand','Dexterous grasping','1×','4×']
];
const label=t=>t[1];
const names=()=>tasks.map(label);
function tabs(id,labels,index,change){
 const box=$(id);
 function render(){
  const items=labels();
  box.innerHTML=items.map((a,i)=>'<button aria-pressed="'+(i===index)+'">'+a+'</button>').join('');
  [...box.children].forEach((btn,i)=>btn.onclick=()=>{
   if(i===index)return;
   index=i;
   [...box.children].forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
   change(i);
  });
  change(index);
 }
 render();
}
const observed=[];
function observe(node,update){
 let inView=false;
 const refresh=()=>{
  const r=node.getBoundingClientRect();
  inView=r.bottom>0&&r.top<innerHeight;
  update(inView&&!document.hidden&&!$('#cinema').open)
 };
 new IntersectionObserver(refresh,{threshold:[0,.12]}).observe(node);
 observed.push(refresh);
 return refresh;
}
const refreshAll=()=>observed.forEach(f=>f());
document.addEventListener('visibilitychange',refreshAll);
const play=v=>{
 v.muted=true;
 v.play().catch(err=>{
  if(err.name==='NotAllowedError'&&v.closest('.reel')){
   reelsPaused=true;
   $$('.reel video').forEach(clip=>clip.pause());
   reelCopy()
  }
 })
};
const mmss=v=>isFinite(v)?Math.floor(v/60)+':'+String(Math.floor(v%60)).padStart(2,'0'):'0:00';
const cinema=$('#cinema'),film=$('#film');
function watch(i){
 const t=tasks[i];
 if(!cinema.open)cinema.showModal();
 refreshAll();
 text('#filmTitle',label(t));
 const stem='media/'+t[0];
 film.poster=stem+'.jpg';film.src=stem+'.mp4';film.muted=true;film.play().catch(()=>{});
 $('#queue').replaceChildren();
 tasks.forEach((task,j)=>{
  const b=document.createElement('button');b.textContent=label(task);
  b.setAttribute('aria-pressed',i===j);b.onclick=()=>watch(j);$('#queue').append(b)
 });
 text('#filmNote','Footage at '+t[2]);
}
$('#close').onclick=()=>cinema.close();
cinema.onclick=e=>{if(e.target===cinema){const r=cinema.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)cinema.close()}};
cinema.onclose=()=>{film.pause();film.removeAttribute('src');film.load();refreshAll()};
$('#reels').innerHTML=tasks.map(([id,,speed])=>'<button class="reel"><span class="reel-speed">'+speed+'</span><video loop muted playsinline preload="metadata" src="media/'+id+'.mp4" poster="media/'+id+'.jpg"></video><span class="name"><span></span>'+svg('play')+'</span></button>').join('');
let reelsPaused=reduced;
const refreshReels=observe($('#reels'),on=>$$('.reel video').forEach(v=>on&&!reelsPaused?play(v):v.pause()));
$$('.reel').forEach((b,i)=>{b.onclick=()=>watch(i)});
function reelCopy(){
 $$('.reel .name span').forEach((s,i)=>s.textContent=label(tasks[i]));
 $('#toggleReels').innerHTML=reelsPaused?svg('play')+'Play all':svg('pause')+'Pause all'
}
reelCopy();
$('#toggleReels').onclick=()=>{reelsPaused=!reelsPaused;refreshReels();reelCopy()};

// Use the longest video as the clock and hold shorter runs at their last frame.
function controls(id,vs,paint=()=>{},repeat=true){
 const el=$(id),main=vs[0];
 el.className='player';
 el.innerHTML='<button class="pp"></button><button class="reset">'+svg('clock')+'</button><input type="range" min="0" max="1000" step="1" value="0"><time>0:00 / 0:00</time><button class="rate">1×</button>';
 const [pp,replay,rate]=el.querySelectorAll('button'),slider=el.querySelector('input');
 let enabled=!reduced,scrubbing=false,currentRate=1,raf=0;
 function sync(t){for(const v of vs)if(isFinite(v.duration))v.currentTime=Math.min(t,Math.max(0,v.duration-.015))}
 function update(){
  const p=main.currentTime/(main.duration||1);
  if(!scrubbing)slider.value=String(Math.round(p*1000)||0);
  slider.style.setProperty('--pct',slider.value/10+'%');
  el.querySelector('time').textContent=mmss(main.currentTime)+' / '+mmss(main.duration);
  paint();
 }
 function frame(){
  if(main.paused)return;
  if(!scrubbing)vs.slice(1).forEach(v=>{
   if(v.readyState<2||v.seeking||main.currentTime>=v.duration)return;
   if(Math.abs(v.currentTime-main.currentTime)>.10)v.currentTime=main.currentTime
  });
  update();raf=requestAnimationFrame(frame)
 }
 function icons(){
  pp.innerHTML=svg(main.paused?'play':'pause');
  pp.setAttribute('aria-label',main.paused?'Play':'Pause');
  replay.setAttribute('aria-label','Replay');rate.setAttribute('aria-label','Change speed');
  slider.setAttribute('aria-label','Seek video')
 }
 
 main.addEventListener('play',()=>{icons();cancelAnimationFrame(raf);frame()});
 main.addEventListener('pause',()=>{icons();cancelAnimationFrame(raf)});
 const refresh=observe(el.parentNode,on=>{
  vs.forEach(v=>{
   if(on&&enabled&&!scrubbing&&(v===main||!Number.isFinite(v.duration)||main.currentTime<v.duration-.02)){
    v.playbackRate=currentRate;play(v)
   }else v.pause()
  })
 });
 main.addEventListener('ended',()=>{
  if(repeat){sync(0);refresh()}else{enabled=false;vs.forEach(v=>v.pause());update();icons()}
 });
 for(const event of ['loadedmetadata','loadeddata','seeked','timeupdate'])main.addEventListener(event,update);
 slider.oninput=()=>{scrubbing=true;vs.forEach(v=>v.pause());sync(slider.value/1000*(main.duration||0));update()};
 slider.onchange=()=>{scrubbing=false;refresh()};
 slider.onpointercancel=()=>{scrubbing=false;refresh()};
 slider.onblur=()=>{if(scrubbing){scrubbing=false;refresh()}};
 pp.onclick=()=>{enabled=main.paused;if(main.ended)sync(0);refresh()};
 replay.onclick=()=>{sync(0);enabled=true;refresh()};
 rate.onclick=()=>{currentRate=({'1':1.5,'1.5':2,'2':.5,'0.5':1})[currentRate];rate.textContent=currentRate+'×';vs.forEach(v=>v.playbackRate=currentRate)};
 icons();update();return refresh
}

// Seconds in the 30x edit, successes, attempts. Keep the original 27/28 to 29/30 jump.
const outcomes=[[[3.9,0,1],[10.1333,0,2],[13.7667,1,3],[16.3333,2,4],[18.4667,3,5],[21.7667,4,6],[24.6333,5,7],[26.3,6,8],[29.8667,6,9],[33.3333,6,10],[35.0333,7,11],[36.7333,8,12],[40.7333,8,13],[44.0,9,14],[50.0,9,15]],[[2.6333,1,1],[4.3333,2,2],[5.9,3,3],[7.3667,4,4],[9.1,5,5],[10.6,6,6],[12.3667,7,7],[14.2333,7,8],[16.7667,8,9],[18.4,9,10],[19.8333,10,11],[21.4667,11,12],[23.0333,12,13],[24.5,13,14],[26.0667,14,15],[27.9667,15,16],[29.9333,16,17],[31.5667,17,18],[35.6667,18,19],[37.1667,19,20],[38.6333,20,21],[39.9667,21,22],[41.5333,22,23],[43.3333,23,24],[44.7667,24,25],[46.3667,25,26],[48.0333,26,27],[49.8667,27,28],[51.5667,29,30]]];
const runs=$$('#threading figure').map((f,i)=>{
 const entries=outcomes[i];
 const strip=f.querySelector('.attempts');
 strip.innerHTML=entries.map(([,wins,total],j)=>{
  const attempts=total-(entries[j-1]?.[2]||0),positive=wins-(entries[j-1]?.[1]||0);
  return '<i class="win"></i>'.repeat(positive)+'<i class="miss"></i>'.repeat(attempts-positive)
 }).join('');
 return {entries,video:f.querySelector('video'),score:f.querySelector('.score b'),marker:f.querySelector('.clip-end'),cells:[...strip.children],count:-1}
});
function showAttempts(){
 const now=runs[0].video.currentTime;
 text('#originalClock',mmss(Math.round(now*30)));
 for(const r of runs){
  const fin=now>=r.video.duration-.02;
  r.marker.hidden=!fin;
  const idx=r.entries.filter(([t])=>now+.001>=t).length;
  const [,wins,n]=r.entries[idx-1]||[0,0,0];
  if(n===r.count)continue;
  r.count=n;r.score.textContent=wins+' / '+n;
  r.cells.forEach((cell,j)=>cell.classList.toggle('recorded',j<n))
 }
}
controls('#tieControl',runs.map(r=>r.video),showAttempts,false);

controls('#compareControl',$$('.paired video'));
const atlas=$('#atlas'),maps=$$('.predrow canvas');
let cam=0,predId=0;
const predStill=new Image();
predStill.onload=drawMaps;
predStill.src=atlas.poster;
function drawMaps(){
 const source=atlas.readyState>=2&&atlas.videoWidth?atlas:predStill;
 if(source===predStill&&(!predStill.complete||!predStill.naturalWidth))return;
 maps.forEach((c,i)=>c.getContext('2d').drawImage(source,336*(1+i),224*cam+16,336,200,0,0,336,200));
}
const refreshPred=controls('#predControl',[atlas],drawMaps);
tabs('#predTasks',()=>['Flowers','Cable tie','Conveyor','Toy'],0,i=>{
 const t=tasks[i];
 if(i!==predId){
  predId=i;atlas.poster='media/pred-'+t[0]+'.jpg';atlas.src='media/pred-'+t[0]+'.mp4';predStill.src=atlas.poster;
  maps.forEach(c=>c.getContext('2d').clearRect(0,0,c.width,c.height));refreshPred();
 }
 text('#speedNote','Footage at '+t[3])
});
tabs('#camBtns',()=>['Head','Left wrist','Right wrist'],0,i=>{
 cam=i;atlas.style.setProperty('--shift',-(cam*224+16)/672*100+'%');drawMaps()
});
tabs('#roles',()=>['Future-state supervision','Current-state context'],0,i=>{
 const last=$('#flow .slots')?.getBoundingClientRect();
 const tiles=Array.from({length:128},(_,k)=>'<i style="--tone:'+(100-(k*13)%67)+'%;--delay:'+(i?0:k*.013)+'s"></i>').join('');
 const grid='<div class="block"><div class="slots" aria-hidden="true">'+tiles+'</div><span>'+(i?'State + observations':'Future state + actions')+'</span></div>';
 const obs='<div class="block"><img src="assets/view1.jpg" alt="">'+'RGB + instruction'+'</div>';
 const model='<div class="stream"></div><div class="model">VLA</div><div class="stream"></div>';
 const action='<div class="block"><img src="media/grasp.jpg" alt="">'+'Robot action'+'</div>';
 $('#flow').innerHTML=i?grid+model+action:obs+model+grid;
 if(last&&!reduced){
  const slots=$('#flow .slots'),next=slots.getBoundingClientRect();
  const x=last.left-next.left,y=last.top-next.top;
  if(x||y){
   slots.animate([{transform:'translate('+x+'px,'+y+'px) scale(.96)'},{transform:'translate(0,0) scale(1)'}],{duration:560,easing:'cubic-bezier(.23,.72,.26,1)'});
   $$('#flow img,#flow .stream,#flow .block:not(:has(.slots)),#flow .block:has(.slots) > span').forEach(node=>node.animate([{opacity:0},{opacity:1}],{duration:400,delay:230,fill:'both'}));
  }
 }
 $('#roleText').innerHTML=i?'<strong>Give the policy a description of the present.</strong> Continuous features or embedded IDs join RGB, language and robot state as inputs. The deployed robot encodes its current views to help choose the next action.':'<strong>Teach the policy what happens next.</strong> Alongside actions, the VLA predicts 128 future codes one by one, without a separate depth or image prediction head. The action branch cannot see these targets. With supervision alone, deployment needs neither the tokenizer nor future prediction.'
});

const checkpoints=Object.values(probes);
tabs('#checkpoints',()=>['π₀.₅','+ Supervision','+ Supervision & context'],2,i=>{
 const data=checkpoints[i],xs=data.flat().map(p=>p[0]),ys=data.flat().map(p=>p[1]);
 const minX=Math.min(...xs),minY=Math.min(...ys);
 const sx=435/(Math.max(...xs)-minX),sy=242/(Math.max(...ys)-minY);
 let out='<g stroke="#e7e3dd" stroke-dasharray="2 5">'+Array.from({length:6},(_,j)=>'<path d="M'+(34+88*j)+' 20v251M31 '+(20+50*j)+'h450"/>').join('')+'</g><g text-anchor="middle"><text x="260" y="298">t-SNE 1</text><text transform="translate(13 145)rotate(-90)">t-SNE 2</text></g>';
 for(let k=0;k<82;k++)data.forEach((view,j)=>{
  const [x,y]=view[k];
  out+='<circle cx="'+(38+(x-minX)*sx)+'" cy="'+(266-(y-minY)*sy)+'" r="4.2" fill="'+(j?'var(--rose)':'var(--purple)')+'" stroke="#fff" stroke-width=".65" style="--delay:'+k*.003+'s"/>'
 });
 $('#points').innerHTML=out;
 text('#silhouette',['0.09441','0.09674','0.05968'][i]);
 text('#success',['26.67%','53.33%','93.33%'][i]);
 text('#trials',[4,8,14][i]+' / 15 trials');
 text('#takeaway',[
 'The camera views form separate groups. The same policy succeeds in 12 of 15 trials at the original angle.',
 'Success doubles, but the features still cluster by camera view.',
 'The two views overlap more. Adding context raises success by 40 percentage points over supervision alone.'
 ][i]);
});
const row=(title,sub,values,max,gain='',total=false)=>
 '<div class="barline'+(total?' total':'')+'"><div><h4>'+title+'</h4>'+(sub?'<small>'+sub+'</small>':'')+'</div><div class="bars">'+values.map(v=>'<div class="bar"><div class="track"><i style="width:'+parseFloat(v)/max*100+'%"></i></div><span>'+v+'</span></div>').join('')+'</div>'+(gain?'<div class="gain">'+gain+'</div>':'')+'</div>';
tabs('#probeTasks',()=>['LIBERO','RoboTwin','RoboCasa'],2,i=>{
 const d=[[[.0977,.0764],[.1766,.153],[7.53,5.56]],[[.0573,.0531],[.0745,.07],[9.65,9.15]],[[.1595,.127],[.1874,.1496],[16.29,11.81]]][i];
 $('#geoChart').innerHTML=d.map(([a,b],j)=>row(['Depth AbsRel','Depth RMSE','Normal error'][j],'',[a,b].map(v=>v.toFixed(j===2?2:4)+(j===2?'°':'')),a,'−'+((1-b/a)*100).toFixed(1)+'%')).join('')
});
tabs('#resultSets',()=>['Randomized','Nominal','Simulation'],0,i=>{
 const sim=i===2,random=i===0;
 const nums=[
 [[45,85,9,17,20],[80,95,16,19,20],[26.67,53.33,4,8,15],[40,60,8,12,20],[47.92,73.33]],
 [[63.33,96.67,19,29,30],[76.67,83.33,23,25,30],[80,86.67,12,13,15],[75,75,15,15,20],[73.75,85.42]],
 [[88.08,89.72],[88.60,89.18],[81.25,88.82],[48.67,55]]
 ][i];
 const titles=sim?['RoboTwin 2.0','RoboTwin 2.0','LIBERO-Plus','RoboCasa Human-50']:[...names().slice(1,3),names()[0],names()[3],'Task average'];
 const shifts=sim?['Clean','Randomized','','']:['New background','Distractors','Shifted view','Lighting change'];
 $('#resultsChart').innerHTML=nums.map(([a,b,x,y,n],j)=>{
  const sub=sim?shifts[j]:j===4?'':(random?shifts[j]+' · ':'')+x+'/'+n+' → '+y+'/'+n;
  let delta=Number((b-a).toFixed(2));
  if(!sim)delta=j===4?nums.slice(0,4).reduce((s,arr)=>s+(arr[3]-arr[2])/arr[4]*25,0):(y-x)/n*100;
  return row(titles[j],sub,[a.toFixed(2)+'%',b.toFixed(2)+'%'],100,(delta>0?'+':'')+delta.toFixed(2)+' pp',j===4)
 }).join('');
 text('#baseName',sim?'Actions only':'π₀.₅');
 text('#resultNote',sim?'Matched pretraining for 70k steps, followed by action-only post-training. Differences are in percentage points.':'π₀.₅ post-trained for 20k steps. Counts show complete successes per trial set. Gains use unrounded trial rates, in percentage points.');
 text('#resultLink',sim?'Table 1(b) ↗':'Table 13 ↗');
 $('#resultLink').href='https://arxiv.org/pdf/2612.34276#page='+(sim?6:22);
});
const menu=$('.menu');
function closeMenu(){menu.setAttribute('aria-expanded','false');$('#nav').classList.remove('open')}
menu.onclick=()=>menu.setAttribute('aria-expanded',$('#nav').classList.toggle('open'));
document.addEventListener('click',e=>{if(!menu.contains(e.target))closeMenu()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
$('#copy').onclick=async()=>{
 let ok=false;
 try{await navigator.clipboard.writeText($('#bib').textContent);ok=true}catch{
  const sel=getSelection(),r=document.createRange();r.selectNodeContents($('#bib'));sel.removeAllRanges();sel.addRange(r);
  try{ok=document.execCommand('copy')}catch{}
  if(ok)sel.removeAllRanges()
 }
 text('#copy span',ok?'Copied':'Select and copy');
 setTimeout(()=>text('#copy span','Copy'),1900)
};
function progress(){
 const y=scrollY;
 $('#progress').style.transform='scaleX('+Math.min(1,Math.max(0,y/(document.documentElement.scrollHeight-innerHeight)))+')';
 let current;
 for(const a of $$('nav a'))if($(a.hash).getBoundingClientRect().top<=Math.max(180,innerHeight*.33))current=a;
 if(y+innerHeight>=document.documentElement.scrollHeight-5)current=$('nav a:last-child');
 for(const a of $$('nav a'))a.classList.toggle('active',a===current)
}
addEventListener('scroll',progress,{passive:true});progress();

// Run each section's entrance once and respect the reader's motion preference.
if(!reduced){
 const enter=new IntersectionObserver(entries=>{
  for(const e of entries){
   if(!e.isIntersecting)continue;
   enter.unobserve(e.target);
   e.target.animate([{opacity:.35,transform:'translateY(16px)'},{opacity:1,transform:'none'}],{duration:500,easing:'cubic-bezier(.18,.7,.2,1)'});
   e.target.querySelectorAll('.track i').forEach((bar,i)=>{
    bar.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:640,delay:35*i,fill:'backwards',easing:'cubic-bezier(.2,.7,.25,1)'})
   });
  }
 },{threshold:.06});
 $$('article .panel,article .chapter > .story:first-child,blockquote').forEach(node=>enter.observe(node))
}
