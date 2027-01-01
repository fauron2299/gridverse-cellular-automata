"use strict";
(() => {
  // Sum all unordered axis distances with prefix sums, including the toroidal shortcut.
  function axisSum(hist, wrap) {
    let n = 0,
      sum = 0,
      farN = 0,
      farSum = 0,
      left = 0,
      total = 0;
    for (let x = 0; x < hist.length; x++) {
      if (wrap)
        while (x - left > hist.length / 2) {
          farN += hist[left];
          farSum += left * hist[left++];
        }
      const correction = wrap ? farN * hist.length - 2 * (x * farN - farSum) : 0;
      total += hist[x] * (x * n - sum + correction);
      n += hist[x];
      sum += x * hist[x];
    }
    return total;
  }
  function scan(w, p) {
    const ids = new Map(),
      xs = new Uint32Array(w.width),
      ys = new Uint32Array(w.height);
    let inside = 0,
      free = 0,
      e = 0,
      f = 0,
      adjacent = 0;
    for (let i = 0; i < w.size; i++) {
      const id = w.id[i],
        m = w.m[i];
      if (!Number.isSafeInteger(m) || m < 0) throw Error("物质数值异常，格子 " + i);
      if (!id) {
        if (w.e[i] || w.f[i]) throw Error("空格能量或疲劳非零");
        free += m;
        continue;
      }
      if (w.e[i] > p.maxE || w.f[i] > p.maxF || m > p.capacity || ids.has(id))
        throw Error("生物编号或状态越界，格子 " + i);
      ids.set(id, i);
      inside += m;
      e += w.e[i];
      f += w.f[i];
      xs[i % w.width]++;
      ys[Math.floor(i / w.width)]++;
      if (
        CA.dirs.some(([dx, dy]) => {
          const j = CA.neighbor(w, i, dx, dy, p.boundary);
          return j >= 0 && j !== i && w.id[j];
        })
      )
        adjacent++;
    }
    const count = ids.size,
      total = CA.integer(inside + free),
      wrap = p.boundary === "wrap";
    return {
      ids,
      values: {
        count,
        inside,
        free,
        total,
        avgE: count ? e / count : 0,
        avgF: count ? f / count : 0,
        adjacent,
        meanDistance:
          count > 1 ? ((axisSum(xs, wrap) + axisSum(ys, wrap)) * 2) / count / (count - 1) : 0,
      },
    };
  }
  function record(id) {
    return {
      id,
      current: "INIT",
      previous: "INIT",
      rest: 0,
      eat: 0,
      emit: 0,
      distance: 0,
      intake: 0,
      output: 0,
      last: null,
    };
  }
  class Trail {
    constructor(cap = 100000) {
      this.cap = cap;
      this.full = false;
      this.clear();
    }
    clear() {
      this.data = [];
      this.head = 0;
      this.dropped = 0;
      this.blocked = false;
    }
    push(item) {
      if (this.data.length < this.cap) this.data.push(item);
      else {
        this.data[this.head] = item;
        this.head = (this.head + 1) % this.cap;
        this.dropped++;
      }
    }
    ordered() {
      return this.head
        ? this.data.slice(this.head).concat(this.data.slice(0, this.head))
        : this.data.slice();
    }
  }
  const blankCounts = () => ({
    rest: 0,
    eat: 0,
    emit: 0,
    moves: 0,
    moveConflicts: 0,
    eatConflicts: 0,
    boundaryFails: 0,
    energyInput: 0,
    intake: 0,
    output: 0,
    distance: 0,
  });
  Object.assign(CA, { scan, record, Trail, blankCounts });
})();
