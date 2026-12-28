(() => {
  "use strict";
  const T = window.SpaceThree,
    calm = motionPreference;
  const tr = (vi, en) => (document.documentElement.lang === "vi" ? vi : en);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const tau = Math.PI * 2;
  const dragLabel = tr("Kéo để xoay", "Drag to rotate");
  function button(text, act) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.addEventListener("click", act);
    return b;
  }

  // A shared clock renders only visible exhibits. Manual interaction also works with animation disabled.
  const views = new Map();
  let raf = 0;
  function request() {
    if (!raf && !document.hidden) raf = requestAnimationFrame(tick);
  }
  function tick(now) {
    raf = 0;
    for (const v of views.values()) {
      if (!v.visible || (!v.dirty && calm.matches)) continue;
      const dt = Math.min(0.06, (now - v.last) / 1000);
      if (!v.dirty && !v.held && dt < 0.031) {
        request();
        continue;
      }
      v.last = now;
      if (!calm.matches) v.time += dt;
      if (!v.held && !calm.matches) {
        v.yaw += v.speed * dt;
        v.speed *= Math.exp(-5 * dt);
      }
      v.dirty = false;
      v.draw(v);
      if (!calm.matches) request();
    }
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      const v = views.get(target);
      v.visible = isIntersecting;
      if (isIntersecting) v.invalidate();
    });
  });
  const sizing = new ResizeObserver((entries) =>
    entries.forEach(({ target }) => views.get(target).invalidate()),
  );
  function wake() {
    for (const view of views.values()) {
      view.speed = 0;
      view.invalidate();
    }
  }
  calm.addEventListener("change", wake);
  document.addEventListener("visibilitychange", wake);
  function interactive(host, draw, reset) {
    const v = {
      host,
      draw,
      dirty: true,
      visible: false,
      time: 0,
      last: 0,
      held: null,
      yaw: 0,
      pitch: 0,
      speed: 0,
      manual: false,
      invalidate() {
        v.dirty = true;
        request();
      },
      home() {
        v.yaw = v.pitch = v.speed = 0;
        v.manual = false;
        reset?.();
        v.invalidate();
      },
    };
    host.classList.add("turntable");
    host.tabIndex = 0;
    let dragged = false;
    host.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary || e.button !== 0 || e.target.closest(".vertex")) return;
      dragged = false;
      v.speed = 0;
      v.held = { x: e.clientX, y: e.clientY, id: e.pointerId };
      host.setPointerCapture(e.pointerId);
    });
    host.addEventListener("pointermove", (e) => {
      if (v.held?.id !== e.pointerId) return;
      const dx = e.clientX - v.held.x,
        dy = e.clientY - v.held.y;
      if (!dragged && Math.hypot(dx, dy) < 4) return;
      dragged = v.manual = true;
      v.held.x = e.clientX;
      v.held.y = e.clientY;
      const angle = (dx * 4.6) / Math.max(165, host.clientWidth);
      v.yaw += angle;
      v.pitch = clamp(v.pitch + dy * 0.009, -1.14, 1.14);
      v.speed = calm.matches ? 0 : clamp(angle * 10, -2.6, 2.6);
      v.invalidate();
    });
    host.addEventListener("lostpointercapture", (e) => {
      if (v.held?.id === e.pointerId) v.held = null;
    });
    host.addEventListener(
      "click",
      (e) => {
        if (dragged && e.detail && !e.target.closest(".vertex")) {
          e.stopImmediatePropagation();
          e.preventDefault();
        }
        dragged = false;
      },
      true,
    );
    host.addEventListener("keydown", (e) => {
      if (e.target !== host) return;
      if (e.key === "Home") v.home();
      else if (e.key.startsWith("Arrow")) {
        v.manual = true;
        v.yaw += e.key === "ArrowLeft" ? -0.28 : e.key === "ArrowRight" ? 0.28 : 0;
        v.pitch = clamp(
          v.pitch + (e.key === "ArrowDown" ? 0.18 : e.key === "ArrowUp" ? -0.18 : 0),
          -1.14,
          1.14,
        );
        v.speed = 0;
        v.invalidate();
      } else return;
      e.preventDefault();
    });
    views.set(host, v);
    observer.observe(host);
    sizing.observe(host);
    return v;
  }
  function tools(view, hint, extra) {
    const bar = document.createElement("div");
    bar.className = "viewbar";
    const label = document.createElement("span");
    label.textContent = "⤾ " + hint;
    const home = button("↺", () => view.home());
    home.title = tr("Đặt lại góc nhìn", "Reset view");
    home.setAttribute("aria-label", home.title);
    bar.append(label);
    if (extra) bar.append(extra);
    bar.append(home);
    view.host.after(bar);
    return bar;
  }
  function stage(host, name) {
    if (!T?.CanvasTexture) return null;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
    if (!context) return null;
    const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = name;
    host.prepend(canvas);
    let oldW, oldH;
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(30, 1, 0.1, 4000);
    function size(w, h) {
      if (oldW === w && oldH === h) return;
      oldW = w;
      oldH = h;
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    return { scene, camera, size, render: () => renderer.render(scene, camera), canvas };
  }
  function mesh(parent, geo, code, uniforms = {}, options = {}) {
    const material = new T.ShaderMaterial({
      uniforms,
      vertexShader: `
 varying vec3 N,P;
 varying vec2 tex;
 void main(){
   vec4 p=modelViewMatrix*vec4(position,1.);
   N=normalize(normalMatrix*normal);P=p.xyz;tex=uv;
   gl_Position=projectionMatrix*p;
 }`,
      fragmentShader: "varying vec3 N,P;varying vec2 tex;" + code,
      ...options,
    });
    const object = new T.Mesh(geo, material);
    parent.add(object);
    return object;
  }
  function stars(parent, n, radius, tint) {
    const data = [];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * tau;
      const r = (0.25 + Math.random() * 0.85) * radius;
      data.push(r * Math.cos(a), r * Math.sin(a) * 0.78, (Math.random() - 0.5) * radius);
    }
    const points = new T.BufferGeometry();
    points.setAttribute("position", new T.Float32BufferAttribute(data, 3));
    const dust = new T.Points(
      points,
      new T.ShaderMaterial({
        uniforms: { time: { value: 0 }, tint: { value: new T.Vector3(...tint) } },
        vertexShader: `uniform float time; varying float fade;
   void main(){
     fade=.52+.45*sin(position.z*537.+time*1.8);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     gl_PointSize=1.+fade*3.5;
   }`,
        fragmentShader: `uniform vec3 tint; varying float fade;
    void main(){gl_FragColor=vec4(tint,fade*exp(-16.*dot(gl_PointCoord-.5,gl_PointCoord-.5)));}`,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    parent.add(dust);
    return (t) => {
      dust.material.uniforms.time.value = t;
      dust.rotation.z = t * 0.037;
    };
  }
  function mountGraph() {
    const gfx = stage(graphArea, "network-gl");
    if (!gfx) return;
    const { scene, camera } = gfx;
    const group = new T.Group();
    scene.add(group);
    const sparkle = stars(group, 830, 1, [0.32, 1, 0.87]);
    const orb = new T.SphereGeometry(1, 32, 24);
    const hoop = new T.TorusGeometry(1, 0.025, 8, 64);
    const azure = `
 uniform vec3 tint; uniform float t;
 void main(){
   vec3 n=normalize(N), eye=normalize(-P);
   float edge=1.-max(0.,dot(n,eye));
   float sun=dot(n,normalize(vec3(-.42,.7,.5)));
   float flare=pow(max(0.,dot(n,normalize(vec3(-.28,.48,.84)))),48.);
   float glow=pow(max(0.,1.-edge),6.);
   vec3 base=tint*(.12+.42*max(0.,sun)+.68*pow(edge,1.7)+glow*.63);
   float line=pow(.5+.5*sin(tex.y*29.+tex.x*6.283+t*1.6),7.);
   gl_FragColor=vec4(base+flare+line*tint*.18+pow(edge,5.)*.55,1.);
 }`;
    const nodes = vertices.map((el, i) => {
      const tone = { value: new T.Vector3() },
        time = { value: 0 };
      const ball = mesh(scene, orb, azure, { tint: tone, t: time });
      const halo = mesh(
        scene,
        hoop,
        "uniform vec3 tint;void main(){gl_FragColor=vec4(tint,.86);}",
        { tint: tone },
        { transparent: true },
      );
      const glow = mesh(
        scene,
        new T.RingGeometry(0, 1, 48),
        `
   uniform vec3 tint;
   void main(){vec2 delta=tex-.5;gl_FragColor=vec4(tint,.63*exp(-18.*dot(delta,delta)));}`,
        { tint: tone },
        { blending: T.AdditiveBlending, transparent: true, depthWrite: false },
      );
      return { ball, halo, tone, glow, time, el, offset: new T.Vector3(), i };
    });
    const up = new T.Vector3(0, 1, 0);
    const cylinder = new T.CylinderGeometry(1, 1, 1, 8);
    const pipes = Array.from({ length: 7 }, (_, i) =>
      mesh(
        scene,
        cylinder,
        `
 uniform float t,lit;
 void main(){
   float head=fract(t*.48);
   float trail=exp(-abs(head-tex.y)*23.);
   float beam=exp(-abs(head-tex.y)*116.);
   vec3 tint=mix(vec3(.19,.43,.65),vec3(.15,.96,.77),lit);
   gl_FragColor=vec4(tint+vec3(beam),.26+.22*lit+trail*.65);
 }`,
        { t: { value: 0 }, lit: { value: 0 } },
        { transparent: true, depthWrite: false },
      ),
    );
    const turn = new T.Object3D();
    const vec = new T.Vector3(),
      delta = new T.Vector3(),
      inverse = turn.quaternion.clone();
    const depth = [0.12, -0.09, 0.18, 0.21, -0.16, 0.03];
    // Labels remain upright while the atoms orbit. Relax crowded labels in screen space.
    function labels(w, h) {
      for (let pass = 0; pass < 6; pass++) {
        for (const a of nodes) {
          for (const b of nodes) {
            if (a.i >= b.i) continue;
            const dx = b.x - a.x,
              dy = b.y - a.y;
            const overlap = (a.width + b.width) / 2 + 4 - Math.abs(dx);
            const rise = 27 - Math.abs(dy);
            if (overlap <= 0 || rise <= 0) continue;
            if (overlap < rise) {
              const m = (dx >= 0 ? 1 : -1) * overlap * 0.51;
              a.x -= m;
              b.x += m;
            } else {
              const m = (dy >= 0 ? 1 : -1) * rise * 0.51;
              a.y -= m;
              b.y += m;
            }
          }
          a.x = clamp(a.x, a.width / 2 + 3, w - a.width / 2 - 3);
          a.y = clamp(a.y, 16, h - 16);
        }
      }
      for (const a of nodes) {
        a.el.style.left = a.x + "px";
        a.el.style.top = a.y + "px";
      }
    }
    function clear() {
      nodes.forEach((n) => n.offset.set(0, 0, 0));
    }
    let currentMode = graphMode;
    let change = -Infinity;
    function paint(v) {
      const w = graphArea.clientWidth,
        h = graphArea.clientHeight;
      if (!w || !h) return;
      gfx.size(w, h);
      const distance = Math.max(540, w * 1.78);
      camera.position.z = distance;
      camera.fov = (2 * Math.atan(h / 2 / distance) * 180) / Math.PI;
      camera.updateProjectionMatrix();
      const time = calm.matches ? 0 : v.time;
      const idle = calm.matches || v.manual || heldVertex ? 0 : 1;
      if (currentMode !== graphMode) {
        change = time;
        currentMode = graphMode;
      }
      const sweep = Math.sin(Math.PI * clamp((time - change) / 0.93, 0, 1)) * idle;
      turn.rotation.set(
        v.pitch + sweep * 0.23 + 0.047 * Math.sin(time * 0.56) * idle,
        v.yaw + sweep * (currentMode === 1 ? 0.41 : -0.41) + 0.114 * Math.sin(time * 0.44) * idle,
        0,
        "YXZ",
      );
      group.quaternion.copy(turn.quaternion);
      group.scale.setScalar(w * 0.62);
      sparkle(time);
      const radius = Math.min(15, w * 0.035);
      for (const n of nodes) {
        const [x, y] = coordinates[n.i];
        const lit = n.el.classList.contains("lit"),
          selected = n.i === activeNode;
        n.width = n.el.offsetWidth;
        n.tone.value.set(...(selected ? [1, 0.73, 0.27] : lit ? [0.13, 1, 0.76] : [0.32, 0.58, 0.97]));
        n.time.value = time;
        const pos = n.ball.position;
        pos
          .set((x - 50) * w * 0.0093, (50 - y) * h * 0.00765 + 8, depth[n.i] * w)
          .add(n.offset)
          .applyQuaternion(turn.quaternion);
        const factor = distance / (distance - pos.z);
        const r = radius * (selected ? 1.16 : lit ? 0.87 : 0.7);
        pos.y = clamp(pos.y, (-h * 0.5 + 40 + r) / factor, (h * 0.5 - 14 - r) / factor);
        pos.x = clamp(pos.x, (-w * 0.5 + 18 + r) / factor, (w * 0.5 - 18 - r) / factor);
        n.ball.scale.setScalar(r);
        n.halo.visible = lit || selected;
        n.halo.position.copy(pos);
        n.halo.scale.setScalar(r * 1.46);
        n.halo.rotation.set(
          0.95 + 0.14 * Math.cos(time * 1.65 + n.i),
          0.25 * Math.sin(time),
          0.2 + time * 0.4,
        );
        n.glow.position.copy(pos);
        n.glow.scale.setScalar(r * 3.6);
        n.x = w * 0.5 + pos.x * factor;
        n.y = h * 0.5 - pos.y * factor + r * factor + 16;
      }
      labels(w, h);
      pipes.forEach((pipe, i) => {
        const pair = edges[graphMode][i];
        pipe.visible = !!pair;
        if (!pair) return;
        const a = nodes[pair[0]].ball.position,
          b = nodes[pair[1]].ball.position;
        delta.subVectors(b, a);
        const length = delta.length(),
          lit = links[i].classList.contains("lit");
        pipe.position.lerpVectors(a, b, 0.5);
        pipe.scale.set(lit ? 1.3 : 0.73, length, lit ? 1.3 : 0.73);
        pipe.quaternion.setFromUnitVectors(up, delta.normalize());
        pipe.material.uniforms.t.value = time + i * 0.79;
        pipe.material.uniforms.lit.value = Number(lit);
      });
      gfx.render();
    }
    const v = interactive(graphArea, paint, clear);
    const oldHint = graphLab.querySelector(".drag-hint");
    const hint = tr("Kéo nền để xoay · Chọn nút để đọc", "Drag space to rotate · Select a node");
    graphArea.setAttribute("aria-label", hint);
    graphArea.setAttribute("role", "group");
    const bar = tools(v, hint);
    oldHint.hidden = true;
    spatialGraph = {
      invalidate: v.invalidate,
      move(i, dx, dy) {
        const offset = nodes[i].offset;
        const factor = 1 - nodes[i].ball.position.z / camera.position.z;
        vec.set(dx, -dy, 0).multiplyScalar(factor).applyQuaternion(inverse.copy(turn.quaternion).invert());
        offset.add(vec).clampLength(0, graphArea.clientWidth * 0.65);
        v.invalidate();
      },
    };
    graphArea.addEventListener("pointerdown", () => stopDemo(graphLab));
    graphLab.querySelector(".play-demo").addEventListener("click", () => {
      if (graphLab.classList.contains("playing")) v.home();
    });
    gfx.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      spatialGraph = null;
      graphArea.classList.remove("turntable");
      oldHint.hidden = false;
      observer.unobserve(graphArea);
      sizing.unobserve(graphArea);
      v.visible = false;
      bar.remove();
      gfx.canvas.remove();
      drawNetwork();
    });
  }
  function mountScanner() {
    const paper = scanLab.querySelector(".paper");
    const holder = document.createElement("div");
    holder.className = "holo";
    holder.setAttribute("role", "group");
    holder.setAttribute("aria-label", tr("Kéo xoay các lớp bảng điểm", "Rotate the transcript layers"));
    paper.before(holder);
    const stack = document.createElement("div");
    stack.className = "scan-stack";
    const grid = document.createElement("div"),
      plate = document.createElement("div");
    grid.className = "cell-lattice";
    plate.className = "data-plate";
    grid.setAttribute("aria-hidden", "true");
    plate.setAttribute("aria-hidden", "true");
    for (const course of courses) grid.append(document.createElement("i"), document.createElement("i"));
    const strip = document.createElement("div");
    strip.className = "scan-strip";
    strip.setAttribute("aria-hidden", "true");
    const panel = document.createElement("div");
    panel.className = "scan-face";
    panel.append(paper, strip);
    const back = document.createElement("div");
    back.className = "scan-back";
    back.setAttribute("aria-hidden", "true");
    back.textContent = "SVTRv2";
    stack.append(plate, grid, panel, back);
    holder.append(stack);
    let spread = false,
      separation = 0;
    // Fit the projected corners inside the view, even when the nearest layer tips toward the camera.
    function fit(y, pitch, depth, offset) {
      const width = holder.clientWidth / 2 - 8,
        height = holder.clientHeight / 2 - 8;
      const x = stack.offsetWidth / 2 + offset * 0.77,
        h = stack.offsetHeight / 2 + offset * 1.2;
      const lateral = x * Math.abs(Math.cos(y)) + depth * Math.abs(Math.sin(y));
      const near = x * Math.abs(Math.sin(y)) + depth * Math.abs(Math.cos(y));
      const vertical = h * Math.abs(Math.cos(pitch)) + near * Math.abs(Math.sin(pitch));
      const z = near * Math.abs(Math.cos(pitch)) + h * Math.abs(Math.sin(pitch));
      return Math.min(1, 1 / (Math.max(lateral / width, vertical / height) + z / 940));
    }
    const spreadButton = button("", () => {
      spread = !spread;
      sync();
      v.invalidate();
    });
    function sync() {
      holder.classList.toggle("separated", spread);
      spreadButton.setAttribute("aria-pressed", String(spread));
      spreadButton.textContent = spread ? tr("Ghép lớp", "Stack") : tr("Tách lớp", "Explode");
    }
    const v = interactive(
      holder,
      (v) => {
        const t = calm.matches ? 0 : v.time,
          stage = +scanLab.dataset.stage;
        const idle = v.manual || calm.matches ? 0 : 1;
        const target = Number(spread);
        separation = calm.matches ? target : separation + (target - separation) * 0.19;
        const angle = stage === 3 ? 0 : stage === 0 ? -0.04 : -0.21;
        const lean = stage === 3 ? 0 : stage === 0 ? 0.03 : 0.19;
        const y = v.yaw + (angle + (-0.55 - angle) * separation) + 0.085 * idle * Math.sin(t * 0.84);
        const pitch = v.pitch + (lean + (0.61 - lean) * separation) + idle * 0.048 * Math.cos(t * 0.65);
        const lift = [3, 19, 29, 5][stage];
        const scale = fit(y, pitch, lift + (80 - lift) * separation, lift * (1 - separation));
        stack.style.transform =
          "scale3d(" +
          scale +
          "," +
          scale +
          "," +
          scale +
          ") rotateX(" +
          pitch +
          "rad) rotateY(" +
          y +
          "rad) rotateZ(" +
          (stage === 3 ? 0 : -0.025) +
          "rad)";
      },
      () => {
        spread = false;
        sync();
      },
    );
    sync();
    const update = () => {
      const stage = +scanLab.dataset.stage;
      if (stage === 3) v.home();
      holder.style.setProperty("--lift", ["3px", "19px", "29px", "5px"][stage]);
      v.invalidate();
    };
    new MutationObserver(update).observe(scanLab, { attributes: true, attributeFilter: ["data-stage"] });
    update();
    const refresh = () => {
      plate.replaceChildren(
        ...courses.map((course, i) => {
          const row = document.createElement("span");
          row.textContent =
            course + "   /   " + (Number(scanLab.dataset.stage) < 2 ? "···" : grades[i] || "—");
          return row;
        }),
      );
    };
    new MutationObserver(refresh).observe(scanLab.querySelector(".grade-rows"), {
      childList: true,
      subtree: true,
    });
    refresh();
    tools(v, dragLabel, spreadButton);
  }
  // Mint both sides procedurally. The red channel is relief, green marks recessed enamel.
  function die(reverse) {
    const art = document.createElement("canvas");
    art.width = art.height = 768;
    const c = art.getContext("2d");
    c.translate(384, 384);
    c.scale(3.84, 3.84);
    c.fillStyle = "#000";
    c.fillRect(-100, -100, 200, 200);
    c.textAlign = "center";
    c.lineJoin = "round";
    function star(x, y, r) {
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (tau * i) / 10 - Math.PI / 2;
        const d = i % 2 ? r * 0.46 : r;
        c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      c.closePath();
      c.fill();
    }
    function medalText(text, size, y, serif = false) {
      c.font = "bold " + size + "px " + (serif ? "Georgia,serif" : "Arial,sans-serif");
      c.lineWidth = 2.2;
      c.strokeStyle = "#003900";
      c.strokeText(text, 0, y);
      c.fillStyle = "#f00000";
      c.fillText(text, 0, y);
    }
    c.fillStyle = "#9a0000";
    for (let i = 0; i < 96; i++) {
      c.rotate(tau / 96);
      c.beginPath();
      c.arc(0, 86, 1.28, 0, tau);
      c.fill();
    }
    c.fillStyle = "#e80000";
    star(0, -64, 9);
    star(-22, -59, 5);
    star(22, -59, 5);
    if (!reverse) {
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        c.strokeStyle = "#c90000";
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(0, 0, 69, -0.5, 1.66);
        c.stroke();
        for (let i = 0; i < 10; i++) {
          c.save();
          c.rotate(1.42 - i * 0.183);
          c.translate(69, 0);
          for (const direction of [-1, 1]) {
            c.save();
            c.scale(direction, 1);
            c.beginPath();
            c.moveTo(0, 0);
            c.quadraticCurveTo(0, -8, 9, -14);
            c.quadraticCurveTo(9, -4, 0, 0);
            c.fill();
            c.restore();
          }
          c.restore();
        }
        c.restore();
      }
      medalText("1", 112, 36, true);
    } else {
      medalText("OLPAI", 36, -2);
      medalText("2026", 35, 35, true);
      c.fillStyle = "#f50000";
      star(0, 57, 7);
      c.fillRect(-48, 56, 33, 1);
      c.fillRect(15, 56, 33, 1);
    }
    return new T.CanvasTexture(art);
  }
  function mountMedal() {
    const holder = document.querySelector(".relic");
    const gfx = stage(holder, "minted");
    if (!gfx) return;
    const { scene, camera } = gfx;
    const coin = new T.Group();
    scene.add(coin);
    const sparkle = stars(scene, 490, 1.56, [1, 0.76, 0.38]);
    const time = { value: 0 };
    const metal = `
 uniform float t;
 vec3 gold(vec3 normal,vec3 position,float finish){
   vec3 eye=normalize(-position);
   vec3 ray=reflect(-eye,normal);
   float a=t*.59;
   vec3 key=normalize(vec3(-.53+.42*sin(a),.73,.75));
   float diffuse=.25+.72*max(0.,dot(normal,key));
   float panels=pow(max(0.,cos(ray.x*5.2+ray.y*4.2+.66*sin(a))),10.);
   float glint=pow(max(0.,dot(ray,key)),26.);
   float edge=pow(1.-abs(dot(eye,normal)),3.);
   float sheen=pow(max(0.,cos(ray.x*4.-ray.y*2.8+a)),9.);
   vec3 bronze=mix(vec3(.32,.103,.026),vec3(1.,.57,.13),diffuse);
   return bronze*(finish+.24*ray.y)+vec3(1.,.83,.48)*(.32*panels+.24*sheen+glint+edge*.66);
 }`;
    const bodyMesh = mesh(
      coin,
      new T.CylinderGeometry(0.983, 0.983, 0.205, 192),
      metal +
        `
 void main(){
   float flute=sin(tex.x*6.2831853*144.);
   vec3 n=normalize(N+vec3(.27*flute,.06*flute,0.));
   gl_FragColor=vec4(gold(n,P,.81+.31*flute),1.);
 }`,
      { t: time },
    );
    bodyMesh.rotation.x = Math.PI / 2;
    const faceGeometry = new T.RingGeometry(0, 0.966, 220, 92);

    for (const side of [1, -1]) {
      const face = new T.Group();
      face.rotation.y = side === 1 ? 0 : Math.PI;
      coin.add(face);
      const stamp = die(side === -1);
      const panel = mesh(
        face,
        faceGeometry,
        metal +
          `
     uniform sampler2D stamp;
     varying vec3 east,north;
     float heightAt(vec2 st){return texture2D(stamp,st).r;}
     void main(){
       vec2 dx=vec2(.0032,0.);
       vec2 a=texture2D(stamp,tex).rg;
       float slopeX=heightAt(tex+dx)-heightAt(tex-dx);
       float slopeY=heightAt(tex+dx.yx)-heightAt(tex-dx.yx);
       vec3 n=normalize(N-(east*slopeX+north*slopeY)*1.32);
       vec2 st=tex-.5;
       float radius=length(st);
       float brushed=sin(radius*1630.)*.023+sin(atan(st.y,st.x)*164.)*.018;
       float relief=a.r;
       float castShadow=heightAt(tex+vec2(-.008,.013));
       float pattern=pow(.5+.5*cos(atan(st.y,st.x)*54.+radius*37.),6.)*.084;
       float field=.89+st.y*.71-st.x*.45+brushed+pattern;
       field=mix(field,1.29+st.y*.43,relief);
       float occlusion=1.-.64*max(0.,castShadow-relief);
       vec3 c=gold(n,P,field)*occlusion;
       c*=1.-a.g*2.5;
       c*=1.-.35*smoothstep(.45,.5,radius);
       gl_FragColor=vec4(c,1.);
     }`,
        { t: time, stamp: { value: stamp } },
        {
          vertexShader: `
       uniform sampler2D stamp;
       varying vec3 N,P,east,north;varying vec2 tex;
       void main(){
         tex=position.xy*.5+.5;
         vec3 raised=position;
         raised.z+=.037*texture2D(stamp,tex).r;
         vec4 p=modelViewMatrix*vec4(raised,1.);
         N=normalMatrix*normal;P=p.xyz;
         east=normalMatrix*vec3(1.,0.,0.);north=normalMatrix*vec3(0.,1.,0.);
         gl_Position=projectionMatrix*p;
       }`,
        },
      );
      panel.position.z = 0.105;
      for (const [radius, tube] of [
        [0.952, 0.036],
        [0.904, 0.012],
        [0.81, 0.016],
        [0.782, 0.006],
      ]) {
        const rim = mesh(
          face,
          new T.TorusGeometry(radius, tube, 10, 160),
          metal +
            `
       void main(){gl_FragColor=vec4(gold(normalize(N),P,1.),1.);}`,
          { t: time },
        );
        rim.position.z = 0.11;
      }
    }
    camera.position.z = 4.92;
    const wrap = document.createElement("div");
    wrap.className = "coin-stage";
    holder.before(wrap);
    wrap.append(holder);
    holder.classList.add("has-coin");
    holder.setAttribute(
      "aria-label",
      tr(
        "Huy chương OLPAI 2026. Kéo để xoay, nhấn để lật mặt và bắn pháo hoa.",
        "OLPAI 2026 medal. Drag to rotate or press to flip and celebrate.",
      ),
    );
    let flip = null;
    const v = interactive(
      holder,
      (v) => {
        gfx.size(holder.clientWidth, holder.clientHeight);
        const idle = calm.matches || v.manual ? 0 : 1;
        const t = calm.matches ? 0 : v.time;
        if (flip) {
          if (v.held || calm.matches) {
            flip = null;
          } else {
            const p = Math.min(1, (t - flip.start) / 1.15);
            v.yaw = flip.from + (flip.to - flip.from) * (1 - Math.pow(1 - p, 4));
            v.pitch = flip.pitch * (1 - p) - Math.sin(p * Math.PI) * 0.24;
            if (p >= 1) flip = null;
          }
        }
        coin.rotation.set(
          v.pitch + idle * 0.13 * Math.cos(t * 0.94),
          v.yaw + idle * 0.33 * Math.sin(t * 0.86),
          idle * -0.095,
          "YXZ",
        );
        coin.position.y = 0.031 * idle * Math.sin(t * 1.55);
        time.value = t;
        sparkle(t);
        gfx.render();
      },
      () => {
        flip = null;
      },
    );
    holder.addEventListener("keydown", (e) => {
      if (e.key.startsWith("Arrow")) flip = null;
    });
    holder.addEventListener("click", () => {
      v.manual = true;
      v.speed = 0;
      const target = (Math.round(v.yaw / Math.PI) + 1) * Math.PI;
      if (calm.matches) {
        v.yaw = target;
        v.pitch = 0;
      } else flip = { start: v.time, from: v.yaw, to: target, pitch: v.pitch };
      v.invalidate();
    });
    const bar = tools(v, tr("Kéo xoay · Chạm để lật", "Drag to spin · Tap to flip"));
    gfx.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      v.visible = false;
      observer.unobserve(holder);
      sizing.unobserve(holder);
      holder.classList.remove("has-coin", "turntable");
      bar.remove();
      gfx.canvas.remove();
    });
  }
  document.querySelector(".honor-list").addEventListener("pointermove", (event) => {
    const row = event.target.closest("li");
    if (!row || calm.matches || event.pointerType === "touch") return;
    const box = row.getBoundingClientRect();
    row.style.setProperty("--tilt-x", ((event.clientX - box.left) * 100) / box.width);
    row.style.setProperty("--tilt-y", ((event.clientY - box.top) * 100) / box.height);
  });
  mountScanner();
  mountGraph();
  mountMedal();
})();
