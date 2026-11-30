import type { ReactNode } from "react";
import {
  IconArrowRight,
  IconCalendar,
  IconCheck,
  IconPin,
  IconUsers,
  IconWallet,
} from "../components/icons";
import {
  AvatarStack,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  Segmented,
  Select,
} from "../components/ui";
import { diffDays, formatDate, nightsLabel } from "../lib/date";
import { useStore } from "../lib/store";
import type { TabId, TransportMode } from "../lib/types";
import { cn, won } from "../lib/util";

export function OverviewView({ onNavigate }: { onNavigate: (t: TabId) => void }) {
  const { trip, updateTrip, forgetTrip } = useStore();
  const place = trip.places.find((p) => p.id === trip.confirmedPlaceId) ?? null;
  const total = trip.expenses.reduce((s, e) => s + e.amount, 0);
  const marked = trip.members.filter((m) => (trip.availability[m.id]?.length ?? 0) > 0).length;
  const hasDates = !!(trip.startDate && trip.endDate);
  const topPlace = [...trip.places].sort((a, b) => b.votes.length - a.votes.length)[0];

  const steps: { done: boolean; label: string; hint: string; tab: TabId }[] = [
    {
      done: trip.members.length >= 2,
      label: "함께 갈 멤버 추가",
      hint: `${trip.members.length}명`,
      tab: "members",
    },
    {
      done: trip.members.length > 0 && marked === trip.members.length,
      label: "각자 가능한 날짜 칠하기",
      hint: `${marked}/${trip.members.length}명 입력`,
      tab: "calendar",
    },
    {
      done: trip.places.length > 0 && trip.places.some((p) => p.votes.length > 0),
      label: "가고 싶은 곳 올리고 투표",
      hint: `후보 ${trip.places.length}곳`,
      tab: "places",
    },
    {
      done: hasDates && !!place,
      label: "날짜·장소 확정",
      hint: `${hasDates ? "날짜 ✓" : "날짜 미정"} · ${place ? "장소 ✓" : "장소 미정"}`,
      tab: hasDates ? "places" : "calendar",
    },
    {
      done: trip.itinerary.length > 0,
      label: "일자별 일정 짜기",
      hint: `${trip.itinerary.length}개`,
      tab: "itinerary",
    },
    {
      done: trip.expenses.length > 0,
      label: "쓴 돈 기록하고 정산",
      hint: `${trip.expenses.length}건`,
      tab: "expenses",
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <div className="flex flex-col gap-[20px]">
      {/* 제목 */}
      <div>
        <p className="text-[13px] font-semibold text-accent mb-[4px]">여행 이름</p>
        <input
          value={trip.title}
          onChange={(e) => updateTrip((t) => ({ ...t, title: e.target.value.slice(0, 40) }))}
          onBlur={() => !trip.title.trim() && updateTrip((t) => ({ ...t, title: "새 여행" }))}
          aria-label="여행 이름"
          className="w-full bg-transparent text-[26px] md:text-[32px] font-extrabold tracking-[-0.03em] outline-none rounded-[8px] focus:bg-surface focus:px-[8px] transition-all"
        />
        <p className="mt-[4px] text-[14px] text-muted">
          {hasDates
            ? `${formatDate(trip.startDate!)} – ${formatDate(trip.endDate!)} · ${nightsLabel(diffDays(trip.startDate!, trip.endDate!))}`
            : "날짜 미정"}
          {place && ` · ${place.name}`}
        </p>
      </div>

      {/* 요약 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-[12px]">
        <SummaryCard
          icon={<IconCalendar />}
          label="날짜"
          onClick={() => onNavigate("calendar")}
          value={hasDates ? nightsLabel(diffDays(trip.startDate!, trip.endDate!)) : "미정"}
          sub={
            hasDates
              ? `${formatDate(trip.startDate!)} 출발`
              : `${marked}/${trip.members.length}명 입력함`
          }
        />
        <SummaryCard
          icon={<IconPin />}
          label="장소"
          onClick={() => onNavigate("places")}
          value={place?.name ?? (trip.places.length ? `후보 ${trip.places.length}곳` : "미정")}
          sub={
            place
              ? "확정"
              : topPlace && topPlace.votes.length
                ? `1위 ${topPlace.name} (${topPlace.votes.length}표)`
                : "후보를 올려 보세요"
          }
        />
        <SummaryCard
          icon={<IconUsers />}
          label="멤버"
          onClick={() => onNavigate("members")}
          value={`${trip.members.length}명`}
          sub={
            trip.members.length ? (
              <AvatarStack members={trip.members} size={22} max={6} />
            ) : (
              "아직 없어요"
            )
          }
        />
        <SummaryCard
          icon={<IconWallet />}
          label="총 지출"
          onClick={() => onNavigate("expenses")}
          value={won(total)}
          sub={
            trip.members.length && total
              ? `1인 평균 ${won(Math.round(total / trip.members.length))}`
              : `${trip.expenses.length}건`
          }
        />
      </div>

      <div className="grid lg:grid-cols-[1fr_380px] gap-[20px] items-start">
        {/* 진행 단계 */}
        <Card>
          <CardHeader
            title="여행 준비"
            description={`${steps.length}단계 중 ${doneCount}단계 완료`}
          />
          <div className="mx-[20px] mb-[8px] h-[6px] rounded-full bg-subtle overflow-hidden">
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${(doneCount / steps.length) * 100}%` }}
            />
          </div>
          <ol className="px-[8px] pb-[10px]">
            {steps.map((s, i) => (
              <li key={s.label}>
                <button
                  type="button"
                  onClick={() => onNavigate(s.tab)}
                  className="group flex items-center gap-[12px] w-full px-[12px] py-[11px] rounded-[12px] text-left hover:bg-subtle"
                >
                  <span
                    className={cn(
                      "flex items-center justify-center w-[26px] h-[26px] rounded-full text-[12px] font-bold shrink-0",
                      s.done ? "bg-positive text-white" : "bg-subtle text-muted group-hover:bg-surface"
                    )}
                  >
                    {s.done ? <IconCheck className="w-[14px] h-[14px]" /> : i + 1}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className={cn("block text-[14px] font-semibold", s.done && "text-muted")}>
                      {s.label}
                    </span>
                    <span className="block text-[12px] text-faint">{s.hint}</span>
                  </span>
                  <IconArrowRight className="w-[16px] h-[16px] text-faint opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
              </li>
            ))}
          </ol>
        </Card>

        {/* 여행 정보 */}
        <Card>
          <CardHeader title="여행 정보" description="정산할 때 기름값 분배에 쓰여요" />
          <div className="flex flex-col gap-[16px] px-[20px] pb-[20px]">
            <Field label="숙소">
              <Input
                value={trip.accommodation}
                placeholder="숙소 이름이나 주소"
                onChange={(e) => updateTrip((t) => ({ ...t, accommodation: e.target.value }))}
              />
            </Field>
            <div className="flex flex-col gap-[6px]">
              <span className="text-[13px] font-medium text-muted">이동 수단</span>
              <Segmented<TransportMode>
                value={trip.transport}
                onChange={(v) =>
                  updateTrip((t) => ({
                    ...t,
                    transport: v,
                    driverId: v === "car" ? (t.driverId ?? t.members[0]?.id ?? null) : null,
                  }))
                }
                options={[
                  { value: "public", label: "🚆 대중교통" },
                  { value: "car", label: "🚗 자차" },
                ]}
              />
            </div>
            {trip.transport === "car" && (
              <Field label="운전자" hint="기름값에서 제외돼요">
                <Select
                  value={trip.driverId ?? ""}
                  onChange={(e) => updateTrip((t) => ({ ...t, driverId: e.target.value || null }))}
                >
                  <option value="">선택 안 함</option>
                  {trip.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name || "이름 없음"}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </div>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button
          variant="danger"
          size="sm"
          onClick={() => {
            if (
              confirm(
                `'${trip.title}'을(를) 이 기기의 목록에서 지울까요?\n링크를 가진 사람은 계속 열고 수정할 수 있어요.`
              )
            )
              forgetTrip(trip.id);
          }}
        >
          이 기기에서 지우기
        </Button>
      </div>
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  sub,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  sub: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-start gap-[10px] min-w-0 p-[16px] rounded-[18px] border border-line bg-surface text-left transition-colors hover:border-accent/40"
    >
      <span className="flex items-center gap-[6px] text-[13px] font-semibold text-muted">
        <span className="text-accent">{icon}</span>
        {label}
      </span>
      <span className="w-full truncate text-[18px] md:text-[20px] font-extrabold tracking-[-0.02em]">
        {value}
      </span>
      <span className="w-full truncate text-[12px] text-faint">{sub}</span>
    </button>
  );
}
