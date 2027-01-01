"use strict";
(() => {
  function project(w, a, p, action = a.action, q = a.q) {
    const i = a.i;
    if (action === "REST")
      return [Math.min(p.maxE, w.e[i] + p.recover), Math.max(0, w.f[i] - p.relief), w.m[i]];
    const eat = action === "CONSUME";
    return [
      w.e[i] - (eat ? p.biteCost : p.jetCost),
      Math.min(p.maxF, w.f[i] + (eat ? p.biteFatigue : p.jetFatigue)),
      w.m[i] + (eat ? q : -q),
    ];
  }
  function resolve(w, next, intents, p, nonce) {
    next.copy(w);
    const groups = new Map(),
      results = [];
    for (const a of intents) {
      if (a.action === "REST") results.push({ ...a, planned: a.action, contenders: 1 });
      else {
        if (!groups.has(a.target)) groups.set(a.target, []);
        groups.get(a.target).push(a);
      }
    }
    let moveConflicts = 0,
      eatConflicts = 0;
    for (const group of groups.values()) {
      const eat = group[0].action === "CONSUME",
        target = group[0].target;
      if (group.length > 1) {
        if (eat) eatConflicts++;
        else moveConflicts++;
        group.sort(
          (a, b) => CA.rank(nonce, b.id, target, 3) - CA.rank(nonce, a.id, target, 3) || a.id - b.id,
        );
      }
      let available = eat ? w.m[target] : p.jet;
      for (const a of group) {
        const q = Math.min(available, a.q);
        available -= q;
        results.push({
          ...a,
          planned: a.action,
          action: q ? a.action : "REST",
          q,
          contenders: group.length,
          reason: q ? a.reason : a.reason + "；竞争未获分配，回退休息",
        });
      }
      if (eat) next.m[target] = available;
    }
    for (const a of results) {
      const vector = project(w, a, p);
      if (a.action === "EMIT") {
        next.set(a.i, [0, 0, 0, a.q]);
        next.set(a.target, [a.id, ...vector]);
      } else next.set(a.i, [a.id, ...vector]);
    }
    return { results, moveConflicts, eatConflicts };
  }
  Object.assign(CA, { project, resolve });
})();
