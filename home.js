const homeState = {
  config: null,
  pointer: { x: window.innerWidth / 2, y: window.innerHeight / 2, active: false },
};

const accents = ["#1c6bff", "#00c7d9", "#ff5d39", "#ff4da6", "#00b878", "#ccff00", "#7b61ff", "#ffb000"];

async function loadHome() {
  initKineticScene(homeState.pointer);
  initCursor(homeState.pointer);

  try {
    homeState.config = await loadConfig();
    document.querySelector("#homeSlogan").textContent = homeState.config.slogan;
    renderTicker();
    renderDimensionRail();
    initReveal();
    initTilt();
  } catch (error) {
    document.querySelector("#homeSlogan").textContent = "后端没有响应，请确认本机服务已经启动。";
  }
}

async function loadConfig() {
  try {
    const response = await fetch("api/config");
    if (!response.ok) throw new Error("接口不可用");
    return await response.json();
  } catch (error) {
    if (window.SB8_CONFIG) return window.SB8_CONFIG;
    throw error;
  }
}

function renderTicker() {
  const ticker = document.querySelector("#dimensionTicker");
  ticker.innerHTML = homeState.config.dimensions.map((dimension, index) => `
    <div class="ticker-item ${index === 0 || index === 3 ? "is-hot" : ""}" style="--shift:${index % 2 ? 18 : -6}">
      <strong>${String(index + 1).padStart(2, "0")}</strong>
      <span>${dimension.name}</span>
    </div>
  `).join("");

  let tick = 0;
  window.setInterval(() => {
    tick += 1;
    ticker.querySelectorAll(".ticker-item").forEach((item, index) => {
      const shift = Math.sin((tick + index * 1.6) / 4) * 22;
      item.style.setProperty("--shift", shift.toFixed(1));
      item.classList.toggle("is-hot", (tick + index) % 5 === 0);
    });
  }, 520);
}

function renderDimensionRail() {
  const rail = document.querySelector("#dimensionRail");
  rail.innerHTML = homeState.config.dimensions.map((dimension, index) => `
    <article class="dimension-card reveal" style="--accent:${accents[index]}; --stack-offset:${index * 4}px">
      <figure class="dimension-media">
        <img src="${dimension.image}" alt="${dimension.name}相关图片" loading="lazy" />
        <figcaption><a href="${dimension.imageSourceUrl}" target="_blank" rel="noreferrer">${dimension.imageSource}</a></figcaption>
      </figure>
      <div class="dimension-main">
        <div class="dimension-title-row">
          <span class="dimension-index">${String(index + 1).padStart(2, "0")}</span>
          <p class="eyebrow">${dimension.neutralName}</p>
        </div>
        <h3>${dimension.name}</h3>
        <p>${dimension.intro}</p>
        <p class="dimension-question">${dimension.coreQuestion}</p>
      </div>
      <div class="dimension-meta">
        <div>
          <strong>高分信号</strong>
          <p>${dimension.highReason}</p>
        </div>
        <div>
          <strong>观察清单</strong>
          <ul>
            ${dimension.observe.map((item) => `<li>${item}</li>`).join("")}
          </ul>
        </div>
        <div>
          <strong>改善方向</strong>
          <p>${dimension.improve}</p>
        </div>
        <span class="dimension-chip">${dimension.shortName}</span>
      </div>
    </article>
  `).join("");
}

function initReveal() {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) entry.target.classList.add("is-visible");
    }
  }, { threshold: 0.18 });

  document.querySelectorAll(".reveal, .zone-card, .launch-section").forEach((node) => {
    node.classList.add("reveal");
    observer.observe(node);
  });
}

function initTilt() {
  document.querySelectorAll(".dimension-card, .kinetic-board, .zone-card").forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width - 0.5) * 10;
      const y = ((event.clientY - rect.top) / rect.height - 0.5) * -8;
      card.style.transform = `perspective(1000px) rotateX(${y.toFixed(2)}deg) rotateY(${x.toFixed(2)}deg) translateY(var(--stack-offset, 0))`;
    });
    card.addEventListener("pointerleave", () => {
      card.style.transform = "translateY(var(--stack-offset, 0))";
    });
  });
}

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
    const count = Math.min(96, Math.max(44, Math.round((window.innerWidth * window.innerHeight) / 17000)));
    for (let i = 0; i < count; i += 1) {
      nodes.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        r: Math.random() * 2.4 + 0.8,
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
      if (pointer.active && distance < 170) {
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
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 120) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `rgba(16,16,16,${(1 - d / 120) * 0.13})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }

    for (const node of nodes) {
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.r, 0, Math.PI * 2);
      ctx.fillStyle = node.color;
      ctx.globalAlpha = 0.7;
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

loadHome();
