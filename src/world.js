"use strict";
(() => {
  const defaults = {
    width: 64,
    height: 64,
    count: 100,
    resources: 200,
    seed: 20261128,
    boundary: "wrap",
    preset: "C",
    energy: 60,
    fatigue: 0,
    material: 50,
    randomMin: 10,
    randomMax: 60,
    resourceMin: 3,
    resourceMax: 15,
    maxE: 100,
    maxF: 100,
    capacity: 100,
    recover: 2,
    relief: 5,
    tired: 70,
    active: 5,
    bite: 5,
    biteCost: 2,
    biteFatigue: 3,
    jet: 2,
    jetCost: 3,
    jetFatigue: 5,
    high: 70,
    strategy: "random",
    priority: ["forced", "high", "consume", "emit", "rest"],
  };
  const structural = [
    "width",
    "height",
    "count",
    "resources",
    "seed",
    "preset",
    "energy",
    "fatigue",
    "material",
    "randomMin",
    "randomMax",
    "resourceMin",
    "resourceMax",
  ];
  const fields = ["id", "e", "f", "m"];
  function integer(v, min = 0, max = Number.MAX_SAFE_INTEGER) {
    if (!Number.isSafeInteger(v) || v < min || v > max)
      throw Error("整数超出允许范围 " + min + "～" + max + "（输入 " + v + "）");
    return v;
  }
  function config(input) {
    const p = { ...defaults, ...input };
    for (const k of Object.keys(defaults)) {
      if (typeof defaults[k] === "number") integer(p[k], 0, 0xffffffff);
    }
    integer(p.width, 1, 512);
    integer(p.height, 1, 512);
    for (const k of ["bite", "jet", "resourceMin", "resourceMax"]) integer(p[k], 1);
    if (p.randomMin > p.randomMax || p.resourceMin > p.resourceMax)
      throw Error("随机范围的下限大于上限");
    if (
      !["wrap", "closed", "absorb"].includes(p.boundary) ||
      !["random", "attract", "avoid"].includes(p.strategy) ||
      !["A", "B", "C", "D", "E", "F"].includes(p.preset)
    )
      throw Error("未知模式");
    if (
      !Array.isArray(p.priority) ||
      p.priority.length !== 5 ||
      !defaults.priority.every((k) => p.priority.includes(k))
    )
      throw Error("行为优先级必须是五项的排列");
    p.priority = p.priority.slice();
    return p;
  }
  class World {
    constructor(width, height) {
      this.width = integer(width, 1, 512);
      this.height = integer(height, 1, 512);
      this.size = width * height;
      this.id = new Uint32Array(this.size);
      this.e = new Uint32Array(this.size);
      this.f = new Uint32Array(this.size);
      this.m = new Float64Array(this.size);
    }
    copy(other) {
      for (const k of fields) this[k].set(other[k]);
    }
    get(i) {
      return fields.map((k) => this[k][i]);
    }
    set(i, row) {
      for (let j = 0; j < 4; j++) this[fields[j]][i] = row[j];
    }
    // Sparse, sorted, lossless representation. Zero IDs encode unoccupied cells.
    pack() {
      const out = [];
      for (let i = 0; i < this.size; i++) if (this.id[i] || this.m[i]) out.push([i, ...this.get(i)]);
      return out;
    }
    static unpack(w, h, rows, p) {
      const world = new World(w, h),
        seen = new Set();
      let total = 0;
      for (const row of rows) {
        if (!Array.isArray(row) || row.length !== 5) throw Error("无效格子记录");
        const [i, id, e, f, m] = row;
        integer(i, 0, world.size - 1);
        integer(id, 0, 0xffffffff);
        if (seen.has(i)) throw Error("重复坐标");
        seen.add(i);
        integer(e, 0, id ? p.maxE : 0);
        integer(f, 0, id ? p.maxF : 0);
        integer(m, 0, id ? p.capacity : Number.MAX_SAFE_INTEGER);
        total = integer(total + m);
        world.set(i, [id, e, f, m]);
      }
      return world;
    }
  }
  function seedWorld(p, rng) {
    const w = new World(p.width, p.height);
    const center = Math.floor(w.height / 2) * w.width + Math.floor(w.width / 2);
    let next = 1;
    function put(i, m) {
      w.set(i, [
        next++,
        Math.min(p.energy, p.maxE),
        Math.min(p.fatigue, p.maxF),
        Math.min(m, p.capacity),
      ]);
    }
    if (p.preset === "A" || p.preset === "B") {
      put(center, p.preset === "A" ? p.material : Math.max(p.high, p.material));
      if (p.preset === "B" && w.size > 1) put(center % w.width > 0 ? center - 1 : center - w.width, 0);
    } else if (p.preset !== "F") {
      const slots = Array.from({ length: w.size }, (_, i) => i);
      for (let i = slots.length - 1; i > 0; i--) {
        const j = rng.int(i + 1);
        [slots[i], slots[j]] = [slots[j], slots[i]];
      }
      if (p.preset === "D") {
        const distance = (i) =>
          Math.max(
            Math.abs(((i % w.width) + 0.5) / w.width - 0.5),
            Math.abs((Math.floor(i / w.width) + 0.5) / w.height - 0.5),
          );
        slots.sort((a, b) => distance(b) - distance(a));
      }
      const n = Math.min(w.size, p.count),
        r = Math.min(w.size - n, p.resources);
      for (let k = 0; k < n; k++) put(slots[k], p.randomMin + rng.int(p.randomMax - p.randomMin + 1));
      for (let k = 0; k < r; k++)
        w.m[slots[w.size - 1 - k]] = p.resourceMin + rng.int(p.resourceMax - p.resourceMin + 1);
    }
    return w;
  }
  Object.assign(CA, { defaults, structural, integer, config, World, seedWorld });
})();
