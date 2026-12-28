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

  // Radial trails expand from the planet center, fading before they reach the text.
  const scene = document.querySelector(".hero");
  const rays = Array.from({ length: 230 }, () => {
    const angle = Math.random() * Math.PI * 2;
    return {
      dx: Math.cos(angle),
      dy: Math.sin(angle),
      spread: 0.45 + Math.random() * 1.35,
      lag: Math.random() * 0.34,
      size: 0.6 + Math.random() * 1.4,
      color: Math.floor(Math.random() * 3),
    };
  });
  const colors = {
    nebula: ["#fff9ed", "#cca1ff", "#ffb5dc"],
    ice: ["#f2ffff", "#72ddff", "#87ffd3"],
    sun: ["#fff1ae", "#ff9753", "#ffc6af"],
  };
  let explosion = null;
  function ignite(target, entry) {
    if (motionPreference.matches || document.hidden) return;
    const rect = target.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= height) return;
    explosion = {
      started: performance.now(),
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2 + scrollY,
      radius: Math.min(rect.width / 4.9, rect.height / 3.25),
      entry,
      palette: colors[root.dataset.planet || "nebula"],
    };
  }
  function drawExplosion(now) {
    if (!explosion) return;
    const { started, x, radius, entry, palette } = explosion;
    const y = explosion.y - scrollY;
    const t = (now - started) / (entry ? 1750 : 1200);
    // The queued frame can predate a click or the first WebGL draw.
    if (t < 0) return;
    if (t >= 1) {
      explosion = null;
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.globalCompositeOperation = "lighter";
    const ringSize = radius * (0.24 + 2.42 * (1 - (1 - t) ** 2));
    const halo = ctx.createRadialGradient(0, 0, ringSize * 0.62, 0, 0, ringSize * 1.21);
    halo.addColorStop(0, "transparent");
    halo.addColorStop(0.63, palette[1]);
    halo.addColorStop(0.66, palette[0]);
    halo.addColorStop(1, "transparent");
    ctx.globalAlpha = 0.32 * (1 - t) ** 2;
    ctx.fillStyle = halo;
    ctx.fillRect(-ringSize * 1.25, -ringSize * 1.25, ringSize * 2.5, ringSize * 2.5);
    for (const ray of rays) {
      const u = (t - ray.lag) / (1 - ray.lag);
      if (u <= 0) continue;
      const r = radius * (0.66 + ray.spread * (entry ? 4.8 : 2.35) * u ** 1.45);
      const tail = r * (0.78 + 0.22 * u);
      const fade = ray.dx < -0.4 && width > 760 ? Math.max(0, 1 - r / (radius * 2.8)) : 1;
      ctx.globalAlpha = Math.sin(u * Math.PI) * fade * 0.83;
      ctx.strokeStyle = palette[ray.color];
      ctx.lineWidth = ray.size * (1 - u * 0.6);
      ctx.beginPath();
      ctx.moveTo(tail * ray.dx, tail * ray.dy);
      ctx.lineTo(r * ray.dx, r * ray.dy);
      ctx.stroke();
    }
    ctx.restore();
  }
  scene.addEventListener("supernova", (e) => ignite(e.target, false));
  scene.addEventListener(
    "orbit-ready",
    (event) => {
      if (!location.hash || location.hash === "#top") ignite(event.target, true);
    },
    { once: true },
  );

  const medal = document.querySelector(".relic img");
  const particles = Array.from({ length: 124 }, (_, i) => {
    const a = Math.random() * Math.PI * 2;
    return {
      x: Math.cos(a),
      y: Math.sin(a),
      speed: 0.22 + Math.random() * 0.84,
      delay: i % 2 === 0 ? 0 : 0.33,
      bright: Math.random(),
    };
  });
  let celebrationStart = -Infinity;
  function celebrate() {
    if (motionPreference.matches) return;
    celebrationStart = performance.now();
  }
  const medalObserver = new IntersectionObserver(
    ([entry]) => {
      if (entry.intersectionRatio < 0.75) return;
      medalObserver.disconnect();
      celebrate();
    },
    { threshold: 0.75 },
  );
  medalObserver.observe(medal);
  medal.closest(".relic").addEventListener("click", celebrate);
  document.querySelector('.series [data-series="2026"]').addEventListener("click", celebrate);

  function drawCelebration(now) {
    const elapsed = (now - celebrationStart) / 1600;
    if (elapsed > 1.33) return;
    const rect = medal.getBoundingClientRect();
    const radius = rect.width / 2;
    ctx.save();
    ctx.translate(rect.left + radius, rect.top + rect.height / 2);
    for (const particle of particles) {
      const t = elapsed - particle.delay;
      if (t < 0 || t > 1) continue;
      const expansion = 1 - (1 - t) ** 3;
      const distance = radius * (0.72 + expansion * particle.speed * 1.55);
      const x = particle.x * distance,
        y = particle.y * distance + radius * t * t * 0.7;
      const trail = (1 - t) ** 4 * radius * 0.34;
      ctx.strokeStyle = particle.bright > 0.4 ? "#ffcf6e" : "#fff4d9";
      ctx.globalAlpha = (1 - t) ** 1.4;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - particle.x * trail, y - particle.y * trail);
      ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      if (particle.bright > 0.7) sparkle(x, y, 4 * (1 - t));
    }
    ctx.restore();
  }
  // A luminous wake follows the scroll direction in the page margins.
  function drawScrollWake() {
    const drift = scrollY - scrollDepth;
    const strength = Math.min(1, Math.abs(drift) / 140);
    if (strength < 0.018) return;
    const palette = colors[root.dataset.planet || "nebula"];
    const rail = Math.max(9, (width - Math.min(1180, width * 0.92)) * 0.38);
    const direction = drift > 0 ? 1 : -1;
    const front = height * (0.48 + 0.24 * direction * strength);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const side of [0, 1]) {
      const center = side ? width - rail : rail;
      for (let k = 0; k < 4; k++) {
        const gradient = ctx.createLinearGradient(0, front, 0, front - direction * height * 0.63);
        gradient.addColorStop(0, palette[k % 3]);
        gradient.addColorStop(1, "transparent");
        ctx.strokeStyle = gradient;
        ctx.lineWidth = k === 0 ? 2 : 1;
        ctx.globalAlpha = strength * 0.8;
        ctx.beginPath();
        for (let i = 0; i <= 58; i++) {
          const t = i / 58;
          const dx = rail * 0.83 * Math.sin(t * 8 + clock * 2 + k * 1.4 + side) * t;
          ctx.lineTo(center + dx, front - direction * t * height * 0.63);
        }
        ctx.stroke();
      }
      ctx.fillStyle = palette[0];
      sparkle(center, front, Math.min(8, rail * 0.8));
    }
    ctx.restore();
  }
  const artwork = document.querySelectorAll(".lab-art,.traffic,.farewell");
  const visibleArt = new Set();
  const layersObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) visibleArt.add(entry.target);
      else visibleArt.delete(entry.target);
    });
  });
  artwork.forEach((el) => layersObserver.observe(el));
  let lastDepth = -1;
  function parallax() {
    if (Math.abs(lastDepth - scrollDepth) < 0.35) return;
    lastDepth = scrollDepth;
    for (const el of visibleArt) {
      const box = el.getBoundingClientRect();
      const offset = (box.top + box.height / 2 - height / 2) / height;
      el.style.setProperty("--depth", String(Math.min(1, Math.max(-1, offset))));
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
    parallax();
    drawScrollWake();
    drawExplosion(now);
    drawCelebration(now);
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
    celebrationStart = -Infinity;
    explosion = null;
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
    if (stage) {
      const demo = stage.closest(".labdemo");
      animate(demo.querySelector(".explain"), pulse);
      if (demo.closest(".ocr")) {
        demo.querySelectorAll("tbody td").forEach((cell, i) => {
          animate(
            cell,
            [
              { backgroundColor: "#d9b5ff", opacity: 0.35, transform: "translateY(-5px)" },
              { backgroundColor: "#d9b5ff00", opacity: 1, transform: "none" },
            ],
            430,
            i * 54,
          );
        });
      }
    }
    if (target.closest(".series")) animate(document.querySelector(".gain"), pulse);
    if (target.closest(".view-toggle"))
      animate(
        document.querySelector(".atlasframe").hidden
          ? document.querySelector(".honor-list")
          : document.querySelector(".atlasframe"),
        pulse,
      );
  });
  const transcript = document.querySelector(".editgrade input");
  transcript.addEventListener("input", () => {
    if (
      transcript.validity.valid &&
      transcript.value &&
      !document.querySelector(".samplegrade").closest(".warning")
    ) {
      animate(document.querySelector(".samplegrade"), [
        { backgroundColor: "#76ffbd", transform: "scale(1.08)" },
        { backgroundColor: "transparent", transform: "scale(1)" },
      ]);
    }
  });
  document.querySelector(".ask select").addEventListener("change", () => {
    document.querySelectorAll(".vertex").forEach((el, i) => {
      animate(
        el,
        [
          { opacity: 0.3, scale: 0.78 },
          { opacity: 1, scale: 1 },
        ],
        390,
        i * 50,
      );
    });
  });
  document.querySelectorAll(".lab details").forEach((el) =>
    el.addEventListener("toggle", () => {
      if (el.open) el.querySelectorAll("h4,p").forEach((child, i) => animate(child, pulse, 450, i * 55));
    }),
  );
})();
