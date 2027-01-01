# Gridverse

[简体中文](README.zh-CN.md) · [Download ZIP](https://github.com/fauron2299/gridverse-cellular-automata/archive/refs/heads/main.zip) · [Rules](RULES.en.md) · [Experiment results](experiments/RESULTS.md) · [MIT-0](LICENSE)

Fauron · v0.1.0

**What happens when every creature has just three choices?** Rest, eat, or move. In Gridverse, each step leaves a little matter behind. A creature can eat it again without taking a single step back.

Gridverse is an offline cellular automata simulator for artificial life. Each dot is a creature. All follow the same rules, and none can tell who left the matter they find.

## Three actions, two separate resources

Each creature picks one action based on the grid at the start of the turn. Energy and stored matter are separate. These are the default rules.

| Action | Energy | Stored matter |
| --- | --- | --- |
| Rest | Recover up to 2 and reduce fatigue | No change |
| Consume | Spend 2 | Take up to 5 units from a neighboring cell |
| Emit and move | Spend 3 | Leave 2 units in the cell just vacated |

## Try two steps

Extract the ZIP and open **`index.html`** in a browser. No installation or server is needed. The simulation starts with a population. Select **A · Single agent**, click **Generate**, then click **Step** twice.

Under **Matter**, watch **Held** and **Free**. The total stays at 50.

1. The blue square moves up and left. It leaves 2 units behind in yellow.
2. The square stays put and eats those 2 units from the neighboring cell. Stored matter is back to 50, but energy has fallen from 60 to 55.

![Preset A. The creature moves once and eats without moving back. Stored matter goes from 50 to 48 to 50 and energy from 60 to 57 to 55.](docs/one-agent.gif)

Choose **B · Pair exchange** and click **Generate** to see [a second creature eat the deposit](docs/exchange.svg).

## What changes in a crowd?

Select **C · Random population** and click **Generate**. In the animation, follow the green box on the left. The right side magnifies that area and traces creature 65. Yellow marks free matter. **M** is stored matter and **G** is the generation. Both animations use recorded simulation data.

![Preset C. The full 64 × 64 grid contains 100 creatures. The close-up follows creature 65 through the first 22 generations.](docs/population.gif)

In one run of 13,500 generations, **about 90% of the matter released was eaten by the creature that left it**. This can happen without recognizing a deposit or retracing a path.

**Change one rule.** By default, a creature rests when energy drops below 5 or fatigue reaches 70. Otherwise it tries to move first if it has at least 70 units of matter. Below that threshold it tries to eat nearby matter, or move if there is none. If it cannot act or loses a contest for a cell, it rests.

What if creatures try moving sooner? In **Rules**, lower **Priority threshold** from 70 to 20. Choose **On reset**, click **Apply settings**, then **Reset**. Keep the same seed and compare the trails.

[Reproduce both runs and compare the counts](experiments/RESULTS.md) · The browser shows totals. The Node.js script also tracks who left each deposit and reports the share recovered as `self.byOutput`.

## Rules you can change

The **Rules** panel lets you adjust grid size, boundaries, population, and the initial supply of resources. You can also set energy limits, recovery per rest, bite size, matter released per move, action costs, movement strategy, and action priority.

You can extend the rules yourself or ask an AI coding assistant to modify a local copy of the code. For example, how would matter circulate if moving cost only energy and creatures could leave a cell without releasing anything?

| Rule | Possible extensions to the code |
| --- | --- |
| Space | Use only the four neighbors that share an edge, or extend the grid to three dimensions. |
| Energy and matter | Let creatures regain energy from light, or allow matter to enter and leave through the boundaries. |
| Movement | Keep the previous heading, limit travel distance by available energy, and make longer trips cost more energy. |
| Actions | Add a carry action so a creature can pick up matter and put it down elsewhere. |
| Perception and memory | Extend sensing range and let creatures remember past locations, actions, and changes in resources. |
| Life cycle and inheritance | Introduce birth, growth, aging, death, and reproduction. Let offspring inherit traits with random variation. |
| Interaction | Let creatures team up to compete for resources, attack rivals, trade matter, or signal to one another. |
| Environment | Vary light and temperature between day and night, or redistribute resources with the seasons. |
| Time | Give each creature its own pace or let creatures take turns instead of updating simultaneously. |
| Physics | Let matter diffuse into nearby cells, or add attraction, repulsion, and resistance to movement. |
| Rule evolution | Let action parameters change over generations and let rules combine, pass to offspring, or die out. |

[Grid and initial state](src/world.js) · [Action priorities](src/rules.js#L61-L85) · [Movement and deposits](src/resolver.js#L52-L58) · [Turn updates](src/engine.js) · [Recovery measures](experiments/reproduce.js#L74-L78)
