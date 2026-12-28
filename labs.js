const vietnamese = document.documentElement.lang === "vi";
const localize = (vi, en) => (vietnamese ? vi : en);
const graphLab = document.querySelector(".lab.graph");
const graphArea = graphLab.querySelector(".network");
const graphOptions = graphLab.querySelector("select");
const scanLab = document.querySelector(".lab.ocr");
const gradeField = scanLab.querySelector("input");
// Synthetic examples. Each passage is keyed to a node, and each answer cites two passages.
const examples = [
  {
    labels: localize(
      ["Câu hỏi", "Học phần", "Kế hoạch", "Đăng ký", "Tiên quyết", "Lịch học"],
      ["Query", "Courses", "Study plan", "Registration", "Prerequisites", "Timetable"],
    ),
    passages: localize(
      [
        "Tìm quy trình đăng ký một học phần.",
        "Mỗi học phần có mã môn và danh sách lớp mở trong kỳ.",
        "Kế hoạch học tập gợi ý các môn nên học trong kỳ.",
        "Chọn lớp còn chỗ, bấm Đăng ký rồi kiểm tra danh sách đã lưu.",
        "Sinh viên phải hoàn thành các môn tiên quyết trước khi đăng ký.",
        "Lịch học ghi rõ ca học và phòng của từng lớp.",
      ],
      [
        "Find the steps to register for a course.",
        "Each course has a code and a list of available sections.",
        "The study plan suggests courses for each term.",
        "Choose an open section, register and check the saved list.",
        "Complete all prerequisites before registering.",
        "The timetable lists meeting times and rooms for each section.",
      ],
    ),
    answer: localize(
      "Hoàn thành các môn tiên quyết, chọn lớp còn chỗ rồi bấm Đăng ký. Kiểm tra lại danh sách đã lưu.",
      "Complete the prerequisites, pick an open section and register. Check that the course appears in your saved list.",
    ),
    refs: [4, 3],
  },
  {
    labels: localize(
      ["Câu hỏi", "Đào tạo", "Hồ sơ", "Tốt nghiệp", "Tín chỉ", "Chứng chỉ"],
      ["Query", "Program", "Records", "Graduation", "Credits", "Certificates"],
    ),
    passages: localize(
      [
        "Tìm các điều kiện xét tốt nghiệp.",
        "Chương trình quy định số tín chỉ và chuẩn đầu ra.",
        "Hồ sơ cá nhân lưu bảng điểm và minh chứng chuẩn đầu ra.",
        "Khi xét tốt nghiệp, khoa đối chiếu tín chỉ và chứng chỉ.",
        "Sinh viên phải tích lũy đủ tín chỉ từng nhóm môn.",
        "Hồ sơ phải có chứng chỉ ngoại ngữ phù hợp với chuẩn đầu ra.",
      ],
      [
        "Find the graduation requirements.",
        "The program defines credit and proficiency requirements.",
        "The student record holds transcripts and proof of proficiency.",
        "The faculty checks credits and certificates before graduation.",
        "Meet the credit requirement in each course group.",
        "The record must include a language certificate that meets the program standard.",
      ],
    ),
    answer: localize(
      "Bạn cần đủ tín chỉ của từng nhóm môn và chứng chỉ ngoại ngữ đạt chuẩn đầu ra của chương trình.",
      "Meet the credit requirement for each course group and submit a language certificate that meets the program standard.",
    ),
    refs: [4, 5],
  },
  {
    labels: localize(
      ["Câu hỏi", "Lịch học", "Học vụ", "Trùng giờ", "Đổi lớp", "Hỗ trợ"],
      ["Query", "Timetable", "Advising", "Conflict", "Switch", "Support"],
    ),
    passages: localize(
      [
        "Tìm cách xử lý khi hai lớp học cùng giờ.",
        "Mỗi lớp có các ca học theo tuần.",
        "Phòng học vụ tiếp nhận yêu cầu hỗ trợ đăng ký.",
        "Hai lớp trùng ca không thể được đăng ký cùng lúc.",
        "Chọn lớp khác ca và xác nhận thay đổi trong kỳ đăng ký.",
        "Nếu không còn ca phù hợp, gửi mã hai lớp cho phòng học vụ.",
      ],
      [
        "Resolve a clash between two classes.",
        "Each class meets in weekly time slots.",
        "Academic services handles requests for registration assistance.",
        "Two classes cannot be booked for the same time slot.",
        "Switch to a different time slot during registration and confirm.",
        "If no time slot works, send both class codes to academic services.",
      ],
    ),
    answer: localize(
      "Đổi sang lớp khác ca rồi xác nhận. Nếu không còn ca phù hợp, gửi mã hai lớp cho phòng học vụ.",
      "Switch sections and confirm the new time. If none fit, send both class codes to academic services.",
    ),
    refs: [4, 5],
  },
];
const graphNotes = [
  localize(
    "Vector tìm hai đoạn gần nghĩa với câu hỏi.",
    "Vector search finds two passages similar to the question.",
  ),
  localize(
    "Graph Search lần theo liên kết giữa các mục.",
    "Graph Search follows links between related topics.",
  ),
  localize(
    "Tree Search đi từ chủ đề chung đến mục cụ thể.",
    "Tree Search follows a topic down to a specific entry.",
  ),
];
const scanNotes = [
  localize(
    "Bắt đầu từ ảnh bảng điểm gồm ba môn học.",
    "Start with a transcript image containing three courses.",
  ),
  localize(
    "Tách ba hàng thành sáu ô, giữ từng môn cạnh điểm tương ứng.",
    "Split three rows into six cells, keeping each grade paired with its course.",
  ),
  localize(
    "SVTRv2 đọc từng ô. Chọn dòng màu vàng để kiểm tra điểm.",
    "SVTRv2 reads each cell. Select the gold row to check the grade.",
  ),
  localize(
    "Chọn một dòng và đối chiếu điểm với bản gốc trước khi tải CSV.",
    "Select a row and compare its grade with the original before saving the CSV.",
  ),
];
const layouts = [
  [
    [23, 47],
    [43, 19],
    [80, 18],
    [55, 62],
    [82, 84],
    [19, 83],
  ],
  [
    [15, 53],
    [36, 23],
    [62, 22],
    [52, 60],
    [83, 50],
    [78, 83],
  ],
  [
    [50, 12],
    [26, 45],
    [75, 45],
    [15, 82],
    [47, 82],
    [79, 82],
  ],
];
const edges = [
  [
    [0, 1],
    [0, 3],
  ],
  [
    [0, 1],
    [1, 3],
    [3, 4],
    [1, 2],
    [2, 4],
    [3, 5],
    [4, 5],
  ],
  [
    [0, 1],
    [1, 3],
    [0, 2],
    [1, 4],
    [2, 5],
  ],
];
let graphMode = 1;
let activeNode = 3;
let graphFrame = 0;
let coordinates = layouts[graphMode];
const vertices = coordinates.map((_, index) => {
  const vertex = document.createElement("button");
  vertex.type = "button";
  vertex.addEventListener("click", () => inspectNode(index));
  vertex.className = "vertex";
  vertex.style.animationDelay = index * 35 + "ms";
  graphArea.append(vertex);
  return vertex;
});
let links = [];
function inspectNode(index) {
  stopDemo(graphLab);
  activeNode = index;
  labelNodes();
  spatialGraph?.invalidate();
  if (graphMode === 0) return;
  // Follow the first incoming edge to trace the selected passage back to the root.
  const route = new Set([index]);
  const path = new Set();
  while (index !== 0) {
    const edge = edges[graphMode].findIndex(([, to]) => to === index);
    if (edge < 0) break;
    path.add(edge);
    index = edges[graphMode][edge][0];
    if (route.has(index)) break;
    route.add(index);
  }
  vertices.forEach((node, i) => node.classList.toggle("lit", route.has(i)));
  links.forEach((link, i) => link.classList.toggle("lit", path.has(i)));
}
function labelNodes() {
  const example = examples[graphOptions.selectedIndex];
  const { labels, passages } = example;
  vertices.forEach((vertex, i) => {
    vertex.textContent = graphMode === 2 && i === 0 ? localize("Học vụ", "Academics") : labels[i];
    vertex.setAttribute("aria-pressed", String(i === activeNode));
  });
  const passage =
    graphMode === 2 && activeNode === 0
      ? localize("Thư mục gốc của sổ tay học vụ.", "Root of the academic handbook.")
      : passages[activeNode];
  graphLab.querySelector(".explain").textContent = graphNotes[graphMode];
  graphLab.querySelector(".evidence").textContent = vertices[activeNode].textContent + " · " + passage;
  graphLab
    .querySelectorAll(".citation")
    .forEach((btn) => btn.setAttribute("aria-pressed", String(Number(btn.dataset.node) === activeNode)));
}
const evidence = document.createElement("p");
evidence.className = "evidence";
evidence.setAttribute("aria-live", "polite");
graphLab.querySelector(".explain").after(evidence);
function showAnswer() {
  const example = examples[graphOptions.selectedIndex];
  const reply = graphLab.querySelector(".reply");
  reply.querySelector("p").textContent = example.answer;
  reply.querySelectorAll(".citation").forEach((el) => el.remove());
  example.refs.forEach((index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "citation";
    btn.dataset.node = index;
    btn.textContent = "↗ " + example.labels[index];
    btn.addEventListener("click", () => inspectNode(index));
    reply.append(btn);
  });
}
// The 3D view reuses the same questions, nodes, paths and interpolated stage coordinates.
let spatialGraph;
function drawNetwork() {
  if (spatialGraph) return spatialGraph.invalidate();
  const width = graphArea.clientWidth,
    height = graphArea.clientHeight;
  coordinates.forEach(([x, y], i) => {
    vertices[i].style.left = x + "%";
    vertices[i].style.top = y + "%";
  });
  edges[graphMode].forEach(([from, to], i) => {
    const [x, y] = coordinates[from],
      [tx, ty] = coordinates[to];
    const dx = ((tx - x) * width) / 100,
      dy = ((ty - y) * height) / 100;
    const line = links[i];
    line.style.left = x + "%";
    line.style.top = y + "%";
    line.style.width = Math.hypot(dx, dy) + "px";
    line.style.transform = "rotate(" + Math.atan2(dy, dx) + "rad)";
  });
}
function finishTransition() {
  cancelAnimationFrame(graphFrame);
  graphFrame = 0;
  coordinates = layouts[graphMode];
  drawNetwork();
}
function switchNetwork(index) {
  cancelAnimationFrame(graphFrame);
  graphMode = index;
  activeNode = [1, 3, 4][index];
  labelNodes();
  vertices.forEach((node, i) =>
    node.classList.toggle("lit", [0, 1, 3].includes(i) || (index !== 0 && i === 4)),
  );
  links.forEach((link) => link.remove());
  links = edges[index].map((_, i) => {
    const link = document.createElement("i");
    link.className = "edge" + (i < 2 || (index === 1 && i === 2) || (index === 2 && i === 3) ? " lit" : "");
    graphArea.insertBefore(link, vertices[0]);
    return link;
  });
  const source = coordinates;
  const destination = layouts[index];
  if (source === destination || motionPreference.matches) return finishTransition();
  const start = performance.now();
  function interpolate(now) {
    const t = Math.max(0, (now - start) / 620);
    if (t >= 1) return finishTransition();
    const mix = t * t * (3 - 2 * t);
    coordinates = source.map(([x, y], i) => {
      const [tx, ty] = destination[i];
      return [x + (tx - x) * mix, y + (ty - y) * mix + Math.sin(Math.PI * t) * (i % 2 ? 4 : -4)];
    });
    drawNetwork();
    graphFrame = requestAnimationFrame(interpolate);
  }
  interpolate(start);
}
motionPreference.addEventListener("change", finishTransition);
// Preserve the source document. Corrections apply to the extracted copy only.
const sourceRows = Array.from(scanLab.querySelectorAll("tbody tr"));
const courses = sourceRows.map((row) => row.cells[0].textContent);
const original = sourceRows.map((row) => row.cells[1].textContent);
const sample = original.slice();
sample[1] = "9.6";
let grades = sample.slice();
let selectedRow = 1;
const saveGrades = scanLab.querySelector(".export-ocr");
const statusLine = scanLab.querySelector(".validation");
const resultRows = courses.map((course, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.innerHTML = "<span></span><b></b><i></i>";
  button.firstChild.textContent = course;
  button.addEventListener("click", () => {
    stopDemo(scanLab);
    selectedRow = index;
    setStage(scanLab, 3);
    gradeField.focus({ preventScroll: true });
    gradeField.select();
  });
  scanLab.querySelector(".grade-rows").append(button);
  return button;
});
function renderGrades() {
  const stage = Number(scanLab.dataset.stage);
  const ready = stage >= 2;
  gradeField.setAttribute("aria-label", localize("Sửa điểm · ", "Edit grade · ") + courses[selectedRow]);
  const matches = grades.every((value, i) => value === original[i]);
  resultRows.forEach((row, i) => {
    const selected = i === selectedRow;
    const correct = grades[i] === original[i];
    sourceRows[i].classList.toggle("checking", ready && selected);
    row.disabled = !ready;
    row.setAttribute("aria-pressed", String(ready && selected));
    row.classList.toggle("warning", ready && !correct);
    row.querySelector("b").classList.toggle("samplegrade", selected);
    row.setAttribute(
      "aria-label",
      courses[i] +
        (ready
          ? " · " +
            grades[i] +
            (correct ? localize(" · Khớp", " · Match") : localize(" · Cần kiểm tra", " · Needs review"))
          : ""),
    );
    row.querySelector("b").textContent = ready ? grades[i] || "—" : "···";
    row.querySelector("i").textContent = ready ? (correct ? "✓" : "!") : "";
  });
  gradeField.disabled = !ready;
  saveGrades.disabled = !ready || !matches;
  const invalid = stage === 3 && !gradeField.validity.valid;
  gradeField.setAttribute("aria-invalid", String(invalid));
  statusLine.textContent = !ready
    ? localize("Chờ nhận dạng…", "Waiting for OCR…")
    : invalid
      ? localize(
          "Nhập điểm từ 0 đến 10, tối đa một chữ số thập phân.",
          "Enter 0 to 10 with at most one decimal place.",
        )
      : matches
        ? localize("✓ Cả 3 điểm đã khớp với bản gốc.", "✓ All 3 grades match the source.")
        : grades[selectedRow] !== original[selectedRow]
          ? localize("Bản gốc ghi ", "Source grade is ") +
            original[selectedRow] +
            localize(". Hãy sửa điểm được tô vàng.", ". Correct the highlighted grade.")
          : localize("Chọn dòng có dấu ! để sửa điểm.", "Select a row marked ! to fix the grade.");
  statusLine.classList.toggle("verified", matches);
  if (matches && stage === 2) scanLab.querySelector(".explain").textContent = scanNotes[3];
}
gradeField.addEventListener("focus", () => {
  stopDemo(scanLab);
  if (scanLab.dataset.stage === "2") setStage(scanLab, 3);
});
gradeField.addEventListener("input", () => {
  grades[selectedRow] = gradeField.validity.valid ? gradeField.valueAsNumber.toFixed(1) : "";
  renderGrades();
});
scanLab.querySelector(".reset-ocr").addEventListener("click", () => {
  stopDemo(scanLab);
  grades = sample.slice();
  selectedRow = 1;
  setStage(scanLab, 2);
});
saveGrades.addEventListener("click", () => {
  const header = Array.from(scanLab.querySelectorAll("th"), (el) => el.textContent).join(",");
  const csv = [header, ...courses.map((course, i) => course + "," + grades[i])].join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const download = document.createElement("a");
  download.href = url;
  download.download = localize("bang-diem-mau.csv", "sample-grades.csv");
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
});

function setStage(lab, index) {
  lab.dataset.stage = index;
  lab
    .querySelectorAll("[data-step]")
    .forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
  if (lab === graphLab) switchNetwork(index);
  else {
    gradeField.value = grades[selectedRow];
    lab.querySelector(".explain").textContent = scanNotes[index];
    renderGrades();
  }
}
const timers = new Map();
function stopDemo(lab) {
  clearTimeout(timers.get(lab));
  timers.delete(lab);
  lab.querySelector(".play-demo").textContent = localize("▶ Chạy thử", "▶ Play demo");
  lab.classList.remove("playing");
  if (lab === graphLab) graphLab.querySelector(".reply").inert = false;
}
showAnswer();
for (const lab of [graphLab, scanLab]) {
  const steps = lab.querySelectorAll("[data-step]");
  steps.forEach((btn, i) =>
    btn.addEventListener("click", () => {
      stopDemo(lab);
      setStage(lab, i);
    }),
  );
  lab.querySelector(".play-demo").addEventListener("click", (event) => {
    if (timers.has(lab)) return stopDemo(lab);
    lab.classList.add("playing");
    if (lab === graphLab) graphLab.querySelector(".reply").inert = true;
    event.currentTarget.textContent = localize("■ Dừng", "■ Stop");
    function play(index) {
      setStage(lab, index);
      if (index === steps.length - 1) {
        stopDemo(lab);
        if (!motionPreference.matches) {
          lab.querySelector(".reply, .extraction").animate(
            [
              { opacity: 0.45, transform: "translateY(7px)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 500, easing: "ease-out" },
          );
        }
        return;
      }
      timers.set(
        lab,
        setTimeout(() => play(index + 1), 2600),
      );
    }
    play(0);
  });
  setStage(lab, lab === graphLab ? 1 : 2);
}
new ResizeObserver(drawNetwork).observe(graphArea);
graphOptions.addEventListener("change", () => {
  stopDemo(graphLab);
  showAnswer();
  setStage(graphLab, graphMode);
});
const meter = document.createElement("div");
meter.className = "reading";
meter.setAttribute("aria-hidden", "true");
document.querySelector("header").append(meter);
function progress() {
  meter.style.transform =
    "scaleX(" + Math.max(0, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)) + ")";
}
addEventListener("scroll", progress, { passive: true });
progress();
let heldVertex = null;
graphArea.addEventListener("pointerdown", (e) => {
  const index = vertices.indexOf(e.target);
  if (index < 0) return;
  if (graphFrame) finishTransition();
  stopDemo(graphLab);
  heldVertex = { index, id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false };
  vertices[index].setPointerCapture(e.pointerId);
  graphArea.classList.add("rearranging");
});
graphArea.addEventListener("pointermove", (e) => {
  if (!heldVertex || heldVertex.id !== e.pointerId) return;
  if (!heldVertex.dragging && Math.hypot(e.clientX - heldVertex.x, e.clientY - heldVertex.y) < 5) return;
  heldVertex.dragging = true;
  if (spatialGraph) {
    spatialGraph.move(heldVertex.index, e.clientX - heldVertex.x, e.clientY - heldVertex.y);
    heldVertex.x = e.clientX;
    heldVertex.y = e.clientY;
    return;
  }
  const rect = graphArea.getBoundingClientRect();
  layouts[graphMode][heldVertex.index] = [
    Math.max(15, Math.min(85, ((e.clientX - rect.left) * 100) / rect.width)),
    Math.max(8, Math.min(92, ((e.clientY - rect.top) * 100) / rect.height)),
  ];
  drawNetwork();
});
graphArea.addEventListener("lostpointercapture", () => {
  heldVertex = null;
  graphArea.classList.remove("rearranging");
});
