import { useEffect, useRef, useState, type ReactNode } from "react";
import { useStore } from "../lib/store";
import type { TabId } from "../lib/types";
import { cn, copyText, toast } from "../lib/util";
import {
  IconCalendar,
  IconCheck,
  IconChevronDown,
  IconHeart,
  IconHome,
  IconPin,
  IconPlus,
  IconRoute,
  IconShare,
  IconUsers,
  IconWallet,
} from "./icons";
import { Button } from "./ui";

const NAV: { id: TabId; label: string; Icon: (p: { className?: string }) => ReactNode }[] = [
  { id: "overview", label: "홈", Icon: IconHome },
  { id: "members", label: "멤버", Icon: IconUsers },
  { id: "calendar", label: "날짜", Icon: IconCalendar },
  { id: "places", label: "장소", Icon: IconPin },
  { id: "itinerary", label: "일정", Icon: IconRoute },
  { id: "expenses", label: "정산", Icon: IconWallet },
];

export function Shell({
  tab,
  onTab,
  children,
}: {
  tab: TabId;
  onTab: (t: TabId) => void;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh md:flex">
      {/* 데스크톱 사이드바 */}
      <aside className="hidden md:flex sticky top-0 h-dvh w-[252px] shrink-0 flex-col gap-[18px] border-r border-line bg-surface px-[14px] py-[18px]">
        <Logo />
        <TripSwitcher onCreated={() => onTab("overview")} />
        <nav className="flex flex-col gap-[2px]">
          {NAV.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onTab(id)}
              aria-current={tab === id ? "page" : undefined}
              className={cn(
                "flex items-center gap-[10px] h-[40px] px-[12px] rounded-[11px] text-[14px] font-semibold transition-colors",
                tab === id
                  ? "bg-accent-soft text-accent"
                  : "text-muted hover:bg-subtle hover:text-ink"
              )}
            >
              <Icon />
              {label}
            </button>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-[8px]">
          <ShareButton />
          <DonateLink />
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        {/* 모바일 상단바 */}
        <header className="md:hidden sticky top-0 z-30 flex items-center gap-[8px] h-[56px] px-[12px] border-b border-line bg-surface/90 backdrop-blur-md">
          <TripSwitcher compact onCreated={() => onTab("overview")} />
          <SyncBadge dotOnly />
          <ShareButton compact />
        </header>

        <main className="flex-1 w-full max-w-[1180px] mx-auto px-[16px] md:px-[36px] pt-[20px] md:pt-[36px] pb-[104px] md:pb-[48px]">
          {children}
        </main>
      </div>

      {/* 모바일 하단 탭 */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-6 border-t border-line bg-surface/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
        {NAV.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onTab(id)}
            aria-current={tab === id ? "page" : undefined}
            className={cn(
              "flex flex-col items-center justify-center gap-[3px] h-[60px] text-[11px] font-semibold",
              tab === id ? "text-accent" : "text-faint"
            )}
          >
            <Icon className="w-[21px] h-[21px]" />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}

function Logo() {
  return (
    <div className="flex items-center gap-[10px] px-[6px]">
      <span className="flex items-center justify-center w-[32px] h-[32px] rounded-[10px] bg-accent text-accent-ink text-[15px] font-black">
        N
      </span>
      <div className="leading-[1.2]">
        <p className="text-[16px] font-extrabold tracking-[-0.02em]">여행N빵</p>
        <p className="text-[11px] text-faint">계획부터 정산까지</p>
      </div>
    </div>
  );
}

function TripSwitcher({ compact, onCreated }: { compact?: boolean; onCreated: () => void }) {
  const { recents, trip, selectTrip, createTrip } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  return (
    <div ref={ref} className={cn("relative", compact && "flex-1 min-w-0")}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cn(
          "flex items-center gap-[8px] w-full text-left rounded-[12px] transition-colors hover:bg-subtle",
          compact ? "h-[40px] px-[8px]" : "h-[48px] px-[12px] border border-line"
        )}
      >
        <span className="flex-1 min-w-0">
          {!compact && <span className="block text-[11px] text-faint">현재 여행</span>}
          <span className="block truncate text-[15px] font-bold">{trip.title}</span>
        </span>
        <IconChevronDown className="w-[16px] h-[16px] text-muted shrink-0" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 md:right-auto md:w-[240px] top-[calc(100%+6px)] z-40 p-[6px] rounded-[14px] border border-line bg-surface shadow-[0_12px_32px_rgba(0,0,0,0.14)] animate-pop">
          <p className="px-[10px] pt-[4px] pb-[6px] text-[11px] font-semibold text-faint">
            이 기기에서 연 여행
          </p>
          <div className="max-h-[280px] overflow-auto">
            {recents.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  selectTrip(t.id);
                  setOpen(false);
                }}
                className="flex items-center gap-[8px] w-full h-[38px] px-[10px] rounded-[9px] text-left text-[14px] hover:bg-subtle"
              >
                <span className="flex-1 truncate">{t.title}</span>
                {t.id === trip.id && <IconCheck className="w-[16px] h-[16px] text-accent" />}
              </button>
            ))}
          </div>
          <div className="my-[4px] h-px bg-line" />
          <button
            type="button"
            onClick={() => {
              createTrip("새 여행");
              setOpen(false);
              onCreated();
            }}
            className="flex items-center gap-[8px] w-full h-[38px] px-[10px] rounded-[9px] text-[14px] font-semibold text-accent hover:bg-accent-soft"
          >
            <IconPlus className="w-[16px] h-[16px]" />새 여행 만들기
          </button>
        </div>
      )}
    </div>
  );
}

function SyncBadge({ dotOnly }: { dotOnly?: boolean }) {
  const { sync } = useStore();
  const label = { saved: "저장됨", saving: "저장 중…", offline: "오프라인 · 연결되면 저장" }[sync];
  return (
    <span
      className="inline-flex items-center gap-[6px] text-[12px] text-faint whitespace-nowrap"
      title={label}
      role="status"
      aria-label={label}
    >
      <span
        className={cn(
          "w-[7px] h-[7px] rounded-full",
          sync === "saved" ? "bg-positive" : sync === "saving" ? "bg-accent animate-pulse" : "bg-negative"
        )}
      />
      {!dotOnly && label}
    </span>
  );
}

function ShareButton({ compact }: { compact?: boolean }) {
  const { trip, shareUrl } = useStore();

  const share = async () => {
    const url = shareUrl();
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (touch && navigator.share) {
      try {
        await navigator.share({ title: `여행N빵 · ${trip.title}`, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    const ok = await copyText(url);
    toast(ok ? "공유 링크를 복사했어요. 친구에게 보내 주세요!" : "링크 복사에 실패했어요");
  };

  if (compact) {
    return (
      <Button variant="soft" size="sm" onClick={share}>
        <IconShare className="w-[16px] h-[16px]" />
        공유
      </Button>
    );
  }
  return (
    <div className="rounded-[14px] bg-accent-soft p-[14px]">
      <div className="flex items-center justify-between gap-[8px]">
        <p className="text-[13px] font-bold text-accent">같이 편집하기</p>
        <SyncBadge />
      </div>
      <p className="mt-[2px] mb-[10px] text-[12px] text-muted leading-[1.5]">
        링크를 단톡방에 올리면 모두가 함께 수정하고, 바뀐 내용이 실시간으로 보여요.
      </p>
      <Button variant="primary" size="sm" className="w-full" onClick={share}>
        <IconShare className="w-[16px] h-[16px]" />
        링크 복사
      </Button>
    </div>
  );
}

function DonateLink() {
  return (
    <a
      href="https://www.buymeacoffee.com/dnswlrsla"
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-[8px] h-[36px] px-[12px] rounded-[10px] text-[13px] text-muted hover:bg-subtle hover:text-ink"
    >
      <IconHeart className="w-[16px] h-[16px]" />
      개발자에게 커피 한 잔
    </a>
  );
}
