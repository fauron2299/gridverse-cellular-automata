"use strict";
const test = require("node:test");
const { assert, fixture, bio, food, CA } = require("./support");
test("01 休息、能量输入按实际恢复额入账", () => {
  const e = fixture({}, [bio(4, 1, 99, 73, 20)]);
  e.step();
  assert.deepEqual(e.w.get(4), [1, 100, 68, 20]);
  assert.equal(e.sums.energyInput, 1);
  assert.equal(e.sums.rest, 1);
});
test("02 吞噬按三项最小值转移", () => {
  const e = fixture({}, [bio(4, 1, 60, 0, 98), food(5, 8)]);
  e.p.high = 101;
  e.step();
  assert.deepEqual(e.w.get(4), [1, 58, 3, 100]);
  assert.equal(e.w.m[5], 6);
});
test("03 输出位移、反向物质和 ID", () => {
  const e = fixture({ width: 2, height: 1 }, [bio(0)]);
  e.step();
  assert.deepEqual(e.w.get(0), [0, 0, 0, 2]);
  assert.deepEqual(e.w.get(1), [1, 57, 5, 8]);
  assert.deepEqual(e.trails.ordered(), [[1, 1, 0, 1, 1, 0, 1]]);
});
test("04 双生物交换只在下一代可见", () => {
  const e = new CA.Engine({ width: 5, height: 5, preset: "B" }),
    a = e.ids.get(1),
    b = e.ids.get(2);
  e.step();
  assert.equal(e.w.m[a], 2);
  assert.equal(e.records.get(2).current, "REST");
  e.step();
  assert.equal(e.w.m[b], 2);
  assert.equal(e.records.get(2).current, "CONSUME");
});
test("05 移动冲突仅一名成功，落败者原地休息", () => {
  const e = fixture({ width: 3, height: 1 }, [bio(0), bio(2, 2)]);
  e.step();
  assert.equal(e.sums.moves, 1);
  assert.equal(e.sums.moveConflicts, 1);
  assert.equal(e.sums.output, 2);
  const loser = e.last.find((a) => a.action === "REST");
  assert.deepEqual(e.w.get(loser.i), [loser.id, 62, 0, 10]);
});
test("06 吞噬竞争、部分分配和零分配", () => {
  for (const amount of [3, 7]) {
    const e = fixture({ width: 3, height: 1 }, [bio(0), food(1, amount), bio(2, 2)]);
    e.step();
    assert.equal(e.w.m[1], 0);
    assert.equal(e.sums.intake, amount);
    assert.equal(e.sums.rest, amount < 5 ? 1 : 0);
    assert.equal(e.sums.eatConflicts, 1);
    for (const a of e.last) assert.equal(e.w.e[a.i], a.q ? 58 : 62);
  }
});
test("10 三种边界，循环折返与吸收失败、狭窄世界去重", () => {
  for (const boundary of ["closed", "wrap", "absorb"]) {
    const e = fixture({ width: 3, height: 1, boundary }, [bio(0), bio(1, 2, 0, 90, 0)]);
    e.step();
    assert.equal(e.ids.get(1), boundary === "wrap" ? 2 : 0);
    assert.equal(e.sums.boundaryFails, boundary === "absorb" ? 1 : 0);
    assert.equal(e.values.total, 10);
    if (boundary === "wrap") assert.equal(e.sums.distance, 1);
  }
  const one = fixture({ width: 1, height: 1, boundary: "wrap" }, [bio(0)]);
  one.step();
  assert.equal(one.sums.moves, 0);
  const frozen = fixture({ width: 1, height: 1 }, [bio(0, 1, 100, 0, 0)]);
  frozen.step();
  frozen.step();
  assert.equal(frozen.stationary, 2);
  assert.equal(frozen.period, 1);
});
test("14 非法参数、越界、NaN、溢出与操作原子性", () => {
  const e = fixture({}, [bio(4)]),
    before = e.w.pack();
  for (const v of [-1, NaN, Infinity, 2 ** 53, 0.5])
    assert.throws(() => e.edit([0], "inject", { m: v }));
  assert.throws(() => e.edit([0, 4], "set", { e: 1, f: 0, m: 1 }));
  assert.throws(() => e.edit([0], "inject", { m: Number.MAX_SAFE_INTEGER }));
  assert.deepEqual(e.w.pack(), before);
  assert.throws(() => new CA.Engine({ width: 0 }));
  assert.throws(() => new CA.Engine({ maxF: 2 ** 32 }));
  assert.throws(() => e.schedule({ ...e.p, capacity: 9 }, "next"));
  assert.throws(() => CA.World.unpack(2, 2, [[0, 1, Infinity, 0, 0]], e.p));
  const huge = fixture({ width: 2, height: 1 }, [food(1, Number.MAX_SAFE_INTEGER)]);
  assert.throws(() => huge.edit([0], "inject", { m: 1 }));
  huge.step();
  assert.equal(huge.values.total, Number.MAX_SAFE_INTEGER);
});
test("完整轨迹模式的大代数写入为原子事务，清空后可原样续跑", () => {
  const e = fixture({ high: 0, width: 5, height: 5 }, [bio(12)]),
    control = fixture({ high: 0, width: 5, height: 5 }, [bio(12)]);
  e.trails = new CA.Trail(1);
  e.trails.full = true;
  e.step();
  control.step();
  const before = e.w.pack(),
    rng = e.rng.state;
  assert.throws(() => e.step(), /容量/);
  assert.equal(e.g, 1);
  assert.equal(e.rng.state, rng);
  assert.deepEqual(e.w.pack(), before);
  assert.equal(e.fault, null);
  const resumed = CA.restore(JSON.parse(JSON.stringify(CA.save(e))));
  assert.equal(resumed.trails.blocked, true);
  resumed.trails.clear();
  resumed.step();
  control.step();
  assert.deepEqual(resumed.w.pack(), control.w.pack());
});
test("全部预设、封闭干预、区域操作、方向策略", () => {
  for (const preset of Object.keys({ A: 1, B: 1, C: 1, D: 1, E: 1, F: 1 })) {
    const e = new CA.Engine({ preset });
    e.step();
    assert.equal(e.values.count, { A: 1, B: 2, C: 100, D: 100, E: 100, F: 0 }[preset]);
  }
  const e = new CA.Engine({ preset: "E", count: 0, resources: 0 });
  assert.throws(() => e.edit([1], "inject", { m: 4 }));
  const b = fixture({}, []);
  b.edit([0, 1, 2], "inject", { m: 7 });
  b.edit([1, 2], "clear");
  assert.equal(b.values.total, 7);
  assert.equal(b.added, 21);
  assert.equal(b.removed, 14);
  const a = fixture({ strategy: "attract", high: 0 }, [bio(4), food(2, 9)]);
  assert.ok([1, 5].includes(a.preview(1).target));
  const c = fixture({ strategy: "avoid" }, [bio(4), bio(0, 2)]);
  assert.ok([2, 5, 6, 7, 8].includes(c.preview(1).target));
});
test("外部干预、规则调序、基线、邻域距离与故障快照", () => {
  const e = fixture({ boundary: "wrap", width: 5, height: 1 }, [bio(0), bio(4, 2)]);
  assert.equal(e.values.meanDistance, 1);
  assert.equal(e.values.adjacent, 2);
  e.schedule({ ...e.p, priority: ["rest", "forced", "high", "consume", "emit"] }, "next");
  e.step();
  assert.equal(e.sums.rest, 2);
  const b = e.baseline();
  assert.deepEqual(b.w.pack(), e.w.pack());
  assert.equal(b.rng.state, e.rng.state);
  assert.equal(b.g, 0);
  b.edit([2], "inject", { m: 6 });
  b.step();
  assert.equal(b.values.total, b.base + 6);
  assert.deepEqual(b.reset().w.pack(), e.w.pack());
  b.base++;
  const old = b.w.pack(),
    g = b.g;
  assert.throws(() => b.step());
  assert.equal(b.g, g);
  assert.deepEqual(b.w.pack(), old);
  assert.equal(b.fault.delta, -1);
  assert.equal(b.fault.g, g + 1);
  assert.ok(b.fault.settlement.results.length);
  assert.throws(() => b.step());
});
