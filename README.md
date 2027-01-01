# Gridverse

[简体中文](README.zh-CN.md) · [Simulation rules](RULES.en.md) · Fauron · v0.1.0 · [MIT-0](LICENSE)

**What patterns emerge when digital creatures all follow the same rules and can do just three things?**

Gridverse is a cellular automaton that runs in your browser. Each dot on the grid is a digital creature.

## How the current version works

**Energy and stored matter are tracked separately.** Each turn, all creatures make their decisions based on the same starting grid. Each creature takes one action.

- **Rest.** Stay put, regain energy, and recover from fatigue. Stored matter stays the same.
- **Consume.** Spend energy to eat matter from a neighboring cell and add it to the creature’s own supply.
- **Emit and move.** Each step costs energy. The creature must also leave some of its stored matter in the cell it just vacated.

**Does a creature have to move back to eat what it left behind?** Watch the blue square after its first move. On the next turn it stays put and takes back the two yellow units. Its energy keeps falling.

![Preset A. The creature steps northwest. Its stored matter falls from 50 to 48 and returns to 50. Energy drops from 60 to 57 to 55.](docs/one-agent.gif)

**How does it decide?** With the default rules, a creature rests if energy falls below 5 or fatigue reaches 70. Otherwise, if it holds at least 70 units of matter, it tries to move first. Next it tries to eat if food is nearby, or move if there is none. If it cannot act or loses a contest for a cell, it rests.

Creatures can’t tell who left the matter they eat. In one 13,500-generation run of **C · Random population** with the default settings, **about 90% of all released matter went back to the creature that released it.**

![Preset C. The full population of 100 appears on the left. The right panel enlarges the outlined area and traces agent 65 in green. Yellow marks free matter.](docs/population.gif)

The right panel follows the area outlined in green on the left. The trail shows where agent 65 has moved. **M** is its stored matter. Both animations use data from the engine. **G** is the generation.

Extract the project and open [index.html](index.html) in a browser to run it offline. It starts with the population. To replay the first animation, choose **A · Single agent**, click **Generate**, then **Step** twice. **B · Pair exchange** shows [matter passing between two creatures](docs/exchange.svg).

[Reproduce the experiment and check the counts](experiments/RESULTS.md) · Run `node experiments/reproduce.js` from the project folder with Node.js 20 or later. Look for `self.byOutput`. The browser shows totals. The script also tracks who left each deposit.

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

[Grid and initial state](src/world.js) · [Perception and decisions](src/rules.js) · [Conflict resolution](src/resolver.js) · [Turn updates](src/engine.js)
