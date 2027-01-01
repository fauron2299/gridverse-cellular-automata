"use strict";
globalThis.CA = {};
(() => {
  function mix(n) {
    n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
    n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
    return (n ^ (n >>> 16)) >>> 0;
  }
  class Random {
    constructor(seed) {
      this.state = seed >>> 0;
    }
    next() {
      this.state = (this.state + 0x9e3779b9) >>> 0;
      return mix(this.state);
    }
    int(n) {
      return Math.floor((this.next() / 4294967296) * n);
    }
  }
  function rank(nonce, id, cell, channel) {
    return mix(nonce ^ mix(id) ^ mix(cell + 1) ^ channel);
  }
  Object.assign(CA, { Random, rank });
})();
