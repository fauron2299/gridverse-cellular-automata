# Gridverse · Reproducing the experiment / 格域实验复算

[English README](../README.md) · [中文说明](../README.zh-CN.md) · [Settings / 参数](default-config.json) · [Source / 脚本](reproduce.js)

Run from the repository root with Node.js 20+. No packages, network, or saved runs are needed. Each command starts a new simulation and prints JSON.

在项目根目录用 Node.js 20 或更高版本运行。每条命令都从头演化并输出 JSON，不用安装依赖、联网或载入存档。

```sh
node experiments/reproduce.js
node experiments/reproduce.js --high 20
```

Both runs start with preset C, seed `20261128`, 100 agents on a 64 × 64 wrapping grid, and no manual edits. The second run changes only the stored matter threshold for trying to move before eating. One generation is one simultaneous update.

两轮都使用预设 C、种子 `20261128`、100 个体、64 × 64 循环网格，无人工干预。第二轮只把“优先输出物质阈值”从 70 调至 20。每一代是一次同步更新。

## One question, three counts / 三种统计口径

For each successful bite, the script checks the last agent to deposit matter in that cell. A partial bite leaves the same source for the remainder. Food already on the grid at generation zero has no depositor. Agents never see this bookkeeping.

脚本为每格记录最近一次输出者。每次成功吞噬时，核对吞噬者和输出者是否为同一个体。没吃完的部分沿用原来源，初始游离物质没有输出者。个体做决定时读不到这些记录。

| Measure / 统计项 | Default / 默认 70 | Comparison / 对照 20 |
| --- | ---: | ---: |
| Own units recovered ÷ units released / 吃回自己的数量 ÷ 输出量 · `self.byOutput` | 540,448 / 599,864 = **90.10%** | 369,880 / 602,152 = **61.43%** |
| Own bites ÷ successful bites / 吃回自己的次数 ÷ 成功吞噬次数 · `self.events` | 270,224 / 300,292 = 89.99% | 184,940 / 300,049 = 61.64% |
| Own units recovered ÷ units eaten / 吃回自己的数量 ÷ 吞噬量 · `self.byIntake` | 540,448 / 601,445 = 89.86% | 369,880 / 600,971 = 61.55% |

The README uses the first row. The original 89.99% counted bites. A creature can eat from an adjacent cell without retracing its steps. These runs do not establish intent or memory.

README 里的回收率取第一行。早期记录的 89.99% 按次数统计。相邻格的物质可以直接吃到，无需原路折返。这些数据不能证明个体有意回收或记住了位置。

## Default run / 默认实验

Across generations 1–13,500, each of the 100 agents acts once per generation. The final position and matter counts are taken after generation 13,500.

第 1 至 13,500 代一共 135 万次行动。存量取第 13,500 代结束时的值。

| Measure / 统计项 | Count / 数量 | Share / 占比 |
| --- | ---: | ---: |
| Rest / 休息 | 749,776 | 55.54% |
| Consume / 吞噬 | 300,292 | 22.24% |
| Emit and move / 输出并移动 | 299,932 | 22.22% |
| Matter held / 体内物质 | 4,704 / 4,812 | 97.76% |
| Returns to a cell previously visited by the same agent / 回到自己走过的格子 | 180,585 / 299,932 | 60.21% |
| Matter balance checks including generation zero / 守恒检查，含初态 | 13,501 / 13,501 | 100% |

A rest restores up to 2 energy units. A bite costs 2 and a move costs 3. When energy is roughly balanced, rests recover the full amount and bites are as frequent as moves, five rests pay for two bites and two moves. That predicts a split close to 55.56%, 22.22%, 22.22%.

休息最多恢复 2 点体力，吞噬消耗 2 点，移动消耗 3 点。假设每次休息都恢复足额，吞噬与移动次数接近，体力收支大致平衡，那么休息 5 次刚好够吞噬 2 次、移动 2 次。由此估算的比例约为 55.56%、22.22%、22.22%。

## A closer look / 第 901 至 1,000 代

The `window` fields cover generations 901–1,000. Average path length was **26.83 cells** and average straight-line displacement was **4.81 cells**. Of 100 agents, 31 stayed within five cells of their own starting point throughout, and 52 finished at most five cells away. Agents ate their own deposits in 2,057 of 2,226 bites (92.4%).

`window` 只统计这一百代。个体平均走了 **26.83 格**，终点离这段路的起点平均 **4.81 格**。100 个体中，31 个始终没走出半径 5 格的圆，52 个在这段结束时距起点不超过 5 格。2,226 次吞噬中有 2,057 次吃回自己的物质（92.4%）。

Distances sum each actual step across wrapping edges. Revisits use physical grid addresses, including each agent’s starting cell.

距离按实际移动方向展开循环边界。重访按每个个体去过的实际格子单独计算，包含初始位置。

The README animations show preset A (G0–2) and preset C (G0–22, agent 65). Positions and values come from the engine. Transitions between generations are interpolated for readability.

README 的两张动图分别展示预设 A 的第 0–2 代、预设 C 的第 0–22 代（跟踪 65 号）。位置和数值来自引擎，代与代之间用过渡帧展示移动。
