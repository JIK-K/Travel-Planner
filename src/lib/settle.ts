import type { Expense, Member } from "./types";

export type Balance = {
  memberId: string;
  /** 실제로 결제한 금액 */
  paid: number;
  /** 본인이 부담해야 할 금액 */
  owed: number;
  /** paid - owed. 양수면 받을 돈, 음수면 보낼 돈 */
  net: number;
};

export type Transfer = { from: string; to: string; amount: number };

/** amount를 n명에게 원 단위로 나눈다. 나머지는 앞사람부터 1원씩. */
export function splitAmount(amount: number, n: number): number[] {
  const base = Math.floor(amount / n);
  const rest = amount - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0));
}

export function computeBalances(
  members: Member[],
  expenses: Expense[]
): Balance[] {
  const map = new Map(
    members.map((m) => [m.id, { memberId: m.id, paid: 0, owed: 0, net: 0 }])
  );

  for (const e of expenses) {
    const payer = map.get(e.payerId);
    const participants = e.participantIds.filter((id) => map.has(id));
    if (!payer || participants.length === 0 || e.amount <= 0) continue;

    payer.paid += e.amount;
    splitAmount(e.amount, participants.length).forEach((share, i) => {
      map.get(participants[i])!.owed += share;
    });
  }

  return [...map.values()].map((b) => ({ ...b, net: b.paid - b.owed }));
}

/** 순잔액 기준으로 송금 횟수를 최소화한 정산 목록 */
export function computeTransfers(balances: Balance[]): Transfer[] {
  const creditors = balances
    .filter((b) => b.net > 0)
    .map((b) => ({ id: b.memberId, amount: b.net }))
    .sort((a, b) => b.amount - a.amount);
  const debtors = balances
    .filter((b) => b.net < 0)
    .map((b) => ({ id: b.memberId, amount: -b.net }))
    .sort((a, b) => b.amount - a.amount);

  const transfers: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].amount, creditors[j].amount);
    transfers.push({ from: debtors[i].id, to: creditors[j].id, amount });
    debtors[i].amount -= amount;
    creditors[j].amount -= amount;
    if (debtors[i].amount === 0) i++;
    if (creditors[j].amount === 0) j++;
  }
  return transfers;
}
