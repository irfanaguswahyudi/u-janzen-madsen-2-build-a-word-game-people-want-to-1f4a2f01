// CHAINFALL — rng.js
// One job: deterministic randomness. A small string hash turns a seed into a
// 32-bit state, and mulberry32 turns that state into the rolls the game uses
// (letters, twists, columns, bias picks). Game logic never calls Math.random().

export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seedText) {
  let state = hashSeed(String(seedText));
  const rng = {
    next() {
      state = (state + 0x6d2b79f5) | 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + rng.next() * (max - min);
    },
    int(min, max) {
      // Inclusive min, exclusive max.
      return min + Math.floor(rng.next() * (max - min));
    },
    pick(list) {
      return list[rng.int(0, list.length)];
    },
    chance(p) {
      return rng.next() < p;
    },
    // Weighted pick from an object {key: weight}; returns the key.
    weighted(weights) {
      let total = 0;
      for (const key of Object.keys(weights)) total += weights[key];
      let roll = rng.next() * total;
      for (const key of Object.keys(weights)) {
        roll -= weights[key];
        if (roll <= 0) return key;
      }
      return Object.keys(weights)[Object.keys(weights).length - 1];
    },
  };
  return rng;
}
