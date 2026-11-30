// 여행 데이터를 압축해 URL 해시(#share=...)에 담는다. 서버 없이 링크로 주고받기 위함.
import { normalizeTrip } from "./trip";
import type { Trip } from "./types";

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

export async function encodeTrip(trip: Trip): Promise<string> {
  const bytes = await transform(
    JSON.stringify(trip),
    new CompressionStream("deflate-raw")
  );
  return toBase64Url(bytes);
}

export async function decodeTrip(code: string): Promise<Trip | null> {
  if (code.length > MAX_CODE_LENGTH) return null;
  try {
    const bytes = await transform(
      fromBase64Url(code),
      new DecompressionStream("deflate-raw")
    );
    return normalizeTrip(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}

/** 현재 주소의 #t=... 에서 여행 코드를 읽는다 */
export function readHashCode(): string | null {
  const m = location.hash.match(/^#t=([\w-]+)$/);
  return m ? m[1] : null;
}

/** 방문 기록을 늘리지 않고 주소의 여행 코드만 바꾼다 */
export function writeHashCode(code: string) {
  const next = `#t=${code}`;
  if (location.hash !== next) {
    history.replaceState(null, "", `${location.pathname}${location.search}${next}`);
  }
}
