import { useEffect, useState } from "react";
import { subscribeToast } from "../lib/util";

type Item = { id: number; message: string };
let seq = 0;

export function Toaster() {
  const [items, setItems] = useState<Item[]>([]);

  useEffect(
    () =>
      subscribeToast((message) => {
        const id = ++seq;
        setItems((list) => [...list.slice(-2), { id, message }]);
        setTimeout(() => setItems((list) => list.filter((i) => i.id !== id)), 2800);
      }),
    []
  );

  return (
    <div
      aria-live="polite"
      className="fixed z-[60] left-1/2 -translate-x-1/2 bottom-[84px] md:bottom-[28px] flex flex-col items-center gap-[8px] pointer-events-none w-[calc(100%-32px)] max-w-[420px]"
    >
      {items.map((i) => (
        <div
          key={i.id}
          className="px-[16px] py-[11px] rounded-[14px] bg-ink text-bg text-[14px] font-medium shadow-[0_10px_30px_rgba(0,0,0,0.2)] animate-pop"
        >
          {i.message}
        </div>
      ))}
    </div>
  );
}
