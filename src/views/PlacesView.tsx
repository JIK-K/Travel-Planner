import { useState } from "react";
import {
  IconCheck,
  IconExternal,
  IconPin,
  IconPlus,
  IconThumb,
  IconTrash,
} from "../components/icons";
import {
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
  Textarea,
} from "../components/ui";
import { useStore } from "../lib/store";
import { stampMember } from "../lib/trip";
import type { TabId } from "../lib/types";
import { cn, toast, uid } from "../lib/util";

export function PlacesView({ onNavigate }: { onNavigate: (t: TabId) => void }) {
  const { trip, me, updateTrip } = useStore();
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [memo, setMemo] = useState("");

  const add = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const url = link.trim();
    if (url && !/^https?:\/\//i.test(url)) {
      toast("링크는 http:// 또는 https:// 로 시작해야 해요");
      return;
    }
    updateTrip((t) => {
      const next = {
        ...t,
        places: [
          ...t.places,
          { id: uid(), name: trimmed.slice(0, 60), link: url, memo: memo.trim(), votes: me ? [me.id] : [] },
        ],
      };
      return me ? stampMember(next, me.id) : next;
    });
    setName("");
    setLink("");
    setMemo("");
  };

  const toggleVote = (placeId: string) => {
    if (!me) {
      toast("위에서 '나'를 먼저 골라 주세요");
      return;
    }
    updateTrip((t) =>
      stampMember(
        {
          ...t,
          places: t.places.map((p) =>
            p.id !== placeId
              ? p
              : {
                  ...p,
                  votes: p.votes.includes(me.id)
                    ? p.votes.filter((v) => v !== me.id)
                    : [...p.votes, me.id],
                }
          ),
        },
        me.id
      )
    );
  };

  const remove = (placeId: string, placeName: string) => {
    if (!confirm(`'${placeName}' 후보를 삭제할까요?`)) return;
    updateTrip((t) => ({
      ...t,
      places: t.places.filter((p) => p.id !== placeId),
      confirmedPlaceId: t.confirmedPlaceId === placeId ? null : t.confirmedPlaceId,
    }));
  };

  const maxVotes = Math.max(1, ...trip.places.map((p) => p.votes.length));
  const sorted = [...trip.places].sort(
    (a, b) =>
      Number(b.id === trip.confirmedPlaceId) - Number(a.id === trip.confirmedPlaceId) ||
      b.votes.length - a.votes.length
  );
  const memberById = new Map(trip.members.map((m) => [m.id, m]));

  return (
    <>
      <PageHeader title="장소 후보" description="가고 싶은 곳을 올리고 투표해서 정해요." />

      <div className="grid lg:grid-cols-[1fr_340px] gap-[20px] items-start">
        <div className="flex flex-col gap-[12px] order-2 lg:order-1">
          {trip.members.length > 0 && (
            <Card className="px-[16px] py-[12px]">
              <MePicker label="투표하는 사람" />
            </Card>
          )}

          {sorted.length === 0 ? (
            <Card>
              <EmptyState
                icon={<IconPin className="w-[24px] h-[24px]" />}
                title="아직 후보가 없어요"
                description="가고 싶은 여행지, 숙소, 맛집 무엇이든 올려 보세요."
              />
            </Card>
          ) : (
            sorted.map((p, i) => {
              const confirmed = p.id === trip.confirmedPlaceId;
              const voted = !!me && p.votes.includes(me.id);
              const voters = p.votes.map((id) => memberById.get(id)!).filter(Boolean);
              return (
                <Card
                  key={p.id}
                  className={cn("p-[16px] md:p-[18px]", confirmed && "border-accent ring-1 ring-accent")}
                >
                  <div className="flex items-start gap-[12px]">
                    <span
                      className={cn(
                        "flex items-center justify-center w-[30px] h-[30px] rounded-[10px] text-[13px] font-extrabold shrink-0",
                        confirmed ? "bg-accent text-accent-ink" : "bg-subtle text-muted"
                      )}
                    >
                      {confirmed ? <IconCheck className="w-[16px] h-[16px]" /> : i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-[8px] flex-wrap">
                        <h3 className="text-[16px] font-bold">{p.name}</h3>
                        {confirmed && <Badge tone="accent">확정</Badge>}
                        {p.link && (
                          <a
                            href={p.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-[3px] text-[12px] text-accent hover:underline"
                          >
                            링크 <IconExternal className="w-[13px] h-[13px]" />
                          </a>
                        )}
                      </div>
                      {p.memo && (
                        <p className="mt-[4px] text-[13px] text-muted whitespace-pre-wrap">{p.memo}</p>
                      )}

                      <div className="mt-[12px] flex items-center gap-[10px]">
                        <div className="flex-1 h-[8px] rounded-full bg-subtle overflow-hidden">
                          <div
                            className="h-full rounded-full bg-accent transition-all"
                            style={{ width: `${(p.votes.length / maxVotes) * 100}%` }}
                          />
                        </div>
                        <span className="text-[13px] font-bold tabular w-[34px] text-right">
                          {p.votes.length}표
                        </span>
                      </div>
                      {voters.length > 0 && (
                        <div className="mt-[8px] flex items-center gap-[8px]">
                          <AvatarStack members={voters} size={22} max={8} />
                          <span className="text-[12px] text-faint truncate">
                            {voters.map((m) => m.name).join(", ")}
                          </span>
                        </div>
                      )}

                      <div className="mt-[14px] flex items-center gap-[6px] flex-wrap">
                        <Button
                          size="sm"
                          variant={voted ? "primary" : "secondary"}
                          onClick={() => toggleVote(p.id)}
                          aria-pressed={voted}
                        >
                          <IconThumb className="w-[15px] h-[15px]" />
                          {voted ? "투표함" : "투표"}
                        </Button>
                        <Button
                          size="sm"
                          variant={confirmed ? "soft" : "secondary"}
                          onClick={() =>
                            updateTrip((t) => ({
                              ...t,
                              confirmedPlaceId: confirmed ? null : p.id,
                            }))
                          }
                        >
                          {confirmed ? "확정 취소" : "여기로 확정"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="ml-auto"
                          aria-label={`${p.name} 삭제`}
                          onClick={() => remove(p.id, p.name)}
                        >
                          <IconTrash className="w-[16px] h-[16px]" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>

        <div className="flex flex-col gap-[16px] order-1 lg:order-2 lg:sticky lg:top-[36px]">
          <Card>
            <CardHeader title="후보 올리기" />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                add();
              }}
              className="flex flex-col gap-[12px] px-[20px] pb-[20px]"
            >
              <Field label="장소">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="예: 강릉, 제주 협재해변"
                  maxLength={60}
                />
              </Field>
              <Field label="링크" hint="선택">
                <Input
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="지도·블로그 주소"
                  inputMode="url"
                />
              </Field>
              <Field label="메모" hint="선택">
                <Textarea
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  placeholder="추천 이유, 예상 비용 등"
                  maxLength={300}
                />
              </Field>
              <Button type="submit" variant="primary" disabled={!name.trim()}>
                <IconPlus className="w-[16px] h-[16px]" />
                후보 추가
              </Button>
            </form>
          </Card>
          {trip.confirmedPlaceId && (
            <Button variant="soft" onClick={() => onNavigate("itinerary")}>
              확정했어요 → 일정 짜러 가기
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
