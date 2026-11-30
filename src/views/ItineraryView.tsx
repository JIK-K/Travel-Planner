import { useState } from "react";
import { IconCalendar, IconPlus, IconTrash } from "../components/icons";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "../components/ui";
import { formatDate, nightsLabel, rangeDates, weekday } from "../lib/date";
import { useStore } from "../lib/store";
import type { ItineraryItem, TabId } from "../lib/types";
import { cn, uid } from "../lib/util";

const byTime = (a: ItineraryItem, b: ItineraryItem) =>
  (a.time || "99:99").localeCompare(b.time || "99:99");

export function ItineraryView({ onNavigate }: { onNavigate: (t: TabId) => void }) {
  const { trip, updateTrip } = useStore();

  if (!trip.startDate || !trip.endDate) {
    return (
      <>
        <PageHeader title="일정" />
        <Card>
          <EmptyState
            icon={<IconCalendar className="w-[24px] h-[24px]" />}
            title="먼저 여행 날짜를 확정하세요"
            description="날짜가 정해지면 하루씩 일정을 짤 수 있어요."
            action={
              <Button variant="primary" onClick={() => onNavigate("calendar")}>
                날짜 정하러 가기
              </Button>
            }
          />
        </Card>
      </>
    );
  }

  const dates = rangeDates(trip.startDate, trip.endDate);
  const outside = trip.itinerary.filter((it) => !dates.includes(it.date)).sort(byTime);
  const place = trip.places.find((p) => p.id === trip.confirmedPlaceId);
  const remove = (id: string) =>
    updateTrip((t) => ({ ...t, itinerary: t.itinerary.filter((it) => it.id !== id) }));

  return (
    <>
      <PageHeader
        title="일정"
        description={`${place ? `${place.name} · ` : ""}${nightsLabel(dates.length - 1)}${
          trip.accommodation ? ` · 숙소 ${trip.accommodation}` : ""
        }`}
      />

      <datalist id="place-options">
        {trip.places.map((p) => (
          <option key={p.id} value={p.name} />
        ))}
      </datalist>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-[16px] items-start">
        {dates.map((date, i) => (
          <DayCard
            key={date}
            date={date}
            index={i}
            items={trip.itinerary.filter((it) => it.date === date).sort(byTime)}
            onRemove={remove}
          />
        ))}
      </div>

      {outside.length > 0 && (
        <Card className="mt-[20px] p-[16px]">
          <p className="text-[14px] font-bold">여행 날짜 밖의 일정</p>
          <p className="mb-[10px] text-[12px] text-muted">날짜를 바꾸기 전에 만든 일정이에요.</p>
          {outside.map((it) => (
            <ItemRow key={it.id} item={it} label={formatDate(it.date)} onRemove={remove} />
          ))}
        </Card>
      )}
    </>
  );
}

function DayCard({
  date,
  index,
  items,
  onRemove,
}: {
  date: string;
  index: number;
  items: ItineraryItem[];
  onRemove: (id: string) => void;
}) {
  const { updateTrip } = useStore();
  const [time, setTime] = useState("");
  const [title, setTitle] = useState("");
  const dow = weekday(date);

  const add = () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    updateTrip((t) => ({
      ...t,
      itinerary: [...t.itinerary, { id: uid(), date, time, title: trimmed.slice(0, 80), memo: "" }],
    }));
    setTitle("");
    setTime("");
  };

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-[10px] px-[18px] py-[14px] border-b border-line">
        <Badge tone="accent">Day {index + 1}</Badge>
        <span
          className={cn(
            "text-[15px] font-bold",
            dow === 0 && "text-sun",
            dow === 6 && "text-sat"
          )}
        >
          {formatDate(date)}
        </span>
      </div>

      <div className="px-[10px] py-[8px] min-h-[56px]">
        {items.length === 0 && (
          <p className="px-[8px] py-[12px] text-[13px] text-faint">아직 일정이 없어요</p>
        )}
        {items.map((it) => (
          <ItemRow key={it.id} item={it} onRemove={onRemove} />
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
        className="flex gap-[6px] p-[10px] bg-subtle/60 border-t border-line"
      >
        <Input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          aria-label="시간"
          className="w-[112px] shrink-0 px-[8px]"
        />
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="할 일·갈 곳"
          list="place-options"
          maxLength={80}
          aria-label="일정 내용"
        />
        <Button type="submit" variant="primary" size="icon" aria-label="일정 추가" disabled={!title.trim()} className="shrink-0 h-[40px] w-[40px]">
          <IconPlus className="w-[18px] h-[18px]" />
        </Button>
      </form>
    </Card>
  );
}

function ItemRow({
  item,
  label,
  onRemove,
}: {
  item: ItineraryItem;
  label?: string;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="group flex items-center gap-[10px] px-[8px] py-[8px] rounded-[10px] hover:bg-subtle">
      <span
        className={cn(
          "w-[48px] shrink-0 text-[13px] font-semibold tabular",
          item.time ? "text-accent" : "text-faint"
        )}
      >
        {item.time || "미정"}
      </span>
      <span className="flex-1 min-w-0 text-[14px]">
        {label && <span className="mr-[6px] text-[12px] text-muted">{label}</span>}
        {item.title}
      </span>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="일정 삭제"
        onClick={() => onRemove(item.id)}
        className="md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100"
      >
        <IconTrash className="w-[15px] h-[15px]" />
      </Button>
    </div>
  );
}
