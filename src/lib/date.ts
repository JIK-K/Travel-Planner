// 날짜는 모두 로컬 기준 "YYYY-MM-DD" 문자열로 다룬다 (문자열 비교 = 날짜 비교).

export const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

const pad = (n: number) => String(n).padStart(2, "0");

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISO(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function isISODate(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return toISO(parseISO(s)) === s;
}

export function todayISO(): string {
  return toISO(new Date());
}

export function addDays(s: string, n: number): string {
  const d = parseISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function diffDays(from: string, to: string): number {
  return Math.round(
    (parseISO(to).getTime() - parseISO(from).getTime()) / 86_400_000
  );
}

export function rangeDates(start: string, end: string): string[] {
  const n = diffDays(start, end);
  if (n < 0) return [];
  return Array.from({ length: n + 1 }, (_, i) => addDays(start, i));
}

export function weekday(s: string): number {
  return parseISO(s).getDay();
}

/** "12월 20일 (토)" */
export function formatDate(s: string): string {
  const d = parseISO(s);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`;
}

/** "12/20(토)" */
export function formatShort(s: string): string {
  const d = parseISO(s);
  return `${d.getMonth() + 1}/${d.getDate()}(${WEEKDAYS[d.getDay()]})`;
}

export function nightsLabel(nights: number): string {
  return nights === 0 ? "당일치기" : `${nights}박 ${nights + 1}일`;
}

/** 일요일 시작 달력 칸(5~6주). month는 0부터 시작. */
export function monthGrid(year: number, month: number): string[] {
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weeks = Math.ceil((first.getDay() + daysInMonth) / 7);
  return Array.from({ length: weeks * 7 }, (_, i) =>
    toISO(new Date(year, month, 1 - first.getDay() + i))
  );
}
