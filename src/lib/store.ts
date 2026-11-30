import { createContext, useContext } from "react";
import type { Member, Trip } from "./types";

// 여행 데이터의 원본은 Firestore의 trips/{id} 문서다.
// localStorage에는 "이 기기에서 연 여행 목록"과 "이 기기에서 나는 누구인지"만 둔다.
const LOCAL_KEY = "travel-planner:local:v4";
/** 예전(URL 저장 방식) 캐시. 남아 있으면 한 번 Firestore로 옮긴다. */
export const LEGACY_CACHE_KEY = "travel-planner:cache:v3";
const MAX_RECENTS = 30;

export type RecentTrip = { id: string; title: string; updatedAt: number };

export type SyncState = "saved" | "saving" | "offline";

export type Store = {
  trip: Trip;
  recents: RecentTrip[];
  /** 이 기기 사용자 (현재 여행 기준) */
  me: Member | null;
  sync: SyncState;
  /** 이번에 남이 보낸 링크로 처음 열린 여행인지 */
  openedFromLink: boolean;
  updateTrip: (fn: (trip: Trip) => Trip) => void;
  createTrip: (title?: string) => void;
  selectTrip: (id: string) => void;
  /** 이 기기의 목록에서만 지운다 (링크를 아는 사람은 계속 열 수 있다) */
  forgetTrip: (id: string) => void;
  setMe: (memberId: string | null) => void;
  shareUrl: () => string;
};

export const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside StoreProvider");
  return store;
}

export type Local = { recents: RecentTrip[]; me: Record<string, string> };

export function loadLocal(): Local {
  try {
    const parsed = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "null");
    if (parsed && typeof parsed === "object") {
      const recents = Array.isArray(parsed.recents)
        ? parsed.recents.filter(
            (r: RecentTrip) =>
              r && typeof r.id === "string" && typeof r.title === "string" && typeof r.updatedAt === "number"
          )
        : [];
      const me: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed.me ?? {})) if (typeof v === "string") me[k] = v;
      return { recents, me };
    }
  } catch {
    // 손상된 값은 무시
  }
  return { recents: [], me: {} };
}

export function saveLocal(local: Local) {
  try {
    localStorage.setItem(
      LOCAL_KEY,
      JSON.stringify({ ...local, recents: local.recents.slice(0, MAX_RECENTS) })
    );
  } catch {
    // 저장 공간 부족 등은 무시
  }
}

/** 목록 맨 앞에 넣거나 갱신 */
export function touchRecent(recents: RecentTrip[], trip: Trip): RecentTrip[] {
  const entry = { id: trip.id, title: trip.title, updatedAt: trip.updatedAt };
  const prev = recents.find((r) => r.id === trip.id);
  if (prev && prev.title === entry.title && prev.updatedAt === entry.updatedAt) return recents;
  return [entry, ...recents.filter((r) => r.id !== trip.id)].sort(
    (a, b) => b.updatedAt - a.updatedAt
  );
}
