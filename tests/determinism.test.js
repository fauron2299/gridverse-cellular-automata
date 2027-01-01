"use strict";
const test = require("node:test");
const { assert, CA, same } = require("./support");
test("09 相同种子、操作记录与反向遍历得到完全相同的结算", () => {
  const a = new CA.Engine(),
    b = new CA.Engine();
  for (let i = 0; i < 150; i++) {
    if (i === 20)
      for (const e of [a, b]) {
        e.edit([0, 1, 2], "inject", { m: 8 });
        e.schedule({ ...e.p, strategy: "avoid" }, "next");
      }
    a.step();
    b.step(true);
  }
  same(a, b);
});
test("按干预与参数历史中的代数、序号重演实验", () => {
  const a = new CA.Engine();
  a.step();
  a.edit([0, 1, 2], "inject", { m: 4 });
  a.schedule({ ...a.p, high: 38 }, "next");
  a.edit([0, 1], "remove", { m: 1 });
  for (let n = 0; n < 15; n++) a.step();
  a.edit([4], "clear");
  a.step();
  const b = new CA.Engine(a.initial.p, a.initial);
  const actions = [...a.edits, ...a.changes].sort((x, y) => x.seq - y.seq);
  for (const log of actions) {
    while (b.g < log.g) b.step();
    if (log.tool)
      b.edit(
        log.changes.map((c) => c.i),
        log.tool,
        log.arguments,
      );
    else b.schedule(log.after, log.when);
  }
  while (b.g < a.g) b.step();
  same(a, b);
});
test("11 JSON 恢复、待生效规则、继续演化和基线重置", () => {
  const a = new CA.Engine();
  for (let i = 0; i < 51; i++) a.step();
  a.edit([0, 1, 2], "inject", { m: 9 });
  a.schedule({ ...a.p, relief: 7 }, "next");
  a.schedule({ ...a.p, width: 32, count: 32 }, "reset");
  const b = CA.restore(JSON.parse(JSON.stringify(CA.save(a))));
  same(a, b);
  for (let i = 0; i < 80; i++) {
    a.step();
    b.step();
  }
  same(a, b);
  assert.equal(b.reset().w.width, 32);
  const bad = JSON.parse(JSON.stringify(CA.save(a)));
  bad.current[0][4]++;
  assert.throws(() => CA.restore(bad));
});
