# Gridverse rules and save format · 0.1.0

[简体中文](RULES.md)

Every organism chooses one action from the same starting grid. The engine resolves competing claims before it commits the next generation. Movement costs material, which stays behind for a neighbor to collect. The grid's total material stays constant until a manual edit adds or removes some.

## A two-generation experiment

Keep the [default settings](experiments/default-config.json), including the 64 × 64 grid and seed **20261128**. Select preset **B · Pair exchange**, generate the world and step twice. [Engine test 04](tests/engine.test.js) reproduces the same exchange on a 5 × 5 grid.

| Generation | Material in ID 1 | Material in ID 2 | Free material | Total |
| --- | ---: | ---: | ---: | ---: |
| 0 | 70 | 0 | 0 | 70 |
| 1 | 68 | 0 | 2 | 70 |
| 2 | 68 | 2 | 0 | 70 |

In the first step, ID 1 moves and leaves two units at its old address. ID 2 sees the starting grid, so it rests. In the second step, both organisms want the same two units. ID 2 wins the tie and ID 1 rests. Changing the seed or grid dimensions can change the winner.

## Grid and initialization

Width and height range independently from 1 to 512. The origin is the upper left. Increasing x moves right and increasing y moves down. A cell's linear address is `i = y × width + x`.

Each cell holds `[id, E, F, M]` for identity, energy, fatigue and material. A positive ID identifies one organism at one address. In an unoccupied cell, ID, E and F are zero. Its material is free for consumption. Movement requires a cell in which all four fields are zero.

Both grid buffers store ID, E and F in unsigned 32-bit arrays. Material uses a 64-bit floating-point array restricted to exact nonnegative integers. The default limits for an organism's E, F and M are 100 each. The upper bound for free material in one cell and for initial material plus all subsequent additions is `2^53 − 1`. Removing material does not replenish the cumulative allowance.

The default experiment uses preset C on a 64 × 64 grid. [world.js](src/world.js) defines the runtime defaults. Initial energy, fatigue and stored material are capped at each organism's configured limits. Random ranges include both endpoints.

| Preset | Starting grid |
| --- | --- |
| A | ID 1 starts at `(floor(width / 2), floor(height / 2))` with default values E = 60, F = 0, M = 50. |
| B | ID 1 starts at the center with `max(material, high)` before capping. ID 2 starts immediately to its left with zero material. In a single column it starts above ID 1. A 1 × 1 grid holds only ID 1. |
| C | Fisher–Yates shuffle of all addresses. Organisms take the first `min(count, size)` slots. Resources take the last `min(resources, remaining slots)`. Defaults give 100 organisms with 10–60 units each and 200 resource cells with 3–15 units each, where space permits. |
| D | Shuffle as in C, then stably sort by decreasing Chebyshev distance from the normalized center. Organisms start near the edges and resources near the center. |
| E | Initialize as in C. After initialization, reject any edit batch that increases material in even one cell, including an organism. Removals remain possible. Boundary behavior is independent. |
| F | Start with an empty grid for manual construction. |

Preset D uses the larger of `abs((x + 0.5) / width − 0.5)` and `abs((y + 0.5) / height − 0.5)`. The new-seed button creates a fresh preset C experiment.

## Neighborhood and boundaries

[rules.js](src/rules.js) visits the eight Moore neighbors in this order — northwest, north, northeast, west, east, southwest, south, southeast. It skips the organism's own address and keeps the first occurrence of any repeated address. This matters on narrow wrapping grids. Displacement along an axis of length one is zero. A repeated cell in the inspector only participates once.

| Boundary | Behavior |
| --- | --- |
| `wrap` | Reduce each coordinate modulo the corresponding dimension. This is the default. |
| `closed` | Discard out-of-bounds candidates and continue down the priority list. |
| `absorb` | Use in-bounds destinations when available. When an eligible emission rule finds no empty destination, the neighborhood crosses the edge and consumption is impossible, count a boundary failure and rest. |

Neither non-wrapping mode removes organisms or material at the edge.

## Choosing an action

The first matching rule wins. Users can reorder all five rules globally. Moving unconditional rest earlier makes every later rule unreachable.

| Default priority | Condition with default parameters | Intent |
| --- | --- | --- |
| 1 · `forced` | F ≥ 70 or E < 5 | Rest |
| 2 · `high` | M ≥ 70 and emission is possible | Emit and move, even with food nearby |
| 3 · `consume` | E ≥ 2, F < 70, M below capacity and free material nearby | Consume |
| 4 · `emit` | No free material nearby and emission is possible | Emit and move |
| 5 · `rest` | Always | Rest |

Emission needs M ≥ `jet` (2), E ≥ `jetCost` (3), F < `tired` (70) and an empty destination. The activity threshold `active` (5) belongs to the forced-rest rule. The action costs are independent. Both `bite` and `jet` must be positive integers. Costs and fatigue or recovery increments may be zero.

For an emission, the organism maximizes a score over empty neighbors. Let **d** be a candidate displacement and **b** the displacement to a visible neighbor.

| Strategy | Score |
| --- | --- |
| `random` | Zero for every candidate. Seeded ranking breaks the tie. |
| `attract` | Sum `M_b × cos(angle(d, b))` over free material cells. With no visible resources all scores are zero. |
| `avoid` | Negate the number of visible organisms for which `max(abs(bx − dx), abs(by − dy)) ≤ 1`. Only neighbors visible from the starting cell count. |

## Resolving conflicts and updating cells

[resolver.js](src/resolver.js) groups all claims by target address. A free resource cell and an empty movement destination are mutually exclusive at the start of a step. Newly deposited material becomes available next generation. A resource cell emptied this generation becomes a movement destination next generation.

**REST.** Stay in place. Set E to `min(maxE, E + recover)`, F to `max(0, F − relief)` and keep M. Defaults give up to 2 energy and reduce fatigue by up to 5. The engine counts the actual energy recovered as external energy input.

**CONSUME.** Target the adjacent free resource cell with the most material. Request `min(bite, target M, capacity − own M)`, with a default bite of 5. The resolver serves claimants in seeded rank order. Each receives up to its request from the remaining material. A positive allocation increases M by that amount and costs one full action, even for a partial allocation. By default, E decreases by 2 and F increases by 3 up to `maxF`. A zero allocation converts the action to REST.

**EMIT.** Only the first claimant moves. The organism keeps its ID, spends `jetCost` energy, gains `jetFatigue` fatigue up to `maxF` and leaves `jet` units of material in its original cell. The default changes are −3 energy, +5 fatigue and −2 stored material. Its old cell becomes `[0, 0, 0, jet]`. Other claimants rest in place. Each successful emission is exactly one move.

### Deterministic ranking

[random.js](src/random.js) advances an unsigned 32-bit state by adding `0x9e3779b9` modulo `2^32` and mixes the result with shifts, XOR and two integer multiplications. A draw from zero through `n − 1` uses `floor((word / 2^32) × n)`. Initialization can consume draws before generation zero.

Each step previews one random word, the nonce. All decisions and conflicts in that step share it. The rank is `mix(nonce XOR mix(id) XOR mix(target + 1) XOR channel)`. Channel 1 selects a resource, 2 selects a destination and 3 resolves competition. Higher rank wins. If ranks collide, target selection prefers the lower address and conflict resolution prefers the lower ID. Previewing an intent leaves the generator state unchanged. Experiment IDs do not affect decisions.

### Commit checks

[engine.js](src/engine.js) writes the proposed results to a second buffer. [statistics.js](src/statistics.js) checks cell limits, unique IDs and the total material. An automatic step must preserve the set of IDs and satisfy

`next total = current total = initial total + additions − removals`.

On success the engine advances the generator, commits the new grid and records the generation. A failed validation freezes the experiment. Its diagnostic includes the attempted generation, nonce, intents, available results and expected total. Actual total and difference can be null when validation stops early. A full trail buffer in complete-history mode pauses before commit and can be retried with the same random state.

## Edits, resets and new experiments

Manual edits are atomic. Duplicate addresses count once. Placing an organism needs an empty cell and allocates a fresh ID. Deletion removes the organism and its stored material. Injection and removal affect only unoccupied cells, and removal stops at zero. Setting state preserves ID. Clearing zeros all four fields. A rectangular edit skips incompatible targets. An invalid write rejects the entire batch.

Each changed cell contributes its positive material difference to additions or the magnitude of its negative difference to removals. Both amounts are tracked separately. The edit log includes the generation, sequence, tool, arguments, addresses and before/after values. Edits must also satisfy pending limits.

| Operation | Effect |
| --- | --- |
| Apply next generation | Queue a configuration for the next successful step. Dimensions, seed, preset and initialization fields must stay fixed. |
| Reset | Use the queued reset configuration or the original settings. Restore the original cells and RNG state unless structural settings changed, in which case regenerate the grid. Inherited configuration history carries `sourceExperiment`. |
| Start from current state | Keep the current grid, active rules, next ID and RNG state. Start a new ledger and history at generation zero. Pending changes are discarded. |

## JSON save format

Export the full JSON before closing or reloading the page. CSV contains samples and PNG captures the view. Only JSON supports resuming an experiment. [persistence.js](src/persistence.js) defines the format.

Each sparse grid row is `[address, id, E, F, M]`. Omitted cells have all fields zero. The exporter orders rows by address. For example, `[12, 0, 0, 0, 2]` represents two free units at address 12. The temporary write buffer is rebuilt on load.

| JSON fields | Meaning |
| --- | --- |
| `version`, `expId`, `name` | Rule version string `"0.1.0"`, experiment identifier and display name |
| `initial` | Starting `p`, sparse `cells`, post-initialization `rng` state and `nextId` |
| `p`, `current`, `rng`, `g`, `nextId` | Active settings, sparse live grid, generator state, committed generation and next ID |
| `pending`, `onReset` | Configurations queued for the next step and reset, or null |
| `base`, `added`, `removed`, `edits`, `changes` | Material ledger, manual edits and parameter history |
| `rows`, `checks`, `sums` | Samples, conservation checks as `[generation, expected, actual]` and cumulative action statistics |
| `still`, `stationary`, `period`, `recent` | Generations without movement, generations without physical change, last recurrence interval and recent grid keys |
| `visited`, `records`, `last` | Occupied addresses ever visited, pairs of ID and individual record, and most recent step outcomes |
| `traces`, `dropped`, `trailCapacity`, `fullTrails`, `trailBlocked` | Chronological retained moves, overwrite count, capacity, complete-history mode and pause flag |
| `fault` | Failure diagnostic or null |

The importer checks the version, grid structure, value bounds, ledger totals and selected consistency conditions on the history before replacing the experiment. It does not replay every historical step. A restored run starts paused. A saved fault remains frozen.

## Reading the measurements

- Action counts reflect outcomes after conflict resolution. Rest, consume and emit counts sum to the population on each step. Conflict counters count contested target cells. `boundaryFails` records intercepted edge attempts.
- Mean energy and fatigue are zero for an empty grid. Cumulative transfer adds intake and output, so the same unit may count repeatedly.
- Travel distance sums Euclidean step lengths. A wrap counts as one neighboring step. Coverage divides all distinct addresses ever occupied, including manual placements, by grid size.
- Mean separation averages Manhattan distance over unordered organism pairs, taking the shorter path along each wrapped axis. With fewer than two organisms the result is zero. `adjacent` counts organisms with at least one Moore neighbor. The interface displays their share of the population.
- A motionless generation can still change energy, fatigue or material. A stationary generation leaves every cell's ID, E, F and M unchanged.
- Recurrence compares complete sparse grid states without RNG state. The interval measures generations since the most recent match and cannot predict a future cycle. The window retains at most 32 states and 2,000,000 characters combined. An oversized state clears the window. A manual grid change or newly applied configuration restarts it.
- A trail entry is `[generation, id, start, end, dx, dy, movesByThisId]`. Capacity ranges from 1 to 1,000,000 moves. Rolling mode keeps the latest 100,000 by default. Complete-history mode pauses if the next step cannot fit. Increase the limit, export and clear the trails, or switch to rolling mode to continue.
- Charts show the last 240 samples. CSV includes every sample with phase `initial`, `step` or `edit`. Several edits can share a generation. Samples and edit history remain in browser memory, which limits long runs.
- The action layer colors each organism by its last resolved action. The event layer marks both ends of the last step's consumption and emission events. Energy and fatigue use linear scales. Material uses a logarithmic scale that saturates at `max(1, capacity)`.
