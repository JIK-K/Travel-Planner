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

/** 이 길이를 넘으면 일부 메신저에서 링크가 잘릴 수 있다 */
const LONG_URL = 8000;

function ShareButton({ compact }: { compact?: boolean }) {
  const { trip, flushUrl, urlLength } = useStore();

  const share = async () => {
    const url = await flushUrl();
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
      <p className="text-[13px] font-bold text-accent">이 주소가 곧 여행이에요</p>
      <p className="mt-[2px] mb-[10px] text-[12px] text-muted leading-[1.5]">
        모든 내용이 링크에 저장돼요. 친구가 날짜·투표를 입력하고 링크를 다시 보내 주면, 열기만 해도
        합쳐져요.
      </p>
      <Button variant="primary" size="sm" className="w-full" onClick={share}>
        <IconShare className="w-[16px] h-[16px]" />
        링크 복사
      </Button>
      {urlLength > LONG_URL && (
        <p className="mt-[8px] text-[11px] text-negative leading-[1.5]">
          링크가 길어요({urlLength.toLocaleString()}자). 일부 메신저에서 잘릴 수 있어요.
        </p>
      )}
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
