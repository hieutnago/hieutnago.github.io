(() => {
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  const vi = document.documentElement.lang === "vi";
  const stops = vi
    ? ["Dự án", "Thành tích", "Hồ sơ", "Kết nối"]
    : ["Projects", "Awards", "Profile", "Contact"];
  const colors = ["#76ffcd", "#ffce74", "#8edcff", "#efabff"];
  const portals = [...document.querySelectorAll(".passage")];
  const labels = portals.map((portal, i) => {
    const label = document.createElement("div");
    label.className = "destination";
    label.style.setProperty("--signal", colors[i]);
    label.innerHTML =
      "<small>" +
      (vi ? "Điểm đến" : "Destination") +
      " / 0" +
      (i + 1) +
      "</small><strong>" +
      stops[i] +
      "<i class='beacon'></i></strong>";
    portal.append(label);
    return label;
  });
  // The selected final rank lights up after a comet climbs the same slope as the result.
  const ranks = document.querySelector(".ranks");
  const relic = document.querySelector(".relic");
  const streak = document.createElement("b");
  streak.className = "rank-comet";
  streak.setAttribute("aria-hidden", "true");
  const trail = Array.from({ length: 24 }, () => {
    const spark = document.createElement("b");
    streak.append(spark);
    return spark;
  });
  let climb;
  function sweep() {
    if (motionPreference.matches) return;
    climb?.revert();
    const plot = ranks.querySelector(".plot");
    const slope = plot.querySelector(plot.dataset.series === "2026" ? ".current" : ".previous");
    const style = getComputedStyle(slope);
    slope.querySelector("i").append(streak);
    const source = (parseFloat(style.getPropertyValue("--start")) * streak.clientHeight) / 100;
    const finish = (parseFloat(style.getPropertyValue("--end")) * streak.clientHeight) / 100;
    climb = gsap.timeline({ defaults: { ease: "power2.out" } });
    climb
      .fromTo(
        trail,
        { x: 0, y: source, opacity: 0, scale: (i) => 1.05 - i * 0.04 },
        {
          x: streak.clientWidth,
          y: finish,
          opacity: 1,
          duration: 0.91,
          stagger: 0.009,
          ease: "power2.inOut",
        },
        0,
      )
      .fromTo(
        ranks.querySelector(".rank-jump b"),
        { scale: 1 },
        { scale: 1.24, yoyo: true, repeat: 1, duration: 0.27 },
        0.8,
      )
      .to(trail, { opacity: 0, duration: 0.3 }, 1.13);
  }
  relic.addEventListener("click", sweep);
  ranks.querySelectorAll(".series button").forEach((el) => el.addEventListener("click", sweep));
  let context;
  function setup() {
    climb?.revert();
    context?.revert();
    if (motionPreference.matches) return;
    context = gsap.context(() => {
      // Apply parallax to the visual only. Keep the zoom controls and the portrait text stationary.
      gsap.to(".orbital", {
        yPercent: 12,
        scale: 1.22,
        rotation: 12,
        ease: "none",
        scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: 0.36 },
      });
      if (!document.documentElement.classList.contains("with-flight")) return;
      portals.forEach((portal, i) => {
        const label = labels[i];
        const tl = gsap.timeline({
          scrollTrigger: { trigger: portal, start: "top bottom", end: "bottom top", scrub: 0.17 },
          defaults: { ease: "none" },
        });
        tl.fromTo(
          label,
          { opacity: 0, scale: 0.44, rotationY: i % 2 ? -46 : 46, transformPerspective: 850, yPercent: -34 },
          { opacity: 1, scale: 1, rotationY: 0, yPercent: 0, duration: 0.14 },
          0.32,
        )
          .fromTo(label.querySelector("small"), { x: i % 2 ? 58 : -58 }, { x: 0, duration: 0.15 }, 0.32)
          .to(label, { scale: 1.08, yPercent: 12, duration: 0.1 }, 0.46)
          .to(label, { scale: 1.75, opacity: 0, yPercent: 48, duration: 0.11 }, 0.56)
          .to(label, { opacity: 0, duration: 0.33 }, 0.67);
      });
    });
  }
  setup();
  motionPreference.addEventListener("change", setup);
  // Expanding a project or filtering the awards changes the later destinations.
  let refresh;
  new ResizeObserver(() => {
    if (motionPreference.matches) return;
    clearTimeout(refresh);
    refresh = setTimeout(() => ScrollTrigger.refresh(), 120);
  }).observe(document.body);
})();
