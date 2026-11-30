import { isISODate } from "./date";
import type {
  Expense,
  ExpenseCategory,
  ItineraryItem,
  Member,
  Place,
  Trip,
} from "./types";
import { MEMBER_COLORS, tripId } from "./util";

export const CATEGORIES: { id: ExpenseCategory; label: string; emoji: string }[] =
  [
    { id: "food", label: "식비", emoji: "🍚" },
    { id: "transport", label: "교통", emoji: "🚆" },
    { id: "stay", label: "숙소", emoji: "🏨" },
    { id: "fuel", label: "기름값", emoji: "⛽" },
    { id: "activity", label: "관광·체험", emoji: "🎟️" },
    { id: "etc", label: "기타", emoji: "📦" },
  ];

export function categoryMeta(id: ExpenseCategory) {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}

export function newTrip(title = "새 여행", id = tripId()): Trip {
  const now = Date.now();
  return {
    id,
    title,
    createdAt: now,
    updatedAt: now,
    members: [],
    availability: {},
    places: [],
    confirmedPlaceId: null,
    startDate: null,
    endDate: null,
    accommodation: "",
    transport: "public",
    driverId: null,
    itinerary: [],
    expenses: [],
  };
}

/** 멤버를 지우면서 날짜·투표·지출에 남은 흔적도 정리한다. */
export function removeMember(trip: Trip, memberId: string): Trip {
  const availability = { ...trip.availability };
  delete availability[memberId];
  return {
    ...trip,
    members: trip.members.filter((m) => m.id !== memberId),
    availability,
    places: trip.places.map((p) => ({
      ...p,
      votes: p.votes.filter((v) => v !== memberId),
    })),
    driverId: trip.driverId === memberId ? null : trip.driverId,
    expenses: trip.expenses
      .filter((e) => e.payerId !== memberId)
      .map((e) => ({
        ...e,
        participantIds: e.participantIds.filter((id) => id !== memberId),
      }))
      .filter((e) => e.participantIds.length > 0),
  };
}

// ---------------------------------------------------------------------------
// 저장소·공유 링크에서 읽은 값 검증. 공유 링크는 외부 입력이므로 전부 확인한다.
// ---------------------------------------------------------------------------

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj =>
  typeof x === "object" && x !== null && !Array.isArray(x);
const str = (x: unknown, max = 300) =>
  typeof x === "string" ? x.slice(0, max) : "";
const list = (x: unknown, max: number): Obj[] =>
  Array.isArray(x) ? x.filter(isObj).slice(0, max) : [];
const idList = (x: unknown): string[] =>
  Array.isArray(x) ? x.filter((v): v is string => typeof v === "string") : [];
const hasId = (o: Obj): o is Obj & { id: string } =>
  typeof o.id === "string" && o.id.length > 0 && o.id.length <= 40;

function safeLink(x: unknown): string {
  const s = str(x, 1000).trim();
  return /^https?:\/\//i.test(s) ? s : "";
}

const CATEGORY_IDS = new Set(CATEGORIES.map((c) => c.id));

export function normalizeTrip(raw: unknown): Trip | null {
  if (!isObj(raw) || !hasId(raw)) return null;

  const members: Member[] = list(raw.members, 50)
    .filter(hasId)
    .map((m, i) => ({
      id: m.id,
      name: str(m.name, 30),
      color:
        typeof m.color === "string" && /^#[0-9a-f]{6}$/i.test(m.color)
          ? m.color
          : MEMBER_COLORS[i % MEMBER_COLORS.length],
    }));
  const memberIds = new Set(members.map((m) => m.id));
  const onlyMembers = (ids: string[]) => [...new Set(ids)].filter((id) => memberIds.has(id));

  const availability: Record<string, string[]> = {};
  if (isObj(raw.availability)) {
    // 멤버 순서대로 담아서 어느 기기에서 읽어도 같은 모양이 되게
    for (const { id } of members) {
      const dates = raw.availability[id];
      if (dates === undefined) continue;
      availability[id] = [...new Set(idList(dates).filter(isISODate))]
        .sort()
        .slice(0, 1000);
    }
  }

  const places: Place[] = list(raw.places, 200)
    .filter(hasId)
    .map((p) => ({
      id: p.id,
      name: str(p.name, 60),
      memo: str(p.memo),
      link: safeLink(p.link),
      votes: onlyMembers(idList(p.votes)),
    }));

  const itinerary: ItineraryItem[] = list(raw.itinerary, 1000)
    .filter(hasId)
    .filter((it) => isISODate(it.date))
    .map((it) => ({
      id: it.id,
      date: it.date as string,
      time:
        typeof it.time === "string" && /^\d{2}:\d{2}$/.test(it.time) ? it.time : "",
      title: str(it.title, 80),
      memo: str(it.memo),
    }));

  const expenses: Expense[] = list(raw.expenses, 2000)
    .filter(hasId)
    .map((e) => ({
      id: e.id,
      title: str(e.title, 60),
      category: CATEGORY_IDS.has(e.category as ExpenseCategory)
        ? (e.category as ExpenseCategory)
        : "etc",
      amount:
        typeof e.amount === "number" && Number.isFinite(e.amount) && e.amount > 0
          ? Math.min(Math.round(e.amount), 1e12)
          : 0,
      payerId: typeof e.payerId === "string" ? e.payerId : "",
      participantIds: onlyMembers(idList(e.participantIds)),
    }))
    .filter(
      (e) => e.amount > 0 && memberIds.has(e.payerId) && e.participantIds.length > 0
    );

  let startDate = isISODate(raw.startDate) ? raw.startDate : null;
  let endDate = isISODate(raw.endDate) ? raw.endDate : null;
  if (!startDate || !endDate || endDate < startDate) {
    startDate = null;
    endDate = null;
  }

  const now = Date.now();
  return {
    id: raw.id,
    title: str(raw.title, 40) || "여행",
    createdAt: typeof raw.createdAt === "number" ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : now,
    members,
    availability,
    places,
    confirmedPlaceId: places.some((p) => p.id === raw.confirmedPlaceId)
      ? (raw.confirmedPlaceId as string)
      : null,
    startDate,
    endDate,
    accommodation: str(raw.accommodation, 200),
    transport: raw.transport === "car" ? "car" : "public",
    driverId:
      typeof raw.driverId === "string" && memberIds.has(raw.driverId)
        ? raw.driverId
        : null,
    itinerary,
    expenses,
  };
}
