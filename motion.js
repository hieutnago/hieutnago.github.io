(()=>{
const vi=document.documentElement.lang==='vi';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const scene=document.querySelector('.space'),original=scene.querySelector('canvas');
const screen=document.createElement('canvas');screen.className='orbital';screen.tabIndex=0;screen.setAttribute('aria-label',vi?'Hành tinh 3D. Dùng phím mũi tên để xoay.':'3D planet. Rotate with arrow keys.');scene.append(screen);
const gl=screen.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false});
let program;
if(gl){
 const vert='attribute vec2 xy;void main(){gl_Position=vec4(xy,0.,1.);}';
 const frag=`precision highp float;
 uniform vec2 size,angle;uniform float zoom, phase;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 void main(){
 vec2 uv=(gl_FragCoord.xy-size*.5)/min(size.x/4.9,size.y/3.25)/zoom;
 float roll=-.30;uv=mat2(cos(roll),-sin(roll),sin(roll),cos(roll))*uv;
 float frontDepth = -9.;
 float tilt=angle.y+.075*sin(phase*.48);vec3 axis=vec3(0.,cos(tilt),sin(tilt));
 float d=dot(uv,uv);vec3 col=vec3(0.);float opacity=0.;float z=-9.;
 if(d<1.){
 z=sqrt(1.-d);vec3 n=vec3(uv,z);
 float lat=dot(n,axis);float lon=atan(n.x,dot(n,vec3(0.,-sin(tilt),cos(tilt))))+angle.x;
 float sw=lat+.055*sin(3.*lon+lat*9.)*(1.-lat*lat)+.015*sin(7.*lon+lat*32.);
 float band=.55+.22*sin(sw*42.)+.12*sin(sw*100.)+.07*sin(sw*189.);
 vec3 stone=mix(vec3(.29,.14,.51),vec3(1.,.81,1.),band);
 float light=.18+.87*max(0.,dot(n,normalize(vec3(-.65,.55,.66))));
 col=stone*light+vec3(.42,.3,.64)*pow(1.-z,3.);opacity=1.;
 }else{opacity=.25*exp(-5.*(sqrt(d)-1.));col=vec3(.49,.30,.69);}
 if(abs(axis.z)>.005){
 float rz=-uv.y*axis.y/axis.z;float r=length(vec3(uv,rz));
 if(r>1.26&&r<2.17&&rz>z){float lane=.55+.24*sin(r*110.)+.16*sin(r*257.)+.05*sin(r*600.);
 float azimuth=atan(rz,uv.x);
 float dustWave = sin(azimuth*6.+r*10.+phase);
 lane *= .93+.07*dustWave;
 frontDepth=rz;
 float gap=smoothstep(.007,.025,abs(r-1.81));float a=clamp(lane*gap,0.,1.)*.92;
 vec3 dust=mix(vec3(.57,.41,.72),vec3(1.,.89,.78),lane);
 col=(col*opacity*(1.-a)+dust*a)/max(.001,(opacity*(1.-a)+a));opacity=opacity*(1.-a)+a;}
 }
 // The two moons share an inclined orbit. Occlude them behind the planet and rings.
 for(int i=0;i<2;i++){
  float layer=float(i);
  float theta=phase*(.37+.24*layer)+3.4*layer+.65;
  float radius=2.27-layer*1.1;
  vec3 moon=radius*vec3(cos(theta),-sin(theta)*axis.z,sin(theta)*axis.y);
  vec2 offset=(uv-moon.xy)/(.073+.035*layer);
  float d2=dot(offset,offset);
  if(moon.z>max(z,frontDepth)&&d2<6.25){
   vec3 base=mix(vec3(.94,.74,.96),vec3(1.,.80,.53),layer);
   if(d2<1.){
    vec3 normal=vec3(offset,sqrt(1.-d2));
    float diffuse=max(0.,dot(normal,normalize(vec3(-.68,.56,.48))));
    col=base*(.23+.9*diffuse+.3*pow(1.-normal.z,3.));
    opacity=1.;
   }else{
    float halo=.18*exp(-d2*.55);
    col=mix(col,base,halo/max(.001,opacity+halo));
    opacity=min(1.,opacity+halo);
   }
  }
 }
 gl_FragColor=vec4(col,opacity);}`;
 const make=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);return sh};
 program=gl.createProgram();gl.attachShader(program,make(gl.VERTEX_SHADER,vert));gl.attachShader(program,make(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);
 if(gl.getProgramParameter(program,gl.LINK_STATUS)){
 gl.useProgram(program);const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const pos=gl.getAttribLocation(program,'xy');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
 original.hidden=true;
 }else{program=null}
}
if(!program) startPlanetFallback();
const uniforms=program?['size','angle','zoom','phase'].map(s=>gl.getUniformLocation(program,s)):[];
let phase=0,yaw=0,pitch=.32,zoom=1,speed=0,last=0,id=0,visible=true;
const active=new Map(),reducedMotion=motionPreference;
function draw(now){
 const dt=Math.min(40,now-last);last=now;
 if(!active.size&&!reducedMotion.matches){phase+=dt/1000;yaw+=dt*(.00024+speed);speed*=Math.exp(-dt/240)}
 if(program){const d=Math.min(devicePixelRatio,1.6),w=Math.round(screen.clientWidth*d),h=Math.round(screen.clientHeight*d);if(screen.width!==w||screen.height!==h){screen.width=w;screen.height=h;gl.viewport(0,0,w,h)}
 gl.uniform2f(uniforms[0],w,h);gl.uniform2f(uniforms[1],yaw,pitch);gl.uniform1f(uniforms[2],zoom);gl.uniform1f(uniforms[3],phase);gl.drawArrays(gl.TRIANGLES,0,3);
 }else{original.style.transform='perspective(800px) rotateX('+((pitch-.32)*45)+'deg) rotate('+yaw*35+'deg) scale('+zoom+')'}
 id=0;if(visible&&!document.hidden&&!reducedMotion.matches)id=requestAnimationFrame(draw)
}
function refresh(){cancelAnimationFrame(id);draw(performance.now())}
function controls(host,title,handler){
 const box=document.createElement('div');box.className='motiontools';const hint=document.createElement('span');hint.textContent=title;box.append(hint);
 for(const [symbol,label] of [['−',vi?'Thu nhỏ':'Zoom out'],['+',vi?'Phóng to':'Zoom in'],['↺',vi?'Đặt lại':'Reset view']]){
 const b=document.createElement('button');b.type='button';b.textContent=symbol;b.setAttribute('aria-label',label);b.onclick=()=>handler(symbol);box.append(b)}
 host.append(box);
}
function orbitAction(op){if(op==='↺'){yaw=0;pitch=.32;zoom=1;speed=0}else zoom=clamp(zoom*(op==='+'?1.15:1/1.15),.65,1.8);refresh()}
controls(scene,vi?'Kéo để xoay':'Drag to orbit',orbitAction);
function gap(){const [a,b]=active.values();return Math.hypot(a.x-b.x,a.y-b.y)}
screen.onpointerdown=e=>{screen.setPointerCapture(e.pointerId);active.set(e.pointerId,{x:e.clientX,y:e.clientY});speed=0};
screen.onpointermove=e=>{const prev=active.get(e.pointerId);if(!prev)return;const old=active.size===2?gap():0;
 active.set(e.pointerId,{x:e.clientX,y:e.clientY});if(old)zoom=clamp(zoom*gap()/old,.65,1.8);else{const dx=e.clientX-prev.x;yaw+=dx*.013;pitch=clamp(pitch+(e.clientY-prev.y)*.009,-1.45,1.45);speed=clamp(dx*.00025,-.006,.006)}refresh()};
screen.onlostpointercapture=e=>active.delete(e.pointerId);
screen.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','+','-','Home'].includes(e.key))return;e.preventDefault();if(e.key==='ArrowLeft')yaw-=.25;if(e.key==='ArrowRight')yaw+=.25;if(e.key==='ArrowUp')pitch=clamp(pitch+.13,-1.45,1.45);if(e.key==='ArrowDown')pitch=clamp(pitch-.13,-1.45,1.45);if(e.key==='Home')orbitAction('↺');if('+-'.includes(e.key))orbitAction(e.key==='+'?'+':'−');refresh()};
new IntersectionObserver(([e])=>{visible=e.isIntersecting;refresh()}).observe(scene);new ResizeObserver(refresh).observe(screen);reducedMotion.addEventListener('change',refresh);document.addEventListener('visibilitychange',refresh);
const map=document.querySelector('.skymap'),plane=document.createElement('div');plane.className='mapplane';plane.append(...map.childNodes);map.append(plane);
let mx=0,my=0,mz=1,drag=null;
function moveMap(){mx=clamp(mx,-map.clientWidth*mz*.45,map.clientWidth*mz*.45);my=clamp(my,-map.clientHeight*mz*.45,map.clientHeight*mz*.45);plane.style.transform='translate('+mx+'px,'+my+'px) scale('+mz+')'}
controls(map,vi?'Kéo bản đồ':'Pan map',op=>{if(op==='↺'){mz=1;mx=my=0}else mz=clamp(mz*(op==='+'?1.25:.8),.85,2.5);moveMap()});
map.onpointerdown=e=>{if(e.target.closest('button,.motiontools')||drag)return;map.setPointerCapture(e.pointerId);drag=[e.pointerId,e.clientX-mx,e.clientY-my]};
map.onpointermove=e=>{if(drag&&drag[0]===e.pointerId){mx=e.clientX-drag[1];my=e.clientY-drag[2];moveMap()}};
map.onlostpointercapture=()=>drag=null;
})();
