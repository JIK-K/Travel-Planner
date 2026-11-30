import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { decodeTrip, encodeTrip, readHashCode, writeHashCode } from "../lib/share";
import { StoreContext, loadCache, saveCache, type Cache, type Store } from "../lib/store";
import { mergeTrips, newTrip } from "../lib/trip";
import type { Trip } from "../lib/types";
import { toast } from "../lib/util";

type State = Cache & { trip: Trip; openedFromLink: boolean };

/** 주소의 #t=... 를 읽어 열 여행을 정한다. 이 기기에 같은 여행이 있으면 합친다. */
async function resolveTrip(cache: Cache): Promise<{ trip: Trip; fromLink: boolean }> {
  const code = readHashCode();
  if (code) {
    const incoming = await decodeTrip(code);
    if (incoming) {
      const local = cache.recents[incoming.id];
      if (!local) return { trip: incoming, fromLink: true };
      const merged = mergeTrips(local, incoming);
      if (JSON.stringify(merged) !== JSON.stringify(local) && local.updatedAt !== incoming.updatedAt) {
        toast("링크의 내용을 이 기기의 여행과 합쳤어요");
      }
      return { trip: merged, fromLink: true };
    }
    toast("링크를 읽을 수 없어요. 주소가 잘리지 않았는지 확인해 주세요.");
  }
  const recent =
    (cache.lastId && cache.recents[cache.lastId]) ||
    Object.values(cache.recents).sort((a, b) => b.updatedAt - a.updatedAt)[0];
  return { trip: recent ?? newTrip("첫 여행"), fromLink: false };
}

export function StoreProvider({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback: ReactNode;
}) {
  const [state, setState] = useState<State | null>(null);
  const [urlLength, setUrlLength] = useState(0);
  const tripRef = useRef<Trip | null>(null);
  const writeSeq = useRef(0);

  // 처음 열 때, 그리고 사용자가 다른 여행 링크를 주소창에 붙여 넣었을 때
  useEffect(() => {
    let cancelled = false;
    const boot = async () => {
      const cache = loadCache();
      const { trip, fromLink } = await resolveTrip(cache);
      if (cancelled) return;
      setState({
        ...cache,
        recents: { ...cache.recents, [trip.id]: trip },
        lastId: trip.id,
        trip,
        openedFromLink: fromLink,
      });
    };
    boot();
    window.addEventListener("hashchange", boot);
    return () => {
      cancelled = true;
      window.removeEventListener("hashchange", boot);
    };
  }, []);

  // 캐시는 바로 저장
  useEffect(() => {
    if (state) saveCache({ recents: state.recents, me: state.me, lastId: state.lastId });
  }, [state]);

  // 주소는 입력이 잠잠해지면 갱신 (압축 비용 줄이기)
  const writeUrl = useCallback(async (trip: Trip) => {
    const seq = ++writeSeq.current;
    const code = await encodeTrip(trip);
    if (seq !== writeSeq.current) return; // 더 최신 쓰기가 있으면 버림
    writeHashCode(code);
    setUrlLength(location.href.length);
  }, []);

  const trip = state?.trip ?? null;
  useEffect(() => {
    tripRef.current = trip;
    if (!trip) return;
    const timer = setTimeout(() => writeUrl(trip), 250);
    return () => clearTimeout(timer);
  }, [trip, writeUrl]);

  const store = useMemo<Store | null>(() => {
    if (!state) return null;
    const { trip } = state;
    const setTrip = (fn: (s: State) => Trip) =>
      setState((s) => {
        if (!s) return s;
        const next = fn(s);
        return { ...s, trip: next, recents: { ...s.recents, [next.id]: next }, lastId: next.id };
      });

    return {
      trip,
      recents: Object.values(state.recents).sort((a, b) => b.updatedAt - a.updatedAt),
      me: trip.members.find((m) => m.id === state.me[trip.id]) ?? null,
      urlLength,
      openedFromLink: state.openedFromLink,
      updateTrip: (fn) => setTrip((s) => ({ ...fn(s.trip), updatedAt: Date.now() })),
      createTrip: (title) => setTrip(() => newTrip(title)),
      selectTrip: (id) => setTrip((s) => s.recents[id] ?? s.trip),
      forgetTrip: (id) =>
        setState((s) => {
          if (!s) return s;
          const recents = { ...s.recents };
          delete recents[id];
          const me = { ...s.me };
          delete me[id];
          const next =
            s.trip.id !== id
              ? s.trip
              : (Object.values(recents).sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? newTrip());
          return { ...s, me, trip: next, recents: { ...recents, [next.id]: next }, lastId: next.id };
        }),
      setMe: (memberId) =>
        setState((s) => {
          if (!s) return s;
          const me = { ...s.me };
          if (memberId) me[s.trip.id] = memberId;
          else delete me[s.trip.id];
          return { ...s, me };
        }),
      flushUrl: async () => {
        if (tripRef.current) await writeUrl(tripRef.current);
        return location.href;
      },
    };
  }, [state, urlLength, writeUrl]);

  if (!store) return <>{fallback}</>;
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}
