import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  IconCalendar,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconSparkle,
} from "../components/icons";
import {
  Avatar,
  AvatarStack,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  MePicker,
  PageHeader,
  Segmented,
} from "../components/ui";
import { availabilityByDate, findBestWindows } from "../lib/availability";
import {
  WEEKDAYS,
  diffDays,
  formatDate,
  formatShort,
  monthGrid,
  nightsLabel,
  parseISO,
  rangeDates,
  todayISO,
} from "../lib/date";
import { useStore } from "../lib/store";
import { stampMember } from "../lib/trip";
import type { ItineraryItem, Member, TabId } from "../lib/types";
import { cn, tint } from "../lib/util";

type Mode = "edit" | "view";

export function CalendarView({ onNavigate }: { onNavigate: (t: TabId) => void }) {
  const { trip, me, updateTrip } = useStore();
  const today = todayISO();

  const [cursor, setCursor] = useState(() => {
    const d = parseISO(trip.startDate ?? today);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [mode, setMode] = useState<Mode>("edit");
  const [selected, setSelected] = useState<string | null>(null);
  /** 드래그 시작점과, 시작 시점의 내 날짜. 드래그 중엔 시작점~현재 칸 범위를 칠한다. */
  const paintRef = useRef<{
    add: boolean;
    anchor: string;
    current: string;
    before: string[];
  } | null>(null);

  const days = useMemo(() => monthGrid(cursor.y, cursor.m), [cursor]);
  const byDate = useMemo(
    () => availabilityByDate(trip.members, trip.availability),
    [trip.members, trip.availability]
  );
  const myDays = useMemo(
    () => new Set(me ? (trip.availability[me.id] ?? []) : []),
    [me, trip.availability]
  );
  const tripDays = useMemo(
    () =>
      new Set(trip.startDate && trip.endDate ? rangeDates(trip.startDate, trip.endDate) : []),
    [trip.startDate, trip.endDate]
  );
  const itemsByDate = useMemo(() => {
    const map = new Map<string, ItineraryItem[]>();
    const sorted = [...trip.itinerary].sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
    for (const it of sorted) map.set(it.date, [...(map.get(it.date) ?? []), it]);
    return map;
  }, [trip.itinerary]);
  const memberById = useMemo(
    () => new Map(trip.members.map((m) => [m.id, m])),
    [trip.members]
  );

  if (trip.members.length === 0) {
    return (
      <>
        <PageHeader title="날짜 정하기" />
        <Card>
          <EmptyState
            icon={<IconCalendar className="w-[24px] h-[24px]" />}
            title="먼저 멤버를 추가하세요"
            description="누가 가는지 정해야 각자 가능한 날을 모을 수 있어요."
            action={
              <Button variant="primary" onClick={() => onNavigate("members")}>
                멤버 추가하기
              </Button>
            }
          />
        </Card>
      </>
    );
  }

  const painting = mode === "edit" && !!me;
  const place = trip.places.find((p) => p.id === trip.confirmedPlaceId);
  const memberCount = trip.members.length;

  /** base 날짜 목록에 dates를 더하거나 빼서 내 가능 날짜로 저장 */
  const setAvailable = (dates: string[], add: boolean, base?: string[]) => {
    if (!me) return;
    updateTrip((t) => {
      const set = new Set(base ?? t.availability[me.id] ?? []);
      for (const date of dates) {
        if (add) set.add(date);
        else set.delete(date);
      }
      return stampMember(
        { ...t, availability: { ...t.availability, [me.id]: [...set].sort() } },
        me.id
      );
    });
  };

  const dateAt = (x: number, y: number) =>
    (document.elementFromPoint(x, y)?.closest("[data-date]") as HTMLElement | null)?.dataset
      .date ?? null;

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const date = dateAt(e.clientX, e.clientY);
    if (!date) return;
    setSelected(date);
    if (!painting) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const add = !myDays.has(date);
    const before = [...myDays];
    paintRef.current = { add, anchor: date, current: date, before };
    setAvailable([date], add, before);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const paint = paintRef.current;
    if (!paint) return;
    const date = dateAt(e.clientX, e.clientY);
    if (!date || date === paint.current) return;
    paint.current = date;
    const [from, to] = date < paint.anchor ? [date, paint.anchor] : [paint.anchor, date];
    setAvailable(rangeDates(from, to), paint.add, paint.before);
  };

  const endPaint = () => {
    paintRef.current = null;
  };

  const onCellKey = (e: KeyboardEvent, date: string) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    setSelected(date);
    if (painting) setAvailable([date], !myDays.has(date));
  };

  const shiftMonth = (delta: number) =>
    setCursor((c) => {
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  const jumpTo = (date: string) => {
    const d = parseISO(date);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
    setSelected(date);
  };

  const weeks = days.length / 7;
  const monthKey = `${cursor.y}-${String(cursor.m + 1).padStart(2, "0")}`;

  return (
    <>
      <PageHeader
        title="날짜 정하기"
        description="각자 가능한 날을 칠하면 모두가 되는 날을 찾아 드려요."
      />

      <div className="grid xl:grid-cols-[1fr_340px] gap-[20px] items-start">
        <Card className="overflow-hidden">
          {/* 툴바 */}
          <div className="flex flex-wrap items-center gap-[8px] px-[16px] pt-[14px] pb-[12px]">
            <Button size="sm" onClick={() => jumpTo(today)}>
              오늘
            </Button>
            <div className="flex">
              <Button variant="ghost" size="icon" aria-label="이전 달" onClick={() => shiftMonth(-1)}>
                <IconChevronLeft />
              </Button>
              <Button variant="ghost" size="icon" aria-label="다음 달" onClick={() => shiftMonth(1)}>
                <IconChevronRight />
              </Button>
            </div>
            <h2 className="text-[18px] md:text-[20px] font-bold tracking-[-0.02em] mr-auto">
              {cursor.y}년 {cursor.m + 1}월
            </h2>
            <Segmented<Mode>
              value={mode}
              onChange={setMode}
              options={[
                { value: "edit", label: "✏️ 내 날짜 칠하기" },
                { value: "view", label: "👀 모아 보기" },
              ]}
            />
          </div>

          {mode === "edit" && (
            <div className="flex flex-col gap-[8px] mx-[16px] mb-[12px] p-[12px] rounded-[14px] bg-subtle">
              <MePicker label="누구 날짜?" />
              <p className="text-[12px] text-muted">
                {me
                  ? `${me.name || "이름 없음"}님이 갈 수 있는 날을 클릭하거나 드래그해서 칠하세요. 다시 누르면 지워져요.`
                  : "먼저 누구의 날짜를 입력할지 골라 주세요."}
              </p>
            </div>
          )}

          {/* 요일 헤더 */}
          <div className="grid grid-cols-7 border-t border-line">
            {WEEKDAYS.map((w, i) => (
              <div
                key={w}
                className={cn(
                  "py-[8px] text-center text-[12px] font-semibold",
                  i === 0 ? "text-sun" : i === 6 ? "text-sat" : "text-muted"
                )}
              >
                {w}
              </div>
            ))}
          </div>

          {/* 날짜 칸 */}
          <div
            className={cn("grid grid-cols-7 border-t border-line select-none", painting && "touch-none")}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endPaint}
            onPointerCancel={endPaint}
          >
            {days.map((date, i) => {
              const dow = i % 7;
              const inMonth = date.startsWith(monthKey);
              const available = byDate.get(date) ?? [];
              const count = available.length;
              const everyone = memberCount >= 2 && count === memberCount;
              const mine = myDays.has(date);
              const inTrip = tripDays.has(date);
              const tripStart = date === trip.startDate;
              const tripEnd = date === trip.endDate;
              const items = itemsByDate.get(date) ?? [];
              const isToday = date === today;
              const past = date < today;

              let background: string | undefined;
              if (painting) {
                if (mine && me) background = tint(me.color, 22);
              } else if (count > 0) {
                background = everyone
                  ? tint("var(--color-positive)", 20)
                  : tint("var(--color-accent)", 6 + Math.round((count / memberCount) * 18));
              }

              return (
                <div
                  key={date}
                  data-date={date}
                  role="button"
                  tabIndex={0}
                  aria-pressed={painting ? mine : selected === date}
                  aria-label={`${formatDate(date)}, ${count}명 가능`}
                  onKeyDown={(e) => onCellKey(e, date)}
                  className={cn(
                    "relative flex flex-col gap-[3px] min-h-[68px] md:min-h-[112px] pb-[6px] cursor-pointer outline-none transition-colors",
                    "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent",
                    dow !== 6 && "border-r border-line",
                    i < (weeks - 1) * 7 && "border-b border-line",
                    !inMonth && "bg-subtle/60",
                    selected === date && !painting && "ring-2 ring-inset ring-accent"
                  )}
                  style={{
                    background,
                    boxShadow: painting && mine && me ? `inset 0 0 0 2px ${me.color}` : undefined,
                  }}
                >
                  <div className="flex items-center justify-between px-[6px] pt-[6px]">
                    <span
                      className={cn(
                        "flex items-center justify-center w-[24px] h-[24px] rounded-full text-[12px] md:text-[13px] font-semibold tabular",
                        isToday
                          ? "bg-accent text-accent-ink"
                          : !inMonth || past
                            ? "text-faint"
                            : dow === 0
                              ? "text-sun"
                              : dow === 6
                                ? "text-sat"
                                : "text-ink"
                      )}
                    >
                      {parseISO(date).getDate()}
                    </span>
                    {painting && mine && me ? (
                      <span
                        className="flex items-center justify-center w-[18px] h-[18px] rounded-full text-white"
                        style={{ background: me.color }}
                      >
                        <IconCheck className="w-[12px] h-[12px]" />
                      </span>
                    ) : everyone ? (
                      <span className="hidden md:inline text-[11px] font-bold text-positive">
                        모두 가능
                      </span>
                    ) : null}
                  </div>

                  {inTrip && (
                    <div
                      className={cn(
                        "flex items-center h-[20px] px-[6px] bg-accent text-accent-ink text-[11px] font-bold overflow-hidden whitespace-nowrap",
                        (tripStart || dow === 0) && "ml-[4px] rounded-l-[6px]",
                        (tripEnd || dow === 6) && "mr-[4px] rounded-r-[6px]"
                      )}
                    >
                      {(tripStart || dow === 0) && (
                        <span className="truncate">✈️ {place?.name ?? trip.title}</span>
                      )}
                    </div>
                  )}

                  {items.length > 0 && (
                    <div className="hidden md:flex flex-col gap-[2px] px-[4px]">
                      {items.slice(0, 2).map((it) => (
                        <span
                          key={it.id}
                          className="truncate px-[4px] rounded-[4px] text-[11px] text-accent bg-accent-soft"
                        >
                          {it.time && <b className="tabular">{it.time} </b>}
                          {it.title}
                        </span>
                      ))}
                      {items.length > 2 && (
                        <span className="px-[4px] text-[11px] text-muted">+{items.length - 2}개</span>
                      )}
                    </div>
                  )}

                  {count > 0 && (
                    <div
                      className="mt-auto flex flex-wrap items-center gap-[2px] md:gap-[3px] px-[6px]"
                      title={available.map((id) => memberById.get(id)?.name).join(", ")}
                    >
                      {available.slice(0, 6).map((id) => (
                        <span
                          key={id}
                          className="w-[6px] h-[6px] md:w-[8px] md:h-[8px] rounded-full"
                          style={{ background: memberById.get(id)?.color }}
                        />
                      ))}
                      <span className="hidden md:inline ml-[2px] text-[11px] font-semibold text-muted tabular">
                        {count}/{memberCount}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        <div className="flex flex-col gap-[16px]">
          {selected && <DayDetail date={selected} available={byDate.get(selected) ?? []} />}
          <Recommendations onPick={jumpTo} />
          <TripDates />
          <Legend counts={trip.members.map((m) => trip.availability[m.id]?.length ?? 0)} />
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- 패널

function DayDetail({ date, available }: { date: string; available: string[] }) {
  const { trip } = useStore();
  const yes = trip.members.filter((m) => available.includes(m.id));
  const no = trip.members.filter((m) => !available.includes(m.id));
  const items = trip.itinerary
    .filter((it) => it.date === date)
    .sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));

  return (
    <Card>
      <CardHeader
        title={formatDate(date)}
        description={`${trip.members.length}명 중 ${yes.length}명 가능`}
      />
      <div className="flex flex-col gap-[12px] px-[20px] pb-[18px]">
        <MemberLine label="가능" tone="positive" members={yes} />
        <MemberLine label="미정·불가" tone="neutral" members={no} />
        {items.length > 0 && (
          <div className="flex flex-col gap-[4px] pt-[4px] border-t border-line">
            <p className="pt-[8px] text-[12px] font-semibold text-muted">이날 일정</p>
            {items.map((it) => (
              <p key={it.id} className="text-[13px]">
                <span className="text-muted tabular mr-[6px]">{it.time || "--:--"}</span>
                {it.title}
              </p>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

function MemberLine({
  label,
  tone,
  members,
}: {
  label: string;
  tone: "positive" | "neutral";
  members: Member[];
}) {
  return (
    <div className="flex items-start gap-[10px]">
      <Badge tone={tone} className="mt-[3px] shrink-0">
        {label} {members.length}
      </Badge>
      <div className="flex flex-wrap gap-[6px]">
        {members.length === 0 && <span className="text-[13px] text-faint">없음</span>}
        {members.map((m) => (
          <span key={m.id} className="inline-flex items-center gap-[5px] text-[13px]">
            <Avatar member={m} size={20} />
            {m.name}
          </span>
        ))}
      </div>
    </div>
  );
}

function Recommendations({ onPick }: { onPick: (date: string) => void }) {
  const { trip, updateTrip } = useStore();
  const [nights, setNights] = useState(() =>
    trip.startDate && trip.endDate ? diffDays(trip.startDate, trip.endDate) : 2
  );
  const windows = useMemo(
    () => findBestWindows(trip.members, trip.availability, nights, todayISO()),
    [trip.members, trip.availability, nights]
  );
  const memberById = new Map(trip.members.map((m) => [m.id, m]));

  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-[6px]">
            <IconSparkle className="w-[17px] h-[17px] text-accent" />
            추천 날짜
          </span>
        }
        description="가장 많은 인원이 전 기간 갈 수 있는 날"
      />
      <div className="flex items-center justify-between mx-[20px] mb-[12px] p-[4px] rounded-[12px] bg-subtle">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="하루 줄이기"
          disabled={nights === 0}
          onClick={() => setNights((n) => Math.max(0, n - 1))}
        >
          −
        </Button>
        <span className="text-[14px] font-bold">{nightsLabel(nights)}</span>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="하루 늘리기"
          disabled={nights >= 14}
          onClick={() => setNights((n) => Math.min(14, n + 1))}
        >
          +
        </Button>
      </div>

      <div className="flex flex-col gap-[8px] px-[12px] pb-[14px]">
        {windows.length === 0 && (
          <p className="px-[8px] py-[16px] text-center text-[13px] text-faint">
            아직 {nightsLabel(nights)}로 겹치는 날이 없어요.
            <br />
            각자 가능한 날을 더 칠해 보세요.
          </p>
        )}
        {windows.map((w) => {
          const all = w.available.length === trip.members.length;
          const confirmed = trip.startDate === w.start && trip.endDate === w.end;
          const missing = trip.members.filter((m) => !w.available.includes(m.id));
          return (
            <div
              key={w.start}
              className={cn(
                "p-[12px] rounded-[14px] border",
                confirmed ? "border-accent bg-accent-soft" : "border-line"
              )}
            >
              <button
                type="button"
                onClick={() => onPick(w.start)}
                className="block w-full text-left"
              >
                <span className="flex items-center gap-[6px] text-[14px] font-bold">
                  {formatShort(w.start)} – {formatShort(w.end)}
                </span>
                <span className="mt-[6px] flex items-center gap-[8px]">
                  <AvatarStack
                    members={w.available.map((id) => memberById.get(id)!).filter(Boolean)}
                    size={22}
                  />
                  <Badge tone={all ? "positive" : "neutral"}>
                    {all ? "모두 가능" : `${w.available.length}/${trip.members.length}명`}
                  </Badge>
                </span>
                {missing.length > 0 && (
                  <span className="block mt-[6px] text-[12px] text-faint truncate">
                    {missing.map((m) => m.name).join(", ")} 어려움
                  </span>
                )}
              </button>
              <Button
                size="sm"
                variant={confirmed ? "soft" : "primary"}
                className="w-full mt-[10px]"
                disabled={confirmed}
                onClick={() => updateTrip((t) => ({ ...t, startDate: w.start, endDate: w.end }))}
              >
                {confirmed ? "확정된 날짜" : "이 날짜로 확정"}
              </Button>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function TripDates() {
  const { trip, updateTrip } = useStore();
  const setDates = (startDate: string | null, endDate: string | null) =>
    updateTrip((t) => ({ ...t, startDate, endDate }));

  return (
    <Card>
      <CardHeader
        title="여행 날짜"
        description={
          trip.startDate && trip.endDate
            ? `${nightsLabel(diffDays(trip.startDate, trip.endDate))} 확정`
            : "추천에서 고르거나 직접 지정하세요"
        }
        action={
          trip.startDate ? (
            <Button variant="ghost" size="sm" onClick={() => setDates(null, null)}>
              확정 취소
            </Button>
          ) : undefined
        }
      />
      <div className="grid grid-cols-2 gap-[8px] px-[20px] pb-[18px]">
        <Field label="출발">
          <Input
            type="date"
            value={trip.startDate ?? ""}
            onChange={(e) => {
              const v = e.target.value;
              if (!v) return setDates(null, null);
              setDates(v, trip.endDate && trip.endDate >= v ? trip.endDate : v);
            }}
          />
        </Field>
        <Field label="도착">
          <Input
            type="date"
            value={trip.endDate ?? ""}
            min={trip.startDate ?? undefined}
            onChange={(e) => {
              const v = e.target.value;
              if (!v) return setDates(null, null);
              setDates(trip.startDate && trip.startDate <= v ? trip.startDate : v, v);
            }}
          />
        </Field>
      </div>
    </Card>
  );
}

function Legend({ counts }: { counts: number[] }) {
  const { trip } = useStore();
  return (
    <Card className="p-[16px]">
      <p className="mb-[10px] text-[13px] font-semibold text-muted">입력 현황</p>
      <div className="flex flex-col gap-[8px]">
        {trip.members.map((m, i) => (
          <div key={m.id} className="flex items-center gap-[8px] text-[13px]">
            <Avatar member={m} size={22} />
            <span className="flex-1 truncate">{m.name || "이름 없음"}</span>
            <span className={cn("tabular", counts[i] ? "text-muted" : "text-faint")}>
              {counts[i] ? `${counts[i]}일` : "미입력"}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}
