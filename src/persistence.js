"use strict";
(() => {
  const version = "0.1.0";
  function save(e) {
    return {
      version,
      expId: e.expId,
      name: e.name,
      p: e.p,
      initial: e.initial,
      current: e.w.pack(),
      rng: e.rng.state,
      g: e.g,
      nextId: e.nextId,
      base: e.base,
      added: e.added,
      removed: e.removed,
      pending: e.pending,
      onReset: e.onReset,
      edits: e.edits,
      changes: e.changes,
      rows: e.rows,
      checks: e.checks,
      sums: e.sums,
      still: e.still,
      stationary: e.stationary,
      period: e.period,
      recent: e.recent,
      visited: [...e.visited],
      records: [...e.records],
      last: e.last,
      traces: e.trails.ordered(),
      dropped: e.trails.dropped,
      trailCapacity: e.trails.cap,
      fullTrails: e.trails.full,
      trailBlocked: e.trails.blocked,
      fault: e.fault,
    };
  }
  function restore(data) {
    if (data.version !== version) throw Error("不兼容的规则版本");
    const e = new CA.Engine(data.initial.p, data.initial);
    const p = CA.config(data.p);
    if (CA.structural.some((k) => p[k] !== e.p[k])) throw Error("初始与当前世界结构不一致");
    const w = CA.World.unpack(p.width, p.height, data.current, p),
      check = CA.scan(w, p);
    for (const k of [
      "g",
      "base",
      "added",
      "removed",
      "nextId",
      "still",
      "stationary",
      "period",
      "dropped",
    ])
      CA.integer(data[k]);
    CA.integer(data.rng, 0, 0xffffffff);
    CA.integer(data.base + data.added);
    if (e.base !== data.base || check.values.total !== data.base + data.added - data.removed)
      throw Error("存档物质账目不平");
    for (const k of [
      "edits",
      "changes",
      "rows",
      "checks",
      "visited",
      "records",
      "last",
      "traces",
      "recent",
    ])
      if (!Array.isArray(data[k])) throw Error("缺少记录 " + k);
    CA.integer(data.nextId, 1, 0x100000000);
    CA.integer(data.initial.nextId, 1, data.nextId);
    const actions = ["REST", "CONSUME", "EMIT"];
    function checkOutcome(a) {
      if (!a || !actions.includes(a.action) || !actions.includes(a.planned)) throw Error("无效结算动作");
      CA.integer(a.id, 1, 0xffffffff);
      CA.integer(a.i, 0, w.size - 1);
      CA.integer(a.target, 0, w.size - 1);
      CA.integer(a.contenders, 1);
      CA.integer(a.q);
      if (!Array.isArray(a.final) || a.final.length !== 3) throw Error("缺少结算状态");
      a.final.forEach((n) => CA.integer(n));
    }
    for (const a of data.last) checkOutcome(a);
    const metricKeys = Object.keys(e.rows[0]).filter((k) => k !== "phase");
    for (const row of data.rows) {
      if (metricKeys.some((k) => !Number.isFinite(row[k]) || row[k] < 0))
        throw Error("统计采样缺项或越界");
      if (!["initial", "step", "edit"].includes(row.phase)) throw Error("未知统计阶段");
      for (const [k, v] of Object.entries(row))
        if (k !== "phase" && (!Number.isFinite(v) || v < 0)) throw Error("无效统计字段 " + k);
    }
    for (const t of data.traces) {
      if (!Array.isArray(t) || t.length !== 7) throw Error("无效轨迹");
      const [g, id, i, j, dx, dy, n] = t;
      CA.integer(g, 1, data.g);
      CA.integer(id, 1, 0xffffffff);
      CA.integer(i, 0, w.size - 1);
      CA.integer(j, 0, w.size - 1);
      CA.integer(dx, -1, 1);
      CA.integer(dy, -1, 1);
      CA.integer(n, 1);
    }
    if (
      data.fault &&
      (typeof data.fault.message !== "string" ||
        !(data.fault.delta === null || Number.isSafeInteger(data.fault.delta)))
    )
      throw Error("无效诊断记录");
    for (const row of data.checks) {
      if (!Array.isArray(row) || row.length !== 3) throw Error("守恒检查格式错误");
      row.forEach((n) => CA.integer(n));
      if (row[0] > data.g || row[1] !== row[2]) throw Error("守恒记录异常");
    }
    let injected = 0,
      removed = 0;
    for (const edit of data.edits) {
      injected = CA.integer(injected + CA.integer(edit.add));
      removed = CA.integer(removed + CA.integer(edit.remove));
    }
    if (injected !== data.added || removed !== data.removed) throw Error("干预汇总与账本不符");
    if (
      data.recent.length > 32 ||
      data.recent.some((item) => !item || typeof item.key !== "string" || !Number.isSafeInteger(item.g))
    )
      throw Error("无效状态重现记录");
    const records = new Map(data.records);
    for (const [id, r] of records) {
      CA.integer(id, 1, 0xffffffff);
      if (![...actions, "INIT"].includes(r.current) || ![...actions, "INIT"].includes(r.previous))
        throw Error("无效个体行为");
      if (r.last) checkOutcome(r.last);
      if (id >= data.nextId || r.id !== id) throw Error("生物编号记录错误");
      for (const k of ["rest", "eat", "emit", "output", "intake"]) CA.integer(r[k]);
      if (!Number.isFinite(r.distance) || r.distance < 0) throw Error("无效移动距离");
    }
    for (const id of check.ids.keys()) if (!records.has(id)) throw Error("缺少生物历史");
    for (const i of data.visited) CA.integer(i, 0, w.size - 1);
    for (const k of Object.keys(CA.blankCounts()))
      if (!Number.isFinite(data.sums[k]) || data.sums[k] < 0) throw Error("统计数值错误");
    if (data.rows.at(-1)?.g !== data.g || data.checks.at(-1)?.[2] !== check.values.total)
      throw Error("记录与世界状态不一致");
    for (const k of [
      "expId",
      "name",
      "g",
      "nextId",
      "added",
      "removed",
      "edits",
      "changes",
      "rows",
      "checks",
      "sums",
      "still",
      "stationary",
      "period",
      "recent",
      "last",
      "fault",
    ])
      e[k] = data[k];
    e.w = w;
    e.p = p;
    e.ids = check.ids;
    e.values = check.values;
    e.records = records;
    e.visited = new Set(data.visited);
    e.rng.state = data.rng;
    e.pending = data.pending ? CA.config(data.pending) : null;
    if (e.pending) e.validateLive(e.pending);
    e.onReset = data.onReset ? CA.config(data.onReset) : null;
    e.trails = new CA.Trail(CA.integer(data.trailCapacity, 1, 1000000));
    if (data.traces.length > e.trails.cap) throw Error("轨迹超出容量");
    for (const t of data.traces) e.trails.push(t);
    e.trails.dropped = data.dropped;
    e.trails.full = data.fullTrails === true;
    e.trails.blocked = data.trailBlocked === true;
    return e;
  }
  function csv(e) {
    const cols = Object.keys(e.rows[0]);
    return [cols.join(","), ...e.rows.map((r) => cols.map((k) => r[k]).join(","))].join("\r\n");
  }
  function download(name, data, type) {
    const url = URL.createObjectURL(new Blob([data], { type })),
      a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  Object.assign(CA, { version, save, restore, csv, download });
})();
