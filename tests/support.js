"use strict";
for (const name of ["random", "world", "rules", "resolver", "statistics", "engine", "persistence"])
  require("../src/" + name + ".js");
const assert = require("node:assert/strict");
function fixture(params, rows) {
  const p = CA.config({ width: 3, height: 3, preset: "F", boundary: "closed", ...params });
  return new CA.Engine(p, { cells: rows, rng: p.seed });
}
const bio = (i, id = 1, e = 60, f = 0, m = 10) => [i, id, e, f, m];
const food = (i, m) => [i, 0, 0, 0, m];
function same(a, b) {
  const pack = (e) => {
    const data = CA.save(e);
    delete data.expId;
    return data;
  };
  assert.deepEqual(pack(a), pack(b));
}
module.exports = { assert, fixture, bio, food, same, CA: globalThis.CA };
