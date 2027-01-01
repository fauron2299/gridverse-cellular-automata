"use strict";
// Optional QA dependency only. Opening index.html never loads Playwright.
const { chromium } = require("playwright");
const fs = require("node:fs/promises"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url");
const { assert, CA } = require("./support");
(async () => {
  const browser = await chromium.launch({
    channel: process.env.CA_BROWSER || undefined,
    headless: true,
  });
  const results = [],
    errors = [],
    external = [];
  const entry = pathToFileURL(path.resolve(__dirname, "../index.html")).href;
  async function openOffline(locale) {
    const ctx = await browser.newContext({
      locale,
      offline: true,
      viewport: { width: 1440, height: 960 },
      acceptDownloads: true,
    });
    ctx.on("page", (p) => p.on("pageerror", (err) => errors.push(err.message)));
    ctx.on("request", (r) => {
      if (/^https?:/.test(r.url())) external.push(r.url());
    });
    const page = await ctx.newPage();
    await page.goto(entry);
    assert.equal(await page.evaluate(() => location.protocol), "file:");
    assert.equal(await page.evaluate(() => navigator.onLine), false);
    return page;
  }
  async function checkLanguage(page, lang) {
    const step = lang === "en" ? "Step" : "单步";
    assert.equal(await page.locator("html").getAttribute("lang"), lang);
    if (lang === "en") assert.match(await page.title(), /Gridverse/);
    assert.equal((await page.locator("#step").textContent()).trim(), step);
  }
  async function runDemo(page, lang) {
    await page.selectOption("#preset", "B");
    await page.locator("#generate").click();
    assert.match(await page.locator("#experimentMeta").innerText(), /\bB\b/);
    const generation = page.locator(".metric strong").first();
    assert.equal(await generation.innerText(), "0");
    const totals = async () =>
      (await page.locator("#pairBalance").innerText()).split("·").map((item) => Number(item.trim().split(/\s+/).at(-1)));
    assert.deepEqual(await totals(), [70, 0, 0, 70]);
    for (const n of [1, 2]) {
      await page.locator("#step").click();
      assert.equal(await generation.innerText(), String(n));
      assert.deepEqual(await totals(), n === 1 ? [68, 0, 2, 70] : [68, 2, 0, 70]);
    }
    await checkLanguage(page, lang);
  }
  async function checkLayout(page, lang) {
    for (const width of [1440, 1024, 768, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve())));
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        lang + " 横向溢出 " + width,
      );
    }
  }
  try {
    const page = await openOffline("zh-CN");
    const ctx = page.context();
    await checkLanguage(page, "zh-CN");
    const click = (s) => page.locator(s).click(),
      txt = (s) => page.locator(s).innerText();
    const stat = async (index) =>
      Number((await page.locator(".metric strong").nth(index).innerText()).replaceAll(",", ""));
    const generation = () => stat(0);
    const closed = async () => assert.equal(await page.locator("dialog").evaluate((d) => d.open), false);
    async function gen(n) {
      await page.waitForFunction(
        (n) => document.querySelector(".metric strong").textContent.replaceAll(",", "") === String(n),
        n,
        { timeout: 15000 },
      );
    }
    async function download(selector) {
      const wait = page.waitForEvent("download");
      await click(selector);
      const d = await wait;
      return fs.readFile(await d.path());
    }
    async function archive() {
      await click("#files");
      const raw = await download("#json");
      await click("#close");
      return JSON.parse(raw);
    }
    async function tool(type, e = 60, f = 0, m = 5, fill = "inject") {
      await click("#toolBtn");
      await click('[data-tool="' + type + '"]');
      await page.locator("#toolE").fill(String(e));
      await page.locator("#toolF").fill(String(f));
      await page.locator("#toolM").fill(String(m));
      await page.selectOption("#fillType", fill);
      await click("#useTool");
      await closed();
    }
    async function cell(x, y, w = 16, h = 16) {
      const c = page.locator("#world");
      await c.scrollIntoViewIfNeeded();
      const b = await c.boundingBox();
      const s = Math.min((b.width - 42) / w, (b.height - 40) / h);
      await c.click({
        position: {
          x: (b.width - w * s) / 2 + (x + 0.5) * s,
          y: (b.height - h * s) / 2 + (y + 0.5) * s,
        },
      });
    }
    await gen(0);
    assert.equal(await stat(1), 100);
    assert.equal(await stat(2), 4812);
    assert.equal(await page.locator(".nine div").count(), 9);
    results.push("离线 file:// 启动、默认世界、九宫格观察器");
    const pop = ctx.waitForEvent("page");
    await click("#popInspector");
    const viewer = await pop;
    await click("#step");
    await gen(1);
    assert.equal(await viewer.locator(".coords").innerText(), await txt(".coords"));
    await viewer.close();
    results.push("独立个体观察窗口与主界面同步");
    for (const [n, g] of [
      [10, 11],
      [100, 111],
      [1000, 1111],
    ]) {
      await click('[data-step="' + n + '"]');
      await gen(g);
    }
    await page.selectOption("#speed", "60");
    await click("#play");
    await page.waitForTimeout(620);
    await click("#play");
    const paused = await generation();
    assert.ok(paused >= 1120);
    await page.waitForTimeout(180);
    assert.equal(await generation(), paused);
    await page.selectOption("#speed", "0");
    await click("#play");
    await page.waitForTimeout(200);
    await click("#play");
    assert.ok((await generation()) > paused);
    results.push("暂停、60代/s、最大速度、单步及 +10/+100/+1000");
    await click('[data-page="params"]');
    await page.selectOption("#size", "16×16");
    await page.selectOption("#p_preset", "F");
    await click("#apply");
    await closed();
    assert.equal(await stat(1), 100);
    await click("#reset");
    await gen(0);
    assert.equal(await stat(1), 0);
    await tool("place", 60, 0, 12);
    await cell(8, 8);
    assert.equal(await stat(1), 1);
    assert.equal(await stat(2), 12);
    await tool("select");
    await cell(8, 8);
    assert.match(await txt("#inspector"), /A-0001/);
    await click('[data-page="params"]');
    await page.locator("#p_jet").fill("3");
    await click("#apply");
    await click("#step");
    const one = await archive(),
      actor = one.current.find((c) => c[1] === 1);
    assert.equal(one.g, 1);
    assert.notEqual(actor[0], 136);
    assert.equal(actor[4], 9);
    assert.equal(one.traces.length, 1);
    assert.match(
      await txt(".coords"),
      new RegExp("X " + (actor[0] % 16) + "\\s+Y " + Math.floor(actor[0] / 16)),
    );
    assert.equal(one.edits[0].add, 12);
    assert.equal(one.checks.at(-1)[2], 12);
    results.push("结构参数延迟到重置、下一代应用输出量、鼠标放置与 ID 移动追踪");
    await click('[data-page="logs"]');
    await page.selectOption("#scope", "selected");
    await page.selectOption("#tint", "time");
    await click("#showTrail");
    assert.equal(await page.inputValue("#layer"), "trace");
    await click('[data-page="logs"]');
    await click("#clearTrail");
    assert.match(await txt("#trailInfo"), /已保留 0/);
    await click("#close");
    for (const layer of Object.keys({
      bio: 1,
      material: 1,
      energy: 1,
      fatigue: 1,
      action: 1,
      trace: 1,
      events: 1,
    }))
      await page.selectOption("#layer", layer);
    await click("#plus");
    assert.equal(await txt("#fit"), "140%");
    await click("#fit");
    assert.equal(await txt("#fit"), "100%");
    const canvas = page.locator("#world");
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    const cx = box.x + box.width / 2,
      cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    const beforePan = await txt("#pointer");
    await page.mouse.down();
    await page.mouse.move(cx + 80, cy, { steps: 5 });
    await page.mouse.up();
    await page.mouse.move(cx, cy);
    assert.notEqual(await txt("#pointer"), beforePan);
    await click("#fit");
    await click("#full");
    await page.waitForFunction(() => !!document.fullscreenElement, undefined, { timeout: 5000 });
    assert.ok(await page.evaluate(() => !!document.fullscreenElement));
    await click("#full");
    await page.waitForFunction(() => !document.fullscreenElement, undefined, { timeout: 5000 });
    for (const group of ["matter", "energy", "action", "conflict"])
      await page.selectOption("#chartGroup", group);
    results.push("七种图层、选中轨迹、清空、缩放、拖拽、全屏、四组曲线");
    await tool("fill", 0, 0, 4);
    await cell(1, 1);
    await cell(2, 2);
    assert.equal(await stat(2), 28);
    await tool("set", 0, 0, 11);
    await cell(1, 1);
    assert.equal(await stat(2), 35);
    await tool("remove", 0, 0, 5);
    await cell(1, 1);
    assert.equal(await stat(2), 30);
    await tool("clear");
    await cell(1, 1);
    await cell(2, 2);
    assert.equal(await stat(2), 12);
    await tool("inject", 0, 0, 8);
    await cell(1, 1);
    assert.equal(await stat(2), 20);
    await tool("delete");
    await cell(actor[0] % 16, Math.floor(actor[0] / 16));
    assert.equal(await stat(1), 0);
    assert.equal(await stat(2), 11);
    results.push("矩形填充、修改 E/F/M、部分移除、矩形清空、注入、删除生物与外部账本");
    await click("#files");
    await page
      .locator("#import")
      .setInputFiles({
        name: "restore.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(one)),
      });
    await page.waitForSelector("dialog", { state: "hidden" });
    assert.equal(await generation(), 1);
    await click("#step");
    const restored = await archive();
    const expected = CA.restore(one);
    expected.step();
    assert.deepEqual(restored.current, expected.w.pack());
    await click("#files");
    const csv = await download("#csv"),
      png = await download("#png");
    assert.ok(csv.toString("utf8").includes("moveConflicts"));
    assert.ok(csv.toString().includes("externalEnergy"));
    assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.ok(png.length > 2000);
    await click("#baseline");
    await gen(0);
    await click("#step");
    await click("#reset");
    assert.deepEqual((await archive()).current, restored.current);
    await click("#randomize");
    assert.equal(await stat(1), 100);
    for (const mode of ["A", "B", "C", "D", "E", "F"]) {
      await page.selectOption("#preset", mode);
      await click("#generate");
      await gen(0);
    }
    results.push("实际 JSON 下载与文件导入续跑、CSV 与 PNG 下载、保存初始状态、随机重生成及六预设");
    // Generating another preset keeps custom rules. This run set emission to 3.
    // Verify that setting survives, then start the documented demo on fresh defaults.
    assert.equal(await page.locator("#preset").inputValue(), "F");
    await click('[data-page="params"]');
    assert.equal(await page.inputValue("#p_jet"), "3");
    await click("#close");
    await page.reload();
    await runDemo(page, "zh-CN");
    await checkLayout(page, "zh-CN");
    await click("#language");
    await checkLanguage(page, "en");
    await page.reload();
    await checkLanguage(page, "en");
    await runDemo(page, "en");
    await checkLayout(page, "en");
    await ctx.close();

    // A fresh browser context must choose English without a saved language.
    const english = await openOffline("en-US");
    await checkLanguage(english, "en");
    await english.locator("#step").click();
    assert.equal(await english.locator(".metric strong").first().innerText(), "1");
    await english.locator("#language").click();
    await checkLanguage(english, "zh-CN");
    await english.reload();
    await checkLanguage(english, "zh-CN");
    await english.goto(entry + "#exchange");
    await english.reload();
    assert.equal(await english.locator("#preset").inputValue(), "B");
    assert.ok(await english.locator("#pairBalance").isVisible());
    await english.context().close();
    results.push("中英文离线启动、预设 B 生成与两次单步、双向切换语言、刷新保留语言偏好");
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    results.push("双语 390/768/1024/1440 宽度无横向溢出，页面异常 0，HTTP(S) 请求 0");
    console.log(
      JSON.stringify(
        {
          test: "interface",
          status: "PASS",
          date: new Date().toISOString(),
          browser: browser.version(),
          results,
        },
        null,
        2,
      ),
    );
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
