import { useState } from "react";
import { useStore } from "../lib/store";
import { Avatar, Button, Modal } from "./ui";

/** 링크로 처음 들어온 사람에게 멤버 중 누구인지 묻는다. 날짜 칠하기·투표의 주체가 된다. */
export function WhoAmI({ onAddSelf }: { onAddSelf: () => void }) {
  const { trip, me, setMe, openedFromLink } = useStore();
  const [dismissed, setDismissed] = useState<string | null>(null);

  const open = openedFromLink && !me && trip.members.length > 0 && dismissed !== trip.id;
  const close = () => setDismissed(trip.id);

  return (
    <Modal
      open={open}
      onClose={close}
      title="누구세요?"
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            구경만 할게요
          </Button>
          <Button
            onClick={() => {
              close();
              onAddSelf();
            }}
          >
            목록에 없어요
          </Button>
        </>
      }
    >
      <p className="mb-[14px] text-[14px] text-muted">
        <b className="text-ink">{trip.title}</b>에 초대받았어요. 내 이름을 고르면 가능한 날짜를 칠하고
        장소에 투표할 수 있어요.
      </p>
      <div className="grid grid-cols-2 gap-[8px]">
        {trip.members.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMe(m.id)}
            className="flex items-center gap-[10px] h-[52px] px-[12px] rounded-[14px] border border-line text-left text-[15px] font-semibold hover:bg-subtle"
          >
            <Avatar member={m} size={30} />
            <span className="truncate">{m.name || "이름 없음"}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
