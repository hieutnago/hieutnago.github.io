function startPlanetFallback(){
const planet = document.querySelector('#planet');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const art = document.createElement('canvas');
art.width = 960;
art.height = 680;
const g = art.getContext('2d');
let seed = 2026;
function random() {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 4294967296;
}
function dot(x,y,r,color) {
  g.fillStyle=color;
  g.beginPath(); g.arc(x,y,r,0,2*Math.PI); g.fill();
}
const glow=g.createRadialGradient(500,335,30,500,335,450);
glow.addColorStop(0,'#61358480'); glow.addColorStop(.5,'#38214772'); glow.addColorStop(1,'#0c0c1000');
g.fillStyle=glow;g.fillRect(0,0,960,680);
for(let i=0;i<500;i++) dot(random()*960,random()*680,random()*1.35,'rgba(221,208,249,'+(.15+random()*.56)+')');
g.translate(490,340);
g.rotate(-.32);
function rings(front) {
  for(let i=0;i<18000;i++){
    const angle=random()*Math.PI+(front?0:Math.PI);
    const r=183+random()*184;
    const band=.5+.5*Math.cos(r*.22+Math.sin(r*.09)*2.8);
    dot(Math.cos(angle)*r,Math.sin(angle)*r*.255+random()*2,.38+random()*.7,'rgba(220,196,255,'+(.04+band*.55)+')');
  }
}
rings(false);
const sphere=g.createRadialGradient(-70,-90,5,14,12,166);
sphere.addColorStop(0,'#dbbaff');sphere.addColorStop(.38,'#aa7fe2');sphere.addColorStop(.73,'#674599');sphere.addColorStop(.94,'#372946');sphere.addColorStop(1,'#715284');
dot(0,0,150,sphere);
g.save();g.beginPath();g.arc(0,0,150,0,2*Math.PI);g.clip();
for(let i=0;i<36000;i++){
  const x=random()*300-150,y=random()*300-150;
  const z=Math.sqrt(Math.max(0,22500-x*x-y*y));
  const lat=y*.95-z*.29+3*Math.sin(x*.032+y*.017)+1.3*Math.sin(x*.08+y*.11);
  const stripe=Math.sin(lat*.37+1.7*Math.sin(lat*.13));
  dot(x,y,.4+random()*.95,stripe>0?'rgba(246,225,255,.32)':'rgba(37,19,62,.3)');
}
g.restore();
rings(true);
const pen=planet.getContext('2d');
let pointerX=0,pointerY=0, visible=true,frame=0;
planet.addEventListener('pointermove',e=>{const b=planet.getBoundingClientRect();pointerX=(e.clientX-b.left)/b.width-.5;pointerY=(e.clientY-b.top)/b.height-.5});
planet.addEventListener('pointerleave',()=>{pointerX=pointerY=0});
function render(time=0){
  const w=planet.clientWidth,h=planet.clientHeight,d=Math.min(devicePixelRatio,2);
  if(planet.width!==Math.round(w*d)||planet.height!==Math.round(h*d)){planet.width=Math.round(w*d);planet.height=Math.round(h*d)}
  pen.setTransform(d,0,0,d,0,0);pen.clearRect(0,0,w,h);
  const scale=Math.min(w/850,h/590);
  const dx=reduced.matches?0:Math.sin(time/5600)*3+pointerX*9;
  const dy=reduced.matches?0:Math.sin(time/3400)*4+pointerY*8;
  pen.drawImage(art,(w-960*scale)/2+dx,(h-680*scale)/2+dy,960*scale,680*scale);
  frame=0;
  if(visible&&!reduced.matches&&!document.hidden)frame=requestAnimationFrame(render);
}
function restart(){cancelAnimationFrame(frame);render(performance.now())}
new ResizeObserver(restart).observe(planet);
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;restart()}).observe(planet);
document.addEventListener('visibilitychange',restart);reduced.addEventListener('change',restart);
}
document.querySelectorAll('.langs a').forEach(link=>link.addEventListener('click',()=>{link.hash=location.hash}));
const toolkit=['PyTorch · OpenCV · YOLO · SVTRv2','RAG · Qwen · QLoRA','FastAPI · Docker · TensorRT · CUDA'];
const switches=document.querySelectorAll('.switches button');
switches.forEach(btn=>btn.addEventListener('click',()=>{
  switches.forEach(other=>other.setAttribute('aria-pressed',String(other===btn)));
  document.querySelector('.stackval').textContent=toolkit[Number(btn.dataset.k)];
}));
const formatTime=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit'});
function tick(){document.querySelector('.clock').textContent=formatTime.format(new Date())}
tick();setInterval(tick,15000);
const sections=document.querySelectorAll('section[id],footer[id]');
const navigation=document.querySelectorAll('nav a');
function updateNav(){
 const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
 const current=atEnd ? document.querySelector('#contact') : [...sections].reverse().find(el=>el.getBoundingClientRect().top<innerHeight*.45);
 navigation.forEach(link=>{if(current && link.hash==='#'+current.id)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')})
}
addEventListener('scroll',updateNav,{passive:true});updateNav();
