export function pick<T>(rng: () => number, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length)]!;
}

export function intBetween(rng: () => number, min: number, max: number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return Math.floor(rng() * (hi - lo + 1)) + lo;
}

export function dateBetween(rng: () => number, startIso: string, endIso: string): string {
  const start = Date.parse(startIso) || Date.parse("2024-01-01");
  const end = Date.parse(endIso) || Date.parse("2026-11-25");
  const lo = Math.min(start, end);
  const hi = Math.max(start, end);
  const d = new Date(lo + rng() * (hi - lo));
  return d.toISOString().slice(0, 10);
}
