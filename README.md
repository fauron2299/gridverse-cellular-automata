# Gridverse

Fauron · v0.1.0 · [简体中文](README.zh-CN.md) · [Simulation rules](RULES.en.md) · [中文规则](RULES.md)

Gridverse is an offline cellular automaton you can explore in a browser. Follow a single organism, watch its neighbors compete for resources, and see how material moves across the grid. The engine checks the total after every generation.

![Pair exchange over two steps. Organism 1 leaves two units of material behind. Organism 2 picks them up in the next generation. The total stays at 70.](docs/exchange.svg)

## Run your first experiment

Download and extract the project, then double-click [index.html](index.html). Keep the project files together. The app runs locally without a build step or a server. It starts in English or Simplified Chinese based on your browser settings and remembers your language choice locally.

1. Keep the default **64 × 64** grid and seed **20261128**. In the preset menu, choose **B · Pair exchange** and click **Generate**.
2. Read the balance strip under the pair. A1 and A2 are their individual reserves. Click **Step** once. Organism 1 moves, leaving 2 units of material in its old cell. It now holds 68 units. Organism 2 still holds 0.
3. Click **Step** again. Organism 2 takes the 2 units. All 70 units are now inside the two organisms.

Why the delay? Each organism decides what to do using the grid as it stood at the start of the generation. The newly released material becomes available on the next step.

Click **Run** to keep going. Select an organism to inspect its energy, fatigue, and stored material. Try a different seed to see how the engine resolves competing claims.

## Save and resume

Before refreshing or closing the tab, choose **Files → Export JSON**. Use **Files → Import JSON** to resume from the saved generation, paused. The JSON includes the random generator state. CSV exports the statistics and PNG captures the grid.

## Scope and local data

This is a rule-based simulation. Automatic steps keep the same population. You can add or remove agents with the grid tools. The default trail buffer keeps the most recent 100,000 moves.

Only the language preference uses browser storage when available. Your experiment stays in memory until you export it. A save includes the experiment name and edit history. Review both before sharing. Import saves from sources you trust.

## Tests

The browser app needs no Node.js installation. For the engine, conservation, and determinism tests, use Node.js 20 or later and run `npm test` or run the files directly.

```sh
node --test tests/engine.test.js tests/conservation.test.js tests/determinism.test.js tests/exchange.test.js
```

The optional interface tests use Playwright and Chromium.

```sh
npm install --no-save playwright@1.63.0
npx playwright install chromium
npm run test:ui
```
