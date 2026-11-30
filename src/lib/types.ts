export type Member = {
  id: string;
  name: string;
  color: string;
};

export type Place = {
  id: string;
  name: string;
  memo: string;
  link: string;
  /** 투표한 멤버 id */
  votes: string[];
};

export type ItineraryItem = {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm, 비어 있으면 시간 미정 */
  time: string;
  title: string;
  memo: string;
};

export type ExpenseCategory =
  | "food"
  | "transport"
  | "stay"
  | "fuel"
  | "activity"
  | "etc";

export type Expense = {
  id: string;
  title: string;
  category: ExpenseCategory;
  /** 원 단위 정수 */
  amount: number;
  payerId: string;
  /** 이 지출을 나눠 낼 멤버 id */
  participantIds: string[];
};

export type TransportMode = "public" | "car";

export type Trip = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  members: Member[];
  /** 멤버 id → 가능한 날짜(YYYY-MM-DD) 목록 */
  availability: Record<string, string[]>;
  places: Place[];
  confirmedPlaceId: string | null;
  startDate: string | null;
  endDate: string | null;
  accommodation: string;
  transport: TransportMode;
  driverId: string | null;
  itinerary: ItineraryItem[];
  expenses: Expense[];
  /**
   * 멤버 id → 그 멤버가 자기 날짜·투표를 마지막으로 바꾼 시각.
   * 친구들이 각자 보낸 링크를 합칠 때 사람별로 최신 입력을 고르는 데 쓴다.
   */
  stamps: Record<string, number>;
};

export type TabId =
  | "overview"
  | "members"
  | "calendar"
  | "places"
  | "itinerary"
  | "expenses";
