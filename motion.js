(() => {
  const vi = document.documentElement.lang === "vi";
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const scene = document.querySelector(".space"),
    original = scene.querySelector("canvas");
  const screen = document.createElement("canvas");
  screen.className = "orbital";
  screen.tabIndex = 0;
  screen.setAttribute(
    "aria-label",
    vi
      ? "Hành tinh 3D. Dùng phím mũi tên để xoay, Enter để đổi màu."
      : "3D planet. Rotate with arrow keys. Press Enter to change color.",
  );
  scene.append(screen);
  const gl = screen.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: false });
  let program, dust;
  const pulse = { energy: 0, twist: 0 };
  let nova;
  if (gl) {
    const vert = "attribute vec2 xy;void main(){gl_Position=vec4(xy,0.,1.);}";
    const frag = `precision highp float;
 uniform vec2 size,angle;uniform float zoom, phase;
 uniform sampler2D grain;
 uniform vec3 shadow, gas, highlight;
 uniform float shock, energy;
 float noiseAt(vec2 p) { return texture2D(grain,p/256.).r-.5; }
 float layers(vec2 p) {
   mat2 turn=mat2(1.68,1.23,-1.23,1.68);
   return noiseAt(p)*.55 + noiseAt(turn*p)*.26 + noiseAt(turn*turn*p)*.13
     + noiseAt(turn*turn*turn*p)*.06;
 }
 void main(){
 vec2 uv=(gl_FragCoord.xy-size*.5)/min(size.x/4.9,size.y/3.25)/zoom;
 vec2 local=uv;
 uv/=max(.12,1.-energy*.86);
 float roll=-.30;uv=mat2(cos(roll),-sin(roll),sin(roll),cos(roll))*uv;
 float frontDepth = -9.;
 float tilt=angle.y+.075*sin(phase*.48);vec3 axis=vec3(0.,cos(tilt),sin(tilt));
 float d=dot(uv,uv);vec3 col=vec3(0.);float opacity=0.;float z=-9.;
 float dist=length(uv);
 float wave=exp(-abs(dist-shock*3.2)*12.)*(1.-shock);
 vec3 sun=normalize(vec3(-.74,.56,.31));
 if(d<1.){
   z=sqrt(1.-d);
   vec3 n=vec3(uv,z);
   float lat=dot(n,axis);
   float lon=atan(n.x,dot(n,vec3(0.,-sin(tilt),cos(tilt))))+angle.x;
   // Wrap the turbulence field around each latitude so the cloud belts turn with the planet.
   vec2 belt=vec2(cos(lon),sin(lon))*sqrt(max(0.,1.-lat*lat));
   vec2 p=belt*3.5+vec2(lat*3.,lat*8.);
   float curl=layers(p+vec2(phase*.046,0.));
   float eddy=layers(p*2.2+curl*3.6+vec2(lat*8.,phase*.051));
   float stripe=lat + .125*curl + .064*eddy + .013*wave;
   float fine=layers(vec2(belt.x*18.+stripe*44.,stripe*98.+belt.y*7.));
   float bands=.5+.21*sin(stripe*28.+curl*3.)+.11*cos(stripe*73.)+.05*sin(stripe*193.)+.35*fine+.36*eddy;
   vec3 surface=mix(shadow,gas,smoothstep(.03,.61,bands));
   surface=mix(surface,highlight,smoothstep(.48,.92,bands));
   float daylight=smoothstep(-.5,.95,dot(n,sun));
   float rim=pow(1.-z,3.);
   float frost=pow(max(0.,dot(n,normalize(vec3(-.78,.52,.16)))),12.);
   col=surface*(.12+daylight*1.18) + shadow*.42
     + (gas*1.4+highlight*.37)*rim + highlight*frost*.46;
   col+=highlight*wave*1.3;
   opacity=1.;
 }else{
   float halo=exp(-8.*(dist-1.));
   float sunrise=pow(max(0.,dot(uv/dist,sun.xy)),12.);
   col=mix(gas,highlight,sunrise);
   opacity=min(1.,halo*(.5+sunrise*1.4)+.22*exp(-3.*(dist-1.)));
 }
 if(abs(axis.z)>.005){
   float rz=-uv.y*axis.y/axis.z;
   float r=length(vec3(uv,rz));
   if(r>1.15&&r<2.24&&rz>z){
     float azimuth=atan(rz,uv.x);
     float density=texture2D(grain,vec2(r*.34,.46)).r;
     float grainBand=texture2D(grain,vec2(r*1.75,.21)).r;
     float lane=.35+.29*density+.18*grainBand+.15*sin(r*134.)+.1*cos(57.*r);
     float gap=smoothstep(.018,.045,abs(r-1.81))*smoothstep(.001,.018,abs(r-1.42));
     float taper=smoothstep(1.15,1.43,r)*(1.-smoothstep(1.97,2.24,r));
     float strand=exp(-abs(r-2.15)*92.)+.7*exp(-abs(r-1.26)*104.);
     float a=clamp(lane*gap*taper+.64*strand,0.,1.);
     float spark=pow(max(0.,cos(azimuth*3.+phase*.87+r*8.)),15.);
     float light=.82+.29*cos(azimuth+2.)+spark*.46;
     vec3 dust=mix(gas,highlight,clamp(.28+density*.61+strand,0.,1.))*light;
     dust+=vec3(1.,.86,.69)*(.45*strand+.35*grainBand+wave);
     frontDepth=rz;
     col=(col*opacity*(1.-a)+dust*a)/max(.001,(opacity*(1.-a)+a));
     opacity=opacity*(1.-a)+a;
   }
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
 // Edge light and a moving glint on the outer orbit.
 vec2 flarePos=vec2(-.86,.50);
 vec2 delta=uv-flarePos;
 float flare=.012/(.012+dot(delta,delta))*1.35;
 flare+=exp(-abs(delta.y-.3*delta.x)*160.-abs(delta.x)*4.)*.8;
 flare*=.8+.2*cos(phase*1.7);
 float alpha=min(1.,opacity+flare);
 col=(col*opacity+mix(highlight,vec3(1.,.87,.79),.65)*flare)/max(alpha,.001);
 // Comets follow the plane of the rings and disappear behind the globe.
 if(abs(axis.z)>.06){
   float depth=-uv.y*axis.y/axis.z;
   float orbitY=-uv.y/axis.z;
   float r=length(vec2(uv.x,orbitY));
   if(depth>z && r>1.05 && r<2.42){
     float azimuth=atan(orbitY,uv.x);
     for(int j=0;j<3;j++){
       float layer=float(j);
       float radius=1.19+layer*.56;
       float deltaRadius=abs(r-radius);
       float path=phase*(.92-layer*.19)+layer*2.2+angle.x*.1;
       float tail=mod(path-azimuth,6.283185);
       float wake=exp(-deltaRadius*112.-tail*2.9);
       float head=length(uv-radius*vec2(cos(path),-sin(path)*axis.z));
       float beam=1.5*exp(-head*51.)+wake;
       vec3 tint=mix(highlight,vec3(1.,.74,.43),layer*.38);
       col=(col*alpha+beam*tint)/max(.001,min(1.,alpha+beam));
       alpha=min(1.,alpha+beam);
     }
   }
 }
 if(energy>.001){
   float core=length(local);
   float ember=exp(-core*5.7)+.36*exp(-core*2.5);
   float flash=exp(-abs(local.y+.08*local.x)*110.-abs(local.x)*2.);
   float glow=energy*(ember+flash);
   alpha*=1.-smoothstep(.25,.87,energy);
   float value=min(1.,alpha+glow);
   col=(col*alpha+glow*mix(gas,highlight,.84))/max(.001,value);
   alpha=value;
 }
 gl_FragColor=vec4(col,alpha);}`;
    const make = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };
    program = gl.createProgram();
    gl.attachShader(program, make(gl.VERTEX_SHADER, vert));
    gl.attachShader(program, make(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(program);
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.useProgram(program);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const pos = gl.getAttribLocation(program, "xy");
      gl.enableVertexAttribArray(pos);
      gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
      // A small, repeating single-channel noise texture avoids generating turbulence on the CPU every frame.
      const noise = new Uint8Array(256 * 256);
      let seed = 24061;
      for (let i = 0; i < noise.length; i++) {
        seed = (1664525 * seed + 1013904223) >>> 0;
        noise[i] = seed >>> 24;
      }
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 256, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, noise);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      original.hidden = true;
      if (window.gsap && window.createStardust) dust = createStardust(gl, make, buf, pos);
    } else {
      program = null;
    }
  }
  if (!program) startPlanetFallback();
  const uniforms = program
    ? ["size", "angle", "zoom", "phase", "shadow", "gas", "highlight", "shock", "energy"].map((s) =>
        gl.getUniformLocation(program, s),
      )
    : [];
  let phase = 0,
    yaw = 0,
    pitch = 0.32,
    zoom = 1,
    speed = 0,
    last = 0,
    id = 0,
    visible = true;
  const active = new Map(),
    reducedMotion = motionPreference;
  const worlds = [
    {
      id: "nebula",
      name: vi ? "Tím tinh vân" : "Nebula",
      palette: [0.061, 0.024, 0.2, 0.61, 0.31, 1, 1, 0.81, 0.95],
    },
    {
      id: "ice",
      name: vi ? "Xanh băng" : "Glacier",
      palette: [0.005, 0.055, 0.22, 0.02, 0.66, 0.94, 0.78, 1, 0.94],
    },
    {
      id: "sun",
      name: vi ? "Vàng mặt trời" : "Solar",
      palette: [0.18, 0.012, 0.052, 1, 0.26, 0.044, 1, 0.88, 0.46],
    },
  ];
  let chosen = 0;
  let burstStart = -Infinity;
  let previous = worlds[0].palette;
  function spectrum(now) {
    const t = reducedMotion.matches ? 1 : clamp((now - burstStart) / 660, 0, 1);
    const target = worlds[chosen].palette;
    if (t === 1) return target;
    const blend = t * t * (3 - 2 * t);
    return previous.map((channel, i) => channel + (target[i] - channel) * blend);
  }
  function draw(now) {
    const dt = Math.min(40, now - last);
    last = now;
    if (!active.size && !reducedMotion.matches) {
      phase += dt / 1000;
      yaw += dt * (0.00024 + speed);
      speed *= Math.exp(-dt / 240);
    }
    if (program) {
      const d = Math.min(devicePixelRatio, 1.6),
        w = Math.round(screen.clientWidth * d),
        h = Math.round(screen.clientHeight * d);
      if (screen.width !== w || screen.height !== h) {
        screen.width = w;
        screen.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.uniform2f(uniforms[0], w, h);
      gl.uniform2f(uniforms[1], yaw, pitch);
      gl.uniform1f(uniforms[2], zoom);
      gl.uniform1f(uniforms[3], phase);
      const color = spectrum(now);
      for (let i = 0; i < 3; i++)
        gl.uniform3f(uniforms[4 + i], color[i * 3], color[i * 3 + 1], color[i * 3 + 2]);
      gl.uniform1f(uniforms[7], reducedMotion.matches ? 1 : clamp((now - burstStart) / 1150, 0, 1));
      gl.uniform1f(uniforms[8], pulse.energy);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (dust && !reducedMotion.matches) dust(w, h, d, zoom, phase, pitch, yaw, color, pulse);
    } else {
      original.style.transform =
        "perspective(800px) rotateX(" +
        (pitch - 0.32) * 45 +
        "deg) rotate(" +
        yaw * 35 +
        "deg) scale(" +
        zoom +
        ")";
    }
    id = 0;
    if (visible && !document.hidden && !reducedMotion.matches) id = requestAnimationFrame(draw);
  }
  function refresh() {
    cancelAnimationFrame(id);
    draw(performance.now());
  }
  function controls(host, title, handler) {
    const box = document.createElement("div");
    box.className = "motiontools";
    const hint = document.createElement("span");
    hint.textContent = title;
    box.append(hint);
    for (const [symbol, label] of [
      ["−", vi ? "Thu nhỏ" : "Zoom out"],
      ["+", vi ? "Phóng to" : "Zoom in"],
      ["↺", vi ? "Đặt lại" : "Reset view"],
    ]) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = symbol;
      b.setAttribute("aria-label", label);
      b.onclick = () => handler(symbol);
      box.append(b);
    }
    host.append(box);
  }
  function orbitAction(op) {
    if (op === "↺") {
      yaw = 0;
      pitch = 0.32;
      zoom = 1;
      speed = 0;
    } else zoom = clamp(zoom * (op === "+" ? 1.15 : 1 / 1.15), 0.65, 1.8);
    refresh();
  }
  controls(scene, vi ? "Kéo để xoay" : "Drag to orbit", orbitAction);
  const palette = document.createElement("div");
  palette.className = "worlds";
  palette.setAttribute("role", "group");
  palette.setAttribute("aria-label", vi ? "Đổi màu hành tinh" : "Planet colors");
  scene.querySelector(".motiontools").prepend(palette);
  const swatches = worlds.map((world, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", world.name);
    button.title = world.name;
    button.dataset.world = world.id;
    button.setAttribute("aria-pressed", String(chosen === i));
    button.onclick = () => activate(i);
    palette.append(button);
    return button;
  });
  function burst(entry = false) {
    if (!dust || reducedMotion.matches || document.hidden) return;
    nova?.kill();
    if (entry) pulse.energy = 1;
    pulse.twist %= 2 * Math.PI;
    nova = gsap.timeline();
    if (!entry) nova.to(pulse, { energy: 1, duration: 0.64, ease: "power2.inOut" });
    nova
      .to(pulse, { energy: 0, duration: entry ? 1.62 : 1.28, ease: "power2.inOut" }, entry ? 0.14 : 1.15)
      .to(pulse, { twist: "+=4.5", duration: entry ? 1.76 : 2.43, ease: "power1.out" }, 0);
  }
  function activate(i) {
    const now = performance.now();
    burst();
    previous = spectrum(now);
    chosen = i;
    burstStart = reducedMotion.matches ? -Infinity : now;
    swatches.forEach((button, index) => button.setAttribute("aria-pressed", String(index === i)));
    document.documentElement.dataset.planet = worlds[i].id;
    if (!reducedMotion.matches) screen.dispatchEvent(new CustomEvent("supernova", { bubbles: true }));
    refresh();
  }
  if (dust) {
    const button = document.createElement("button");
    button.className = "nova-trigger";
    button.type = "button";
    button.textContent = vi ? "✦ Bùng nổ" : "✦ Supernova";
    button.onclick = () => activate((chosen + 1) % worlds.length);
    palette.after(button);
    if (!location.hash || location.hash === "#top") burst(true);
    reducedMotion.addEventListener("change", () => {
      nova?.kill();
      pulse.energy = 0;
    });
  }
  let tap = null;
  screen.addEventListener("pointerdown", (e) => {
    tap = active.size === 0 ? { x: e.clientX, y: e.clientY } : null;
  });
  screen.addEventListener("pointermove", (e) => {
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 7) tap = null;
  });
  screen.addEventListener("pointerup", () => {
    if (tap) activate((chosen + 1) % worlds.length);
    tap = null;
  });
  screen.addEventListener("pointercancel", () => {
    tap = null;
  });
  screen.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activate((chosen + 1) % worlds.length);
    }
  });
  screen.dispatchEvent(new CustomEvent("orbit-ready", { bubbles: true }));
  function gap() {
    const [a, b] = active.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  screen.onpointerdown = (e) => {
    screen.setPointerCapture(e.pointerId);
    active.set(e.pointerId, { x: e.clientX, y: e.clientY });
    speed = 0;
  };
  screen.onpointermove = (e) => {
    const prev = active.get(e.pointerId);
    if (!prev) return;
    const old = active.size === 2 ? gap() : 0;
    active.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (old) zoom = clamp((zoom * gap()) / old, 0.65, 1.8);
    else {
      const dx = e.clientX - prev.x;
      yaw += dx * 0.013;
      pitch = clamp(pitch + (e.clientY - prev.y) * 0.009, -1.45, 1.45);
      speed = clamp(dx * 0.00025, -0.006, 0.006);
    }
    refresh();
  };
  screen.onlostpointercapture = (e) => active.delete(e.pointerId);
  screen.onkeydown = (e) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "+", "-", "Home"].includes(e.key)) return;
    e.preventDefault();
    if (e.key === "ArrowLeft") yaw -= 0.25;
    if (e.key === "ArrowRight") yaw += 0.25;
    if (e.key === "ArrowUp") pitch = clamp(pitch + 0.13, -1.45, 1.45);
    if (e.key === "ArrowDown") pitch = clamp(pitch - 0.13, -1.45, 1.45);
    if (e.key === "Home") orbitAction("↺");
    if ("+-".includes(e.key)) orbitAction(e.key === "+" ? "+" : "−");
    refresh();
  };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    refresh();
  }).observe(scene);
  new ResizeObserver(refresh).observe(screen);
  reducedMotion.addEventListener("change", refresh);
  document.addEventListener("visibilitychange", refresh);
  const map = document.querySelector(".skymap"),
    plane = document.createElement("div");
  plane.className = "mapplane";
  plane.append(...map.childNodes);
  map.append(plane);
  let mx = 0,
    my = 0,
    mz = 1,
    drag = null;
  function moveMap() {
    mx = clamp(mx, -map.clientWidth * mz * 0.45, map.clientWidth * mz * 0.45);
    my = clamp(my, -map.clientHeight * mz * 0.45, map.clientHeight * mz * 0.45);
    plane.style.transform = "translate(" + mx + "px," + my + "px) scale(" + mz + ")";
  }
  function resetMap() {
    mz = 1;
    mx = my = 0;
    Object.assign(awardOrbit, { yaw: 0, pitch: 0.76, zoom: 1 });
    moveMap();
    paintSky();
  }
  controls(map, vi ? "Kéo để xoay" : "Drag to rotate", (op) => {
    if (op === "↺") return resetMap();
    if (awardOrbit.enabled) {
      awardOrbit.zoom = clamp(awardOrbit.zoom * (op === "+" ? 1.09 : 1 / 1.09), 0.76, 1.11);
      paintSky();
      return;
    }
    mz = clamp(mz * (op === "+" ? 1.25 : 0.8), 0.85, 2.5);
    moveMap();
  });
  const switchView = document.createElement("button");
  const bar = map.querySelector(".motiontools");
  switchView.type = "button";
  switchView.className = "orbit-toggle";
  bar.prepend(switchView);
  map.tabIndex = 0;
  function mapMode() {
    const mode = awardOrbit.enabled;
    map.classList.toggle("orbit-map", mode);
    bar.querySelector("span").textContent = mode
      ? vi
        ? "Kéo để xoay"
        : "Drag to rotate"
      : vi
        ? "Kéo bản đồ"
        : "Pan map";
    switchView.textContent = mode ? "2D" : "3D";
    switchView.title = mode ? (vi ? "Xem bản đồ phẳng" : "Flat map") : vi ? "Xem quỹ đạo 3D" : "3D orbit";
    switchView.setAttribute("aria-label", switchView.title);
    map.setAttribute("aria-label", bar.querySelector("span").textContent);
    if (!mode) {
      plane.querySelectorAll(".starpoint").forEach((el) => {
        for (const property of ["left", "top", "transform", "z-index"]) el.style.removeProperty(property);
      });
    }
    resetMap();
  }
  switchView.onclick = () => {
    awardOrbit.enabled = !awardOrbit.enabled;
    mapMode();
  };
  mapMode();
  function rotateMap(dx, dy) {
    awardOrbit.yaw += (dx * 5) / map.clientWidth;
    awardOrbit.pitch = clamp(awardOrbit.pitch + dy * 0.007, 0.49, 1.23);
    paintSky();
  }
  map.onkeydown = (e) => {
    if (e.target !== map || !awardOrbit.enabled) return;
    if (e.key === "Home") resetMap();
    else if (e.key.startsWith("Arrow")) {
      rotateMap(
        e.key === "ArrowRight" ? 22 : e.key === "ArrowLeft" ? -22 : 0,
        e.key === "ArrowDown" ? 10 : e.key === "ArrowUp" ? -10 : 0,
      );
    } else return;
    e.preventDefault();
  };
  map.onpointerdown = (e) => {
    if (e.target.closest("button,.motiontools") || drag) return;
    map.setPointerCapture(e.pointerId);
    drag = [e.pointerId, e.clientX - mx, e.clientY - my];
  };
  map.onpointermove = (e) => {
    if (drag && drag[0] === e.pointerId) {
      if (awardOrbit.enabled) {
        rotateMap(e.clientX - drag[1], e.clientY - drag[2]);
        drag = [e.pointerId, e.clientX, e.clientY];
        return;
      }
      mx = e.clientX - drag[1];
      my = e.clientY - drag[2];
      moveMap();
    }
  };
  map.onlostpointercapture = () => (drag = null);
})();
