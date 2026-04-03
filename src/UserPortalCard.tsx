import { useEffect, useState } from "react";
import "./user-portal-card.css";

interface ProfileResponse {
  ok: boolean;
  user?: {
    id: number;
    stars: number;
    unlockedItems?: string[];
    activeSkin?: string;
  };
}

interface LeagueStatus {
  league: "BRONZE" | "SILVER" | "GOLD" | "DIAMOND";
  weeklyStars: number;
  icon: string;
}

interface YearlyReport {
  ok: boolean;
  bestMonthName?: string | null;
  bestMonthValue?: number;
}

interface Props {
  userId: number;
  onClose: () => void;
}

const backendUrl = import.meta.env.VITE_CHESS_BACKEND_URL ?? "http://127.0.0.1:4000";

export function UserPortalCard({ userId, onClose }: Props) {
  const [profile, setProfile] = useState<ProfileResponse["user"] | null>(null);
  const [league, setLeague] = useState<LeagueStatus | null>(null);
  const [report, setReport] = useState<YearlyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [sendingHighFive, setSendingHighFive] = useState(false);
  const [highFiveDone, setHighFiveDone] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [pRes, lRes, rRes] = await Promise.all([
          fetch(`${backendUrl}/api/profile?userId=${encodeURIComponent(String(userId))}`),
          fetch(`${backendUrl}/api/leagues/status?userId=${encodeURIComponent(String(userId))}`),
          fetch(`${backendUrl}/api/kids/yearly-report?userId=${encodeURIComponent(String(userId))}`),
        ]);

        const pData: ProfileResponse = await pRes.json();
        if (pRes.ok && pData.ok && pData.user) {
          setProfile(pData.user);
        }

        const lData: { ok: boolean } & Partial<LeagueStatus> = await lRes.json();
        if (lRes.ok && lData.ok && lData.league) {
          setLeague(lData as LeagueStatus);
        }

        const rData: YearlyReport = await rRes.json();
        if (rRes.ok && rData.ok) {
          setReport(rData);
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [userId]);

  const handleHighFive = async () => {
    if (sendingHighFive || highFiveDone) return;
    setSendingHighFive(true);
    try {
      const fromUserId = 1;
      const res = await fetch(`${backendUrl}/api/social/high-five`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromUserId, toUserId: userId }),
      });
      const data: { ok: boolean } & { error?: string } = await res.json();
      if (res.ok && data.ok) {
        setHighFiveDone(true);
      }
    } catch {
      // ignore
    } finally {
      setSendingHighFive(false);
    }
  };

  const avatarLetter = (profile?.id ? String(profile.id) : "?").slice(-1) || "?";

  return (
    <div className="upc-backdrop" onClick={onClose}>
      <div className="upc-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="upc-close" onClick={onClose}>
          ×
        </button>
        <div className="upc-header">
          <div className="upc-avatar">{avatarLetter}</div>
          <div className="upc-header-text">
            <div className="upc-name">Игрок #{profile?.id ?? userId}</div>
            {league && (
              <div className="upc-league">
                {league.icon} {league.league}
              </div>
            )}
          </div>
        </div>
        {loading && <div className="upc-section">Загружаем профиль…</div>}
        {!loading && (
          <>
            <div className="upc-section">
              <div className="upc-label">Текущая лига</div>
              <div className="upc-value">
                {league ? (
                  <>
                    <span className="upc-pill">
                      {league.icon} {league.league}
                    </span>
                    <span className="upc-sub">Звёзд за неделю: {league.weeklyStars}</span>
                  </>
                ) : (
                  "—"
                )}
              </div>
            </div>
            <div className="upc-section">
              <div className="upc-label">Активный скин доски</div>
              <div className="upc-value">
                <span className="upc-pill">{profile?.activeSkin ?? "classic"}</span>
              </div>
            </div>
            <div className="upc-section">
              <div className="upc-label">Ударный месяц</div>
              <div className="upc-value">
                {report?.bestMonthName ? (
                  <>
                    <span className="upc-pill">{report.bestMonthName}</span>
                    {typeof report.bestMonthValue === "number" && report.bestMonthValue > 0 && (
                      <span className="upc-sub">⭐ {report.bestMonthValue}</span>
                    )}
                  </>
                ) : (
                  "—"
                )}
              </div>
            </div>
            <div className="upc-footer">
              <button
                type="button"
                className="upc-highfive"
                onClick={handleHighFive}
                disabled={sendingHighFive || highFiveDone}
              >
                {highFiveDone ? "Дал пять 👋" : "Дать пять 👋 (+5⭐)"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

