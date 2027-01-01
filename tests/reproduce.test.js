"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const path = require("node:path");

function run(...args) {
  const file = path.join(__dirname, "../experiments/reproduce.js");
  return JSON.parse(execFileSync(process.execPath, [file, ...args], { encoding: "utf8" }));
}
function checkShare(actual, numerator, denominator) {
  assert.deepEqual(actual, { numerator, denominator, percent: 100 * numerator / denominator });
}

test("Published population run distinguishes bites, intake, and recovery of released matter", () => {
  const r = run();
  assert.deepEqual(r.config, require("../experiments/default-config.json"));
  assert.equal(r.generations, 13500);
  assert.equal(r.actions.total, 1350000);
  checkShare(r.actions.rest, 749776, 1350000);
  checkShare(r.actions.eat, 300292, 1350000);
  checkShare(r.actions.emit, 299932, 1350000);
  checkShare(r.self.events, 270224, 300292);
  checkShare(r.self.byIntake, 540448, 601445);
  checkShare(r.self.byOutput, 540448, 599864);
  checkShare(r.material.insideShare, 4704, 4812);
  assert.equal(r.material.free, 108);
  checkShare(r.revisits, 180585, 299932);
  checkShare(r.conservation, 13501, 13501);
  const w = r.window;
  assert.deepEqual([w.start, w.end, w.radius], [901, 1000, 5]);
  checkShare(w.selfEvents, 2057, 2226);
  checkShare(w.within, 31, 100);
  checkShare(w.near, 52, 100);
  assert.equal(w.meanPath.toFixed(2), "26.83");
  assert.equal(w.meanNet.toFixed(2), "4.81");
});

test("The comparison changes only the priority threshold", () => {
  const r = run("--high", "20");
  assert.deepEqual(r.config, { ...require("../experiments/default-config.json"), high: 20 });
  checkShare(r.self.events, 184940, 300049);
  checkShare(r.self.byIntake, 369880, 600971);
  checkShare(r.self.byOutput, 369880, 602152);
  checkShare(r.conservation, 13501, 13501);
});
