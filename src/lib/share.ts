// 주소 형식
//   #trip=<여행 ID>   — Firestore에 저장된 여행 (현재 방식)
//   #t=<압축 데이터>   — 예전 "URL에 데이터 전체 저장" 방식. 열면 Firestore로 옮긴다.
import { normalizeTrip } from "./trip";
import type { Trip } from "./types";

export type Route = { kind: "trip"; id: string } | { kind: "legacy"; code: string } | { kind: "none" };

export function readRoute(): Route {
  const trip = location.hash.match(/^#trip=([A-Za-z0-9-]{12,64})$/);
  if (trip) return { kind: "trip", id: trip[1] };
  const legacy = location.hash.match(/^#t=([\w-]+)$/);
  if (legacy) return { kind: "legacy", code: legacy[1] };
  return { kind: "none" };
}

/** 방문 기록을 늘리지 않고 주소만 바꾼다 (hashchange 이벤트도 일어나지 않음) */
export function writeRoute(tripId: string) {
  const next = `#trip=${tripId}`;
  if (location.hash !== next) {
    history.replaceState(null, "", `${location.pathname}${location.search}${next}`);
  }
}

/** 예전 링크의 여행이 옮겨질 Firestore 문서 ID. 같은 링크는 항상 같은 문서로 간다. */
export function legacyDocId(oldId: string) {
  // 보안 규칙의 최소 길이(16자)를 넘도록 채운다
  return `legacy-${oldId.padStart(10, "0")}`;
}

// ---- 예전 #t= 링크 해독 ----------------------------------------------------

const MAX_CODE_LENGTH = 30_000;

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(code: string): Uint8Array<ArrayBuffer> {
  const b64 = code.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "===".slice((b64.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function transform(
  input: BlobPart,
  stream: CompressionStream | DecompressionStream
): Promise<Uint8Array> {
  const piped = new Blob([input]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(piped).arrayBuffer());
}

/** 테스트용: 예전 형식 링크 코드 만들기 */
export async function encodeLegacyTrip(trip: Trip): Promise<string> {
  return toBase64Url(await transform(JSON.stringify(trip), new CompressionStream("deflate-raw")));
}

export async function decodeLegacyTrip(code: string): Promise<Trip | null> {
  if (code.length > MAX_CODE_LENGTH) return null;
  try {
    const bytes = await transform(fromBase64Url(code), new DecompressionStream("deflate-raw"));
    return normalizeTrip(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}
