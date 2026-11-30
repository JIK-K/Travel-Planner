import {
  useEffect,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { useStore } from "../lib/store";
import type { Member } from "../lib/types";
import { cn, tint } from "../lib/util";
import { IconX } from "./icons";

// ---------------------------------------------------------------- Button

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "soft";
  size?: "sm" | "md" | "icon" | "icon-sm";
};

const BUTTON_VARIANTS = {
  primary: "bg-accent text-accent-ink hover:bg-accent-strong",
  secondary: "bg-surface border border-line text-ink hover:bg-subtle",
  soft: "bg-accent-soft text-accent hover:bg-accent/15",
  ghost: "text-muted hover:bg-subtle hover:text-ink",
  danger: "text-negative hover:bg-negative/10",
};

const BUTTON_SIZES = {
  sm: "h-[32px] px-[10px] text-[13px] rounded-[9px]",
  md: "h-[40px] px-[14px] text-[14px] rounded-[11px]",
  icon: "h-[36px] w-[36px] rounded-[10px]",
  "icon-sm": "h-[28px] w-[28px] rounded-[8px]",
};

export function Button({
  variant = "secondary",
  size = "md",
  className,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      className={cn(
        "inline-flex items-center justify-center gap-[6px] font-semibold whitespace-nowrap select-none transition-colors",
        "disabled:opacity-40 disabled:pointer-events-none",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className
      )}
    />
  );
}

// ---------------------------------------------------------------- Form

const FIELD_BASE =
  "w-full rounded-[11px] border border-line bg-surface px-[12px] text-[14px] text-ink placeholder:text-faint outline-none transition focus:border-accent focus:ring-[3px] focus:ring-accent/15";

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cn(FIELD_BASE, "h-[40px]", className)} />;
}

export function Textarea({
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      rows={2}
      {...rest}
      className={cn(FIELD_BASE, "py-[9px] resize-none leading-[1.5]", className)}
    />
  );
}

export function Select({
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={cn(FIELD_BASE, "h-[40px] pr-[32px] select-chevron", className)}>
      {children}
    </select>
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("flex flex-col gap-[6px] min-w-0", className)}>
      <span className="text-[13px] font-medium text-muted">
        {label}
        {hint && <span className="ml-[6px] font-normal text-faint">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

// ---------------------------------------------------------------- Layout

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("bg-surface border border-line rounded-[18px]", className)}>
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-[12px] px-[20px] pt-[18px] pb-[12px]">
      <div className="min-w-0">
        <h3 className="text-[15px] font-bold">{title}</h3>
        {description && <p className="mt-[2px] text-[13px] text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-[12px] mb-[20px] md:mb-[28px]">
      <div className="min-w-0">
        <h1 className="text-[22px] md:text-[26px] font-bold tracking-[-0.02em]">{title}</h1>
        {description && <p className="mt-[4px] text-[14px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-[8px] flex-wrap">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center px-[24px] py-[48px]">
      <div className="flex items-center justify-center w-[52px] h-[52px] rounded-[16px] bg-accent-soft text-accent mb-[14px]">
        {icon}
      </div>
      <p className="text-[16px] font-bold">{title}</p>
      {description && (
        <p className="mt-[4px] text-[14px] text-muted max-w-[340px]">{description}</p>
      )}
      {action && <div className="mt-[18px]">{action}</div>}
    </div>
  );
}

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: "neutral" | "accent" | "positive" | "negative";
  className?: string;
  children: ReactNode;
}) {
  const tones = {
    neutral: "bg-subtle text-muted",
    accent: "bg-accent-soft text-accent",
    positive: "bg-positive/12 text-positive",
    negative: "bg-negative/10 text-negative",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-[4px] h-[22px] px-[8px] rounded-full text-[12px] font-semibold whitespace-nowrap",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={cn("inline-flex p-[3px] rounded-[12px] bg-subtle", className)} role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "inline-flex items-center gap-[6px] h-[32px] px-[12px] rounded-[9px] text-[13px] font-semibold transition-colors",
            value === o.value
              ? "bg-surface text-ink shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
              : "text-muted hover:text-ink"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Members

export function Avatar({ member, size = 28 }: { member: Member; size?: number }) {
  const initial = member.name.trim().charAt(0) || "?";
  return (
    <span
      title={member.name}
      className="inline-flex items-center justify-center rounded-full text-white font-bold shrink-0 select-none"
      style={{
        background: member.color,
        width: size,
        height: size,
        fontSize: Math.round(size * 0.44),
      }}
    >
      {initial}
    </span>
  );
}

export function AvatarStack({
  members,
  max = 5,
  size = 26,
}: {
  members: Member[];
  max?: number;
  size?: number;
}) {
  const shown = members.slice(0, max);
  const rest = members.length - shown.length;
  return (
    <span className="inline-flex items-center">
      {shown.map((m, i) => (
        <span
          key={m.id}
          className={cn("rounded-full ring-2 ring-surface", i > 0 && "-ml-[7px]")}
        >
          <Avatar member={m} size={size} />
        </span>
      ))}
      {rest > 0 && (
        <span
          className="-ml-[7px] inline-flex items-center justify-center rounded-full ring-2 ring-surface bg-subtle text-muted text-[11px] font-bold"
          style={{ width: size, height: size }}
        >
          +{rest}
        </span>
      )}
    </span>
  );
}

/** "나는 누구?" 선택. 날짜 입력·투표의 주체. */
export function MePicker({ label = "나는" }: { label?: string }) {
  const { trip, me, setMe } = useStore();
  if (trip.members.length === 0) return null;
  return (
    <div className="flex items-center gap-[6px] flex-wrap">
      <span className="text-[13px] font-medium text-muted mr-[2px]">{label}</span>
      {trip.members.map((m) => {
        const active = me?.id === m.id;
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => setMe(m.id)}
            aria-pressed={active}
            className={cn(
              "inline-flex items-center gap-[6px] h-[32px] pl-[4px] pr-[11px] rounded-full text-[13px] transition-colors",
              active ? "font-bold text-ink" : "text-muted border border-line hover:bg-subtle"
            )}
            style={
              active
                ? { background: tint(m.color, 16), boxShadow: `inset 0 0 0 1.5px ${m.color}` }
                : undefined
            }
          >
            <Avatar member={m} size={24} />
            {m.name || "이름 없음"}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- Modal

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-[12px]">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative w-full max-w-[440px] bg-surface rounded-[20px] shadow-[0_20px_60px_rgba(0,0,0,0.25)] animate-pop"
      >
        <div className="flex items-center justify-between px-[20px] pt-[18px]">
          <h2 className="text-[17px] font-bold">{title}</h2>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="닫기">
            <IconX />
          </Button>
        </div>
        <div className="px-[20px] py-[14px]">{children}</div>
        {footer && (
          <div className="flex flex-col-reverse md:flex-row md:justify-end gap-[8px] px-[20px] pb-[20px]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
