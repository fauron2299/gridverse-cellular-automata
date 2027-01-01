"use strict";
(() => {
  const dirs = [
    [-1, -1, "左上"],
    [0, -1, "上"],
    [1, -1, "右上"],
    [-1, 0, "左"],
    [1, 0, "右"],
    [-1, 1, "左下"],
    [0, 1, "下"],
    [1, 1, "右下"],
  ];
  function neighbor(w, i, dx, dy, boundary) {
    let x = (i % w.width) + dx,
      y = Math.floor(i / w.width) + dy;
    if (boundary === "wrap") {
      x = (x + w.width) % w.width;
      y = (y + w.height) % w.height;
    }
    return x < 0 || x >= w.width || y < 0 || y >= w.height ? -1 : y * w.width + x;
  }
  function observe(w, i, p) {
    const food = [],
      empty = [],
      others = [],
      seen = new Set([i]);
    let edge = false;
    for (const [dx, dy, label] of dirs) {
      const j = neighbor(w, i, dx, dy, p.boundary);
      if (j < 0) {
        edge = true;
        continue;
      }
      if (seen.has(j)) continue;
      seen.add(j);
      const group = w.id[j] ? others : w.m[j] ? food : empty;
      group.push({
        j,
        dx: w.width === 1 ? 0 : dx,
        dy: w.height === 1 ? 0 : dy,
        label: w.width === 1 ? (dy < 0 ? "上" : "下") : w.height === 1 ? (dx < 0 ? "左" : "右") : label,
      });
    }
    return { food, empty, others, edge };
  }
  function best(group, score, nonce, id, salt) {
    let winner,
      top = -Infinity,
      tie = -1;
    for (const d of group) {
      const s = score(d),
        r = CA.rank(nonce, id, d.j, salt);
      if (s > top || (s === top && (r > tie || (r === tie && d.j < winner.j)))) {
        winner = d;
        top = s;
        tie = r;
      }
    }
    return winner;
  }
  function decide(w, i, p, nonce) {
    const id = w.id[i],
      e = w.e[i],
      f = w.f[i],
      m = w.m[i];
    const { food, empty, others, edge } = observe(w, i, p);
    const canEmit = f < p.tired && m >= p.jet && e >= p.jetCost;
    const canEat = f < p.tired && e >= p.biteCost && m < p.capacity && food.length;
    const base = { id, i, action: "REST", target: i, q: 0, reason: "无可执行行为" };
    for (const rule of p.priority) {
      if (rule === "forced" && (f >= p.tired || e < p.active))
        return { ...base, reason: f >= p.tired ? "疲劳达到休息阈值" : "能量低于活动阈值" };
      if (rule === "rest")
        return p.priority.at(-1) === "rest" ? base : { ...base, reason: "按当前优先级执行休息" };
      if (rule === "consume" && canEat) {
        const d = best(food, (d) => w.m[d.j], nonce, id, 1);
        return {
          ...base,
          action: "CONSUME",
          target: d.j,
          q: Math.min(p.bite, w.m[d.j], p.capacity - m),
          reason: d.label + "侧游离物质最多（" + w.m[d.j] + "）",
        };
      }
      if (((rule === "high" && m >= p.high) || (rule === "emit" && !food.length)) && canEmit) {
        if (empty.length) {
          const score = (d) => {
            if (p.strategy === "attract")
              return food.reduce(
                (s, b) =>
                  s +
                  ((d.dx * b.dx + d.dy * b.dy) * w.m[b.j]) /
                    Math.hypot(d.dx, d.dy) /
                    Math.hypot(b.dx, b.dy),
                0,
              );
            if (p.strategy === "avoid")
              return -others.filter((b) => Math.max(Math.abs(b.dx - d.dx), Math.abs(b.dy - d.dy)) <= 1)
                .length;
            return 0;
          };
          const d = best(empty, score, nonce, id, 2);
          return {
            ...base,
            action: "EMIT",
            target: d.j,
            q: p.jet,
            dx: d.dx,
            dy: d.dy,
            reason:
              (rule === "high" ? "达到优先输出储量" : "周围无游离物质") + "，向" + d.label + "移动",
          };
        }
        if (edge && p.boundary === "absorb" && !canEat)
          return { ...base, edge: true, reason: "吸收边界拦截出界尝试" };
      }
    }
    return base;
  }
  Object.assign(CA, { dirs, neighbor, observe, decide });
})();
