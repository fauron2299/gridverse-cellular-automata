"use strict";
const test = require("node:test");
const { assert, CA, same } = require("./support");
const defaults = require("../experiments/default-config.json");

test("Published defaults match the running engine", () => {
  assert.deepEqual(defaults, CA.defaults);
});

test("Pair exchange on the documented 64 × 64 grid, including a save after step 1", () => {
  const engine = new CA.Engine({ ...defaults, preset: "B" });
  function balance(e) {
    return [e.w.m[e.ids.get(1)], e.w.m[e.ids.get(2)], e.values.free, e.values.total];
  }

  assert.deepEqual(balance(engine), [70, 0, 0, 70]);
  const origin = engine.ids.get(1);
  engine.step();
  assert.equal(engine.w.m[origin], 2);
  assert.deepEqual(balance(engine), [68, 0, 2, 70]);
  const restored = CA.restore(JSON.parse(JSON.stringify(CA.save(engine))));
  for (const e of [engine, restored]) {
    e.step();
    assert.equal(e.w.m[origin], 0);
    assert.equal(e.records.get(2).current, "CONSUME");
    assert.deepEqual(balance(e), [68, 2, 0, 70]);
  }
  same(engine, restored);
});
