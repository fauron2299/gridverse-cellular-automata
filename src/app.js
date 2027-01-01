"use strict";
(() => {
  const { t } = CA.ui;
  const $ = (s) => document.querySelector(s);
  const paths = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    archive: '<path d="M3 4h18v5H3z M5 9v11h14V9 M9 13h6"/>',
    focus: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/><circle cx="12" cy="12" r="3"/>',
    tune: '<path d="M3 6h8m4 0h6M3 12h2m4 0h12M3 18h10m4 0h4"/><path d="M11 3v6M7 9v6m8 0v6"/>',
    brush: '<path d="m8 15 10-11 3 3L10 18M8 15c-5-1-3 5-6 6 5 1 10-2 6-6Z"/>',
    list: '<path d="M8 5h13M8 12h13M8 19h13M3 5h1M3 12h1M3 19h1"/>',
    book: '<path d="M12 5v15M3 4q6-1 9 2 3-3 9-2v14q-5-1-9 2-4-3-9-2Z"/>',
    chart: '<path d="M3 3v17h18 M5 15l5-6 4 3 6-8"/>',
    shuffle: '<path d="M3 6h4l10 12h4m-3-3 3 3-3 3M3 18h4l3-4m3-5 4-3h4m-3-3 3 3-3 3"/>',
    expand: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
    play: '<path d="m7 4 13 8-13 8z" fill="currentColor"/>',
    pause: '<path d="M8 4v16m8-16v16" stroke-width="4"/>',
    step: '<path d="m5 5 11 7-11 7zm14 0v14"/>',
    reset: '<path d="M4 8a8 8 0 1 1 0 8M3 3v6h6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    cube: '<path d="m12 2 9 5v10l-9 5-9-5V7zm0 10v10M3 7l9 5 9-5"/>',
    pulse: '<path d="M2 12h5l3-8 4 16 3-8h5"/>',
    shield: '<path d="m12 2 8 3v6q0 7-8 11-8-4-8-11V5z M8 12l3 3 5-6"/>',
  };
  function icon(key) {
    return (
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
      paths[key] +
      "</svg>"
    );
  }
  document
    .querySelectorAll("[data-icon]")
    .forEach((el) => el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)));
  $("#generate").insertAdjacentHTML(
    "afterend",
    '<button id="randomize" title="用新种子生成随机群体" aria-label="重新生成随机世界">' +
      icon("reset") +
      "</button>",
  );
  const app = {
    e: new CA.Engine(location.hash === "#exchange" ? { preset: "B" } : {}),
    r: new CA.Renderer($("#world")),
    selected: null,
    tool: "select",
    toolValues: { e: 60, f: 0, m: 5, fill: "inject" },
    corner: null,
  };
  let playing = false,
    remaining = 0,
    raf = 0,
    lastTime = 0,
    credit = 0,
    rate = 0,
    sampleTime = 0,
    sampleGen = 0,
    lastDraw = 0,
    timer = 0;
  app.selected = app.e.ids.keys().next().value;
  const format = (n) => n.toLocaleString("zh-CN", { maximumFractionDigits: 1 });
  const metric = (title, key, v, sub, mint = false) =>
    '<div class="metric"><span class="icon">' +
    icon(key) +
    '</span><span class="label">' +
    title +
    '</span><strong class="' +
    (mint ? "mint" : "") +
    '">' +
    v +
    "</strong><small>" +
    sub +
    "</small></div>";
  // Focus the central agents on a fresh pair run without changing the simulation.
  function focusPair(e) {
    if (e.p.preset === "B" && !e.g && !e.edits.length && e.ids.size === 2)
      app.r.scale(Math.max(1, Math.min(e.w.width, e.w.height) / 9));
  }
  focusPair(app.e);
  let observerWindow = null;
  function draw() {
    const e = app.e,
      v = e.values,
      w = e.w,
      r = app.r;
    $("#experimentMeta").textContent = t("预设 ") + e.p.preset + "　/　SEED " + e.p.seed;
    $("#metrics").innerHTML =
      metric(t("演化代数"), "clock", format(e.g), "GEN　/　" + rate.toFixed(1) + t(" 代/s"), true) +
      metric(t("生物数量"), "grid", format(v.count), w.width + " × " + w.height + t(" 格")) +
      metric(
        t("世界物质"),
        "cube",
        format(v.total),
        t("体内 ") + format(v.inside) + t(" · 游离 ") + format(v.free),
      ) +
      metric(t("平均能量"), "pulse", format(v.avgE), t("平均疲劳 ") + format(v.avgF)) +
      metric(
        t("物质守恒"),
        "shield",
        e.fault ? t("异常") : t("守恒"),
        "Δ " + (e.fault?.delta ?? v.total - (e.base + e.added - e.removed)),
        !e.fault,
      );
    $("#status").textContent = playing ? (remaining ? t("批量演化中") : t("演化中")) : t("已暂停");
    $("#status").classList.toggle("run", playing);
    $("#play").innerHTML = icon(playing ? "pause" : "play") + (playing ? t("暂停") : t("开始"));
    $("#fit").textContent = Math.round(r.zoom * 100) + "%";
    $("#viewmeta").textContent =
      w.width +
      " × " +
      w.height +
      "　/　" +
      { wrap: t("循环边界"), closed: t("封闭边界"), absorb: t("吸收边界") }[e.p.boundary];
    $("#toolBtn").textContent = {
      select: t("手动工具"),
      place: t("放置生物"),
      delete: t("删除生物"),
      inject: t("注入物质"),
      remove: t("移除物质"),
      set: t("写入状态"),
      clear: t("清空矩形"),
      fill: t("填充矩形"),
    }[app.tool];
    const legend = $(".legend");
    if (legend.dataset.layer !== r.layer) {
      const entries = {
        action: [
          [t("生物"), "#65adef"],
          [t("游离物质"), "#f3c465"],
          [t("吞噬"), "#78d8a2"],
          [t("休息"), "#b296e2"],
          [t("输出"), "#f48281"],
        ],
        bio: [
          [t("生物"), "#65adef"],
          [t("游离物质"), "#f3c465"],
        ],
        material: [[t("物质 · 越亮储量越高"), "#f3c465"]],
        energy: [[t("能量 · 越亮能量越高"), "#75e0bf"]],
        fatigue: [[t("疲劳 · 越亮疲劳越高"), "#cf9ce8"]],
        trace: [
          [t("历史位移"), "#79dfbd"],
          [t("生物"), "#65adef"],
          [t("游离物质"), "#f3c465"],
        ],
        events: [
          [t("本代吞噬源与目标"), "#78d8a2"],
          [t("本代输出起点与落点"), "#f48281"],
        ],
      };
      legend.querySelectorAll("span").forEach((el) => el.remove());
      $("#toolBtn").insertAdjacentHTML(
        "beforebegin",
        entries[r.layer]
          .map(([label, color]) => '<span><i style="background:' + color + '"></i>' + label + "</span>")
          .join(""),
      );
      legend.dataset.layer = r.layer;
    }
    const pair = $("#pairBalance");
    pair.hidden = e.p.preset !== "B" || e.ids.size !== 2 || !e.ids.has(1) || !e.ids.has(2);
    if (!pair.hidden) {
      pair.textContent = ["A1  " + w.m[e.ids.get(1)], "A2  " + w.m[e.ids.get(2)],
        t("游离物质") + "  " + v.free, "Σ  " + v.total].join("   ·   ");
    }
    r.draw(e, app.selected, app.corner);
    const open = $("#history")?.open;
    $("#inspector").innerHTML = CA.inspector(e, app.selected);
    if (open && $("#history")) $("#history").open = true;
    if (observerWindow && !observerWindow.closed) {
      const body = observerWindow.document.body;
      body.innerHTML = CA.inspector(e, app.selected);
      const history = body.querySelector("details");
      if (history) history.open = true;
    }
    const chart = CA.chart($("#chart"), e, $("#chartGroup").value);
    $("#chartRange").textContent = "G " + chart.first + " — " + chart.last;
    $("#chartLegend").innerHTML = chart.lines
      .map(
        ([k, name, col]) =>
          '<span><i style="background:' +
          col +
          '"></i>' +
          t(name) +
          " " +
          format(e.rows.at(-1)[k]) +
          "</span>",
      )
      .join("");
    const s = e.sums,
      entries = [
        [t("累计转移"), format(s.intake + s.output)],
        [t("累计吞噬 / 输出"), format(s.intake) + " / " + format(s.output)],
        [t("移动距离"), format(s.distance)],
        [t("访问格 / 覆盖率"), e.visited.size + " / " + format((100 * e.visited.size) / w.size) + "%"],
        [t("平均 L1 距离"), format(v.meanDistance)],
        [t("连续无移动"), e.still + t(" 代")],
        [t("连续状态不变"), e.stationary + t(" 代")],
        [t("状态重现间隔"), e.period ? e.period + t(" 代") : "—"],
        [t("相邻生物占比"), format((100 * v.adjacent) / (v.count || 1)) + "%"],
        [t("休息输入能量"), format(s.energyInput)],
      ];
    $("#extra").innerHTML = entries.map(([k, n]) => "<span>" + k + "<b>" + n + "</b></span>").join("");
    $("#fault").hidden = !e.fault && !e.trails.dropped && !e.trails.blocked;
    $("#fault").textContent = e.fault
      ? "G" +
        e.fault.g +
        t(" 已暂停 · ") +
        CA.ui.message(e.fault.message) +
        t(" · 预期 ") +
        e.fault.expected +
        t(" / 实际 ") +
        e.fault.actual +
        t(" / 差值 ") +
        e.fault.delta +
        t(" · 可导出完整诊断")
      : e.trails.blocked
        ? t("完整轨迹容量不足，已暂停。请在实验记录中管理轨迹。")
        : e.trails.dropped
          ? t("轨迹容量已满，最早的 ") + e.trails.dropped + t(" 条已被覆盖。")
          : "";
  }
  function stop() {
    playing = false;
    remaining = 0;
    cancelAnimationFrame(raf);
    rate = 0;
    draw();
  }
  function notice(msg) {
    msg = CA.ui.message(msg);
    if ($("#dialog").open && $("#err")) {
      $("#err").textContent = msg;
      $("#err").scrollIntoView({ block: "nearest" });
      return;
    }
    $("#toast").textContent = msg;
    $("#toast").classList.add("show");
    clearTimeout(timer);
    timer = setTimeout(() => $("#toast").classList.remove("show"), 3100);
  }
  function replace(e) {
    stop();
    app.e = e;
    app.selected = e.ids.keys().next().value;
    app.r.fit();
    focusPair(e);
    app.corner = null;
    app.tool = "select";
    $("#preset").value = e.p.preset;
    draw();
  }
  function frame(now) {
    if (!playing) return;
    const speed = +$("#speed").value;
    credit += (Math.min(250, now - lastTime) * speed) / 1000;
    lastTime = now;
    const unlimited = !!remaining || !speed,
      deadline = performance.now() + 12;
    try {
      while ((unlimited || credit >= 1) && performance.now() < deadline) {
        app.e.step();
        if (!unlimited) credit--;
        if (remaining && --remaining === 0) {
          stop();
          return;
        }
      }
    } catch (err) {
      stop();
      notice(err.message);
      return;
    }
    if (now - sampleTime >= 400) {
      rate = ((app.e.g - sampleGen) * 1000) / (now - sampleTime);
      sampleTime = now;
      sampleGen = app.e.g;
    }
    if (now - lastDraw >= 65) {
      draw();
      lastDraw = now;
    }
    raf = requestAnimationFrame(frame);
  }
  function start(n = 0) {
    if (app.e.fault) {
      notice(app.e.fault.message);
      return;
    }
    stop();
    remaining = n;
    playing = true;
    credit = 0;
    sampleGen = app.e.g;
    lastTime = sampleTime = performance.now();
    draw();
    raf = requestAnimationFrame(frame);
  }
  Object.assign(app, { draw, stop, notice, replace });
  CA.controls(app);
  CA.ui.connect(() => {
    const selectedPreset = $("#preset").value;
    $("#preset").innerHTML = CA.opts(CA.presets, selectedPreset);
      $("#layer").innerHTML = CA.opts(CA.layers, app.r.layer);
    $(".legend").removeAttribute("data-layer");
    $("#toast").classList.remove("show");
    if (observerWindow && !observerWindow.closed) {
      observerWindow.document.title = t("格域 · 个体观察器");
      observerWindow.document.documentElement.lang = CA.ui.language;
    }
    draw();
  });
  $("#popInspector").onclick = () => {
    observerWindow = window.open("", "cellularObserver", "popup,width=410,height=650");
    if (!observerWindow) {
      notice(t("浏览器已拦截独立窗口，可继续使用右侧观察器"));
      return;
    }
    observerWindow.document.documentElement.lang = CA.ui.language;
    observerWindow.document.title = t("格域 · 个体观察器");
    if (!observerWindow.document.querySelector("link[rel=stylesheet]")) {
      const link = observerWindow.document.createElement("link");
      link.rel = "stylesheet";
      link.href = new URL("styles/main.css", location.href).href;
      observerWindow.document.head.append(link);
    }
    draw();
    observerWindow.focus();
  };
  $("#play").onclick = () => (playing ? stop() : start());
  $("#step").onclick = () => {
    stop();
    try {
      app.e.step();
    } catch (err) {
      notice(err.message);
    }
    draw();
  };
  document.querySelectorAll("[data-step]").forEach((b) => (b.onclick = () => start(+b.dataset.step)));
  $("#chartGroup").onchange = draw;
  $("#layer").onchange = (ev) => {
    app.r.layer = ev.target.value;
    app.r.hidden = false;
    draw();
  };
  $("#plus").onclick = () => {
    app.r.scale(1.4);
    draw();
  };
  $("#minus").onclick = () => {
    app.r.scale(1 / 1.4);
    draw();
  };
  $("#fit").onclick = () => {
    app.r.fit();
    draw();
  };
  $("#full").onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await $("#worldpanel").requestFullscreen();
    } catch (err) {
      notice(err.message);
    }
  };
  const canvas = $("#world");
  let drag = null;
  function point(ev) {
    const b = canvas.getBoundingClientRect();
    return [ev.clientX - b.left, ev.clientY - b.top];
  }
  canvas.onwheel = (ev) => {
    ev.preventDefault();
    app.r.scale(ev.deltaY < 0 ? 1.18 : 1 / 1.18, ...point(ev));
    draw();
  };
  canvas.onpointerdown = (ev) => {
    canvas.setPointerCapture(ev.pointerId);
    drag = { start: point(ev), pan: app.r.pan.slice(), moved: false };
  };
  canvas.onpointermove = (ev) => {
    const [x, y] = point(ev),
      i = app.r.cell(app.e, x, y),
      w = app.e.w;
    $("#pointer").textContent =
      i < 0 ? "X —　Y —" : "X " + (i % w.width) + "　Y " + Math.floor(i / w.width);
    if (!drag) return;
    const dx = x - drag.start[0],
      dy = y - drag.start[1];
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    if (drag.moved) {
      app.r.pan = [drag.pan[0] + dx, drag.pan[1] + dy];
      app.r.draw(app.e, app.selected, app.corner);
    }
  };
  canvas.onpointercancel = () => (drag = null);
  canvas.onpointerup = (ev) => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    if (moved) return;
    const e = app.e,
      i = app.r.cell(e, ...point(ev));
    if (i < 0) return;
    if (app.tool === "select") {
      app.selected = e.w.id[i] || null;
      draw();
      return;
    }
    if (playing) {
      notice(t("请暂停后使用手动工具"));
      return;
    }
    let indices = [i],
      tool = app.tool;
    if (tool === "clear" || tool === "fill") {
      if (app.corner == null) {
        app.corner = i;
        notice(t("已选第一个角，请点击对角格"));
        draw();
        return;
      }
      const width = e.w.width,
        x1 = i % width,
        x2 = app.corner % width,
        y1 = Math.floor(i / width),
        y2 = Math.floor(app.corner / width);
      indices = [];
      for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++)
        for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) indices.push(y * width + x);
      app.corner = null;
      if (tool === "fill") tool = app.toolValues.fill;
    }
    try {
      const n = e.edit(indices, tool, app.toolValues);
      if (e.w.id[i]) app.selected = e.w.id[i];
      notice(n ? t("已记录干预 · ") + n + t(" 格") : t("没有符合条件的格子"));
    } catch (err) {
      notice(err.message);
    }
    draw();
  };
  new ResizeObserver(draw).observe($("#viewport"));
  window.addEventListener("resize", draw);
  draw();
})();
