const motionPreference = new EventTarget();
(() => {
  const system = matchMedia("(prefers-reduced-motion: reduce)");
  const toggle = document.querySelector(".fx-toggle");
  const root = document.documentElement;
  function applyChoice() {
    let paused = false;
    try {
      paused = localStorage.getItem("pauseMotion") === "1";
    } catch {}
    updateMotion(system.matches || paused);
  }
  function updateMotion(paused) {
    motionPreference.matches = paused;
    root.classList.toggle("still", motionPreference.matches);
    toggle.setAttribute("aria-pressed", String(!motionPreference.matches));
    toggle.hidden = system.matches;
    motionPreference.dispatchEvent(new Event("change"));
  }
  toggle.addEventListener("click", () => {
    const pause = !motionPreference.matches;
    try {
      localStorage.setItem("pauseMotion", pause ? "1" : "0");
    } catch {}
    updateMotion(pause);
  });
  system.addEventListener("change", applyChoice);
  applyChoice();

  const canvas = document.getElementById("cosmos");
  const ctx = canvas.getContext("2d");
  const pointer = { x: -400, y: -400 };
  const sparks = [];
  let stars = [];
  let width,
    height,
    frame,
    lastTime = 0,
    clock = 0,
    scrollDepth = 0;
  function resize() {
    width = innerWidth;
    height = innerHeight;
    const ratio = Math.min(devicePixelRatio, 1.35);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = Math.min(180, Math.ceil((width * height) / 6800));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() ** 3,
      seed: Math.random() * 6.28,
    }));
  }
  function sparkle(x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r * 1.35);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r * 1.35);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.fill();
  }
  function emit(x, y, count) {
    if (motionPreference.matches) return;
    const burst = count > 1;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * 2 * Math.PI;
      const speed = burst ? 40 + Math.random() * 165 : 16 + Math.random() * 25;
      sparks.push({
        x,
        y,
        dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed,
        life: 1,
        radius: 1 + Math.random() * (burst ? 5 : 3),
        color: ["#ffdda5", "#debcff", "#a5fff7", "#fff"][i % 4],
      });
    }
    if (sparks.length > 72) sparks.splice(0, sparks.length - 72);
  }
  // Each section gets its own animated line field. Draw only the visible ones.
  const liveWaves = new Set();
  const wavesInView = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) liveWaves.add(entry.target);
      else liveWaves.delete(entry.target);
    }
  });
  const waveColors = {
    work: ["#82edd0", "#92bcff"],
    awards: ["#ffca78", "#ff99c4"],
    profile: ["#dec3ff", "#8b8aff"],
  };
  for (const [id, colors] of Object.entries(waveColors)) {
    const wave = document.createElement("canvas");
    wave.className = "wave";
    wave.setAttribute("aria-hidden", "true");
    wave.width = 1024;
    wave.height = 184;
    const pen = wave.getContext("2d");
    const tint = pen.createLinearGradient(0, 0, wave.width, 0);
    tint.addColorStop(0, colors[0] + "00");
    tint.addColorStop(0.28, colors[0]);
    tint.addColorStop(0.76, colors[1]);
    tint.addColorStop(1, colors[1] + "00");
    pen.strokeStyle = tint;
    pen.fillStyle = tint;
    pen.globalCompositeOperation = "lighter";
    document.querySelector("#" + id + " h2").append(wave);
    wavesInView.observe(wave);
  }

  function drawWaves(wave) {
    const pen = wave.getContext("2d");
    const rect = wave.getBoundingClientRect();
    const cursor = (pointer.x - rect.left) / rect.width;
    const dy = (pointer.y - rect.top) / rect.height - 0.5;
    const lift = dy * 80 * Math.exp(-dy * dy);
    pen.clearRect(0, 0, wave.width, wave.height);
    for (let k = 0; k < 21; k++) {
      const phase = k * 0.13;
      const position = (u) => {
        const bend = lift * Math.exp(-32 * (u - cursor) ** 2);
        return (
          92 +
          bend +
          35 * Math.sin(u * 9 + phase + clock * 0.9) +
          22 * Math.cos(u * 14 - phase - clock * 0.65)
        );
      };
      pen.globalAlpha = k % 5 === 0 ? 0.54 : 0.19;
      pen.lineWidth = k % 5 === 0 ? 1.8 : 1.1;
      pen.beginPath();
      for (let x = 0; x <= wave.width; x += 8) pen.lineTo(x, position(x / wave.width));
      pen.stroke();
      if (k % 3 === 0) {
        const t = (clock * 0.11 + k * 0.23) % 1;
        pen.globalAlpha = 0.95;
        pen.beginPath();
        pen.arc(t * wave.width, position(t), 3, 0, 2 * Math.PI);
        pen.fill();
      }
    }
  }

  function paint(now) {
    frame = requestAnimationFrame(paint);
    const elapsed = now - lastTime;
    if (elapsed < 30) return;
    const dt = Math.min(0.06, elapsed / 1000);
    clock += dt;
    lastTime = now;
    scrollDepth += (scrollY - scrollDepth) * 0.14;
    ctx.clearRect(0, 0, width, height);
    liveWaves.forEach(drawWaves);
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = "#d3c0ff";
    const period = height + 40;
    for (const star of stars) {
      const x = star.x + Math.sin(clock * 0.38 + star.seed) * 15;
      const y =
        ((((star.y - scrollDepth * (0.08 + star.size * 0.18) - clock * (3 + star.size * 8)) % period) +
          period) %
          period) -
        20;
      const distance = Math.hypot(x - pointer.x, y - pointer.y);
      const shimmer = 0.5 + 0.5 * Math.sin(clock * (0.8 + star.size) + star.seed);
      if (distance < 116) {
        ctx.globalAlpha = (1 - distance / 116) * 0.54;
        ctx.beginPath();
        ctx.moveTo(pointer.x, pointer.y);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.13 + 0.52 * shimmer;
      ctx.fillStyle = star.size > 0.78 ? "#ffe1ae" : "#c2afff";
      if (star.size > 0.87) sparkle(x, y, 1.8 + shimmer * 3.7);
      else ctx.fillRect(x, y, 1 + star.size, 1 + star.size);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt * 1.6;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      s.x += s.dx * dt;
      s.y += s.dy * dt;
      s.dy += 65 * dt;
      ctx.fillStyle = s.color;
      ctx.globalAlpha = s.life;
      sparkle(s.x, s.y, s.radius * s.life);
    }
    ctx.globalAlpha = 1;
  }
  function sync() {
    cancelAnimationFrame(frame);
    ctx.clearRect(0, 0, width, height);
    sparks.length = 0;
    if (!motionPreference.matches && !document.hidden) frame = requestAnimationFrame(paint);
  }
  resize();
  sync();
  addEventListener("resize", resize);
  document.addEventListener("visibilitychange", sync);
  motionPreference.addEventListener("change", sync);

  document.addEventListener(
    "pointermove",
    (event) => {
      if (motionPreference.matches || event.pointerType === "touch") return;
      const dx = event.clientX - pointer.x,
        dy = event.clientY - pointer.y;
      if (dx * dx + dy * dy < 64) return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      emit(pointer.x, pointer.y, 1);
    },
    { passive: true },
  );
  document.addEventListener("pointerleave", () => {
    pointer.x = pointer.y = -400;
  });
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!e.target.closest("input,select,.fx-toggle")) emit(e.clientX, e.clientY, 15);
    },
    { passive: true },
  );

  function animate(element, frames, duration = 420, delay = 0) {
    if (motionPreference.matches) return;
    const effect = element.animate(frames, {
      duration,
      delay,
      easing: "cubic-bezier(.18,.75,.21,1)",
      fill: "backwards",
    });
    const stop = () => effect.cancel();
    motionPreference.addEventListener("change", stop);
    const cleanup = () => motionPreference.removeEventListener("change", stop);
    effect.onfinish = cleanup;
    effect.oncancel = cleanup;
  }
  const reveal = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const section = entry.target;
        reveal.unobserve(section);
        const pieces = section.querySelectorAll(
          ":scope > .labcopy, :scope > .labdemo, :scope > .when, :scope > .story, :scope > .tile, :scope > li, :scope > .relic, :scope > .honor-copy, :scope > .ranks, :scope > .knot",
        );
        pieces.forEach((piece, i) => {
          if (piece.hidden) return;
          const angle = i % 2 ? -3 : 3;
          animate(
            piece,
            [
              {
                opacity: 0.2,
                transform: "perspective(850px) translateY(26px) rotateX(11deg) rotateZ(" + angle + "deg)",
              },
              { opacity: 1, transform: "none" },
            ],
            720,
            Math.min(i * 85, 380),
          );
        });
        section.classList.add("illuminated");
      }
    },
    { rootMargin: "0px 0px -4% 0px" },
  );
  document
    .querySelectorAll(".dashboard,.lab,.career-row,.honor-feature,.honor-list,.farewell,.block h2,footer h2")
    .forEach((el) => reveal.observe(el));

  for (const el of document.querySelectorAll(
    ".tile,.lab,.honor-feature,.career-row,.honor-list li,.contact-links a",
  )) {
    el.addEventListener("pointermove", (event) => {
      if (motionPreference.matches || event.pointerType === "touch") return;
      const bounds = el.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width,
        y = (event.clientY - bounds.top) / bounds.height;
      el.style.setProperty("--glint-x", x * 100 + "%");
      el.style.setProperty("--glint-y", y * 100 + "%");
      if (el.classList.contains("tile")) {
        el.style.setProperty("--pitch", (y - 0.5) * -11 + "deg");
        el.style.setProperty("--yaw", (x - 0.5) * 11 + "deg");
      }
    });
  }

  const pulse = [
    { opacity: 0.3, transform: "translateY(8px)" },
    { opacity: 1, transform: "translateY(0)" },
  ];
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (target.closest(".switches")) animate(document.querySelector(".stackval"), pulse);
    const stage = target.closest("[data-step]");
    if (stage) animate(stage.closest(".labdemo").querySelector(".explain"), pulse);
    if (target.closest(".series")) animate(document.querySelector(".gain"), pulse);
    if (target.closest(".view-toggle"))
      animate(
        document.querySelector(".atlasframe").hidden
          ? document.querySelector(".honor-list")
          : document.querySelector(".atlasframe"),
        pulse,
      );
  });
  document.querySelectorAll(".lab details").forEach((el) =>
    el.addEventListener("toggle", () => {
      if (el.open) el.querySelectorAll("h4,p").forEach((child, i) => animate(child, pulse, 450, i * 55));
    }),
  );
})();
