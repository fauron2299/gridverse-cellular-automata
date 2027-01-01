"use strict";
(() => {
  const { t } = CA.ui;
  const presets = {
    A: "单生物",
    B: "双生物交换",
    C: "随机生物群",
    D: "集中资源",
    E: "完全封闭世界",
    F: "完全空白",
  };
  const groups = [
    [
      "世界与初始化",
      [
        ["width", "世界宽度（格）"],
        ["height", "世界高度（格）"],
        ["count", "群体初始生物数"],
        ["resources", "初始游离物质格数"],
        ["seed", "随机种子"],
        ["boundary", "边界规则", { wrap: "循环边界", closed: "封闭边界", absorb: "吸收边界" }],
        ["preset", "初始世界预设", presets],
      ],
    ],
    [
      "初始状态与容量",
      [
        ["energy", "初始能量 E"],
        ["fatigue", "初始疲劳 F"],
        ["material", "单体初始物质 M"],
        ["randomMin", "群体初始 M 下限"],
        ["randomMax", "群体初始 M 上限"],
        ["resourceMin", "资源格物质量下限"],
        ["resourceMax", "资源格物质量上限"],
        ["maxE", "能量上限"],
        ["maxF", "疲劳上限"],
        ["capacity", "体内储存上限"],
      ],
    ],
    [
      "休息规则",
      [
        ["recover", "休息恢复能量"],
        ["relief", "休息减少疲劳"],
        ["tired", "强制休息疲劳阈值"],
        ["active", "最低活动能量"],
      ],
    ],
    [
      "吞噬规则",
      [
        ["bite", "单次最大吞噬量"],
        ["biteCost", "吞噬消耗能量"],
        ["biteFatigue", "吞噬增加疲劳"],
      ],
    ],
    [
      "输出与移动",
      [
        ["jet", "每次输出物质量"],
        ["jetCost", "输出消耗能量"],
        ["jetFatigue", "输出增加疲劳"],
        ["high", "优先输出物质阈值"],
        [
          "strategy",
          "方向策略",
          { random: "A · 随机移动", attract: "B · 趋向物质", avoid: "C · 远离其他生物" },
        ],
      ],
    ],
  ];
  const labels = {
    forced: "强制休息",
    high: "高储量输出",
    consume: "吞噬",
    emit: "主动输出",
    rest: "休息回退",
  };
  const $ = (s) => document.querySelector(s);
  const opts = (items, val) =>
    Object.entries(items)
      .map(
        ([k, v]) =>
          '<option value="' + k + '" ' + (k === String(val) ? "selected" : "") + ">" +
          (items === presets ? k + " · " : "") + t(v) + "</option>",
      )
      .join("");
  function number(id, label, value) {
    return (
      "<label>" +
      label +
      '<input id="' +
      id +
      '" type="number" step="1" min="0" required value="' +
      value +
      '"></label>'
    );
  }
  function controls(app) {
    const dialog = $("#dialog"),
      body = $("#dialogBody"),
      e = () => app.e;
    function show(title, html) {
      $("#dialogTitle").textContent = t(title);
      body.innerHTML = html + '<p id="err" class="error" role="alert"></p>';
      CA.ui.labels(body)();
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
    }
    function act(fn) {
      return (...args) => {
        try {
          fn(...args);
        } catch (err) {
          app.notice(err.message);
        }
      };
    }
    function params(source) {
      source = source || (e().pending ? "next" : e().onReset ? "reset" : "current");
      const cfg = (source === "next" ? e().pending : source === "reset" ? e().onReset : null) || e().p;
      let order = cfg.priority.slice();
      show(
        "实验参数",
        '<div class="actions">编辑来源 <select id="paramSource">' +
          opts(
            {
              current: "当前有效参数",
              ...(e().pending ? { next: "下一代待用参数" } : {}),
              ...(e().onReset ? { reset: "下次重置参数" } : {}),
            },
            source,
          ) +
          '</select></div><div class="notes">初始化参数随重置生效。活动规则可在下一代开始时生效。降低容量前须满足当前状态范围。</div><div class="actions">尺寸预设 <select id="size"><option value="">自定义</option>' +
          [16, 32, 64, 128, 256, 512].map((n) => "<option>" + n + "×" + n + "</option>").join("") +
          "</select></div>" +
          groups
            .map(
              ([name, items]) =>
                '<h3 class="group">' +
                name +
                '</h3><div class="fields">' +
                items
                  .map(([k, l, choices]) =>
                    choices
                      ? "<label>" +
                        l +
                        '<select id="p_' +
                        k +
                        '">' +
                        opts(choices, cfg[k]) +
                        "</select></label>"
                      : number("p_" + k, l, cfg[k]),
                  )
                  .join("") +
                "</div>",
            )
            .join("") +
          '<h3 class="group">行为优先级</h3><div id="order"></div><div class="actions"><select id="when"><option value="next">下一代生效</option><option value="reset">下次重置生效</option></select><button class="primary" id="apply">应用参数</button></div>',
      );
      function priority() {
        $("#order").innerHTML = order
          .map(
            (k, i) =>
              '<div class="order"><span>' +
              (i + 1) +
              "　" +
              t(labels[k]) +
              '</span><button data-dir="-1" data-i="' +
              i +
              '" ' +
              (!i ? "disabled" : "") +
              '>↑</button><button data-dir="1" data-i="' +
              i +
              '" ' +
              (i === 4 ? "disabled" : "") +
              ">↓</button></div>",
          )
          .join("");
      }
      $("#paramSource").onchange = (ev) => params(ev.target.value);
      if (source === "reset") $("#when").value = "reset";
      priority();
      $("#order").onclick = (ev) => {
        const b = ev.target.closest("[data-dir]");
        if (!b) return;
        const i = +b.dataset.i,
          j = i + +b.dataset.dir;
        [order[i], order[j]] = [order[j], order[i]];
        priority();
      };
      $("#size").onchange = (ev) => {
        const n = parseInt(ev.target.value);
        if (n) {
          $("#p_width").value = $("#p_height").value = n;
          $("#when").value = "reset";
        }
      };
      for (const k of CA.structural) $("#p_" + k).oninput = () => ($("#when").value = "reset");
      $("#apply").onclick = act(() => {
        const next = { priority: order };
        for (const [, items] of groups)
          for (const [k, , choices] of items) {
            const el = $("#p_" + k);
            next[k] = choices ? el.value : el.valueAsNumber;
          }
        const when = $("#when").value;
        e().schedule(next, when);
        dialog.close();
        app.notice(when === "next" ? "已排入下一代" : "已保存，点击重置生效");
        app.draw();
      });
    }
    function toolsPanel() {
      const tools = {
        select: "选择 / 追踪",
        place: "放置生物",
        delete: "删除生物",
        inject: "注入游离物质",
        remove: "移除游离物质",
        set: "修改 E / F / M",
        clear: "清空矩形",
        fill: "矩形填充",
      };
      const v = app.toolValues;
      show(
        "手动实验工具",
        '<div class="toolgrid">' +
          Object.entries(tools)
            .map(
              ([k, t]) =>
                '<button data-tool="' +
                k +
                '" class="' +
                (app.tool === k ? "selected" : "") +
                '">' +
                t +
                "</button>",
            )
            .join("") +
          '</div><h3 class="group">写入数值</h3><div class="fields">' +
          number("toolE", "能量 E", v.e) +
          number("toolF", "疲劳 F", v.f) +
          number("toolM", "物质量 M", v.m) +
          '<label>矩形填充对象<select id="fillType">' +
          opts({ inject: "游离物质（叠加）", place: "生物（仅空白格）" }, v.fill) +
          '</select></label></div><p class="notes">选择工具后点击网格。矩形工具依次点击两个对角格。修改空格请将 E、F 设为 0。拖动可平移。</p><button id="useTool" class="primary">使用工具</button>',
      );
      let chosen = app.tool;
      body.querySelectorAll("[data-tool]").forEach(
        (b) =>
          (b.onclick = () => {
            chosen = b.dataset.tool;
            body
              .querySelectorAll("[data-tool]")
              .forEach((btn) => btn.classList.toggle("selected", btn === b));
          }),
      );
      $("#useTool").onclick = act(() => {
        app.toolValues = {
          e: CA.integer($("#toolE").valueAsNumber),
          f: CA.integer($("#toolF").valueAsNumber),
          m: CA.integer($("#toolM").valueAsNumber),
          fill: $("#fillType").value,
        };
        app.tool = chosen;
        app.corner = null;
        dialog.close();
        app.notice(t(tools[chosen]) + t(" · 点击网格操作"));
        app.draw();
      });
    }
    function files() {
      show(
        "实验存档",
        '<div class="fields"><label>实验名称<input id="expName"></label></div><p class="notes" id="expInfo"></p><div class="actions"><button id="json" class="primary">导出完整 JSON</button><button id="load">导入 JSON</button><button id="csv">导出统计 CSV</button><button id="png">导出世界 PNG</button></div><h3 class="group">初始状态</h3><p class="notes">将当前世界另立为第 0 代，保留当前随机数状态。原实验的历史可先导出。</p><button id="baseline">以当前状态开始新实验</button>',
      );
      $("#expInfo").textContent = t("实验编号 ") + e().expId;
      $("#expName").value = e().name === "局部交互实验" ? t(e().name) : e().name;
      $("#expName").oninput = (ev) => (e().name = ev.target.value);
      $("#json").onclick = () =>
        CA.download("gridverse-G" + e().g + ".json", JSON.stringify(CA.save(e())), "application/json");
      $("#csv").onclick = () =>
        CA.download("gridverse-stats-G" + e().g + ".csv", "\ufeff" + CA.csv(e()), "text/csv;charset=utf-8");
      $("#load").onclick = () => $("#import").click();
      $("#png").onclick = () => {
        const a = document.createElement("a");
        a.download = "gridverse-world-G" + e().g + ".png";
        a.href = $("#world").toDataURL();
        a.click();
      };
      $("#baseline").onclick = act(() => {
        app.replace(e().baseline());
        dialog.close();
        app.notice("当前世界已保存为新的初始状态");
      });
    }
    function logs() {
      show(
        "实验记录",
        '<div class="fields"><label>记录类型<select id="logType">' +
          opts(
            {
              checks: "物质守恒检查",
              edits: "外部干预",
              changes: "参数与优先级",
              last: "最近一代行为结算",
              fault: "异常诊断",
            },
            "checks",
          ) +
          '</select></label></div><p class="notes">显示最近 60 条，完整记录可随 JSON 存档导出。</p><pre id="logText"></pre><h3 class="group">历史轨迹</h3><div class="fields">' +
          number("traceCap", "轨迹容量（1～1,000,000）", e().trails.cap) +
          '<label>记录方式<select id="trailMode">' +
          opts(
            { rolling: "滚动保留最新轨迹", full: "完整记录，满额前暂停" },
            e().trails.full ? "full" : "rolling",
          ) +
          '</select></label><label>轨迹范围<select id="scope">' +
          opts({ all: "所有生物", selected: "选中生物" }, app.r.scope) +
          '</select></label><label>轨迹着色<select id="tint">' +
          opts({ id: "按生物 ID", time: "按演化时间", count: "按移动次数亮度" }, app.r.tint) +
          '</select></label></div><p id="trailInfo" class="notes"></p><div class="actions"><button id="showTrail">显示轨迹</button><button id="hideTrail">隐藏轨迹</button><button id="clearTrail">清空轨迹</button></div>',
      );
      const refresh = () => {
        const k = $("#logType").value,
          data = e()[k];
        $("#logText").textContent = Array.isArray(data)
          ? data
              .slice(-60)
              .map((x) =>
                k === "checks" ? "G" + x[0] + t("　预期 ") + x[1] + t("　实际 ") + x[2] : JSON.stringify(x),
              )
              .join("\n") || t("暂无记录")
          : JSON.stringify(data) || t("暂无异常");
        $("#trailInfo").textContent =
          t("已保留 ") +
          e().trails.data.length +
          " / " +
          e().trails.cap +
          t(" 条，容量覆盖 ") +
          e().trails.dropped +
          t(" 条");
      };
      refresh();
      $("#traceCap").onchange = act(() => {
        const n = CA.integer($("#traceCap").valueAsNumber, 1, 1000000),
          old = e().trails;
        if (n < old.data.length) throw Error("新容量小于已保留的轨迹数。可先导出并清空。");
        const trail = new CA.Trail(n);
        trail.full = old.full;
        trail.dropped = old.dropped;
        for (const item of old.ordered()) trail.push(item);
        e().trails = trail;
        refresh();
        app.draw();
      });
      $("#trailMode").onchange = (ev) => {
        e().trails.full = ev.target.value === "full";
        e().trails.blocked = false;
        app.draw();
      };
      $("#logType").onchange = refresh;
      $("#scope").onchange = (ev) => (app.r.scope = ev.target.value);
      $("#tint").onchange = (ev) => (app.r.tint = ev.target.value);
      $("#showTrail").onclick = () => {
        app.r.hidden = false;
        $("#layer").value = app.r.layer = "trace";
        dialog.close();
        app.draw();
      };
      $("#hideTrail").onclick = () => {
        app.r.hidden = true;
        dialog.close();
        app.draw();
      };
      $("#clearTrail").onclick = () => {
        e().trails.clear();
        refresh();
        app.draw();
      };
    }
    function open(key) {
      app.stop();
      ({ params, tools: toolsPanel, files, logs })[key]();
    }
    $("#close").onclick = () => dialog.close();
    $("#files").onclick = () => open("files");
    $("#toolBtn").onclick = () => open("tools");
    document.querySelectorAll("[data-page]").forEach(
      (b) =>
        (b.onclick = () => {
          if (b.dataset.page !== "home") open(b.dataset.page);
          else window.scrollTo({ top: 0, behavior: "smooth" });
        }),
    );
    $("#import").onchange = async (ev) => {
      try {
        const f = ev.target.files[0];
        if (!f) return;
        const eng = CA.restore(JSON.parse(await f.text()));
        app.replace(eng);
        dialog.close();
        app.notice("存档已恢复");
      } catch (err) {
        app.notice(t("导入失败 · ") + CA.ui.message(err.message));
      } finally {
        ev.target.value = "";
      }
    };
    $("#preset").innerHTML = opts(presets, e().p.preset);
    $("#generate").onclick = act(() => {
      const p = { ...(e().onReset || e().p), preset: $("#preset").value };
      app.replace(new CA.Engine(p));
      app.notice(CA.ui.language === "en" ? "Generated with seed " + p.seed : "已按种子 " + p.seed + " 生成世界");
    });
    $("#randomize").onclick = act(() => {
      const seed = crypto.getRandomValues(new Uint32Array(1))[0];
      app.replace(new CA.Engine({ ...(e().onReset || e().p), preset: "C", seed }));
      app.notice(t("随机生物群 · 新种子 ") + seed);
    });
    $("#reset").onclick = act(() => {
      app.replace(e().reset());
      app.notice("已回到第 0 代");
    });
  }
  Object.assign(CA, { presets, controls, opts });
})();
