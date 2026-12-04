/** Seedable PRNG (mulberry32). Same seed → same sequence. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Fisher–Yates shuffle on a copy. */
export function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function randomSeed(): number {
  try {
    const buf = new Uint32Array(1)
    crypto.getRandomValues(buf)
    return buf[0]
  } catch {
    return Math.floor(Math.random() * 2 ** 32)
  }
}

/** Derives a stable sub-seed (e.g. per question) from a base seed and a string. */
export function deriveSeed(seed: number, key: string): number {
  let h = (seed ^ 0x9e3779b9) >>> 0
  for (let i = 0; i < key.length; i++) {
    h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0
  }
  return h
}

export function randomId(prefix = ''): string {
  const s = randomSeed().toString(36) + Date.now().toString(36)
  return prefix ? `${prefix}-${s}` : s
}
