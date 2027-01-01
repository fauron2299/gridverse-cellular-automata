"use strict";

for (const name of ["random", "world", "rules", "resolver", "statistics", "engine"])
  require("../src/" + name + ".js");

const { Engine, defaults } = globalThis.CA;
const args = process.argv.slice(2);
if (args.length && (
  args.length !== 2 || args[0] !== "--high" || !/^\d+$/.test(args[1]) || Number(args[1]) > defaults.capacity
)) {
  console.error(`Usage: node experiments/reproduce.js [--high N] (integer 0–${defaults.capacity})`);
  process.exit(1);
}

const engine = new Engine({ high: args.length ? Number(args[1]) : defaults.high });
const generations = 13500;
const start = 901, end = 1000, radius = 5;
const owner = new Uint32Array(engine.w.size);
const agents = new Map();
for (const [id, cell] of engine.ids) {
  agents.set(id, { visited: new Set([cell]), x: 0, y: 0, path: 0, farthest: 0 });
}

let selfEvents = 0, selfMass = 0, revisits = 0;
let windowEats = 0, windowSelf = 0;
while (engine.g < generations) {
  engine.step();
  const inWindow = engine.g >= start && engine.g <= end;
  for (const a of engine.last) {
    if (a.action === "EMIT") {
      owner[a.i] = a.id;
      const agent = agents.get(a.id);
      // Count a return to the same physical cell by the same individual.
      if (agent.visited.has(a.target)) revisits++;
      else agent.visited.add(a.target);
      if (!inWindow) continue;
      // Sum signed steps so a wrapped crossing is still one neighboring step.
      agent.x += a.dx;
      agent.y += a.dy;
      agent.path += Math.hypot(a.dx, a.dy);
      agent.farthest = Math.max(agent.farthest, Math.hypot(agent.x, agent.y));
    } else if (a.action === "CONSUME") {
      if (inWindow) windowEats++;
      // The last depositor remains the source through partial bites and across windows.
      if (owner[a.target] === a.id) {
        selfEvents++;
        selfMass += a.q;
        if (inWindow) windowSelf++;
      }
    }
  }
}

function share(numerator, denominator) {
  return { numerator, denominator, percent: denominator ? 100 * numerator / denominator : null };
}

let path = 0, net = 0, within = 0, near = 0;
for (const a of agents.values()) {
  const displacement = Math.hypot(a.x, a.y);
  path += a.path;
  net += displacement;
  if (a.farthest <= radius) within++;
  if (displacement <= radius) near++;
}
const { rest, eat, emit, intake, output, moves } = engine.sums;
const actions = rest + eat + emit;
const { inside, free, total } = engine.values;
const passed = engine.checks.filter(([, expected, actual]) => expected === actual).length;
const report = {
  config: engine.p,
  generations: engine.g,
  actions: { total: actions, rest: share(rest, actions), eat: share(eat, actions), emit: share(emit, actions) },
  self: {
    events: share(selfEvents, eat),
    byIntake: share(selfMass, intake),
    byOutput: share(selfMass, output),
  },
  material: { inside, free, total, insideShare: share(inside, total) },
  revisits: share(revisits, moves),
  conservation: share(passed, engine.checks.length),
  window: {
    start, end,
    selfEvents: share(windowSelf, windowEats),
    meanPath: path / agents.size,
    meanNet: net / agents.size,
    radius,
    within: share(within, agents.size),
    near: share(near, agents.size),
  },
};
console.log(JSON.stringify(report, null, 2));
