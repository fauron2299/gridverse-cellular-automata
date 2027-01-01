"use strict";
const test = require("node:test");
const { assert, CA } = require("./support");
test("07-08 默认 64×64 群体连续 10000 代，逐代验证物质及编号", () => {
  const e = new CA.Engine(),
    total = e.base,
    ids = [...e.ids.keys()].sort((a, b) => a - b);
  for (let i = 0; i < 10000; i++) {
    e.step();
    assert.equal(e.values.total, total);
    assert.equal(e.values.count, 100);
  }
  assert.equal(e.checks.length, 10001);
  assert.deepEqual(
    [...e.ids.keys()].sort((a, b) => a - b),
    ids,
  );
  assert.equal(e.sums.rest + e.sums.eat + e.sums.emit, 1000000);
  console.log(
    "10k",
    JSON.stringify({
      g: e.g,
      ...e.values,
      sums: e.sums,
      coverage: e.visited.size / e.w.size,
      period: e.period,
      still: e.still,
      trailCount: e.trails.data.length,
      trailDropped: e.trails.dropped,
    }),
  );
});
