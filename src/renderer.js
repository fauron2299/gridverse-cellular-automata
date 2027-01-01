"use strict";
(() => {
  const colors = { INIT: "#6eade8", REST: "#af94d8", EMIT: "#ed827f", CONSUME: "#66d69f" };
  const layers = {
    action: "当前行为",
    bio: "生物位置",
    material: "物质分布",
    energy: "能量分布",
    fatigue: "疲劳分布",
    trace: "历史轨迹",
    events: "吞噬与输出事件",
  };
  function surface(canvas) {
    const box = canvas.getBoundingClientRect(),
      dpr = Math.min(devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(box.width * dpr)),
      height = Math.max(1, Math.round(box.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, W: box.width, H: box.height };
  }
  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.zoom = 1;
      this.pan = [0, 0];
      this.layer = "action";
      this.scope = "all";
      this.tint = "id";
      this.hidden = false;
    }
    fit() {
      this.zoom = 1;
      this.pan = [0, 0];
    }
    scale(f, x, y) {
      const b = this.canvas.getBoundingClientRect(),
        nx = Math.max(0.25, Math.min(64, this.zoom * f)),
        ratio = nx / this.zoom;
      x = (x ?? b.width / 2) - b.width / 2;
      y = (y ?? b.height / 2) - b.height / 2;
      this.pan = [x + (this.pan[0] - x) * ratio, y + (this.pan[1] - y) * ratio];
      this.zoom = nx;
    }
    cell(e, x, y) {
      const { left, top, s } = this.geo;
      const cx = Math.floor((x - left) / s),
        cy = Math.floor((y - top) / s);
      return cx < 0 || cy < 0 || cx >= e.w.width || cy >= e.w.height ? -1 : cy * e.w.width + cx;
    }
    draw(e, selected, area) {
      const { ctx: c, W, H } = surface(this.canvas),
        w = e.w,
        p = e.p;
      const s = Math.min((W - 42) / w.width, (H - 40) / w.height) * this.zoom;
      const left = (W - w.width * s) / 2 + this.pan[0],
        top = (H - w.height * s) / 2 + this.pan[1];
      this.geo = { s, left, top };
      c.fillStyle = "#0d141a";
      c.fillRect(0, 0, W, H);
      c.fillStyle = "#28323c";
      for (let y = 7; y < H; y += 14) for (let x = 7; x < W; x += 14) c.fillRect(x, y, 1, 1);
      c.fillStyle = "#19232c";
      c.fillRect(left, top, s * w.width, s * w.height);
      if (s >= 4) {
        c.beginPath();
        for (let x = Math.max(0, Math.ceil(-left / s)); x <= Math.min(w.width, (W - left) / s); x++) {
          c.moveTo(left + x * s, top);
          c.lineTo(left + x * s, top + s * w.height);
        }
        for (let y = Math.max(0, Math.ceil(-top / s)); y <= Math.min(w.height, (H - top) / s); y++) {
          c.moveTo(left, top + y * s);
          c.lineTo(left + s * w.width, top + y * s);
        }
        c.strokeStyle = "#26323c";
        c.lineWidth = 0.6;
        c.stroke();
      }
      c.strokeStyle = "#3e515e";
      c.lineWidth = 1;
      c.strokeRect(left, top, s * w.width, s * w.height);
      c.font = "9px Consolas,monospace";
      c.fillStyle = "#899ba7";
      for (let x = 0; x < w.width; x += Math.max(1, Math.ceil(45 / s)))
        c.fillText(String(x), left + x * s, top - 4);
      for (let y = 0; y < w.height; y += Math.max(1, Math.ceil(45 / s)))
        c.fillText(String(y), left - 18, top + y * s + 8);
      const pad = s >= 4 ? Math.max(0.55, s * 0.1) : 0;
      const rect = (i) => [
        left + (i % w.width) * s + pad,
        top + Math.floor(i / w.width) * s + pad,
        Math.max(1, s - 2 * pad),
        Math.max(1, s - 2 * pad),
      ];
      const concentration = (m) =>
        0.48 + 0.52 * Math.min(1, Math.log2(1 + m) / Math.log2(1 + Math.max(1, p.capacity)));
      for (
        let y = Math.max(0, Math.floor(-top / s));
        y < Math.min(w.height, Math.ceil((H - top) / s));
        y++
      ) {
        for (
          let x = Math.max(0, Math.floor(-left / s));
          x < Math.min(w.width, Math.ceil((W - left) / s));
          x++
        ) {
          const i = y * w.width + x,
            id = w.id[i],
            m = w.m[i];
          if (!id && !m) continue;
          let color = id ? colors.INIT : "#f0c56e",
            alpha = concentration(m);
          if (this.layer === "energy" || this.layer === "fatigue") {
            if (!id) continue;
            const energy = this.layer === "energy";
            color = energy ? "#75e0bf" : "#cf9ce8";
            alpha = 0.12 + 0.88 * (energy ? w.e[i] / (p.maxE || 1) : w.f[i] / (p.maxF || 1));
          } else if (this.layer === "action" && id)
            color = colors[e.records.get(id)?.current] || colors.INIT;
          else if (this.layer === "material") {
            if (!m) continue;
            color = "#f0c56e";
          } else if (this.layer === "events") alpha = 0.18;
          c.globalAlpha = alpha;
          c.fillStyle = color;
          c.fillRect(...rect(i));
          if (p.preset === "B" && this.layer === "action" && s >= 29) {
            const [x0, y0, size] = rect(i);
            c.save();
            c.globalAlpha = 1;
            c.fillStyle = "#091016";
            c.font = "bold " + Math.min(16, Math.floor(size / 2.6)) + "px monospace";
            c.textAlign = "center";
            c.textBaseline = "middle";
            c.fillText(id ? "A" + id : String(m), x0 + size / 2, y0 + size / 2, size - 2);
            c.restore();
          }
        }
      }
      c.globalAlpha = 1;
      if (this.layer === "events")
        for (const a of e.last)
          if (a.action !== "REST") {
            c.fillStyle = colors[a.action];
            c.fillRect(...rect(a.i));
            c.fillRect(...rect(a.target));
          }
      if (this.layer === "trace" && !this.hidden) {
        const list = e.trails.ordered();
        c.lineWidth = Math.max(1, s * 0.17);
        c.globalAlpha = 0.62;
        for (const [g, id, i, j, dx, dy, n] of list) {
          if (this.scope === "selected" && id !== selected) continue;
          const hue = this.tint === "time" ? 220 - (170 * g) / Math.max(1, e.g) : (id * 137.508) % 360;
          c.strokeStyle =
            "hsl(" +
            hue +
            " 70% " +
            (this.tint === "count" ? 35 + Math.min(42, 9 * Math.log2(n + 1)) : 62) +
            "%)";
          const x = left + ((i % w.width) + 0.5) * s,
            y = top + (Math.floor(i / w.width) + 0.5) * s;
          const tx = left + ((j % w.width) + 0.5) * s,
            ty = top + (Math.floor(j / w.width) + 0.5) * s;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + (dx * s) / 2, y + (dy * s) / 2);
          c.moveTo(tx - (dx * s) / 2, ty - (dy * s) / 2);
          c.lineTo(tx, ty);
          c.stroke();
        }
        c.globalAlpha = 1;
      }
      if (e.ids.has(selected)) {
        const i = e.ids.get(selected),
          x = left + ((i % w.width) + 0.5) * s,
          y = top + (Math.floor(i / w.width) + 0.5) * s,
          r = Math.max(6, s * 0.8);
        c.strokeStyle = "#b4ffe0";
        c.lineWidth = 1.3;
        c.strokeRect(x - r, y - r, 2 * r, 2 * r);
      }
      if (area != null && area >= 0) {
        c.strokeStyle = "#fff";
        c.strokeRect(...rect(area));
      }
    }
  }
  const series = {
    matter: [
      ["inside", "体内物质", "#79dfbd"],
      ["free", "游离物质", "#edc173"],
      ["total", "世界总量", "#74aefa"],
    ],
    energy: [
      ["avgE", "平均能量", "#79dfbd"],
      ["avgF", "平均疲劳", "#b69cda"],
    ],
    action: [
      ["rest", "休息", "#b69cda"],
      ["eat", "吞噬", "#79dfbd"],
      ["emit", "输出", "#ef8e83"],
      ["moves", "成功移动", "#86bafa"],
    ],
    conflict: [
      ["moveConflicts", "移动冲突", "#ef8e83"],
      ["eatConflicts", "吞噬竞争", "#79dfbd"],
    ],
  };
  function chart(canvas, e, key) {
    const { ctx: c, W, H } = surface(canvas),
      lines = series[key],
      rows = e.rows.slice(-240);
    c.clearRect(0, 0, W, H);
    const max = Math.max(1, ...rows.flatMap((r) => lines.map(([k]) => r[k]))),
      l = 49,
      right = W - 16,
      top = 13,
      bottom = H - 23;
    const first = rows[0].g,
      last = rows.at(-1).g;
    c.font = "10px Consolas";
    c.lineWidth = 1;
    for (let j = 0; j <= 3; j++) {
      const y = top + ((bottom - top) * j) / 3;
      c.strokeStyle = "#2b353f";
      c.setLineDash([3, 5]);
      c.beginPath();
      c.moveTo(l, y);
      c.lineTo(right, y);
      c.stroke();
      c.fillStyle = "#8d9da8";
      c.fillText(String(Math.round(max * (1 - j / 3))), 8, y + 3);
    }
    c.setLineDash([]);
    c.fillText("G" + first, l, H - 5);
    if (last > first) c.fillText("G" + last, Math.max(l + 32, right - 47), H - 5);
    for (const [k, , color] of lines) {
      c.strokeStyle = c.fillStyle = color;
      c.lineWidth = 1.7;
      c.beginPath();
      rows.forEach((r, j) => {
        const x = l + ((right - l) * (r.g - first)) / Math.max(1, last - first),
          y = bottom - ((bottom - top) * r[k]) / max;
        if (!j) c.moveTo(x, y);
        else c.lineTo(x, y);
      });
      c.stroke();
      const r = rows.at(-1),
        x = last === first ? l : right,
        y = bottom - ((bottom - top) * r[k]) / max;
      c.beginPath();
      c.arc(x, y, 2.5, 0, 2 * Math.PI);
      c.fill();
    }
    return { first, last, lines };
  }
  Object.assign(CA, { Renderer, colors, layers, chart });
})();
