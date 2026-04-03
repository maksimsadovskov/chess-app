import { useEffect, useState } from "react";
import "./kids-live-ticker.css";

type GlobalEventType = "KIDS_RECORD" | "kids_record" | "wheel_jackpot" | "league_upgrade" | string;

type GlobalEventItem = {
  id: number;
  userId: number;
  userName: string;
  type: GlobalEventType;
  message: string;
  createdAt: string;
};

const CHESS_BACKEND_URL = import.meta.env.VITE_CHESS_BACKEND_URL ?? "http://127.0.0.1:4000";

/** В dev по умолчанию не дергаем :4000 (нет net::ERR_CONNECTION_REFUSED в консоли). Включить: VITE_ENABLE_LIVE_TICKER=true */
const TICKER_DISABLED =
  import.meta.env.VITE_DISABLE_LIVE_TICKER === "1" ||
  import.meta.env.VITE_DISABLE_LIVE_TICKER === "true" ||
  (import.meta.env.DEV && import.meta.env.VITE_ENABLE_LIVE_TICKER !== "true");

export function KidsLiveTicker() {
  const [items, setItems] = useState<GlobalEventItem[]>([]);
  const [visible, setVisible] = useState(false);

  /** true — сервер ответил (даже с пустым списком); false — сеть/4000 не поднят */
  const load = async (): Promise<boolean> => {
    try {
      const res = await fetch(`${CHESS_BACKEND_URL}/api/global/ticker`);
      const data: { ok: boolean; items?: GlobalEventItem[] } = await res.json();
      if (!res.ok || !data.ok || !Array.isArray(data.items)) {
        setItems([]);
        setVisible(false);
        return true;
      }
      const valid = data.items.filter(
        (it) => typeof it.userId === "number" && typeof it.userName === "string"
      );
      setItems(valid);
      setVisible(valid.length > 0);
      return true;
    } catch {
      setItems([]);
      setVisible(false);
      return false;
    }
  };

  useEffect(() => {
    if (TICKER_DISABLED) return;

    let intervalId: ReturnType<typeof setInterval> | undefined;

    const start = async () => {
      const ok = await load();
      // Не спамим консоль: если chess-backend на :4000 не запущен, один неуспешный fetch
      // и без интервала. После запуска Node — обнови страницу.
      if (ok) {
        intervalId = window.setInterval(() => void load(), 25000);
      }
    };

    void start();
    return () => {
      if (intervalId !== undefined) window.clearInterval(intervalId);
    };
  }, []);

  if (TICKER_DISABLED || !visible || items.length === 0) {
    return null;
  }

  const iconFor = (type: GlobalEventType) => {
    if (type === "wheel_jackpot") return "⚡️";
    if (type === "league_upgrade") return "🏆";
    if (type === "KIDS_RECORD" || type === "kids_record") return "🤖";
    return "✨";
  };

  const latest = items[0];

  return (
    <div className="kids-live-ticker">
      <div className="kids-live-ticker-inner">
        <span className="kids-live-ticker-icon">{iconFor(latest.type)}</span>
        <span className="kids-live-ticker-user">{latest.userName}</span>
        <span className="kids-live-ticker-message">{latest.message}</span>
      </div>
    </div>
  );
}

