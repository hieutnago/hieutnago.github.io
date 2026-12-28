const sky = document.querySelector(".skymap");
const stars = [...sky.querySelectorAll(".starpoint")];
const field = sky.querySelector("canvas");
const brush = field.getContext("2d");
const awardCard = document.querySelector(".starcard");
const calm = motionPreference;
let selected = stars.length - 1;
let flyFrom = selected;
let travelStart = -Infinity;
const listedStars = [...stars].reverse();
let panX = 0,
  panY = 0,
  frameId = 0,
  onScreen = false;
let noise = 8026;
function nextRandom() {
  noise = (noise * 1664525 + 1013904223) >>> 0;
  return noise / 4294967296;
}
const dust = Array.from({ length: 210 }, () => [nextRandom(), nextRandom(), nextRandom()]);
function drawSky(ms) {
  const w = sky.clientWidth,
    h = sky.clientHeight,
    dpi = Math.min(devicePixelRatio, 2);
  if (field.width !== Math.round(w * dpi) || field.height !== Math.round(h * dpi)) {
    field.width = Math.round(w * dpi);
    field.height = Math.round(h * dpi);
  }
  brush.setTransform(dpi, 0, 0, dpi, 0, 0);
  brush.clearRect(0, 0, w, h);
  const t = calm.matches ? 0 : ms / 1000;
  for (const [x, y, z] of dust) {
    brush.globalAlpha = 0.48 + 0.4 * Math.sin(t * 0.6 + x * 32);
    brush.fillStyle = z > 0.7 ? "#f4d3ac" : "#dbd7fe";
    brush.beginPath();
    brush.arc(x * w + panX * z * 12, y * h + panY * z * 10, 0.4 + z * 1.15, 0, Math.PI * 2);
    brush.fill();
  }
  brush.globalAlpha = 1;
  const coords = stars.map((el) => [
    (parseFloat(el.style.getPropertyValue("--x")) * w) / 100,
    (parseFloat(el.style.getPropertyValue("--y")) * h) / 100,
  ]);
  for (let i = 1; i < coords.length; i++) {
    const [a, b] = coords[i - 1],
      [x, y] = coords[i];
    brush.strokeStyle = i <= selected ? "#d4b1fc99" : "#968cb24d";
    brush.setLineDash([3, 4]);
    brush.beginPath();
    brush.moveTo(a, b);
    brush.lineTo(x, y);
    brush.stroke();
    if (i <= selected) {
      const f = (t * 0.18 + i * 0.31) % 1;
      brush.fillStyle = "#fff0c5";
      brush.beginPath();
      brush.arc(a + (x - a) * f, b + (y - b) * f, 1.8, 0, Math.PI * 2);
      brush.fill();
    }
  }
  const fraction = Math.min(1, Math.max(0, (ms - travelStart) / 720));
  if (!calm.matches && fraction < 1) {
    const position = flyFrom + (selected - flyFrom) * fraction * fraction * (3 - 2 * fraction);
    const index = Math.min(coords.length - 2, Math.floor(position));
    const [x, y] = coords[index],
      [nextX, nextY] = coords[index + 1];
    const cx = x + (nextX - x) * (position - index);
    const cy = y + (nextY - y) * (position - index);
    const glow = brush.createRadialGradient(cx, cy, 0, cx, cy, 24);
    glow.addColorStop(0, "#ffffff");
    glow.addColorStop(0.19, "#ffe8aa");
    glow.addColorStop(1, "#ff9c4300");
    brush.fillStyle = glow;
    brush.fillRect(cx - 24, cy - 24, 48, 48);
  }
  frameId = 0;
  if (onScreen && !calm.matches && !document.hidden) frameId = requestAnimationFrame(drawSky);
}
function paintSky() {
  cancelAnimationFrame(frameId);
  drawSky(performance.now());
}
function showAward(i) {
  flyFrom = selected;
  travelStart = performance.now();
  selected = (i + stars.length) % stars.length;
  const star = stars[selected],
    info = star.dataset;
  stars.forEach((el) => el.setAttribute("aria-pressed", String(el === star)));
  awardCard.querySelector("small").textContent = info.year + " · " + info.level;
  awardCard.querySelector("h3").textContent = info.prize;
  awardCard.querySelector("p").textContent = info.event;
  const rank = awardCard.querySelector(".rankline");
  rank.textContent = info.rank || "";
  rank.hidden = !info.rank;
  awardCard.querySelector("output").textContent = String(selected + 1).padStart(2, "0") + " / 08";
  if (!calm.matches)
    awardCard.querySelector("[aria-live]").animate(
      [
        { opacity: 0.35, transform: "translateY(6px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 300 },
    );
  paintSky();
}
stars.forEach((star, i) => star.addEventListener("click", () => showAward(i)));
awardCard
  .querySelectorAll("button")
  .forEach((btn) => btn.addEventListener("click", () => showAward(selected + Number(btn.dataset.dir))));
sky.addEventListener("pointermove", (e) => {
  if (calm.matches || e.pointerType === "touch") return;
  const rect = sky.getBoundingClientRect();
  panX = (e.clientX - rect.left) / rect.width - 0.5;
  panY = (e.clientY - rect.top) / rect.height - 0.5;
});
sky.addEventListener("pointerleave", () => {
  panX = panY = 0;
});
new ResizeObserver(paintSky).observe(sky);
new IntersectionObserver(([e]) => {
  onScreen = e.isIntersecting;
  paintSky();
}).observe(sky);
calm.addEventListener("change", () => {
  panX = panY = 0;
  paintSky();
});
document.addEventListener("visibilitychange", paintSky);

const inVietnamese = document.documentElement.lang === "vi";
const plot = document.querySelector(".plot");
const gain = document.querySelector(".gain");
const seriesButtons = document.querySelectorAll("[data-series]:is(button)");
const awardRows = document.querySelectorAll(".honor-list li");
const yearFilters = document.querySelectorAll(".yearfilters button");
const viewToggle = document.querySelector(".view-toggle");
const mapView = document.querySelector("#star-view");
const awardList = document.querySelector(".honor-list");

function selectSeries(year) {
  plot.dataset.series = year;
  document.querySelector(".rank-jump span").textContent = year === "2026" ? "#74" : "#41";
  document.querySelector(".rank-jump b").textContent = year === "2026" ? "#3" : "#24";
  const difference = year === "2026" ? 71 : 17;
  gain.textContent =
    year + (inVietnamese ? " · Tăng " + difference + " bậc" : " · Up " + difference + " places");
  for (const button of seriesButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.series === year));
  }
}
for (const button of seriesButtons) {
  button.addEventListener("click", () => selectSeries(button.dataset.series));
}

function setMapView(showMap, index = stars.length - 1) {
  mapView.hidden = !showMap;
  awardList.hidden = showMap;
  viewToggle.setAttribute("aria-expanded", String(showMap));
  viewToggle.textContent = showMap
    ? inVietnamese
      ? "Danh sách"
      : "List"
    : inVietnamese
      ? "Bản đồ sao"
      : "Star map";
  document.querySelector(".yearfilters").hidden = showMap;
  if (showMap) {
    showAward(index);
    mapView.querySelector(".motiontools button:last-child")?.click();
  }
}
let returnToRow = null;
viewToggle.addEventListener("click", () => {
  setMapView(mapView.hidden);
  if (mapView.hidden && returnToRow) {
    returnToRow.focus({ preventScroll: true });
    returnToRow.scrollIntoView({ block: "center", behavior: calm.matches ? "instant" : "smooth" });
    returnToRow = null;
  }
});
awardRows.forEach((row, index) => {
  const star = listedStars[index];
  const button = document.createElement("button");
  button.className = "locate-award";
  button.type = "button";
  const caption = inVietnamese ? "Xem trên bản đồ sao" : "Locate on the star map";
  button.setAttribute("aria-label", caption + " · " + star.getAttribute("aria-label"));
  button.title = caption;
  button.textContent = "↗";
  row.append(button);
  button.addEventListener("click", () => {
    returnToRow = button;
    setMapView(true, stars.indexOf(star));
    star.focus({ preventScroll: true });
    document
      .querySelector(".awardbar")
      .scrollIntoView({ block: "start", behavior: calm.matches ? "instant" : "smooth" });
  });
});
const goldFilter = document.querySelector(".gold-filter");
function filterAwards(year = "", firstOnly = false) {
  goldFilter.setAttribute("aria-pressed", String(firstOnly));
  for (const item of yearFilters)
    item.setAttribute("aria-pressed", String(!firstOnly && item.dataset.season === year));
  if (year === "2025" || year === "2026") selectSeries(year);
  for (const row of awardRows) {
    row.hidden = firstOnly ? !row.classList.contains("first") : Boolean(year && row.dataset.season !== year);
    if (!row.hidden && !calm.matches) {
      row.animate(
        [
          { opacity: 0.3, transform: "translateY(5px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 250 },
      );
    }
  }
}
goldFilter.addEventListener("click", () => {
  const showFirst = goldFilter.getAttribute("aria-pressed") !== "true";
  setMapView(false);
  returnToRow = null;
  filterAwards("", showFirst);
  if (showFirst) {
    document
      .querySelector(".awardbar")
      .scrollIntoView({ block: "start", behavior: calm.matches ? "instant" : "smooth" });
    yearFilters[0].focus({ preventScroll: true });
  }
});
for (const button of yearFilters) {
  button.addEventListener("click", () => filterAwards(button.dataset.season));
}
const relic = document.querySelector(".relic");
relic.addEventListener("pointermove", (event) => {
  if (calm.matches) return;
  const rect = relic.getBoundingClientRect();
  relic.style.setProperty("--tilt", ((event.clientX - rect.left) / rect.width - 0.5) * 44 + "deg");
  relic.style.setProperty("--pitch", (0.5 - (event.clientY - rect.top) / rect.height) * 35 + "deg");
});
relic.addEventListener("pointerleave", () => {
  relic.style.removeProperty("--pitch");
  relic.style.removeProperty("--tilt");
});

const musicButton = document.querySelector(".music-toggle");
const volumeBox = document.querySelector(".volume");
const volumeSlider = volumeBox.querySelector("input");
const track = new Audio("night-study.mp3");
track.loop = true;
track.volume = Number(volumeSlider.value) / 100;
let requested = true;
let pendingGesture = false;
function updatePlayer() {
  const playing = !track.paused;
  musicButton.setAttribute("aria-pressed", String(playing));
  volumeBox.hidden = !playing;
  musicButton.title = playing
    ? inVietnamese
      ? "Tắt nhạc lo-fi"
      : "Pause lo-fi"
    : inVietnamese
      ? "Bật nhạc lo-fi"
      : "Play lo-fi";
}
async function startMusic() {
  pendingGesture = false;
  try {
    await track.play();
  } catch (error) {
    if (error.name === "NotAllowedError" && requested) pendingGesture = true;
    if (error.name !== "AbortError") updatePlayer();
  }
}
function retryOnInteraction(event) {
  if (!requested || !pendingGesture || event.target.closest(".music")) return;
  if (event.type === "keydown" && (event.metaKey || event.altKey || event.ctrlKey || event.key === "Escape"))
    return;
  startMusic();
}
track.addEventListener("playing", updatePlayer);
track.addEventListener("pause", updatePlayer);
musicButton.addEventListener("click", () => {
  requested = track.paused;
  pendingGesture = false;
  if (requested) startMusic();
  else track.pause();
});
for (const event of ["click", "keydown", "pointerup"]) {
  document.addEventListener(event, retryOnInteraction, true);
}
volumeSlider.addEventListener("input", () => {
  track.volume = Number(volumeSlider.value) / 100;
});
updatePlayer();
startMusic();
