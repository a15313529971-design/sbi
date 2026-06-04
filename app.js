const state = {
  config: null,
  answers: {},
  report: null,
  pointer: { x: window.innerWidth / 2, y: window.innerHeight / 2, active: false },
};

const elements = {
  apiStatus: document.querySelector("#apiStatus"),
  slogan: document.querySelector("#slogan"),
  subjectName: document.querySelector("#subjectName"),
  answeredCount: document.querySelector("#answeredCount"),
  progressText: document.querySelector("#progressText"),
  progressBar: document.querySelector("#progressBar"),
  liveDimensions: document.querySelector("#liveDimensions"),
  testForm: document.querySelector("#testForm"),
  formHint: document.querySelector("#formHint"),
  demoButton: document.querySelector("#demoButton"),
  resetButton: document.querySelector("#resetButton"),
  emptyReport: document.querySelector("#emptyReport"),
  reportPanel: document.querySelector("#reportPanel"),
  totalScore: document.querySelector("#totalScore"),
  levelName: document.querySelector("#levelName"),
  levelDescription: document.querySelector("#levelDescription"),
  typeName: document.querySelector("#typeName"),
  typeFeature: document.querySelector("#typeFeature"),
  typePortrait: document.querySelector("#typePortrait"),
  quoteTitle: document.querySelector("#quoteTitle"),
  quoteText: document.querySelector("#quoteText"),
  quoteFocus: document.querySelector("#quoteFocus"),
  topComponents: document.querySelector("#topComponents"),
  dangerList: document.querySelector("#dangerList"),
  strategyList: document.querySelector("#strategyList"),
  radarCanvas: document.querySelector("#radarCanvas"),
  historyList: document.querySelector("#historyList"),
};

async function api(path, options = {}) {
  try {
    const response = await fetch(path, {
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options,
    });
    if (!response.ok) throw new Error("接口不可用");
    return await response.json();
  } catch (error) {
    return staticApi(path, options);
  }
}

function staticApi(path, options = {}) {
  if (!window.SB8_CONFIG || !window.SB8_ANALYZE) {
    throw new Error("后端未连接，静态数据也没有加载。");
  }
  if (path === "api/health" || path === "/api/health") {
    return { ok: true, message: "静态版已启动", static: true };
  }
  if (path === "api/config" || path === "/api/config") {
    return window.SB8_CONFIG;
  }
  if (path === "api/analyze" || path === "/api/analyze") {
    const payload = JSON.parse(options.body || "{}");
    const report = window.SB8_ANALYZE(payload);
    const records = getStaticRecords();
    records.unshift(report);
    localStorage.setItem("sb8-reports", JSON.stringify(records.slice(0, 50)));
    return { ok: true, report };
  }
  if (path === "api/reports" || path === "/api/reports") {
    return {
      ok: true,
      reports: getStaticRecords().slice(0, 10).map((report) => ({
        id: report.id,
        createdAt: report.createdAt,
        subjectName: report.subjectName,
        totalScore: report.totalScore,
        level: report.level.name,
        type: report.type.name,
      })),
    };
  }
  const match = path.match(/^\/?api\/reports\/([\w-]+)$/);
  if (match) {
    const report = getStaticRecords().find((item) => item.id === match[1]);
    if (!report) throw new Error("没有找到这份报告");
    return { ok: true, report };
  }
  throw new Error("接口不存在");
}

function getStaticRecords() {
  try {
    return JSON.parse(localStorage.getItem("sb8-reports") || "[]");
  } catch (error) {
    return [];
  }
}

async function boot() {
  initKineticScene(state.pointer);
  initCursor(state.pointer);
  try {
    const health = await api("api/health");
    elements.apiStatus.textContent = health.static ? "静态版可用" : "后端已连接";
    elements.apiStatus.classList.add("ok");
    state.config = await api("api/config");
    renderConfig();
    await loadHistory();
  } catch (error) {
    elements.apiStatus.textContent = "后端未连接";
    elements.apiStatus.classList.add("bad");
    elements.slogan.textContent = "后端没有响应，请确认本机服务已经启动。";
  }
}

function renderConfig() {
  elements.slogan.textContent = state.config.slogan;
  renderLiveDimensions();
  renderQuestions();
  updateProgress();
}

function renderLiveDimensions() {
  elements.liveDimensions.innerHTML = state.config.dimensions.map((dimension) => `
    <div class="live-row" data-live-dimension="${dimension.id}">
      <span>${dimension.shortName}</span>
      <div class="live-track"><span></span></div>
      <strong>0.0</strong>
    </div>
  `).join("");
}

function renderQuestions() {
  const { dimensions, questions, options } = state.config;
  elements.testForm.innerHTML = dimensions.map((dimension) => {
    const rows = questions
      .filter((question) => question.dimension === dimension.id)
      .map((question) => `
        <div class="question-row" data-question-row="${question.id}">
          <div class="question-text">${question.text}</div>
          <div class="choice-grid" role="radiogroup" aria-label="${question.text}">
            ${options.map((option) => `
              <label class="choice">
                <input type="radio" name="${question.id}" value="${option.value}" />
                <span>${option.label}</span>
              </label>
            `).join("")}
          </div>
        </div>
      `).join("");

    return `
      <fieldset class="question-group">
        <div class="question-group-header">
          <img class="question-image" src="${dimension.image}" alt="${dimension.name}相关图片" loading="lazy" />
          <div>
            <p class="eyebrow">${dimension.neutralName}</p>
            <h3>${dimension.name}</h3>
            <p>${dimension.coreQuestion}</p>
          </div>
        </div>
        ${rows}
      </fieldset>
    `;
  }).join("");

  elements.testForm.addEventListener("change", (event) => {
    if (event.target.matches("input[type='radio']")) {
      state.answers[event.target.name] = Number(event.target.value);
      document.querySelector(`[data-question-row="${event.target.name}"]`)?.classList.remove("missing");
      updateProgress();
    }
  });
}

function updateProgress() {
  if (!state.config) return;
  const answered = Object.keys(state.answers).length;
  const total = state.config.questions.length;
  const percent = total ? Math.round((answered / total) * 100) : 0;

  elements.answeredCount.textContent = answered;
  elements.progressText.textContent = `${answered} / ${total}`;
  elements.progressBar.style.width = `${percent}%`;
  elements.formHint.textContent = answered === total ? "可以生成报告。" : `还差 ${total - answered} 题。`;

  const scores = getLocalDimensionScores();
  for (const score of scores) {
    const row = elements.liveDimensions.querySelector(`[data-live-dimension="${score.id}"]`);
    if (!row) continue;
    row.querySelector(".live-track span").style.width = `${score.score * 10}%`;
    row.querySelector("strong").textContent = score.score.toFixed(1);
  }
}

function getLocalDimensionScores() {
  return state.config.dimensions.map((dimension) => {
    const ids = state.config.questions
      .filter((question) => question.dimension === dimension.id)
      .map((question) => question.id);
    const raw = ids.reduce((sum, id) => sum + Number(state.answers[id] || 0), 0);
    return { id: dimension.id, score: Math.round((raw / 8) * 100) / 10 };
  });
}

function fillDemo() {
  const patterns = {
    cognition: [2, 2, 2, 1],
    logic: [2, 2, 1, 1],
    emotion: [2, 1, 1, 1],
    ego: [2, 2, 2, 2],
    responsibility: [2, 2, 2, 1],
    boundary: [2, 2, 1, 1],
    ethics: [1, 1, 1, 1],
    correction: [2, 2, 2, 1],
  };

  state.answers = {};
  for (const [dimension, values] of Object.entries(patterns)) {
    values.forEach((value, index) => {
      const id = `${dimension}-${index + 1}`;
      state.answers[id] = value;
      const input = elements.testForm.querySelector(`input[name="${id}"][value="${value}"]`);
      if (input) input.checked = true;
      document.querySelector(`[data-question-row="${id}"]`)?.classList.remove("missing");
    });
  }
  elements.subjectName.value = "示例对象";
  updateProgress();
}

function resetAll() {
  state.answers = {};
  state.report = null;
  elements.subjectName.value = "";
  elements.testForm.reset();
  document.querySelectorAll(".question-row.missing").forEach((row) => row.classList.remove("missing"));
  elements.emptyReport.classList.remove("hidden");
  elements.reportPanel.classList.add("hidden");
  updateProgress();
  document.querySelector("#test").scrollIntoView({ behavior: "smooth", block: "start" });
}

async function submitForm(event) {
  event.preventDefault();
  const missing = state.config.questions.filter((question) => !(question.id in state.answers));
  if (missing.length) {
    for (const question of missing) {
      document.querySelector(`[data-question-row="${question.id}"]`)?.classList.add("missing");
    }
    const preview = missing.slice(0, 3).map((question) => `「${question.text}」`).join("、");
    elements.formHint.textContent = `还差 ${missing.length} 题：${preview}${missing.length > 3 ? " 等。" : "。"}`;
    document.querySelector(`[data-question-row="${missing[0].id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  elements.formHint.textContent = "正在生成报告。";
  try {
    const data = await api("api/analyze", {
      method: "POST",
      body: JSON.stringify({
        subjectName: elements.subjectName.value,
        answers: state.answers,
      }),
    });
    state.report = data.report;
    renderReport(data.report);
    await loadHistory();
    elements.formHint.textContent = "报告已生成。";
    document.querySelector("#report").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    elements.formHint.textContent = error.message;
  }
}

function renderReport(report) {
  elements.emptyReport.classList.add("hidden");
  elements.reportPanel.classList.remove("hidden");
  elements.totalScore.textContent = report.totalDisplay;
  elements.levelName.textContent = report.level.name;
  elements.levelDescription.textContent = report.level.description;
  elements.typeName.textContent = report.type.name;
  elements.typeFeature.textContent = report.type.feature;
  elements.typePortrait.textContent = report.type.portrait;
  elements.quoteTitle.textContent = report.quote.title;
  elements.quoteText.textContent = report.quote.text;
  elements.quoteFocus.textContent = report.quote.focus;

  elements.topComponents.innerHTML = report.topDimensions.map((item) => `
    <li><strong>${item.name} ${item.score.toFixed(1)}</strong>：${item.reason}。${item.zone.name}，${item.zone.description}</li>
  `).join("");

  elements.dangerList.innerHTML = report.danger.map((item) => `<li>${item}</li>`).join("");
  elements.strategyList.innerHTML = report.strategies.map((item) => `<li>${item.dimension}：${item.text}</li>`).join("");
  drawRadar(report);
}

function drawRadar(report) {
  const canvas = elements.radarCanvas;
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const center = width / 2;
  const radius = width * 0.28;
  const scores = report.dimensionScores;

  ctx.clearRect(0, 0, width, width);
  ctx.save();
  ctx.translate(center, center);
  ctx.lineWidth = 1;
  ctx.font = "700 18px Microsoft YaHei, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "rgba(255,250,240,0.72)";
  ctx.fillRect(-center, -center, width, width);

  for (let ring = 1; ring <= 5; ring += 1) {
    const r = (radius / 5) * ring;
    ctx.beginPath();
    scores.forEach((_, index) => {
      const point = polar(getAngle(index, scores.length), r);
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.strokeStyle = ring === 5 ? "rgba(28,107,255,0.5)" : "rgba(16,16,16,0.16)";
    ctx.stroke();
  }

  scores.forEach((item, index) => {
    const angle = getAngle(index, scores.length);
    const outer = polar(angle, radius);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(outer.x, outer.y);
    ctx.strokeStyle = "rgba(16,16,16,0.18)";
    ctx.stroke();

    const label = polar(angle, radius + 32);
    ctx.fillStyle = "#101010";
    ctx.fillText(item.shortName, label.x, label.y);

    const number = polar(angle, radius + 52);
    ctx.fillStyle = item.score >= 7 ? "#ff5d39" : item.score >= 4 ? "#1c6bff" : "#00b878";
    ctx.fillText(item.score.toFixed(1), number.x, number.y);
  });

  ctx.beginPath();
  scores.forEach((item, index) => {
    const point = polar(getAngle(index, scores.length), radius * (item.score / 10));
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.closePath();
  const fill = ctx.createLinearGradient(-radius, -radius, radius, radius);
  fill.addColorStop(0, "rgba(28,107,255,0.36)");
  fill.addColorStop(0.5, "rgba(204,255,0,0.42)");
  fill.addColorStop(1, "rgba(255,93,57,0.32)");
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = "#101010";
  ctx.lineWidth = 3;
  ctx.stroke();

  scores.forEach((item, index) => {
    const point = polar(getAngle(index, scores.length), radius * (item.score / 10));
    ctx.beginPath();
    ctx.arc(point.x, point.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#fffaf0";
    ctx.strokeStyle = "#101010";
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
  });

  ctx.restore();
}

function getAngle(index, length) {
  return -Math.PI / 2 + (Math.PI * 2 * index) / length;
}

function polar(angle, radius) {
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
  };
}

async function loadHistory() {
  try {
    const data = await api("api/reports");
    if (!data.reports.length) {
      elements.historyList.innerHTML = `<div class="empty-report">暂无本机记录。</div>`;
      return;
    }
    elements.historyList.innerHTML = data.reports.map((report) => `
      <article class="history-item">
        <strong>${report.subjectName}</strong>
        <span>${Math.round(report.totalScore)} / 100 · ${report.level}</span>
        <span>${report.type}</span>
        <button type="button" data-report-id="${report.id}">查看报告</button>
      </article>
    `).join("");
  } catch (error) {
    elements.historyList.innerHTML = `<div class="empty-report">历史记录读取失败。</div>`;
  }
}

elements.historyList.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-report-id]");
  if (!button) return;
  try {
    const data = await api(`api/reports/${button.dataset.reportId}`);
    renderReport(data.report);
    document.querySelector("#report").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    button.textContent = "读取失败";
  }
});

elements.demoButton.addEventListener("click", fillDemo);
elements.resetButton.addEventListener("click", resetAll);
elements.testForm.addEventListener("submit", submitForm);

function initCursor(pointer) {
  const cursor = document.querySelector("#cursorGlow");
  window.addEventListener("pointermove", (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.active = true;
    cursor.style.opacity = "1";
    cursor.style.transform = `translate(${event.clientX - 60}px, ${event.clientY - 60}px)`;
  });
  window.addEventListener("pointerdown", () => {
    cursor.style.width = "86px";
    cursor.style.height = "86px";
  });
  window.addEventListener("pointerup", () => {
    cursor.style.width = "120px";
    cursor.style.height = "120px";
  });
  window.addEventListener("pointerleave", () => {
    pointer.active = false;
    cursor.style.opacity = "0";
  });
}

function initKineticScene(pointer) {
  const canvas = document.querySelector("#scene");
  const ctx = canvas.getContext("2d");
  const nodes = [];
  const palette = ["#1c6bff", "#00c7d9", "#ff5d39", "#ff4da6", "#00b878", "#ccff00"];

  function resize() {
    canvas.width = Math.floor(window.innerWidth * window.devicePixelRatio);
    canvas.height = Math.floor(window.innerHeight * window.devicePixelRatio);
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
    nodes.length = 0;
    const count = Math.min(48, Math.max(24, Math.round((window.innerWidth * window.innerHeight) / 36000)));
    for (let i = 0; i < count; i += 1) {
      nodes.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        r: Math.random() * 2.3 + 0.7,
        color: palette[i % palette.length],
      });
    }
  }

  function draw() {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    ctx.globalCompositeOperation = "multiply";
    for (const node of nodes) {
      const dx = node.x - pointer.x;
      const dy = node.y - pointer.y;
      const distance = Math.hypot(dx, dy);
      if (pointer.active && distance < 160) {
        node.vx += (dx / Math.max(distance, 1)) * 0.014;
        node.vy += (dy / Math.max(distance, 1)) * 0.014;
      }
      node.x += node.vx;
      node.y += node.vy;
      node.vx *= 0.994;
      node.vy *= 0.994;
      if (node.x < -30) node.x = window.innerWidth + 30;
      if (node.x > window.innerWidth + 30) node.x = -30;
      if (node.y < -30) node.y = window.innerHeight + 30;
      if (node.y > window.innerHeight + 30) node.y = -30;
    }

    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const a = nodes[i];
        const b = nodes[j];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (distance < 116) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `rgba(16,16,16,${(1 - distance / 116) * 0.12})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }

    for (const node of nodes) {
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.r, 0, Math.PI * 2);
      ctx.fillStyle = node.color;
      ctx.globalAlpha = 0.72;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    requestAnimationFrame(draw);
  }

  window.addEventListener("resize", resize);
  resize();
  draw();
}

boot();
