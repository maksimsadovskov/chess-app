import { useEffect, useRef, useState } from "react";
import "./friends-bar.css";

type Friend = {
  id: number;
  name: string;
  avatar: string | null;
  leagueIcon?: string | null;
  lastActiveAt?: string | null;
  isOnline?: boolean;
};

interface Props {
  telegramId: number | null;
  onOpenPortal: (userId: number) => void;
}

const backendUrl =
  import.meta.env.VITE_CHESS_BACKEND_URL && import.meta.env.VITE_CHESS_BACKEND_URL !== "undefined"
    ? import.meta.env.VITE_CHESS_BACKEND_URL
    : "http://127.0.0.1:4000";

export function FriendsBar({ telegramId, onOpenPortal }: Props) {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [statusOverId, setStatusOverId] = useState<number | null>(null);
  const longPressTimer = useRef<number | null>(null);
  const longPressTriggered = useRef(false);

  useEffect(() => {
    if (!telegramId) return;
    const load = async () => {
      try {
        const res = await fetch(
          `${backendUrl}/api/kids/friends-progress?userId=${encodeURIComponent(
            String(telegramId)
          )}`
        );
        const data: {
          ok: boolean;
          friends?: Array<{
            id: number;
            name: string;
            avatar: string | null;
            leagueIcon?: string | null;
            lastActiveAt?: string | null;
            isOnline?: boolean;
          }>;
        } = await res.json();
        if (!res.ok || !data.ok || !Array.isArray(data.friends)) return;
        setFriends(data.friends);
      } catch {
        // ignore
      }
    };
    load();
  }, [telegramId]);

  const handleHighFiveQuick = async (friendId: number) => {
    try {
      setStatusText("Отправлено 👋");
      setStatusOverId(friendId);
      try {
        (window as any).Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("medium");
      } catch {
        // ignore
      }
      await fetch(`${backendUrl}/api/social/high-five`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromUserId: 1,
          toUserId: friendId,
        }),
      });
      setTimeout(() => {
        setStatusText(null);
        setStatusOverId(null);
      }, 1500);
    } catch {
      setTimeout(() => {
        setStatusText(null);
        setStatusOverId(null);
      }, 1500);
    }
  };

  const bindLongPressHandlers = (friendId: number) => {
    const start = () => {
      longPressTriggered.current = false;
      if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
      longPressTimer.current = window.setTimeout(() => {
        longPressTriggered.current = true;
        handleHighFiveQuick(friendId);
      }, 600);
    };
    const clear = () => {
      if (longPressTimer.current) {
        window.clearTimeout(longPressTimer.current);
        longPressTimer.current = null;
      }
    };
    return {
      onMouseDown: start,
      onMouseUp: clear,
      onMouseLeave: clear,
      onTouchStart: start,
      onTouchEnd: clear,
      onTouchCancel: clear,
    };
  };

  const isFriendOnline = (f: Friend) => {
    if (typeof f.isOnline === "boolean") return f.isOnline;
    if (!f.lastActiveAt) return false;
    const last = new Date(f.lastActiveAt).getTime();
    if (Number.isNaN(last)) return false;
    const diffMs = Date.now() - last;
    return diffMs <= 5 * 60 * 1000;
  };

  if (!friends || friends.length === 0) {
    return (
      <div className="friends-bar">
        <div className="friends-bar-inner friends-bar-empty">
          <button
            type="button"
            className="friends-avatar-btn"
            onClick={() => {
              try {
                (window as any).Telegram?.WebApp?.openTelegramLink?.(
                  "https://t.me/"
                );
              } catch {
                // ignore
              }
            }}
          >
            <div className="friends-avatar friends-avatar-empty">＋</div>
          </button>
          <span className="friends-empty-text">Позови друзей! 🧩</span>
        </div>
      </div>
    );
  }

  return (
    <div className="friends-bar">
      <div className="friends-bar-inner">
        {friends.map((f) => {
          const online = isFriendOnline(f);
          return (
            <button
              key={f.id}
              type="button"
              className="friends-avatar-btn"
              onClick={() => {
                if (longPressTriggered.current) return;
                onOpenPortal(f.id);
              }}
              {...bindLongPressHandlers(f.id)}
            >
              <div className="friends-avatar">
                {f.avatar ? <img src={f.avatar} alt={f.name} /> : <span>{f.name.slice(0, 1)}</span>}
                {online && <span className="friends-status-dot" />}
                {statusOverId === f.id && (
                  <div className="friends-highfive-pop">👋 +5⭐</div>
                )}
              </div>
              <span className="friends-league-icon">{f.leagueIcon ?? "🥉"}</span>
            </button>
          );
        })}
        {statusText && <span className="friends-status-text">{statusText}</span>}
      </div>
    </div>
  );
}

