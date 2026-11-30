import {
  arrayRemove,
  arrayUnion,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  type DocumentData,
  type UpdateData,
} from "firebase/firestore";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { TRIPS, db } from "../lib/firebase";
import { decodeLegacyTrip, legacyDocId, readRoute, writeRoute } from "../lib/share";
import {
  LEGACY_CACHE_KEY,
  StoreContext,
  loadLocal,
  saveLocal,
  touchRecent,
  type Local,
  type Store,
  type SyncState,
} from "../lib/store";
import { newTrip, normalizeTrip } from "../lib/trip";
import { diffTrip, docToTrip, tripToDoc, type FieldOps } from "../lib/tripDoc";
import type { Trip } from "../lib/types";
import { toast } from "../lib/util";
import { Button } from "./ui";

const ops: FieldOps = {
  del: () => deleteField(),
  union: (...v) => arrayUnion(...v),
  remove: (...v) => arrayRemove(...v),
};

const tripDoc = (id: string) => doc(db, TRIPS, id);

/** 수정을 모았다가 한 번에 보내는 간격 (드래그·타이핑 중 쓰기 횟수 줄이기) */
const FLUSH_DELAY = 400;

type Status =
  | { kind: "loading" }
  | { kind: "ready" }
  | { kind: "missing" }
  | { kind: "error"; message: string };

function describeError(err: unknown): string {
  const code = (err as { code?: string })?.code;
  if (code === "permission-denied") {
    return "Firestore 보안 규칙이 아직 적용되지 않았어요. 프로젝트의 firestore.rules를 Firebase 콘솔에 붙여 넣어 게시해 주세요.";
  }
  if (code === "unavailable") return "서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.";
  return (err as Error)?.message ?? "알 수 없는 오류";
}

function onWriteError(err: unknown) {
  toast(`저장하지 못했어요 · ${describeError(err)}`);
}

/** 새 여행 문서 만들기. 로컬 캐시에 바로 반영되므로 기다리지 않는다. */
function createRemote(trip: Trip): string {
  setDoc(tripDoc(trip.id), tripToDoc(trip)).catch(onWriteError);
  return trip.id;
}

/** 없을 때만 만든다 (예전 링크·캐시를 옮길 때, 이미 옮겨져 수정된 걸 덮어쓰지 않도록) */
async function createIfMissing(trip: Trip): Promise<void> {
  const snap = await getDoc(tripDoc(trip.id));
  if (!snap.exists()) await setDoc(tripDoc(trip.id), tripToDoc(trip));
}

/** 예전 #t= 링크를 Firestore 문서로 옮기고 그 ID를 돌려준다 */
async function importLegacyLink(code: string): Promise<string | null> {
  const old = await decodeLegacyTrip(code);
  if (!old) {
    toast("링크를 읽을 수 없어요. 주소가 잘리지 않았는지 확인해 주세요.");
    return null;
  }
  const trip = { ...old, id: legacyDocId(old.id) };
  try {
    await createIfMissing(trip);
  } catch (err) {
    onWriteError(err);
  }
  return trip.id;
}

/** 예전 버전에서 이 기기에만 저장돼 있던 여행들을 Firestore로 옮긴다 */
async function migrateLegacyCache(): Promise<Trip[]> {
  let raw: unknown;
  try {
    raw = JSON.parse(localStorage.getItem(LEGACY_CACHE_KEY) ?? "null");
  } catch {
    return [];
  }
  const values = Object.values((raw as { recents?: Record<string, unknown> })?.recents ?? {});
  const trips = values
    .map(normalizeTrip)
    .filter((t): t is Trip => !!t)
    .map((t) => ({ ...t, id: legacyDocId(t.id) }));
  if (trips.length === 0) {
    localStorage.removeItem(LEGACY_CACHE_KEY);
    return [];
  }
  try {
    await Promise.all(trips.map(createIfMissing));
    localStorage.removeItem(LEGACY_CACHE_KEY); // 전부 옮겨졌을 때만 지운다
  } catch (err) {
    onWriteError(err);
  }
  return trips;
}

export function StoreProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const [local, setLocal] = useState<Local>(loadLocal);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [openedFromLink, setOpenedFromLink] = useState(false);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "loading" });
  const [sync, setSync] = useState<SyncState>("saved");
  const [online, setOnline] = useState(() => navigator.onLine);

  /** 화면에 보이는 최신 상태 (아직 안 보낸 수정 포함) */
  const current = useRef<Trip | null>(null);
  /** 서버와 맞춰진 기준 상태. 보낼 때는 current와의 차이만 보낸다. */
  const synced = useRef<Trip | null>(null);
  const dirty = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => saveLocal(local), [local]);

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    const next = current.current;
    const base = synced.current;
    if (!dirty.current || !next || !base) return;
    dirty.current = false;
    synced.current = next;
    const updates = diffTrip(base, next, ops);
    if (Object.keys(updates).length === 0) return;
    updateDoc(tripDoc(next.id), updates as UpdateData<DocumentData>).catch(onWriteError);
  }, []);

  // 창을 닫거나 다른 앱으로 갈 때 모아 둔 수정을 바로 보낸다
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
    };
  }, [flush]);

  // 주소 → 열 여행 정하기. 처음 열 때와 다른 링크를 주소창에 붙여 넣었을 때.
  useEffect(() => {
    let cancelled = false;
    const resolve = async () => {
      const saved = loadLocal();
      const route = readRoute();
      let id: string | null = null;
      let fromLink = false;

      if (route.kind === "trip") {
        id = route.id;
        fromLink = !saved.recents.some((r) => r.id === id);
      } else if (route.kind === "legacy") {
        id = await importLegacyLink(route.code);
        fromLink = !!id && !saved.recents.some((r) => r.id === id);
      }

      if (localStorage.getItem(LEGACY_CACHE_KEY)) {
        const migrated = await migrateLegacyCache();
        if (migrated.length && !cancelled) {
          setLocal((l) => ({ ...l, recents: migrated.reduce(touchRecent, l.recents) }));
          id ??= migrated.sort((a, b) => b.updatedAt - a.updatedAt)[0].id;
        }
      }

      id ??= saved.recents[0]?.id ?? createRemote(newTrip("첫 여행"));
      if (cancelled) return;
      writeRoute(id);
      setOpenedFromLink(fromLink);
      setActiveId(id);
    };
    resolve();
    window.addEventListener("hashchange", resolve);
    return () => {
      cancelled = true;
      window.removeEventListener("hashchange", resolve);
    };
  }, []);

  // 여행 문서 실시간 구독
  useEffect(() => {
    if (!activeId) return;
    setStatus({ kind: "loading" });
    setTrip(null);
    current.current = null;
    synced.current = null;
    dirty.current = false;

    const unsubscribe = onSnapshot(
      tripDoc(activeId),
      { includeMetadataChanges: true },
      (snap) => {
        // 아직 안 보낸 내 수정이 있으면 먼저 보낸다. 그 결과가 반영된 스냅샷이 곧 다시 온다.
        if (dirty.current) {
          flush();
          return;
        }
        if (!snap.exists()) {
          if (!snap.metadata.fromCache) setStatus({ kind: "missing" });
          return;
        }
        const t = docToTrip(snap.id, snap.data());
        if (!t) {
          setStatus({ kind: "error", message: "여행 데이터를 읽을 수 없어요." });
          return;
        }
        current.current = t;
        synced.current = t;
        setTrip(t);
        setStatus({ kind: "ready" });
        setSync(snap.metadata.hasPendingWrites ? "saving" : "saved");
        setLocal((l) => ({ ...l, recents: touchRecent(l.recents, t) }));
      },
      (err) => setStatus({ kind: "error", message: describeError(err) })
    );

    return () => {
      flush();
      unsubscribe();
    };
  }, [activeId, flush]);

  const navigate = useCallback(
    (id: string) => {
      flush();
      writeRoute(id);
      setOpenedFromLink(false);
      setActiveId(id);
    },
    [flush]
  );

  const createTrip = useCallback(
    (title?: string) => {
      const t = newTrip(title);
      createRemote(t);
      setLocal((l) => ({ ...l, recents: touchRecent(l.recents, t) }));
      navigate(t.id);
    },
    [navigate]
  );

  const store = useMemo<Store | null>(() => {
    if (!trip || status.kind !== "ready") return null;
    return {
      trip,
      recents: local.recents.some((r) => r.id === trip.id)
        ? local.recents
        : touchRecent(local.recents, trip),
      me: trip.members.find((m) => m.id === local.me[trip.id]) ?? null,
      sync: online ? sync : "offline",
      openedFromLink,
      updateTrip: (fn) => {
        const cur = current.current;
        if (!cur) return;
        const next = { ...fn(cur), updatedAt: Date.now() };
        current.current = next;
        dirty.current = true;
        setTrip(next);
        setSync("saving");
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(flush, FLUSH_DELAY);
      },
      createTrip,
      selectTrip: navigate,
      forgetTrip: (id) => {
        const rest = local.recents.filter((r) => r.id !== id);
        setLocal((l) => {
          const me = { ...l.me };
          delete me[id];
          return { recents: l.recents.filter((r) => r.id !== id), me };
        });
        if (id === trip.id) {
          if (rest[0]) navigate(rest[0].id);
          else createTrip();
        }
      },
      setMe: (memberId) =>
        setLocal((l) => {
          const me = { ...l.me };
          if (memberId) me[trip.id] = memberId;
          else delete me[trip.id];
          return { ...l, me };
        }),
      shareUrl: () => `${location.origin}${location.pathname}#trip=${trip.id}`,
    };
  }, [trip, status, local, sync, online, openedFromLink, flush, navigate, createTrip]);

  if (status.kind === "missing") {
    return (
      <StatusScreen
        title="여행을 찾을 수 없어요"
        message="링크가 잘렸거나 잘못된 주소예요. 보낸 사람에게 링크를 다시 받아 주세요."
        action={<Button variant="primary" onClick={() => createTrip("새 여행")}>새 여행 만들기</Button>}
      />
    );
  }
  if (status.kind === "error") {
    return (
      <StatusScreen
        title="여행을 불러오지 못했어요"
        message={status.message}
        action={<Button onClick={() => location.reload()}>다시 시도</Button>}
      />
    );
  }
  if (!store) return <>{fallback}</>;
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

function StatusScreen({ title, message, action }: { title: string; message: string; action: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center px-[24px]">
      <div className="max-w-[380px] text-center">
        <span className="inline-flex items-center justify-center w-[44px] h-[44px] mb-[16px] rounded-[14px] bg-accent text-accent-ink text-[20px] font-black">
          N
        </span>
        <h1 className="text-[20px] font-bold">{title}</h1>
        <p className="mt-[6px] mb-[20px] text-[14px] text-muted leading-[1.6]">{message}</p>
        {action}
      </div>
    </div>
  );
}
