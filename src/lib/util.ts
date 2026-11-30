export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

/** 공유 링크 길이를 줄이기 위한 짧은 id */
export function uid(): string {
  const a = new Uint32Array(2);
  crypto.getRandomValues(a);
  return a[0].toString(36) + a[1].toString(36).slice(0, 3);
}

/** 여행 문서 ID. 링크를 아는 사람만 열 수 있도록 추측 불가능하게 길게 (약 119비트). */
export function tripId(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export function won(n: number): string {
  return `${n.toLocaleString("ko-KR")}원`;
}

/** 입력 문자열에서 숫자만 뽑아 원 단위 정수로 */
export function parseAmount(text: string): number {
  const digits = text.replace(/\D/g, "").slice(0, 12);
  return digits ? Number(digits) : 0;
}

export function formatAmountInput(text: string): string {
  const n = parseAmount(text);
  return n ? n.toLocaleString("ko-KR") : "";
}

export const MEMBER_COLORS = [
  "#ef5350",
  "#ff8a3d",
  "#e0a100",
  "#2fb36b",
  "#0f9d8a",
  "#1e88e5",
  "#5c6bc0",
  "#8e5cd9",
  "#e05297",
  "#78838f",
];

export function nextColor(used: string[]): string {
  return (
    MEMBER_COLORS.find((c) => !used.includes(c)) ??
    MEMBER_COLORS[used.length % MEMBER_COLORS.length]
  );
}

/** 색을 투명도 섞어서 쓰기 (라이트/다크 공통) */
export function tint(color: string, percent: number): string {
  return `color-mix(in srgb, ${color} ${percent}%, transparent)`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const el = document.createElement("textarea");
    el.value = text;
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    el.remove();
    return ok;
  }
}

type ToastListener = (message: string) => void;
const toastListeners = new Set<ToastListener>();

export function toast(message: string) {
  toastListeners.forEach((l) => l(message));
}

export function subscribeToast(listener: ToastListener) {
  toastListeners.add(listener);
  return () => {
    toastListeners.delete(listener);
  };
}
