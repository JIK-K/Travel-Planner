import { createContext, useContext } from "react";
import { normalizeTrip } from "./trip";
import type { Member, Trip } from "./types";

// 여행 데이터의 원본은 주소(URL)다. localStorage는 "최근 연 여행"과
// "이 기기에서 나는 누구인지"를 기억하는 캐시일 뿐이다.
const CACHE_KEY = "travel-planner:cache:v3";
const MAX_RECENTS = 30;

export type Store = {
  trip: Trip;
  /** 이 기기에서 열었던 여행들 (최근 수정 순, 현재 여행 포함) */
  recents: Trip[];
  /** 이 기기 사용자 (현재 여행 기준) */
  me: Member | null;
  /** 현재 주소에 담긴 여행 코드 길이 */
  urlLength: number;
  /** 이번에 링크(#t=...)로 열린 여행인지 */
  openedFromLink: boolean;
  updateTrip: (fn: (trip: Trip) => Trip) => void;
  createTrip: (title?: string) => void;
  selectTrip: (id: string) => void;
  /** 이 기기의 최근 목록에서만 지운다 (이미 보낸 링크는 그대로 열린다) */
  forgetTrip: (id: string) => void;
  setMe: (memberId: string | null) => void;
  /** 주소를 최신 상태로 맞추고 전체 URL을 돌려준다 */
  flushUrl: () => Promise<string>;
};

export const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside StoreProvider");
  return store;
}

export type Cache = {
  recents: Record<string, Trip>;
  me: Record<string, string>;
  lastId: string | null;
};

export function loadCache(): Cache {
  try {
    const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
    if (parsed && typeof parsed === "object") {
      const recents: Record<string, Trip> = {};
      for (const raw of Object.values(parsed.recents ?? {})) {
        const t = normalizeTrip(raw);
        if (t) recents[t.id] = t;
      }
      const me: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed.me ?? {})) if (typeof v === "string") me[k] = v;
      return { recents, me, lastId: typeof parsed.lastId === "string" ? parsed.lastId : null };
    }
  } catch {
    // 손상된 캐시는 무시
  }
  return { recents: {}, me: {}, lastId: null };
}

export function saveCache(cache: Cache) {
  const recents = Object.values(cache.recents)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_RECENTS);
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ ...cache, recents: Object.fromEntries(recents.map((t) => [t.id, t])) })
    );
  } catch {
    // 저장 공간 부족 등은 무시 — 원본은 URL에 있다
  }
}
