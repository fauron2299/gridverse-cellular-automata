"use strict";
(() => {
  const { t } = CA.ui;
  const names = { INIT: "初始", REST: "休息", CONSUME: "吞噬", EMIT: "输出" };
  function inspector(e, id) {
    if (!e.ids.has(id))
      return '<div class="empty">' + t("点击网格中的电子生物，查看它的状态、九宫格感知和行为结算。") + "</div>";
    const w = e.w,
      i = e.ids.get(id),
      r = e.records.get(id),
      p = e.pending || e.p,
      a = e.preview(id),
      proj = CA.project(w, a, p);
    const h = (tag, content) => "<" + tag + ">" + content + "</" + tag + ">";
    const bars = [
      ["能量 E", w.e[i], p.maxE, "#73d4b3"],
      ["疲劳 F", w.f[i], p.maxF, "#b399dc"],
      ["物质 M", w.m[i], p.capacity, "#e9bc6d"],
    ]
      .map(
        ([name, v, max, col]) =>
          '<div class="bar"><span>' +
          t(name) +
          '</span><div class="track"><i style="width:' +
          Math.min(100, (v / (max || 1)) * 100) +
          "%;background:" +
          col +
          '"></i></div><b>' +
          v +
          " / " +
          max +
          "</b></div>",
      )
      .join("");
    let cells = "";
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const j = CA.neighbor(w, i, dx, dy, p.boundary),
          center = !dx && !dy,
          label = center ? "中心" : CA.dirs.find((d) => d[0] === dx && d[1] === dy)[2];
        const type = j < 0 ? "界外" : w.id[j] ? "生物" : w.m[j] ? "物质" : "空";
        cells +=
          '<div class="' +
          (center ? "center" : type === "物质" ? "resource" : "") +
          '">' +
          h("b", t(label) + " · " + t(type)) +
          (j < 0 ? "—" : [w.e[j], w.f[j], w.m[j]].join(" / ")) +
          "</div>";
      }
    const last = r.last;
    return (
      '<div class="insbody"><div class="idline"><strong>A-' +
      String(id).padStart(4, "0") +
      '</strong><span class="pill">' +
      t(names[r.current]) +
      '</span></div><div class="coords">X ' +
      (i % w.width) +
      " &nbsp; Y " +
      Math.floor(i / w.width) +
      " &nbsp;·&nbsp; " + t("ID 追踪中") + "</div>" +
      bars +
      '<div class="parthead">' + t("九宫格感知") + '<span>E / F / M</span></div><div class="nine">' +
      cells +
      '</div><div class="parthead">' + t("下一代意图") + '<span>G ' +
      (e.g + 1) +
      '</span></div><div class="decision">' +
      t(names[a.action]) +
      " · " +
      CA.ui.reason(a.reason) +
      '</div><div class="small">' + t("预计 E ") +
      w.e[i] +
      "→" +
      proj[0] +
      "　F " +
      w.f[i] +
      "→" +
      proj[1] +
      "　M " +
      w.m[i] +
      "→" +
      proj[2] +
      "</div>" +
      '<details id="history"><summary>' + t("结算与累计记录") + '</summary><div class="small">' + t("当前 ") +
      t(names[r.current]) +
      t(" / 上一次 ") +
      t(names[r.previous]) +
      "<br>" + t("最近结算 ") +
      (last
        ? t(names[last.action]) +
          " · Q=" +
          last.q +
          " · " +
          (last.contenders > 1 ? last.contenders + t(" 个竞争者") : t("无竞争")) +
          "<br>" + t("结算后 E / F / M　") +
          last.final.join(" / ")
        : t("尚未演化")) +
      "<br>" + t("休息 ") +
      r.rest +
      t("　吞噬 ") +
      r.eat +
      t("　输出 ") +
      r.emit +
      t(" 次") + "<br>" + t("移动 ") +
      r.distance.toFixed(2) +
      t(" 格　吞入 ") +
      r.intake +
      t("　输出 ") +
      r.output +
      "</div></details></div>"
    );
  }
  Object.assign(CA, { inspector, names });
})();
