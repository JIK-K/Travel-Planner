// 앱의 Trip ↔ Firestore 문서 변환, 그리고 두 Trip의 차이를 "필드 단위" 업데이트로 바꾸기.
//
// 문서 하나에 여행 전체를 담되, 목록은 배열이 아니라 { id: 항목 } 맵으로 저장한다.
// 그래야 "places.p1.name", "availability.m3" 처럼 바뀐 필드만 덮어써서
// 여러 명이 동시에 다른 부분을 고쳐도 서로 지우지 않는다.
// 투표는 arrayUnion/arrayRemove로 보내 같은 후보에 동시에 투표해도 안전하다.

import { normalizeTrip } from "./trip";
import type { Trip } from "./types";

export type FieldOps = {
  del: () => unknown;
  union: (...values: string[]) => unknown;
  remove: (...values: string[]) => unknown;
};

type Item = { id: string } & Record<string, unknown>;

const SCALARS = [
  "title",
  "accommodation",
  "transport",
  "driverId",
  "startDate",
  "endDate",
  "confirmedPlaceId",
] as const;

const COLLECTIONS = {
  members: { fields: ["name", "color"] },
  places: { fields: ["name", "memo", "link"], votes: "votes" },
  itinerary: { fields: ["date", "time", "title", "memo"] },
  expenses: { fields: ["title", "category", "amount", "payerId", "participantIds"] },
} as const;

type CollectionName = keyof typeof COLLECTIONS;

function withoutId(item: Item, order: number) {
  const out: Record<string, unknown> = { order };
  for (const [k, v] of Object.entries(item)) if (k !== "id") out[k] = v;
  return out;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function tripToDoc(trip: Trip): Record<string, unknown> {
  const doc: Record<string, unknown> = {
    v: 1,
    createdAt: trip.createdAt,
    updatedAt: trip.updatedAt,
    availability: trip.availability,
  };
  for (const k of SCALARS) doc[k] = trip[k];
  for (const name of Object.keys(COLLECTIONS) as CollectionName[]) {
    const items = trip[name] as unknown as Item[];
    doc[name] = Object.fromEntries(items.map((it, i) => [it.id, withoutId(it, i)]));
  }
  return doc;
}

export function docToTrip(id: string, data: Record<string, unknown>): Trip | null {
  const raw: Record<string, unknown> = { ...data, id };
  for (const name of Object.keys(COLLECTIONS) as CollectionName[]) {
    const map = data[name];
    raw[name] =
      map && typeof map === "object"
        ? Object.entries(map as Record<string, Record<string, unknown>>)
            .filter(([, v]) => v && typeof v === "object")
            .map(([itemId, v]): Item => ({ ...v, id: itemId }))
            .sort(
              (a, b) =>
                (Number(a.order) || 0) - (Number(b.order) || 0) || a.id.localeCompare(b.id)
            )
        : [];
  }
  return normalizeTrip(raw);
}

/** prev → next 로 바뀐 부분만 Firestore updateDoc 인자로 만든다. 바뀐 게 없으면 빈 객체. */
export function diffTrip(prev: Trip, next: Trip, ops: FieldOps): Record<string, unknown> {
  const out: Record<string, unknown> = {};

  for (const k of SCALARS) if (prev[k] !== next[k]) out[k] = next[k];

  for (const name of Object.keys(COLLECTIONS) as CollectionName[]) {
    const spec = COLLECTIONS[name];
    const before = prev[name] as unknown as Item[];
    const after = next[name] as unknown as Item[];
    const beforeById = new Map(before.map((it) => [it.id, it]));
    const afterIds = new Set(after.map((it) => it.id));
    const now = Date.now();

    for (const it of before) if (!afterIds.has(it.id)) out[`${name}.${it.id}`] = ops.del();

    after.forEach((it, i) => {
      const old = beforeById.get(it.id);
      if (!old) {
        out[`${name}.${it.id}`] = withoutId(it, now + i);
        return;
      }
      for (const f of spec.fields) {
        if (!same(old[f], it[f])) out[`${name}.${it.id}.${f}`] = it[f];
      }
      if ("votes" in spec) {
        const a = old.votes as string[];
        const b = it.votes as string[];
        const added = b.filter((v) => !a.includes(v));
        const removed = a.filter((v) => !b.includes(v));
        const path = `${name}.${it.id}.votes`;
        if (added.length && removed.length) out[path] = b;
        else if (added.length) out[path] = ops.union(...added);
        else if (removed.length) out[path] = ops.remove(...removed);
      }
    });
  }

  const memberIds = new Set([...Object.keys(prev.availability), ...Object.keys(next.availability)]);
  for (const id of memberIds) {
    const a = prev.availability[id];
    const b = next.availability[id];
    if (!b) {
      if (a) out[`availability.${id}`] = ops.del();
    } else if (!a || !same(a, b)) {
      out[`availability.${id}`] = b;
    }
  }

  if (Object.keys(out).length > 0) out.updatedAt = Date.now();
  return out;
}
