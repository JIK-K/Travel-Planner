import { useMemo, useRef, useState } from "react";
import {
  IconArrowRight,
  IconCopy,
  IconPencil,
  IconTrash,
  IconWallet,
} from "../components/icons";
import {
  Avatar,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
} from "../components/ui";
import { computeBalances, computeTransfers } from "../lib/settle";
import { useStore } from "../lib/store";
import { CATEGORIES, categoryMeta } from "../lib/trip";
import type { Expense, ExpenseCategory, TabId, Trip } from "../lib/types";
import { cn, copyText, formatAmountInput, parseAmount, tint, toast, uid, won } from "../lib/util";

type Draft = {
  title: string;
  category: ExpenseCategory;
  amountText: string;
  payerId: string;
  participantIds: string[];
};

/** 기름값은 자차일 때 운전자를 빼고 나눈다 */
function defaultParticipants(trip: Trip, category: ExpenseCategory): string[] {
  const all = trip.members.map((m) => m.id);
  if (category === "fuel" && trip.transport === "car" && trip.driverId && all.length > 1) {
    return all.filter((id) => id !== trip.driverId);
  }
  return all;
}

export function ExpensesView({ onNavigate }: { onNavigate: (t: TabId) => void }) {
  const { trip, me, updateTrip } = useStore();
  const formRef = useRef<HTMLFormElement>(null);

  const emptyDraft = (): Draft => ({
    title: "",
    category: "food",
    amountText: "",
    payerId: me?.id ?? trip.members[0]?.id ?? "",
    participantIds: defaultParticipants(trip, "food"),
  });
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);

  const balances = useMemo(
    () => computeBalances(trip.members, trip.expenses),
    [trip.members, trip.expenses]
  );
  const transfers = useMemo(() => computeTransfers(balances), [balances]);

  if (trip.members.length === 0) {
    return (
      <>
        <PageHeader title="정산" />
        <Card>
          <EmptyState
            icon={<IconWallet className="w-[24px] h-[24px]" />}
            title="먼저 멤버를 추가하세요"
            description="누가 냈고 누가 함께 썼는지 기록하려면 멤버가 필요해요."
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

  const memberById = new Map(trip.members.map((m) => [m.id, m]));
  const nameOf = (id: string) => memberById.get(id)?.name || "이름 없음";
  const total = trip.expenses.reduce((s, e) => s + e.amount, 0);
  const amount = parseAmount(draft.amountText);
  const payerValid = memberById.has(draft.payerId);
  const participants = draft.participantIds.filter((id) => memberById.has(id));
  const canSubmit = amount > 0 && payerValid && participants.length > 0;

  const submit = () => {
    if (!canSubmit) return;
    const meta = categoryMeta(draft.category);
    const expense: Expense = {
      id: editingId ?? uid(),
      title: draft.title.trim().slice(0, 60) || meta.label,
      category: draft.category,
      amount,
      payerId: draft.payerId,
      participantIds: participants,
    };
    updateTrip((t) => ({
      ...t,
      expenses: editingId
        ? t.expenses.map((e) => (e.id === editingId ? expense : e))
        : [...t.expenses, expense],
    }));
    toast(editingId ? "수정했어요" : `${expense.title} ${won(amount)} 추가`);
    setEditingId(null);
    setDraft({ ...emptyDraft(), payerId: draft.payerId });
  };

  const startEdit = (e: Expense) => {
    setEditingId(e.id);
    setDraft({
      title: e.title,
      category: e.category,
      amountText: e.amount.toLocaleString("ko-KR"),
      payerId: e.payerId,
      participantIds: e.participantIds,
    });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const remove = (e: Expense) => {
    if (!confirm(`'${e.title}' ${won(e.amount)}을 삭제할까요?`)) return;
    updateTrip((t) => ({ ...t, expenses: t.expenses.filter((x) => x.id !== e.id) }));
    if (editingId === e.id) {
      setEditingId(null);
      setDraft(emptyDraft());
    }
  };

  const toggleParticipant = (id: string) =>
    setDraft((d) => ({
      ...d,
      participantIds: d.participantIds.includes(id)
        ? d.participantIds.filter((x) => x !== id)
        : [...d.participantIds, id],
    }));

  const copyResult = async () => {
    const lines = [
      `[여행N빵] ${trip.title} 정산`,
      `총 지출 ${won(total)}`,
      "",
      ...(transfers.length
        ? transfers.map((t) => `${nameOf(t.from)} → ${nameOf(t.to)}  ${won(t.amount)}`)
        : ["보낼 돈이 없어요"]),
    ];
    toast((await copyText(lines.join("\n"))) ? "정산 결과를 복사했어요" : "복사에 실패했어요");
  };

  const categoryTotals = CATEGORIES.map((c) => ({
    ...c,
    total: trip.expenses.filter((e) => e.category === c.id).reduce((s, e) => s + e.amount, 0),
  })).filter((c) => c.total > 0);

  return (
    <>
      <PageHeader title="정산" description="쓴 돈을 기록하면 누가 누구에게 얼마 보낼지 계산해요." />

      <div className="grid lg:grid-cols-[1fr_400px] gap-[20px] items-start">
        <div className="flex flex-col gap-[16px]">
          {/* 입력 폼 */}
          <Card>
            <CardHeader
              title={editingId ? "지출 수정" : "지출 추가"}
              action={
                editingId ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditingId(null);
                      setDraft(emptyDraft());
                    }}
                  >
                    취소
                  </Button>
                ) : undefined
              }
            />
            <form
              ref={formRef}
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
              className="flex flex-col gap-[14px] px-[20px] pb-[20px] scroll-mt-[80px]"
            >
              <div className="flex flex-wrap gap-[6px]">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        category: c.id,
                        participantIds:
                          c.id === "fuel" || d.category === "fuel"
                            ? defaultParticipants(trip, c.id)
                            : d.participantIds,
                      }))
                    }
                    aria-pressed={draft.category === c.id}
                    className={cn(
                      "h-[34px] px-[12px] rounded-full text-[13px] font-semibold border transition-colors",
                      draft.category === c.id
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-line text-muted hover:bg-subtle"
                    )}
                  >
                    {c.emoji} {c.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
                <Field label="금액">
                  <div className="relative">
                    <Input
                      value={draft.amountText}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, amountText: formatAmountInput(e.target.value) }))
                      }
                      inputMode="numeric"
                      placeholder="0"
                      className="pr-[32px] text-right text-[16px] font-bold tabular"
                    />
                    <span className="absolute right-[12px] top-1/2 -translate-y-1/2 text-[14px] text-muted">
                      원
                    </span>
                  </div>
                </Field>
                <Field label="내용" hint="선택">
                  <Input
                    value={draft.title}
                    onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                    placeholder={categoryMeta(draft.category).label}
                    maxLength={60}
                  />
                </Field>
              </div>

              <Field label="결제한 사람">
                <Select
                  value={draft.payerId}
                  onChange={(e) => setDraft((d) => ({ ...d, payerId: e.target.value }))}
                >
                  {trip.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name || "이름 없음"}
                    </option>
                  ))}
                </Select>
              </Field>

              <div className="flex flex-col gap-[8px]">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-medium text-muted">
                    나눠 낼 사람 · {participants.length}명
                    {amount > 0 && participants.length > 0 && (
                      <span className="ml-[6px] text-faint">
                        1인 약 {won(Math.ceil(amount / participants.length))}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    className="text-[12px] font-semibold text-accent"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        participantIds:
                          participants.length === trip.members.length
                            ? []
                            : trip.members.map((m) => m.id),
                      }))
                    }
                  >
                    {participants.length === trip.members.length ? "모두 해제" : "모두 선택"}
                  </button>
                </div>
                <div className="flex flex-wrap gap-[6px]">
                  {trip.members.map((m) => {
                    const on = participants.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleParticipant(m.id)}
                        className={cn(
                          "inline-flex items-center gap-[6px] h-[32px] pl-[4px] pr-[11px] rounded-full text-[13px] transition",
                          on ? "font-semibold" : "text-faint border border-dashed border-line opacity-70"
                        )}
                        style={on ? { background: tint(m.color, 15) } : undefined}
                      >
                        <Avatar member={m} size={24} />
                        {m.name || "이름 없음"}
                      </button>
                    );
                  })}
                </div>
                {draft.category === "fuel" && trip.transport === "car" && trip.driverId && (
                  <p className="text-[12px] text-muted">
                    🚗 운전자 {nameOf(trip.driverId)}님은 기름값에서 기본으로 빠져요.
                  </p>
                )}
              </div>

              <Button type="submit" variant="primary" disabled={!canSubmit}>
                {editingId ? "수정 완료" : amount > 0 ? `${won(amount)} 추가` : "추가"}
              </Button>
            </form>
          </Card>

          {/* 지출 목록 */}
          <Card>
            <CardHeader
              title="지출 내역"
              description={`${trip.expenses.length}건 · 총 ${won(total)}`}
            />
            {trip.expenses.length === 0 ? (
              <p className="px-[20px] pb-[24px] text-[13px] text-faint">아직 기록한 지출이 없어요.</p>
            ) : (
              <ul className="px-[8px] pb-[8px]">
                {[...trip.expenses].reverse().map((e) => {
                  const meta = categoryMeta(e.category);
                  const payer = memberById.get(e.payerId);
                  return (
                    <li
                      key={e.id}
                      className={cn(
                        "group flex items-center gap-[12px] px-[12px] py-[10px] rounded-[12px] hover:bg-subtle",
                        editingId === e.id && "bg-accent-soft"
                      )}
                    >
                      <span className="flex items-center justify-center w-[38px] h-[38px] rounded-[12px] bg-subtle text-[18px] shrink-0">
                        {meta.emoji}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-semibold truncate">{e.title}</p>
                        <p className="text-[12px] text-faint truncate">
                          {payer?.name || "?"} 결제 ·{" "}
                          {e.participantIds.length === trip.members.length
                            ? "모두"
                            : `${e.participantIds.length}명`}
                          {" "}나눔
                        </p>
                      </div>
                      <span className="text-[15px] font-bold tabular">{won(e.amount)}</span>
                      <div className="flex md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100">
                        <Button variant="ghost" size="icon-sm" aria-label="수정" onClick={() => startEdit(e)}>
                          <IconPencil className="w-[15px] h-[15px]" />
                        </Button>
                        <Button variant="ghost" size="icon-sm" aria-label="삭제" onClick={() => remove(e)}>
                          <IconTrash className="w-[15px] h-[15px]" />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        {/* 정산 결과 */}
        <div className="flex flex-col gap-[16px] lg:sticky lg:top-[36px]">
          <Card className="overflow-hidden">
            <div className="px-[20px] pt-[18px] pb-[16px] bg-accent text-accent-ink">
              <p className="text-[13px] font-semibold opacity-80">총 지출</p>
              <p className="text-[28px] font-extrabold tracking-[-0.02em] tabular">{won(total)}</p>
              {categoryTotals.length > 0 && (
                <p className="mt-[4px] text-[12px] opacity-80">
                  {categoryTotals.map((c) => `${c.emoji} ${won(c.total)}`).join("  ")}
                </p>
              )}
            </div>
            <CardHeader
              title="이렇게 보내면 끝"
              description={transfers.length ? `송금 ${transfers.length}번` : undefined}
              action={
                transfers.length > 0 ? (
                  <Button size="sm" onClick={copyResult}>
                    <IconCopy className="w-[14px] h-[14px]" />
                    복사
                  </Button>
                ) : undefined
              }
            />
            <div className="flex flex-col gap-[8px] px-[16px] pb-[18px]">
              {transfers.length === 0 && (
                <p className="px-[4px] text-[13px] text-faint">
                  {trip.expenses.length ? "모두 딱 맞게 냈어요 🎉" : "지출을 추가하면 계산돼요."}
                </p>
              )}
              {transfers.map((t, i) => {
                const from = memberById.get(t.from)!;
                const to = memberById.get(t.to)!;
                return (
                  <div
                    key={i}
                    className="flex items-center gap-[8px] px-[12px] py-[10px] rounded-[14px] bg-subtle"
                  >
                    <Avatar member={from} size={26} />
                    <span className="text-[13px] font-semibold truncate max-w-[70px]">{from.name}</span>
                    <IconArrowRight className="w-[14px] h-[14px] text-faint shrink-0" />
                    <Avatar member={to} size={26} />
                    <span className="text-[13px] font-semibold truncate max-w-[70px]">{to.name}</span>
                    <span className="ml-auto text-[15px] font-extrabold tabular">{won(t.amount)}</span>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card>
            <CardHeader title="사람별 정리" />
            <div className="px-[12px] pb-[12px]">
              <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-[12px] px-[8px] pb-[6px] text-[11px] font-semibold text-faint">
                <span>이름</span>
                <span className="text-right">낸 돈</span>
                <span className="text-right">부담</span>
                <span className="text-right w-[76px]">차액</span>
              </div>
              {balances.map((b) => {
                const m = memberById.get(b.memberId)!;
                return (
                  <div
                    key={b.memberId}
                    className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-[12px] px-[8px] py-[8px] rounded-[10px] text-[13px] tabular hover:bg-subtle"
                  >
                    <span className="flex items-center gap-[6px] min-w-0">
                      <Avatar member={m} size={22} />
                      <span className="truncate">{m.name || "이름 없음"}</span>
                    </span>
                    <span className="text-right text-muted">{b.paid.toLocaleString("ko-KR")}</span>
                    <span className="text-right text-muted">{b.owed.toLocaleString("ko-KR")}</span>
                    <span
                      className={cn(
                        "text-right font-bold w-[76px]",
                        b.net > 0 ? "text-positive" : b.net < 0 ? "text-negative" : "text-faint"
                      )}
                    >
                      {b.net > 0 ? "+" : ""}
                      {b.net.toLocaleString("ko-KR")}
                    </span>
                  </div>
                );
              })}
              <p className="px-[8px] pt-[8px] text-[11px] text-faint">
                + 는 받을 돈, − 는 보낼 돈이에요. 1원 단위 나머지는 앞사람부터 1원씩 더 부담해요.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
