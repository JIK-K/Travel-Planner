import { addDays } from "./date";
import type { Member } from "./types";

/** 날짜 → 그날 가능한 멤버 id 목록 (멤버 순서 유지) */
export function availabilityByDate(
  members: Member[],
  availability: Record<string, string[]>
): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const m of members) {
    for (const d of availability[m.id] ?? []) {
      const list = map.get(d);
      if (list) list.push(m.id);
      else map.set(d, [m.id]);
    }
  }
  return map;
}

export type DateWindow = {
  start: string;
  end: string;
  /** 기간 전체가 가능한 멤버 id */
  available: string[];
  score: number;
};

/**
 * nights박 일정으로 가장 많은 인원이 "전 기간" 가능한 날짜를 찾는다.
 * 동점이면 부분적으로 가능한 인원-일수가 많은 쪽, 그다음 빠른 날짜.
 * 서로 겹치지 않는 후보만 limit개 돌려준다.
 */
export function findBestWindows(
  members: Member[],
  availability: Record<string, string[]>,
  nights: number,
  from: string,
  limit = 4
): DateWindow[] {
  const sets = members.map((m) => ({
    id: m.id,
    days: new Set(availability[m.id] ?? []),
  }));

  const starts = new Set<string>();
  for (const s of sets) for (const d of s.days) if (d >= from) starts.add(d);

  const candidates: DateWindow[] = [];
  for (const start of starts) {
    const range = Array.from({ length: nights + 1 }, (_, i) =>
      addDays(start, i)
    );
    const available = sets
      .filter((s) => range.every((d) => s.days.has(d)))
      .map((s) => s.id);
    if (available.length === 0) continue;

    const partial = range.reduce(
      (sum, d) => sum + sets.filter((s) => s.days.has(d)).length,
      0
    );
    candidates.push({
      start,
      end: range[range.length - 1],
      available,
      score: available.length * 1000 + partial,
    });
  }

  candidates.sort(
    (a, b) => b.score - a.score || a.start.localeCompare(b.start)
  );

  const picked: DateWindow[] = [];
  for (const c of candidates) {
    if (picked.length >= limit) break;
    const overlaps = picked.some((p) => !(c.end < p.start || c.start > p.end));
    if (!overlaps) picked.push(c);
  }
  return picked;
}
