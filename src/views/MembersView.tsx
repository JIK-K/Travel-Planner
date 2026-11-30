import { useState } from "react";
import { IconArrowRight, IconPlus, IconTrash, IconUsers } from "../components/icons";
import { Avatar, Badge, Button, Card, EmptyState, Input, PageHeader } from "../components/ui";
import { useStore } from "../lib/store";
import { removeMember } from "../lib/trip";
import type { TabId } from "../lib/types";
import { MEMBER_COLORS, cn, nextColor, uid } from "../lib/util";

export function MembersView({ onNavigate }: { onNavigate: (t: TabId) => void }) {
  const { trip, me, updateTrip, setMe } = useStore();
  const [name, setName] = useState("");
  const [paletteFor, setPaletteFor] = useState<string | null>(null);

  const add = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const id = uid();
    updateTrip((t) => ({
      ...t,
      members: [
        ...t.members,
        { id, name: trimmed.slice(0, 30), color: nextColor(t.members.map((m) => m.color)) },
      ],
    }));
    // 처음 추가하는 사람은 보통 본인
    if (!me && trip.members.length === 0) setMe(id);
    setName("");
  };

  const remove = (id: string, memberName: string) => {
    const paid = trip.expenses.filter((e) => e.payerId === id).length;
    const msg =
      paid > 0
        ? `${memberName}님을 빼면 ${memberName}님이 결제한 지출 ${paid}건도 함께 삭제돼요. 계속할까요?`
        : `${memberName}님을 멤버에서 뺄까요?`;
    if (!confirm(msg)) return;
    updateTrip((t) => removeMember(t, id));
    if (me?.id === id) setMe(null);
  };

  return (
    <>
      <PageHeader
        title="멤버"
        description="함께 가는 사람을 추가하세요. '나'로 설정한 사람으로 날짜 입력과 투표를 해요."
      />

      <div className="grid lg:grid-cols-[1fr_320px] gap-[20px] items-start">
        <Card>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
            className="flex gap-[8px] p-[16px] border-b border-line"
          >
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={trip.members.length ? "이름 입력" : "내 이름부터 추가해 보세요"}
              maxLength={30}
              aria-label="멤버 이름"
            />
            <Button type="submit" variant="primary" disabled={!name.trim()}>
              <IconPlus className="w-[16px] h-[16px]" />
              추가
            </Button>
          </form>

          {trip.members.length === 0 ? (
            <EmptyState
              icon={<IconUsers className="w-[24px] h-[24px]" />}
              title="아직 멤버가 없어요"
              description="위에서 이름을 입력해 함께 갈 사람을 추가하세요."
            />
          ) : (
            <ul className="divide-y divide-line">
              {trip.members.map((m) => {
                const days = trip.availability[m.id]?.length ?? 0;
                return (
                  <li key={m.id} className="px-[16px] py-[12px]">
                    <div className="flex items-center gap-[12px]">
                      <button
                        type="button"
                        onClick={() => setPaletteFor((p) => (p === m.id ? null : m.id))}
                        aria-label="색상 바꾸기"
                        className="rounded-full focus-visible:outline-2 focus-visible:outline-accent"
                      >
                        <Avatar member={m} size={40} />
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-[6px]">
                          <input
                            value={m.name}
                            maxLength={30}
                            aria-label="이름"
                            onChange={(e) =>
                              updateTrip((t) => ({
                                ...t,
                                members: t.members.map((x) =>
                                  x.id === m.id ? { ...x, name: e.target.value } : x
                                ),
                              }))
                            }
                            className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold outline-none rounded-[6px] focus:bg-subtle focus:px-[6px]"
                          />
                          {me?.id === m.id && <Badge tone="accent">나</Badge>}
                          {trip.transport === "car" && trip.driverId === m.id && (
                            <Badge>🚗 운전</Badge>
                          )}
                        </div>
                        <p className="text-[12px] text-faint">
                          {days ? `가능한 날 ${days}일 표시함` : "가능한 날 아직 없음"}
                        </p>
                      </div>
                      {me?.id !== m.id && (
                        <Button variant="ghost" size="sm" onClick={() => setMe(m.id)}>
                          나로 설정
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`${m.name} 삭제`}
                        onClick={() => remove(m.id, m.name || "이 멤버")}
                      >
                        <IconTrash className="w-[16px] h-[16px]" />
                      </Button>
                    </div>
                    {paletteFor === m.id && (
                      <div className="flex flex-wrap gap-[8px] mt-[12px] pl-[52px]">
                        {MEMBER_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            aria-label={`색상 ${c}`}
                            onClick={() => {
                              updateTrip((t) => ({
                                ...t,
                                members: t.members.map((x) =>
                                  x.id === m.id ? { ...x, color: c } : x
                                ),
                              }));
                              setPaletteFor(null);
                            }}
                            className={cn(
                              "w-[26px] h-[26px] rounded-full transition-transform hover:scale-110",
                              m.color === c && "ring-2 ring-offset-2 ring-offset-surface ring-ink"
                            )}
                            style={{ background: c }}
                          />
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="p-[20px]">
          <p className="text-[15px] font-bold">다음 단계</p>
          <p className="mt-[4px] mb-[14px] text-[13px] text-muted leading-[1.6]">
            멤버를 다 추가했다면 각자 가능한 날짜를 칠해 보세요. 친구들에게는 공유 링크를 보내면
            각자 입력할 수 있어요.
          </p>
          <Button
            variant="primary"
            className="w-full"
            disabled={trip.members.length === 0}
            onClick={() => onNavigate("calendar")}
          >
            날짜 정하러 가기
            <IconArrowRight className="w-[16px] h-[16px]" />
          </Button>
        </Card>
      </div>
    </>
  );
}
