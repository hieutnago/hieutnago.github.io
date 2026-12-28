(() => {
  "use strict";
  const THREE = window.SpaceThree;
  if (!THREE) return;
  const root = document.documentElement;
  const passages = [...document.querySelectorAll(".passage")];
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: true,
    powerPreference: "high-performance",
  });
  if (!context) return;

  // Only one renderer is active, even when scrolling back through earlier chapters.
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: false, antialias: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 1, 0.08, 320);
  const loader = new THREE.TextureLoader();
  const surface = loader.load("worlds.webp", undefined, undefined, stopFlight);
  const sky = loader.load("nebula.webp", undefined, undefined, stopFlight);
  const tones = [
    new THREE.Vector3(0.16, 1, 0.82),
    new THREE.Vector3(1, 0.47, 0.1),
    new THREE.Vector3(0.17, 0.6, 1),
    new THREE.Vector3(0.8, 0.36, 1),
  ];
  const { clamp, smoothstep } = THREE.MathUtils;
  let failed = false;
  let running = false;
  let current = -1;
  let sceneTime = 0;
  let previousTime = 0;
  let target = 0;
  let progress = 0;
  let viewportWidth = 0;
  let viewportHeight = 0;
  let path;
  let stageWidth = 0;
  let stageHeight = 0;

  const look = new THREE.Vector3();

  const sphere = new THREE.SphereGeometry(1, 88, 52);
  const skyMesh = new THREE.Mesh(
    sphere,
    new THREE.ShaderMaterial({
      uniforms: { nebula: { value: sky }, tint: { value: tones[0] } },
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
      varying vec3 sight;
      void main() {
        sight=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 sight;
      uniform sampler2D nebula;
      uniform vec3 tint;
      void main() {
        vec3 ray=normalize(sight);
        vec2 p=vec2(.5+atan(ray.x,-ray.z)*.38,.5+asin(ray.y)*.64);
        vec3 clouds=texture2D(nebula,clamp(p,.002,.998)).rgb;
        gl_FragColor=vec4(clouds*(.7+.48*tint)+.015*tint,1.);
      }`,
    }),
  );
  skyMesh.scale.setScalar(195);
  skyMesh.renderOrder = -5;
  scene.add(skyMesh);

  const sphereVertex = `
    varying vec2 tex;
    varying vec3 N;
    varying vec3 V;
    void main(){
      tex=uv;
      N=normalMatrix*normal;
      vec4 point=modelViewMatrix*vec4(position,1.);
      V=-point.xyz;
      gl_Position=projectionMatrix*point;
    }`;
  const planetFragment = `
    varying vec2 tex;
    varying vec3 N;
    varying vec3 V;
    uniform sampler2D atlas;
    uniform vec2 cell;
    uniform vec3 tint;
    uniform vec3 lightDir;
    uniform float lava;
    uniform float moon;
    void main(){
      vec3 n=normalize(N), v=normalize(V), l=normalize(lightDir);
      float incidence=dot(n,l);
      vec2 uv=cell+.008+tex*.484;
      vec3 ground=texture2D(atlas,uv).rgb;
      float clouds=dot(ground,vec3(.24,.64,.12));
      ground=mix(ground,vec3(clouds*.78),moon);
      float day=smoothstep(-.20,.73,incidence);
      float rim=1.-max(0.,dot(n,v));
      vec3 base=ground*(.055+day*1.15)+vec3(.012,.013,.046);
      base+=vec3(1.,.39,.044)*lava*smoothstep(.32,.8,ground.g)*.85;
      base+=pow(rim,3.)*(.32+.90*day)*tint*(1.-moon);
      base+=pow(rim,9.)*.52*(1.-moon);
      base+=pow(max(dot(reflect(-l,n),v),0.),26.)*.23*(1.-moon);
      gl_FragColor=vec4(base,1.);
    }`;
  const shellMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    uniforms: { tint: { value: tones[0] } },
    vertexShader: sphereVertex,
    fragmentShader: `
      uniform vec3 tint;
      varying vec3 V;
      varying vec3 N;
      void main(){
        float angle=clamp(-dot(normalize(N),normalize(V)),0.,1.);
        gl_FragColor=vec4(tint,.42*pow(angle/.55,4.8));
      }`,
  });
  const ringGeometry = new THREE.RingGeometry(1.23, 2.06, 176);
  function makePlanet() {
    const group = new THREE.Group();
    const worldMaterial = new THREE.ShaderMaterial({
      uniforms: {
        atlas: { value: surface },
        cell: { value: new THREE.Vector2() },
        tint: { value: tones[0] },
        lightDir: { value: new THREE.Vector3() },
        lava: { value: 0 },
        moon: { value: 0 },
      },
      vertexShader: sphereVertex,
      fragmentShader: planetFragment,
    });
    const globe = new THREE.Mesh(sphere, worldMaterial);
    const shell = new THREE.Mesh(sphere, shellMaterial.clone());
    shell.scale.setScalar(1.19);
    const ring = new THREE.Mesh(
      ringGeometry,
      new THREE.ShaderMaterial({
        uniforms: { tint: { value: tones[0] } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `
        varying vec3 pos;
        void main(){
          pos=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
        fragmentShader: `
        uniform vec3 tint;
        varying vec3 pos;
        void main(){
          float r=length(pos.xy);
          float alpha=smoothstep(1.23,1.45,r)*(1.-smoothstep(1.93,2.06,r));
          alpha*=.45+.22*sin(r*129.)+.09*sin(r*335.);
          alpha*=smoothstep(.014,.035,abs(r-1.79));
          gl_FragColor=vec4(mix(tint,vec3(1.,.82,.64),.55),alpha);
        }`,
      }),
    );
    ring.rotation.x = 1.32;
    const moonMaterial = worldMaterial.clone();
    moonMaterial.uniforms.atlas.value = surface;
    moonMaterial.uniforms.moon.value = 1;
    const moon = new THREE.Mesh(sphere, moonMaterial);
    moon.scale.setScalar(0.128);
    group.add(globe, shell, ring, moon);
    group.scale.setScalar(6.2);
    scene.add(group);
    function setWorld(index, side, z) {
      group.position.set(side * 7, 0.65 * side, z);
      group.rotation.z = side * 0.31;
      worldMaterial.uniforms.cell.value.set((index % 2) * 0.5, index < 2 ? 0.5 : 0);
      worldMaterial.uniforms.tint.value = tones[index];
      worldMaterial.uniforms.lava.value = index === 1 ? 1 : 0;
      worldMaterial.uniforms.lightDir.value.set(-side, 0.62, 0.16);
      moonMaterial.uniforms.lightDir.value.copy(worldMaterial.uniforms.lightDir.value);
      moonMaterial.uniforms.cell.value.set(0.5, 0.5);
      shell.material.uniforms.tint.value = tones[index];
      ring.material.uniforms.tint.value = tones[index];
      ring.visible = index === 3 || index === 1;
      ring.rotation.x = index === 1 ? 1.46 : 1.26;
    }
    function rotate(time, orbit) {
      globe.rotation.y = 0.97 + time * 0.036 + orbit * 1.4;
      moon.position.set(1.52 * Math.cos(time * 0.12 + orbit), 0.56, 1.52 * Math.sin(time * 0.12 + orbit));
    }
    return { setWorld, rotate };
  }
  const outgoing = makePlanet();
  const incoming = makePlanet();

  // Stars are paired vertices in world space. Their projected trails grow with camera speed.
  let seed = 67102;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const locations = [],
    ends = [],
    hues = [];
  for (let i = 0; i < 5100; i++) {
    const angle = random() * Math.PI * 2;
    const radius = 1.35 + Math.pow(random(), 1.38) * 39;
    const x = radius * Math.cos(angle),
      y = radius * Math.sin(angle),
      z = 9 - random() * 152;
    const hue = random();
    locations.push(x, y, z, x, y, z);
    ends.push(0, 1);
    hues.push(hue, hue);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(locations, 3));
  geometry.setAttribute("end", new THREE.Float32BufferAttribute(ends, 1));
  geometry.setAttribute("hue", new THREE.Float32BufferAttribute(hues, 1));
  const starMaterial = new THREE.ShaderMaterial({
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    uniforms: { trail: { value: 0.2 }, tint: { value: tones[0] }, time: { value: 0 } },
    vertexShader: `
      attribute float end;
      attribute float hue;
      varying float alpha;
      varying float colorMix;
      uniform float trail;
      uniform float time;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        p.z-=end*(.08+abs(trail)*(.28+hue));
        gl_Position=projectionMatrix*p;
        alpha=(1.-end*.92)*smoothstep(.25,3.,-p.z)*(1.-smoothstep(38.,110.,-p.z));
        alpha*=.58+.33*sin(time*1.7+hue*432.);
        colorMix=hue;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying float colorMix;
      varying float alpha;
      void main(){
        gl_FragColor=vec4(mix(tint,vec3(1.),colorMix),alpha);
      }`,
  });
  const starLines = new THREE.LineSegments(geometry, starMaterial);
  starLines.frustumCulled = false;
  scene.add(starLines);
  // Fly through a broken belt of jagged rocks. Keep a clear corridor along the camera path.
  const rockShape = new THREE.IcosahedronGeometry(1, 1);
  const corners = rockShape.attributes.position;
  const point = new THREE.Vector3();
  for (let i = 0; i < corners.count; i++) {
    point.fromBufferAttribute(corners, i);
    const ridge = 1 + 0.18 * Math.cos(7 * point.x + 3 * point.z) * Math.sin(5 * point.y + point.x);
    point.multiplyScalar(ridge);
    corners.setXYZ(i, point.x, point.y, point.z);
  }
  rockShape.computeVertexNormals();
  const rocks = new THREE.InstancedMesh(
    rockShape,
    new THREE.ShaderMaterial({
      uniforms: { tint: { value: tones[0] }, lightSide: { value: 1 } },
      vertexShader: `
      varying vec3 facet;
      varying float fade;
      void main(){
        vec4 view=modelViewMatrix*instanceMatrix*vec4(position,1.);
        facet=normalMatrix*mat3(instanceMatrix)*normal;
        fade=smoothstep(1.,6.,-view.z)*(1.-smoothstep(30.,65.,-view.z));
        gl_Position=projectionMatrix*view;
      }`,
      fragmentShader: `
      uniform vec3 tint;
      uniform float lightSide;
      varying vec3 facet;
      varying float fade;
      void main(){
        vec3 normal=normalize(facet);
        float key=max(0.,dot(normal,normalize(vec3(-lightSide,.6,-.15))));
        float back=max(0.,dot(normal,normalize(vec3(lightSide,.15,.26))));
        vec3 albedo=vec3(.055,.045,.092)+key*mix(tint,vec3(1.),.4)*.84+back*tint*.29;
        gl_FragColor=vec4(albedo,fade);
      }`,
      transparent: true,
    }),
    360,
  );
  const rock = new THREE.Object3D();
  for (let i = 0; i < rocks.count; i++) {
    const x = (random() - 0.5) * 60;
    const z = -21 - random() * 42;
    let y = x * 0.35 + (random() - 0.5) * 10;
    if (Math.hypot(x, y) < 5) y += y < 0 ? -5 : 5;
    const size = 0.04 + Math.pow(random(), 4) * 0.77;
    rock.position.set(x, y, z);
    rock.rotation.set(random() * 6, random() * 6, random() * 6);
    rock.scale.set(size, size * (0.54 + random() * 0.6), size * 0.8);
    rock.updateMatrix();
    rocks.setMatrixAt(i, rock.matrix);
  }
  rocks.frustumCulled = false;
  scene.add(rocks);

  // A chain of rippling plasma rings in camera space. Scroll advances through
  // the chain while the energy filaments keep circulating at rest.
  const gateGeometry = new THREE.BufferGeometry();
  const strips = [],
    triangles = [];
  for (let layer = 0; layer < 18; layer++) {
    for (let i = 0; i <= 224; i++) {
      const k = strips.length / 3;
      strips.push(i / 224, 0, layer, i / 224, 1, layer);
      if (i < 224) triangles.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
  }
  gateGeometry.setAttribute("position", new THREE.Float32BufferAttribute(strips, 3));
  gateGeometry.setIndex(triangles);
  const gateMaterial = new THREE.ShaderMaterial({
    uniforms: {
      tint: { value: tones[0] },
      time: { value: 0 },
      progress: { value: 0 },
      strength: { value: 0 },
      narrow: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float time, progress, narrow;

      varying vec3 sampleAt;
      varying float fade;
      void main(){
        float turn=position.x*6.2831853;
        float cycle=fract(position.z/18.-progress);
        float z=cycle*28.+.75;
        float spin=time*.55+z*.27;
        float pulse=.15*sin(3.*turn+spin)+.11*cos(5.*turn-2.*spin);
        float radius=3.7+pulse+.28*sin(z*.74-time)+.48*(position.y-.5);
        vec2 xy=vec2(cos(turn),sin(turn))*radius;
        xy+=.34*vec2(sin(.32*z+time*.28),cos(.44*z+time*.31));
        fade=smoothstep(1.,4.,z)*(1.-smoothstep(13.,28.,z));
        sampleAt=vec3(turn,position.y,spin);
        gl_Position=projectionMatrix*vec4(xy*narrow,-z,1.);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float strength;
      varying vec3 sampleAt;
      varying float fade;
      void main(){
        float a=sampleAt.x;
        float s=sampleAt.z;
        float u=sampleAt.y-.5;
        float v=abs(u+.07*sin(a*18.+s*4.)+.018*sin(a*63.-s*4.));
        float arcs=.5+.5*cos(a*4.+s*3.+.55*sin(a*7.-s));
        float knots=pow(arcs,12.);
        float seam=exp(-v*59.);
        float glow=exp(-abs(u)*8.);
        vec3 light=mix(tint,vec3(1.,.97,.93),seam*.82+knots*.13);
        float plasma=(seam*1.3+.52*glow)*(.16+.76*arcs+knots);
        gl_FragColor=vec4(light,fade*strength*plasma);
      }`,
  });
  const tunnel = new THREE.Mesh(gateGeometry, gateMaterial);
  tunnel.frustumCulled = false;
  tunnel.renderOrder = 2;
  scene.add(tunnel);

  function choosePassage(index, initial) {
    const side = index % 2 ? -1 : 1;
    rocks.material.uniforms.tint.value = tones[index];
    rocks.material.uniforms.lightSide.value = side;
    current = index;
    progress = initial;
    outgoing.setWorld((index + 3) % 4, -side, -13);
    incoming.setWorld(index, side, -90);
    starMaterial.uniforms.tint.value = tones[index];
    skyMesh.material.uniforms.tint.value = tones[index];
    path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -1, 8),
      new THREE.Vector3(-side * 0.26, 0.4, -5),
      new THREE.Vector3(side * 1.9, 1.3, -30),
      new THREE.Vector3(-side * 1.2, 0.36, -64),
      new THREE.Vector3(side * 0.16, -0.8, -75),
      new THREE.Vector3(-side * 1.8, 1.1, -82),
      new THREE.Vector3(-side * 2, 1.3, -91),
    ]);
    passages[index].append(canvas);
    previousTime = 0;
  }

  function tick(time) {
    if (!running || current < 0) return;
    const elapsed = previousTime ? clamp((time - previousTime) * 0.001, 0, 0.064) : 0;
    previousTime = time;
    sceneTime += elapsed;
    const delta = target - progress;
    progress += delta * (1 - Math.exp(-elapsed * 13));
    if (Math.abs(delta) < 0.00005) progress = target;
    const t = progress - 0.063 * Math.sin(progress * 2 * Math.PI) * (1 - smoothstep(progress, 0.28, 0.52));
    const side = current % 2 ? -1 : 1;
    rocks.rotation.z = side * (t * 0.59 + 0.05 * Math.sin(sceneTime * 0.14));

    const speed = clamp(Math.abs(delta) * 16, 0, 1);
    const mobile = stageWidth < stageHeight;
    const approach = smoothstep(t, 0.23, 0.61);
    path.getPoint(t, camera.position);
    const shift = (mobile ? 0.96 : 0.39) * approach;
    const initialShift = (mobile ? 0.86 : 0.18) * (1 - smoothstep(t, 0.07, 0.32));
    const followX = side * (shift * 7 - initialShift * 7);
    const followZ = -90 + 77 * (1 - smoothstep(t, 0.05, 0.3));
    look.set(followX, 0.65 * side * (approach - initialShift), Math.min(camera.position.z - 10, followZ));
    camera.lookAt(look);
    camera.rotateZ(side * (0.13 * Math.sin(t * Math.PI * 2) + 0.07 * Math.sin(t * Math.PI)));
    camera.fov = (mobile ? 78 : 57) + speed * 8 + 9 * Math.sin(Math.PI * t);
    // Compensate for the canvas moving through the viewport while the camera advances.
    const offsetY = (0.5 - progress) * stageHeight * 1.12;
    camera.setViewOffset(stageWidth, stageHeight, 0, offsetY, stageWidth, stageHeight);
    skyMesh.position.copy(camera.position);
    skyMesh.rotation.z = side * (0.25 * t - 0.13);
    outgoing.rotate(sceneTime, t);
    incoming.rotate(sceneTime, t);
    starMaterial.uniforms.time.value = sceneTime;
    const rush = smoothstep(t, 0.2, 0.4) * (1 - smoothstep(t, 0.45, 0.68));
    starMaterial.uniforms.trail.value = 0.12 + speed * (2.8 + rush * 5.2);
    const strength = smoothstep(t, 0.12, 0.31) * (1 - smoothstep(t, 0.42, 0.63));
    tunnel.visible = strength > 0.002;
    const energy = gateMaterial.uniforms;
    energy.progress.value = t * 1.62;
    energy.time.value = sceneTime;
    energy.tint.value = tones[current];
    energy.strength.value = strength * (0.74 + speed * 0.37);
    energy.narrow.value = mobile ? 0.71 : 1;
    renderer.render(scene, camera);
  }

  function setRunning(active) {
    if (running === active) return;
    running = active;
    previousTime = 0;
    renderer.setAnimationLoop(active ? tick : null);
  }

  function locate() {
    if (failed || document.hidden || motionPreference.matches) {
      setRunning(false);
      return;
    }
    let best = -1,
      bounds,
      distance = Infinity;
    passages.forEach((passage, index) => {
      const rect = passage.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > viewportHeight || !rect.height) return;
      const centerDistance = Math.abs(rect.top + rect.height / 2 - viewportHeight / 2);
      if (centerDistance < distance) {
        best = index;
        bounds = rect;
        distance = centerDistance;
      }
    });
    if (best < 0) {
      setRunning(false);
      return;
    }
    const ratio = (viewportHeight - bounds.top) / (viewportHeight + bounds.height);
    target = clamp(ratio, 0, 1);
    if (best !== current) choosePassage(best, target);
    if (!running) progress = target;
    if (bounds.width !== stageWidth || bounds.height !== stageHeight) {
      stageWidth = bounds.width;
      stageHeight = bounds.height;
      camera.aspect = stageWidth / stageHeight;
      renderer.setPixelRatio(
        Math.min(devicePixelRatio, 1.45, Math.sqrt(1650000 / (stageWidth * stageHeight))),
      );
      renderer.setSize(stageWidth, stageHeight, false);
    }
    setRunning(true);
  }

  function measure() {
    viewportHeight = window.innerHeight;
    viewportWidth = root.clientWidth;
    root.style.setProperty("--flight-width", viewportWidth + "px");
    locate();
  }

  // Keep the same content under the reader when they opt out of motion mid-page.
  function toggleFlight() {
    const sections = [...document.querySelectorAll("#work,#awards,#profile,#contact")];
    const marker = sections.find(
      (el) => el.getBoundingClientRect().bottom > 0 && el.getBoundingClientRect().top < innerHeight,
    );
    const inside = passages.find((el) => {
      const rect = el.getBoundingClientRect();
      return rect.top <= innerHeight / 2 && rect.bottom >= innerHeight / 2;
    });
    const preservePosition = window.scrollY > 0;
    const top = marker?.getBoundingClientRect().top;
    root.classList.toggle("with-flight", !motionPreference.matches && !failed);
    measure();
    if (!preservePosition) return;
    if (inside && (motionPreference.matches || failed)) {
      document.getElementById(inside.dataset.arrival).scrollIntoView({ behavior: "instant" });
    } else if (marker)
      window.scrollBy({ top: marker.getBoundingClientRect().top - top, behavior: "instant" });
  }
  function stopFlight() {
    if (failed) return;
    failed = true;
    toggleFlight();
    canvas.remove();
    rocks.dispose();
    scene.traverse((object) => {
      object.geometry?.dispose();
      object.material?.dispose();
    });
    surface.dispose();
    sky.dispose();
    renderer.dispose();
  }

  canvas.addEventListener("webglcontextlost", stopFlight);
  document.addEventListener("visibilitychange", locate);
  window.addEventListener("scroll", locate, { passive: true });
  window.addEventListener("resize", measure);
  motionPreference.addEventListener("change", toggleFlight);
  new ResizeObserver(measure).observe(document.body);
  toggleFlight();
})();
