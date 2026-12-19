const sky = document.querySelector('.skymap');
const stars = [...sky.querySelectorAll('.starpoint')];
const field = sky.querySelector('canvas');
const brush = field.getContext('2d');
const awardCard = document.querySelector('.starcard');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let selected = stars.length - 1;
let panX = 0, panY = 0, frameId = 0, onScreen = false;
let noise = 8026;
function nextRandom() {noise = (noise * 1664525 + 1013904223) >>> 0; return noise / 4294967296}
const dust = Array.from({length:210}, () => [nextRandom(),nextRandom(),nextRandom()]);
function drawSky(ms){
 const w=sky.clientWidth,h=sky.clientHeight,dpi=Math.min(devicePixelRatio,2);
 if(field.width!==Math.round(w*dpi)||field.height!==Math.round(h*dpi)){field.width=Math.round(w*dpi);field.height=Math.round(h*dpi)}
 brush.setTransform(dpi,0,0,dpi,0,0);brush.clearRect(0,0,w,h);
 const t=calm.matches?0:ms/1000;
 for(const [x,y,z] of dust){
  brush.globalAlpha=.48+.4*Math.sin(t*.6+x*32);
  brush.fillStyle=z>.7?'#f4d3ac':'#dbd7fe';brush.beginPath();brush.arc(x*w+panX*z*12,y*h+panY*z*10,.4+z*1.15,0,Math.PI*2);brush.fill();
 }
 brush.globalAlpha=1;
 const coords=stars.map(el=>[parseFloat(el.style.getPropertyValue('--x'))*w/100,parseFloat(el.style.getPropertyValue('--y'))*h/100]);
 for(let i=1;i<coords.length;i++){
  const [a,b]=coords[i-1],[x,y]=coords[i];brush.strokeStyle=i<=selected?'#d4b1fc99':'#968cb24d';brush.setLineDash([3,4]);brush.beginPath();brush.moveTo(a,b);brush.lineTo(x,y);brush.stroke();
  if(i<=selected){const f=(t*.18+i*.31)%1;brush.fillStyle='#fff0c5';brush.beginPath();brush.arc(a+(x-a)*f,b+(y-b)*f,1.8,0,Math.PI*2);brush.fill()}
 }
 frameId=0;
 if(onScreen&&!calm.matches&&!document.hidden)frameId=requestAnimationFrame(drawSky);
}
function paintSky(){cancelAnimationFrame(frameId);drawSky(performance.now())}
function showAward(i){
 selected=(i+stars.length)%stars.length;
 const star=stars[selected],info=star.dataset;
 stars.forEach(el=>el.setAttribute('aria-pressed',String(el===star)));
 awardCard.querySelector('small').textContent=info.year+' · '+info.level;
 awardCard.querySelector('h3').textContent=info.prize;awardCard.querySelector('p').textContent=info.event;
 const rank=awardCard.querySelector('.rankline');rank.textContent=info.rank || '';rank.hidden=!info.rank;
 awardCard.querySelector('output').textContent=String(selected+1).padStart(2,'0')+' / 08';
 if(!calm.matches)awardCard.querySelector('[aria-live]').animate([{opacity:.35,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:300});
 paintSky();
}
stars.forEach((star,i)=>star.addEventListener('click',()=>showAward(i)));
awardCard.querySelectorAll('button').forEach(btn=>btn.addEventListener('click',()=>showAward(selected+Number(btn.dataset.dir))));
sky.addEventListener('pointermove',e=>{
 if(calm.matches||e.pointerType==='touch')return;
 const rect=sky.getBoundingClientRect();panX=(e.clientX-rect.left)/rect.width-.5;panY=(e.clientY-rect.top)/rect.height-.5;
});sky.addEventListener('pointerleave',()=>{panX=panY=0});
new ResizeObserver(paintSky).observe(sky);
new IntersectionObserver(([e])=>{onScreen=e.isIntersecting;paintSky()}).observe(sky);
calm.addEventListener('change',()=>{panX=panY=0;paintSky()});
document.addEventListener('visibilitychange',paintSky);

const musicButton=document.querySelector('.music-toggle');
const volumeBox=document.querySelector('.volume');
const volumeSlider=volumeBox.querySelector('input');
let sound=null,master=null,timer=null,bar=0;
const chords=[[50,57,62,65],[46,53,60,65],[53,60,64,67],[48,55,62,64]];
function tone(note,start,length,strength,shape){
 const osc=sound.createOscillator(),env=sound.createGain();
 osc.type=shape;osc.frequency.value=440*2**((note-69)/12);
 env.gain.setValueAtTime(.0001,start);
 env.gain.exponentialRampToValueAtTime(strength,start+Math.min(.85,length*.2));
 env.gain.exponentialRampToValueAtTime(.0001,start+length);
 osc.connect(env);env.connect(master);osc.start(start);osc.stop(start+length+.03);
 osc.onended=()=>{osc.disconnect();env.disconnect()};
}
function playBar(){
 const notes=chords[bar%chords.length],now=sound.currentTime+.03;
 notes.forEach((n,i)=>tone(n,now+i*.08,4.35,.075,'sine'));
 for(let i=0;i<4;i++)tone(notes[(bar+i)%4]+12,now+i*.96,1.9,.065,'triangle');
 bar++;
}
musicButton.addEventListener('click',async()=>{
 musicButton.disabled=true;
 try{
  if(sound){
   clearInterval(timer);master.gain.setTargetAtTime(.0001,sound.currentTime,.025);
   const ending=sound;setTimeout(()=>ending.close().catch(()=>{}),150);sound=null;
  }else{
   sound=new AudioContext();await sound.resume();master=sound.createGain();master.gain.value=Number(volumeSlider.value)/100;
   master.connect(sound.destination);bar=0;playBar();timer=setInterval(playBar,3840);
  }
 }catch{if(sound)await sound.close().catch(()=>{});sound=null;clearInterval(timer)}
 musicButton.setAttribute('aria-pressed',String(Boolean(sound)));volumeBox.hidden=!sound;musicButton.disabled=false;
});
volumeSlider.addEventListener('input',()=>{if(sound)master.gain.setTargetAtTime(Number(volumeSlider.value)/100,sound.currentTime,.04)});

