"use strict";
(() => {
  class Engine {
    constructor(params = {}, initial = null) {
      this.p = CA.config(params);
      this.rng = new CA.Random(this.p.seed);
      this.w = initial
        ? CA.World.unpack(this.p.width, this.p.height, initial.cells, this.p)
        : CA.seedWorld(this.p, this.rng);
      if (initial) this.rng.state = CA.integer(initial.rng, 0, 0xffffffff);
      this.next = new CA.World(this.w.width, this.w.height);
      const { ids, values } = CA.scan(this.w, this.p);
      this.ids = ids;
      this.values = values;
      this.nextId = 1;
      for (const id of ids.keys()) this.nextId = Math.max(this.nextId, id + 1);
      this.initial = {
        p: structuredClone(this.p),
        cells: this.w.pack(),
        rng: this.rng.state,
        nextId: initial?.nextId ?? this.nextId,
      };
      this.nextId = Math.max(this.nextId, this.initial.nextId);
      this.g = 0;
      this.base = values.total;
      this.added = 0;
      this.removed = 0;
      this.pending = null;
      this.onReset = null;
      this.fault = null;
      this.edits = [];
      this.changes = [];
      this.rows = [];
      this.checks = [];
      this.trails = new CA.Trail();
      this.records = new Map();
      this.visited = new Set(ids.values());
      this.sums = CA.blankCounts();
      this.still = 0;
      this.stationary = 0;
      this.recent = [];
      this.period = 0;
      this.last = [];
      this.expId = globalThis.crypto?.randomUUID?.() || "EXP-" + Date.now();
      this.name = "局部交互实验";
      for (const id of ids.keys()) this.records.set(id, CA.record(id));
      this.observePeriod();
      this.sample(CA.blankCounts(), "initial");
      this.checks.push([0, this.base, this.base]);
    }
    sample(counts, phase = "step") {
      this.rows.push({
        g: this.g,
        phase,
        ...this.values,
        ...counts,
        visited: this.visited.size,
        coverage: this.visited.size / this.w.size,
        still: this.still,
        stationary: this.stationary,
        period: this.period,
        totalOutput: this.sums.output,
        totalIntake: this.sums.intake,
        totalDistance: this.sums.distance,
        transferred: this.sums.intake + this.sums.output,
        externalEnergy: this.sums.energyInput,
      });
    }
    observePeriod() {
      this.period = 0;
      // Bounded exact comparison of physical states. The PRNG is deliberately excluded.
      const key = JSON.stringify(this.w.pack());
      if (key.length > 2000000) {
        this.recent = [];
        return;
      }
      const hit = this.recent.findLast((item) => item.key === key);
      if (hit) this.period = this.g - hit.g;
      this.recent.push({ g: this.g, key });
      let characters = this.recent.reduce((n, item) => n + item.key.length, 0);
      while (this.recent.length > 32 || characters > 2000000)
        characters -= this.recent.shift().key.length;
    }
    validateLive(p) {
      for (const key of CA.structural) if (p[key] !== this.p[key]) throw Error("此参数必须在重置后生效");
      CA.scan(this.w, p);
    }
    schedule(params, when) {
      const p = CA.config(params);
      if (when === "next") this.validateLive(p);
      else if (when !== "reset") throw Error("未知生效时间");
      else if (CA.structural.every((k) => p[k] === this.initial.p[k]))
        CA.World.unpack(p.width, p.height, this.initial.cells, p);
      this.changes.push({
        seq: this.changes.length + this.edits.length + 1,
        g: this.g,
        when,
        before: structuredClone(this.p),
        after: structuredClone(p),
      });
      if (when === "next") this.pending = p;
      else this.onReset = p;
    }
    preview(id) {
      if (!this.ids.has(id)) return null;
      const temp = new CA.Random(this.rng.state),
        p = this.pending || this.p;
      return CA.decide(this.w, this.ids.get(id), p, temp.next());
    }
    step(reverse = false) {
      if (this.fault) throw Error(this.fault.message);
      const p = this.pending || this.p,
        temp = new CA.Random(this.rng.state),
        nonce = temp.next();
      let intents = [],
        settlement = null,
        actual = null;
      const expected = this.base + this.added - this.removed;
      try {
        const positions = Array.from(this.ids.values());
        if (reverse) positions.reverse();
        intents = positions.map((i) => CA.decide(this.w, i, p, nonce));
        settlement = CA.resolve(this.w, this.next, intents, p, nonce);
        if (
          this.trails.full &&
          settlement.results.reduce((n, a) => n + (a.action === "EMIT"), 0) >
            this.trails.cap - this.trails.data.length
        ) {
          this.trails.blocked = true;
          const err = new Error("完整轨迹容量不足，已在提交前暂停。可导出后清空轨迹，或改用滚动保留。");
          err.name = "TrailCapacity";
          throw err;
        }
        this.trails.blocked = false;
        const checked = CA.scan(this.next, p);
        actual = checked.values.total;
        if (actual !== expected || actual !== this.values.total) throw Error("全局物质守恒失败");
        if (
          checked.ids.size !== this.ids.size ||
          [...this.ids.keys()].some((id) => !checked.ids.has(id))
        )
          throw Error("生物编号集合发生变化");
        if (this.pending) this.recent = [];
        this.p = p;
        this.pending = null;
        this.rng.state = temp.state;
        this.g++;
        const counts = CA.blankCounts();
        counts.moveConflicts = settlement.moveConflicts;
        counts.eatConflicts = settlement.eatConflicts;
        this.last = settlement.results.sort((a, b) => a.id - b.id);
        for (const a of this.last) {
          const r = this.records.get(a.id);
          const location = a.action === "EMIT" ? a.target : a.i;
          a.final = [this.next.e[location], this.next.f[location], this.next.m[location]];
          r.previous = r.current;
          r.current = a.action;
          r.last = a;
          if (a.action === "REST") {
            counts.rest++;
            r.rest++;
            counts.energyInput += this.next.e[a.i] - this.w.e[a.i];
            if (a.edge) counts.boundaryFails++;
          } else if (a.action === "CONSUME") {
            counts.eat++;
            r.eat++;
            counts.intake += a.q;
            r.intake += a.q;
          } else {
            counts.emit++;
            counts.moves++;
            r.emit++;
            r.output += a.q;
            counts.output += a.q;
            const length = Math.hypot(a.dx, a.dy);
            counts.distance += length;
            r.distance += length;
            this.visited.add(a.target);
            this.trails.push([this.g, a.id, a.i, a.target, a.dx, a.dy, r.emit]);
          }
        }
        for (const k of Object.keys(counts)) this.sums[k] += counts[k];
        const unchanged =
          counts.rest === this.ids.size &&
          counts.energyInput === 0 &&
          this.last.every((a) => this.next.f[a.i] === this.w.f[a.i]);
        this.stationary = unchanged ? this.stationary + 1 : 0;
        [this.w, this.next] = [this.next, this.w];
        this.ids = checked.ids;
        this.values = checked.values;
        this.still = counts.moves ? 0 : this.still + 1;
        this.observePeriod();
        this.sample(counts);
        this.checks.push([this.g, expected, actual]);
      } catch (err) {
        if (err.name === "TrailCapacity") throw err;
        this.fault = {
          g: this.g + 1,
          message: err.message,
          expected,
          actual,
          delta: actual === null ? null : actual - expected,
          nonce,
          intents,
          settlement,
        };
        throw err;
      }
    }
    edit(indices, tool, v = {}) {
      if (this.fault) throw Error("异常实验已冻结，请导出诊断或重置");
      const p = this.p,
        w = this.w,
        changes = [];
      let add = 0,
        remove = 0,
        nextId = this.nextId;
      for (const i of new Set(indices)) {
        CA.integer(i, 0, w.size - 1);
        const before = w.get(i),
          [id, e, f, m] = before;
        let after;
        if (tool === "place") {
          if (id || m) continue;
          after = [
            CA.integer(nextId++, 1, 0xffffffff),
            v.e ?? p.energy,
            v.f ?? p.fatigue,
            v.m ?? p.material,
          ];
        } else if (tool === "delete") {
          if (!id) continue;
          after = [0, 0, 0, 0];
        } else if (tool === "inject") {
          if (id) continue;
          after = [0, 0, 0, m + CA.integer(v.m)];
        } else if (tool === "remove") {
          if (id) continue;
          after = [0, 0, 0, Math.max(0, m - CA.integer(v.m))];
        } else if (tool === "set") after = [id, v.e, v.f, v.m];
        else if (tool === "clear") after = [0, 0, 0, 0];
        else throw Error("未知工具");
        CA.integer(after[1], 0, after[0] ? p.maxE : 0);
        CA.integer(after[2], 0, after[0] ? p.maxF : 0);
        CA.integer(after[3], 0, after[0] ? p.capacity : Number.MAX_SAFE_INTEGER);
        if (after.every((x, k) => x === before[k])) continue;
        const d = after[3] - m;
        add = CA.integer(add + Math.max(0, d));
        remove = CA.integer(remove + Math.max(0, -d));
        changes.push({ i, before, after });
      }
      if (p.preset === "E" && add) throw Error("封闭实验禁止外部物质注入");
      CA.integer(this.base + this.added + add);
      CA.integer(this.removed + remove);
      this.next.copy(w);
      for (const c of changes) this.next.set(c.i, c.after);
      const checked = CA.scan(this.next, p);
      if (this.pending) CA.scan(this.next, this.pending);
      if (checked.values.total !== this.values.total + add - remove)
        throw Error("人工操作未通过守恒检查");
      if (!changes.length) return 0;
      [this.w, this.next] = [this.next, w];
      this.nextId = nextId;
      this.ids = checked.ids;
      this.values = checked.values;
      for (const { i, after } of changes)
        if (after[0]) {
          this.visited.add(i);
          if (!this.records.has(after[0])) this.records.set(after[0], CA.record(after[0]));
        }
      this.added += add;
      this.removed += remove;
      this.edits.push({
        seq: this.changes.length + this.edits.length + 1,
        g: this.g,
        tool,
        arguments: { ...v },
        add,
        remove,
        changes,
      });
      this.recent = [];
      this.observePeriod();
      this.still = 0;
      this.stationary = 0;
      this.sample(CA.blankCounts(), "edit");
      this.checks.push([this.g, this.base + this.added - this.removed, this.values.total]);
      return changes.length;
    }
    reset() {
      const p = this.onReset || this.initial.p;
      const regenerate = CA.structural.some((k) => p[k] !== this.initial.p[k]);
      const fresh = new Engine(p, regenerate ? null : this.initial);
      fresh.name = this.name;
      fresh.changes = this.changes.map((c) => ({
        ...structuredClone(c),
        sourceExperiment: c.sourceExperiment || this.expId,
      }));
      return fresh;
    }
    baseline() {
      const fresh = new Engine(this.p, {
        cells: this.w.pack(),
        rng: this.rng.state,
        nextId: this.nextId,
      });
      fresh.name = this.name;
      return fresh;
    }
  }
  CA.Engine = Engine;
})();
