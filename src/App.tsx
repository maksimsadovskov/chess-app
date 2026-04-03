import {
  useEffect,
  useLayoutEffect,
  useState,
  useRef,
  useMemo,
  useCallback,
  lazy,
  Suspense,
} from "react";
import { createPortal } from "react-dom";
import type { CSSProperties } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import { KidsLiveTicker } from "./KidsLiveTicker";
import { KidsTeachHintsOverlay, type TeachSegment } from "./KidsTeachHintsOverlay";
import { buildPieceTeachSegments } from "./pieceTeachGeometry";
import { getCastlingAvailability } from "./castlingAvailability";
import {
  RibbonBishopActive,
  RibbonKnightActive,
  RibbonLockedGoalRing,
  RibbonPawnDone,
} from "./ribbon/RibbonPieces";
import "./App.css";

const AppShellLayout = lazy(async () => {
  const m = await import("./shell/AppShellLayout");
  return { default: m.AppShellLayout };
});

type PuzzleResponse = {
  puzzle_id: string;
  level: string;
  fen: string;
  side_to_move: "white" | "black";
  description: string;
  max_attempts: number;
};

type CheckMoveResponse = {
  correct: boolean;
  game_over: boolean;
  message: string;
  undo_move: boolean;
  hint_level?: number;
  solution_uci?: string;
};

type SuccessPhase = "success" | "wheel" | "bonus";
type WheelKind = "normal" | "gold";

/**
 * Рокировка в UI: в пути чемпиона (daily, source=champion) задания по подбору без рокировок — кнопки не показываем.
 * Вне чемпиона — для уровней «мат в 1/2/3 полных хода» (kitten/owl/robot), если в FEN рокировка легальна.
 */
function castlingUiAllowed(isDailyMode: boolean, level: string): boolean {
  if (isDailyMode) return false;
  return level === "kitten" || level === "owl" || level === "robot";
}

// Функция для определения backend URL в зависимости от окружения
function getBackendUrl(): string {
  const isTelegramWebApp = typeof window !== 'undefined' && window.Telegram?.WebApp;
  const isProduction = typeof window !== 'undefined' && 
    window.location.hostname !== 'localhost' && 
    window.location.hostname !== '127.0.0.1';
  
  let backendUrl = import.meta.env.VITE_BACKEND_URL;
  
  // Если переменная окружения не задана, определяем автоматически
  if (!backendUrl || backendUrl === "undefined" || backendUrl.includes("undefined")) {
    if (isProduction || isTelegramWebApp) {
      // Для продакшена используем Railway backend
      backendUrl = "https://kids-chess-backend-production.up.railway.app";
    } else {
      // Для локальной разработки
      backendUrl = "http://localhost:8000";
    }
  }
  
  return backendUrl;
}

/** Подсказка «как ходит фигура» — рисуется отдельным SVG (KidsTeachHintsOverlay), не стрелками библиотеки */
type PieceTeachOverlay = {
  from: string;
  segments: TeachSegment[];
};

/** Лимит линий на доске (ферзь в центре — до ~27 клеток) */
const MAX_TEACH_ARROWS = 48;

/** Ширина/высота доски в px — обёртка должна иметь тот же размер, иначе absolute-SVG с нулевой высотой родителя не совпадает с полем */
const BOARD_WIDTH_PX = 320;

function buildPieceTeachOverlay(fen: string, fromSquare: string): PieceTeachOverlay | null {
  const segments = buildPieceTeachSegments(fen, fromSquare);
  if (!segments?.length) return null;
  return { from: fromSquare, segments: segments.slice(0, MAX_TEACH_ARROWS) };
}

function streakDaysLabel(n: number): string {
  const m100 = n % 100;
  const m10 = n % 10;
  if (m100 >= 11 && m100 <= 14) return `${n} дней подряд`;
  if (m10 === 1) return `${n} день подряд`;
  if (m10 >= 2 && m10 <= 4) return `${n} дня подряд`;
  return `${n} дней подряд`;
}

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

function readMultiplierFromStorage(): number {
  try {
    const raw = window.localStorage.getItem("kids_daily_multiplier_v1");
    if (!raw) return 1;
    const parsed = JSON.parse(raw) as { dayKey?: string; value?: number };
    if (parsed.dayKey !== getTodayKey()) return 1;
    const value = Number(parsed.value);
    if (!Number.isFinite(value) || value < 1) return 1;
    return value;
  } catch {
    return 1;
  }
}

function persistMultiplierToStorage(value: number): void {
  try {
    window.localStorage.setItem(
      "kids_daily_multiplier_v1",
      JSON.stringify({ dayKey: getTodayKey(), value })
    );
  } catch {
    // ignore storage failures
  }
}

/** Короткий «та-да» при открытии окна успеха (без зависимостей, Web Audio API). */
function playSuccessTaDaSound(): void {
  try {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    void ctx.resume?.();
    const now = ctx.currentTime;
    const beep = (freq: number, t0: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    };
    beep(659.25, now, 0.1);
    beep(783.99, now + 0.12, 0.14);
  } catch {
    // нет звука — не мешаем игре
  }
}

function playWheelTickSound(): void {
  try {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    void ctx.resume?.();
    const now = ctx.currentTime;
    for (let i = 0; i < 8; i += 1) {
      const t = now + i * 0.05;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(820 - i * 25, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.05, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.05);
    }
  } catch {
    // ignore
  }
}

function App() {
  const searchParams = new URLSearchParams(
    typeof window !== "undefined" ? window.location.search : ""
  );
  const levelFromQuery = searchParams.get("level") ?? "kitten";
  const sourceFromQuery = searchParams.get("source") ?? "";
  const returnUrl =
    searchParams.get("returnUrl") ??
    `${typeof window !== "undefined" ? window.location.origin : ""}/?startMode=campaign`;
  const isDailyMode = sourceFromQuery === "champion";
  const preferredVoiceLang =
    (searchParams.get("lang") ||
      (window as any).Telegram?.WebApp?.initDataUnsafe?.user?.language_code ||
      "ru"
    )
      .toString()
      .slice(0, 2)
      .toLowerCase();
  const welcomeSpokenRef = useRef(false);
  const pendingWelcomeRef = useRef<string | null>(null);

  const DEBUG = false;
  if (DEBUG) {
    console.log("[KidsChessBoard] init", {
      levelFromQuery,
      sourceFromQuery,
      isDailyMode,
      returnUrl,
      user: searchParams.get("user"),
    });
  }

  // Telegram user id приходит в query как `user` (из chess-frontend/CampaignMap).
  // Он нужен, чтобы сохранить факт прохождения уровня на chess-backend (порт 4000).
  const telegramIdFromQuery = (() => {
    const raw = searchParams.get("user");
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : null;
  })();

  const CHESS_BACKEND_URL = import.meta.env.VITE_CHESS_BACKEND_URL ?? "http://127.0.0.1:4000";

  /** Счётчик дня для колеса удачи (/api/kids/spin-wheel) и прогресс кампании — см. chess-backend POST /api/kids/progress */
  async function reportChessBackendProgress(payload: {
    telegramId: number;
    lessonSlug?: string;
    points?: number;
  }) {
    try {
      await fetch(`${CHESS_BACKEND_URL}/api/kids/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      // игра не должна ломаться, если :4000 недоступен
    }
  }

  // Безопасная инициализация Chess с обработкой ошибок
  const [game, setGame] = useState(() => {
    try {
      return new Chess();
    } catch (e) {
      console.error("Ошибка создания Chess:", e);
      // Возвращаем null, если не удалось создать
      return null as any;
    }
  });
  const [boardFen, setBoardFen] = useState<string>("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
  const [puzzle, setPuzzle] = useState<PuzzleResponse | null>(null);
  const [status, setStatus] = useState<string>("");
  const [attempts, setAttempts] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [hintArrow, setHintArrow] = useState<{ from: string; to: string } | null>(null);
  const [pieceTeachOverlay, setPieceTeachOverlay] = useState<PieceTeachOverlay | null>(null);
  const [teachAnimateKey, setTeachAnimateKey] = useState(0);
  /** Позиция доски на экране — для портала подсказки поверх модалок (z-index 1000) */
  const [teachOverlayRect, setTeachOverlayRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const boardWrapRef = useRef<HTMLDivElement>(null);
  /**
   * После F11 / Telegram expand() слой DnD в react-chessboard иногда «залипает» — пересобираем доску.
   */
  const [viewportDndKey, setViewportDndKey] = useState(0);
  const teachClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null); // Для хранения таймера отката
  const [showWrongMoveModal, setShowWrongMoveModal] = useState<{ message: string; oldFen: string } | null>(null); // Модальное окно для неправильного хода
  const [points, setPoints] = useState<number>(0); // Очки за решение
  const [streak, setStreak] = useState<number>(0); // Дни подряд без пропусков
  const [showSuccessModal, setShowSuccessModal] = useState<{
    points: number;
    basePoints: number;
    streak: number;
    action: "close" | "daily_next" | "daily_finish";
    phase: SuccessPhase;
    wheelKind: WheelKind | null;
    wonMultiplier: number | null;
  } | null>(null); // Модальное окно успеха
  const [currentMultiplier, setCurrentMultiplier] = useState<number>(() =>
    typeof window === "undefined" ? 1 : readMultiplierFromStorage()
  );

  // Daily lesson state (5 задач подряд)
  const [dailyStage, setDailyStage] = useState<"loading" | "ribbon" | "select" | "play" | "done">(
    isDailyMode ? "ribbon" : "select"
  );
  const [dailyPuzzles, setDailyPuzzles] = useState<PuzzleResponse[]>([]);
  const [dailyIndex, setDailyIndex] = useState<number>(0); // 0..4 — текущая задача дня
  const [dailyPoints, setDailyPoints] = useState<number>(0);
  const [dailyCompletedPuzzleIds, setDailyCompletedPuzzleIds] = useState<string[]>([]);
  const [selectedLessonNum, setSelectedLessonNum] = useState<number>(0);
  const [coins, setCoins] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    const raw = window.localStorage.getItem(`kids_ribbon_coins_${levelFromQuery}`);
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) && n >= 0 ? n : 0;
  });
  const [coinsDisplay, setCoinsDisplay] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    const raw = window.localStorage.getItem(`kids_ribbon_coins_${levelFromQuery}`);
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) && n >= 0 ? n : 0;
  });
  const [completedLessons, setCompletedLessons] = useState<Set<number>>(() => {
    if (typeof window === "undefined") return new Set<number>();
    try {
      const raw = window.localStorage.getItem(`kids_ribbon_completed_${levelFromQuery}`);
      const parsed = raw ? (JSON.parse(raw) as number[]) : [];
      return new Set(parsed.filter((v) => Number.isInteger(v) && v >= 0));
    } catch {
      return new Set<number>();
    }
  });
  const [openedChests, setOpenedChests] = useState<Set<number>>(() => {
    if (typeof window === "undefined") return new Set<number>();
    try {
      const raw = window.localStorage.getItem(`kids_ribbon_opened_chests_${levelFromQuery}`);
      const parsed = raw ? (JSON.parse(raw) as number[]) : [];
      return new Set(parsed.filter((v) => Number.isInteger(v) && v >= 0));
    } catch {
      return new Set<number>();
    }
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    persistMultiplierToStorage(currentMultiplier);
  }, [currentMultiplier]);

  /** «×1» не показываем — очки не увеличиваются */
  const showDailyMultiplierBadge = Math.abs(currentMultiplier - 1) > 0.001;

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(`kids_ribbon_coins_${levelFromQuery}`, String(coins));
  }, [coins, levelFromQuery]);

  useEffect(() => {
    if (coinsDisplay > coins) setCoinsDisplay(coins);
  }, [coins, coinsDisplay]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      `kids_ribbon_completed_${levelFromQuery}`,
      JSON.stringify(Array.from(completedLessons.values()).sort((a, b) => a - b))
    );
  }, [completedLessons, levelFromQuery]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      `kids_ribbon_opened_chests_${levelFromQuery}`,
      JSON.stringify(Array.from(openedChests.values()).sort((a, b) => a - b))
    );
  }, [openedChests, levelFromQuery]);

  const clearPieceTeachOverlay = useCallback(() => {
    if (teachClearTimerRef.current) {
      clearTimeout(teachClearTimerRef.current);
      teachClearTimerRef.current = null;
    }
    setPieceTeachOverlay(null);
  }, []);

  const applyPieceTeachForIllegalMove = useCallback((fen: string, fromSquare: string) => {
    const overlay = buildPieceTeachOverlay(fen, fromSquare);
    if (!overlay) return;
    if (teachClearTimerRef.current) {
      clearTimeout(teachClearTimerRef.current);
      teachClearTimerRef.current = null;
    }
    setTeachAnimateKey((k) => k + 1);
    setPieceTeachOverlay(overlay);
    teachClearTimerRef.current = window.setTimeout(() => {
      teachClearTimerRef.current = null;
      setPieceTeachOverlay(null);
    }, 4500);
  }, []);

  useLayoutEffect(() => {
    if (!pieceTeachOverlay?.segments?.length) {
      setTeachOverlayRect(null);
      return;
    }
    const el = boardWrapRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      setTeachOverlayRect({
        left: r.left,
        top: r.top,
        width: r.width,
        height: r.height,
      });
    };
    update();
    const canUseResizeObserver = typeof ResizeObserver !== "undefined";
    const ro = canUseResizeObserver ? new ResizeObserver(update) : null;
    ro?.observe(el);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    document.addEventListener("fullscreenchange", update);
    const vv = window.visualViewport;
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      document.removeEventListener("fullscreenchange", update);
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
    };
  }, [pieceTeachOverlay, boardFen, teachAnimateKey]);

  useEffect(() => {
    const bump = () => setViewportDndKey((k) => k + 1);
    let debounceId: ReturnType<typeof setTimeout> | null = null;
    const bumpDebounced = () => {
      if (debounceId !== null) clearTimeout(debounceId);
      debounceId = window.setTimeout(() => {
        debounceId = null;
        bump();
      }, 280);
    };
    document.addEventListener("fullscreenchange", bump);
    const onKidsViewport = () => window.setTimeout(bump, 100);
    window.addEventListener("kids-chess-viewport-stable", onKidsViewport);
    let offTw: (() => void) | undefined;
    try {
      const tw = window.Telegram?.WebApp as
        | { onEvent?: (e: string, cb: () => void) => void; offEvent?: (e: string, cb: () => void) => void }
        | undefined;
      if (tw?.onEvent) {
        tw.onEvent("viewportChanged", bumpDebounced);
        offTw = () => tw.offEvent?.("viewportChanged", bumpDebounced);
      }
    } catch {
      /* WebView без Telegram API */
    }
    return () => {
      if (debounceId !== null) clearTimeout(debounceId);
      document.removeEventListener("fullscreenchange", bump);
      window.removeEventListener("kids-chess-viewport-stable", onKidsViewport);
      offTw?.();
    };
  }, []);

  // Загружаем задачу при первом рендере с обработкой ошибок
  useEffect(() => {
    // Увеличиваем задержку для полной инициализации Telegram Web App и загрузки всех зависимостей
    const timer = setTimeout(() => {
      try {
        // Проверяем, что Chess доступен
        if (typeof Chess === 'undefined') {
          console.error('❌ Chess.js не загружен');
          setStatus('❌ Ошибка: Chess.js не загружен. Обновите страницу.');
          setLoading(false);
          return;
        }
        
        // Проверяем, что можем создать экземпляр Chess
        try {
          new Chess();
        } catch (chessError) {
          console.error('❌ Ошибка при создании тестового Chess:', chessError);
          setStatus('❌ Ошибка: не удалось создать Chess. Обновите страницу.');
          setLoading(false);
          return;
        }
        
        if (isDailyMode) {
          if (DEBUG) console.log("[KidsChessBoard] useEffect init -> ribbon screen");
          setDailyStage("ribbon");
          setLoading(false);
        } else {
          if (DEBUG) console.log("[KidsChessBoard] useEffect init -> loadPuzzle()");
          loadPuzzle();
        }
      } catch (error) {
        console.error('❌ Ошибка при загрузке задачи:', error);
        setStatus(`❌ Ошибка инициализации: ${error instanceof Error ? error.message : 'Неизвестная ошибка'}. Попробуйте обновить страницу.`);
        setLoading(false);
      }
    }, 1000); // Увеличена задержка до 1 секунды для полной загрузки
    
    return () => clearTimeout(timer);
  }, []);

  // Keep-alive для Railway: периодически проверяем health endpoint, чтобы сервис не засыпал
  useEffect(() => {
    const backendUrl = getBackendUrl();
    
    // Функция для проверки health
    const checkHealth = async () => {
      try {
        await fetch(`${backendUrl}/health`, {
          method: "GET",
          signal: AbortSignal.timeout(5000), // 5 секунд таймаут
        });
        console.log("Keep-alive: backend активен");
      } catch (error) {
        console.warn("Keep-alive: backend не отвечает", error);
      }
    };

    // Проверяем сразу при загрузке
    checkHealth();
    
    // Затем каждые 5 минут (300000 мс) - достаточно часто, чтобы Railway не засыпал
    const healthInterval = setInterval(checkHealth, 5 * 60 * 1000);
    
    return () => clearInterval(healthInterval);
  }, []);


  const loadPuzzle = async () => {
    try {
      if (DEBUG) {
        console.log("[KidsChessBoard] loadPuzzle()", { levelFromQuery, isDailyMode });
      }
      // Очищаем таймер отката, если есть
      if (undoTimerRef.current) {
        clearTimeout(undoTimerRef.current);
        undoTimerRef.current = null;
      }
      
      // Закрываем модальное окно, если открыто
      setShowWrongMoveModal(null);
      
      setLoading(true);
      setStatus(""); // Очищаем статус
      setAttempts(0); // Сбрасываем попытки
      setHintArrow(null); // Убираем подсказку
      clearPieceTeachOverlay();

      // Определяем backend URL
      const backendUrl = getBackendUrl();
      
      // Проверяем, что backend URL настроен
      if (!backendUrl || backendUrl === "undefined" || backendUrl.includes("undefined")) {
        const errorMsg = "Backend URL не настроен. Проверьте переменную окружения VITE_BACKEND_URL.";
        console.error(errorMsg);
        setStatus(`⚠️ ${errorMsg}`);
        setLoading(false);
        return;
      }
      
      const isTelegramWebApp = typeof window !== 'undefined' && window.Telegram?.WebApp;
      const isProduction = window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1';
      console.log('🔧 Backend URL:', backendUrl, { isTelegramWebApp, isProduction });
      
      try {
            const res = await fetch(
              `${backendUrl}/api/puzzle?level=${encodeURIComponent(
                levelFromQuery
              )}`,
              {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
          // Добавляем таймаут для предотвращения зависания
          signal: AbortSignal.timeout(10000), // 10 секунд
              }
            );
        if (!res.ok) {
          const errorText = await res.text();
          console.error("Ошибка HTTP:", res.status, errorText);
          throw new Error(`HTTP error! status: ${res.status}, message: ${errorText}`);
        }
        const data: PuzzleResponse = await res.json();
        if (DEBUG) {
          console.log("[KidsChessBoard] puzzle fetched", {
            puzzle_id: data.puzzle_id,
            side_to_move: data.side_to_move,
            level: data.level,
          });
        }
        
        // Создаем новую игру с правильным FEN с обработкой ошибок
        try {
          const newGame = new Chess(data.fen);
          if (!newGame) {
            throw new Error("Не удалось создать игру из FEN");
          }
          const newFen = newGame.fen();
          
          // Обновляем все состояния одновременно
          setPuzzle(data);
          setGame(newGame);
          setBoardFen(newFen);
          if (DEBUG) {
            console.log("[KidsChessBoard] puzzle initialized", {
              newFenTurn: newGame.turn() === "w" ? "white" : "black",
              boardFen: newFen,
            });
          }
          setAttempts(0);
          setHintArrow(null); // Убираем подсказку при загрузке новой задачи
          clearPieceTeachOverlay();

          setStatus(data.description || "Загружена задача");
        } catch (chessError: any) {
          console.error("Ошибка при создании Chess из FEN:", chessError);
          throw new Error(`Неверный FEN формат: ${chessError?.message || "неизвестная ошибка"}`);
        }
      } catch (fetchError: any) {
        // Если не удалось подключиться к backend
        console.error("Ошибка подключения к backend:", fetchError);
        const errorMessage = fetchError?.message || "Неизвестная ошибка";
        setStatus(`⚠️ Ошибка: ${errorMessage}. Backend URL: ${backendUrl}`);
        setLoading(false);
        return;
      }
    } catch (e: any) {
      console.error("Ошибка загрузки задачи:", e);
      const errorMessage = e?.message || "Неизвестная ошибка";
      setStatus(`❌ Не удалось загрузить задачу: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  };

  const loadDailyPuzzles = async (lessonNum: number) => {
    if (DEBUG) console.log("[KidsChessBoard] loadDailyPuzzles()", { levelFromQuery, lessonNum });
    setLoading(true);
    setStatus("");
    setShowWrongMoveModal(null);
    setShowSuccessModal(null);
    setHintArrow(null);
    clearPieceTeachOverlay();
    setPuzzle(null);
    setDailyPoints(0);
    setDailyIndex(0);
    setDailyCompletedPuzzleIds([]);
    setSelectedLessonNum(lessonNum);
    setDailyStage("loading");
    if (typeof window !== "undefined") {
      // Урок 1 (индекс 0): множитель с барабана хранится в течение дня — можно продолжить серию задач.
      // Уроки 2–24: барабана нет — всегда ×1, иначе «наследуется» ×3 с первого урока.
      if (lessonNum === 0) {
        setCurrentMultiplier(readMultiplierFromStorage());
      } else {
        setCurrentMultiplier(1);
        persistMultiplierToStorage(1);
      }
    }

    const backendUrl = getBackendUrl();
    if (!backendUrl || backendUrl === "undefined" || backendUrl.includes("undefined")) {
      setStatus("⚠️ Backend URL не настроен.");
      setLoading(false);
      setDailyStage("ribbon");
      return;
    }

    try {
      const telegramIdQueryParam =
        telegramIdFromQuery != null
          ? `&telegram_id=${encodeURIComponent(String(telegramIdFromQuery))}`
          : "";
      if (DEBUG) {
        console.log("[KidsChessBoard] loadDailyPuzzles() telegram_id", {
          telegramIdFromQuery,
          telegramIdQueryParam,
        });
      }
      const res = await fetch(
        `${backendUrl}/api/lesson-puzzles?level=${encodeURIComponent(
          levelFromQuery
        )}&lesson_num=${encodeURIComponent(String(lessonNum))}&lang=ru${telegramIdQueryParam}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
          signal: AbortSignal.timeout(10000),
        }
      );

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`HTTP ${res.status}: ${errorText}`);
      }

      const data: PuzzleResponse[] = await res.json();
      setDailyPuzzles(Array.isArray(data) ? data : []);
      if (DEBUG) {
        console.log("[KidsChessBoard] daily puzzles fetched", {
          count: Array.isArray(data) ? data.length : 0,
          items: Array.isArray(data)
            ? data.map((p) => ({
                puzzle_id: p.puzzle_id,
                side_to_move: p.side_to_move,
                level: p.level,
              }))
            : [],
        });
      }
      setDailyStage("select");
    } catch (e: any) {
      console.error("Ошибка загрузки daily пазлов:", e);
      setStatus(`⚠️ Ошибка загрузки: ${e?.message || "unknown"}`);
      setDailyPuzzles([]);
      setDailyStage("ribbon");
    } finally {
      setLoading(false);
    }
  };

  const startDailyTask = (index: number) => {
    const task = dailyPuzzles[index];
    if (!task) return;

    try {
      const newGame = new Chess(task.fen);
      setPuzzle(task);
      setGame(newGame);
      setBoardFen(newGame.fen());
      if (DEBUG) {
        console.log("[KidsChessBoard] startDailyTask()", {
          index,
          puzzle_id: task.puzzle_id,
          puzzle_side: task.side_to_move,
          fenTurn: newGame.turn() === "w" ? "white" : "black",
          fen: newGame.fen(),
        });
      }

      setDailyIndex(index);
      setDailyStage("play");

      setAttempts(0);
      setHintArrow(null);
      clearPieceTeachOverlay();
      setShowWrongMoveModal(null);
      setShowSuccessModal(null);
      // Не подставляем «Задание дня» — иначе дублируется с шапкой daily-header.
      setStatus(task.description || "");
      setLoading(false);
    } catch (e) {
      setStatus(`❌ Не удалось инициализировать задачу дня.`);
    }
  };

  const onDrop = (sourceSquare: string, targetSquare: string): boolean => {
    if (!puzzle) {
      return false;
    }

    // FEN с доски (position={boardFen}) — совпадает с тем, что видит ребёнок; game.fen() мог рассинхрониться
    const currentFen = boardFen;
    let newGame: InstanceType<typeof Chess>;
    try {
      newGame = new Chess(currentFen);
    } catch {
      speak("Позиция на доске сбилась. Обнови страницу.");
      return false;
    }

    if (DEBUG) {
      try {
        const turn = newGame.turn() === "w" ? "white" : "black";
        console.log("[KidsChessBoard] onDrop called", {
          puzzle_id: puzzle.puzzle_id,
          from: sourceSquare,
          to: targetSquare,
          currentFenTurn: turn,
          fen: currentFen,
        });
      } catch {
        // ignore
      }
    }

    // chess.js v1: при нелегальном ходе бросает Error("Invalid move: ..."), а не возвращает null.
    let result: ReturnType<InstanceType<typeof Chess>["move"]> = null;
    try {
      result =
        newGame.move({ from: sourceSquare, to: targetSquare } as any) ||
        newGame.move({ from: sourceSquare, to: targetSquare, promotion: "q" } as any);
    } catch {
      result = null;
    }

    if (DEBUG) {
      const fenTurn = newGame.turn() === "w" ? "white" : "black";
      console.log("[KidsChessBoard] onDrop()", {
        sourceSquare,
        targetSquare,
        puzzle_side: puzzle.side_to_move,
        fenTurn,
        result: result ? "ok" : "null",
      });
    }

    if (result === null) {
      // Нелегальный ход — фигура не остаётся (onDrop вернёт false). Озвучка для ребёнка.
      try {
        const piece = newGame.get(sourceSquare as any) as any;
        const map: Record<string, string> = {
          p: "пешка",
          r: "ладья",
          n: "конь",
          b: "слон",
          q: "ферзь",
          k: "король",
        };
        const pieceTypeRu = piece?.type ? map[piece.type] : null;
        if (pieceTypeRu) {
          handleIllegalMove(currentFen, sourceSquare, pieceTypeRu);
        } else {
          speak("Так по правилам шахмат не ходят. Попробуй ещё раз!");
        }
      } catch {
        speak("Так по правилам шахмат не ходят. Попробуй ещё раз!");
      }
      return false;
    }

    // Для backend нужен полный UCI с буквой ферзя/ладьи/слона/коня при промоушене:
    // например e7e8q. Chess.js возвращает `promotion` только если реально произошло
    // продвижение пешки на последнюю линию.
    const promotionUci = (result as any)?.promotion as string | undefined;

    // Применяем ход визуально (временно)
    const newFen = newGame.fen();
    clearPieceTeachOverlay();
    setGame(newGame);
    setBoardFen(newFen);
    if (DEBUG) {
      console.log("[KidsChessBoard] onDrop applied locally", {
        newFenTurn: newGame.turn() === "w" ? "white" : "black",
        boardFen: newFen,
      });
    }

    // Проверяем на backend асинхронно (он откатит ход, если неправильный)
    checkMoveWithBackend(sourceSquare, targetSquare, currentFen, promotionUci);

    // Всегда возвращаем true для легальных ходов
    // Откат произойдет в checkMoveWithBackend, если ход неправильный
    return true;
  };

  const checkMoveWithBackend = async (
    sourceSquare: string,
    targetSquare: string,
    oldFen: string,
    promotionUci?: string
  ) => {
    if (!puzzle) return;

    try {
      const moveUci = promotionUci
        ? `${sourceSquare}${targetSquare}${promotionUci}`
        : `${sourceSquare}${targetSquare}`;
      const payload = {
        puzzle_id: puzzle.puzzle_id,
        fen: oldFen, // FEN до хода
        move_uci: moveUci,
        attempts,
        telegram_id:
          telegramIdFromQuery != null ? String(telegramIdFromQuery) : undefined,
      };

      const backendUrl = getBackendUrl();
      if (DEBUG) {
        console.log("[KidsChessBoard] checkMoveWithBackend()", {
          backendUrl,
          puzzle_id: puzzle.puzzle_id,
          move_uci: moveUci,
          attempts,
          oldFen,
          telegram_id: payload.telegram_id,
        });
      }
      const res = await fetch(`${backendUrl}/api/check-move`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errorText = await res.text();
        console.error("Ошибка HTTP при проверке хода:", res.status, errorText);
        throw new Error(`HTTP error! status: ${res.status}, message: ${errorText}`);
      }

      const data: CheckMoveResponse = await res.json();

      if (DEBUG) {
        console.log("[KidsChessBoard] checkMove response", {
          correct: data.correct,
          game_over: data.game_over,
          undo_move: data.undo_move,
          hint_level: data.hint_level,
          solution_uci: data.solution_uci,
          new_fen: data.new_fen ? "present" : "absent",
          message: data.message,
        });
      }

      if (data.correct) {
        // Если ход правильный и игра продолжается, backend может уже сделать ответ соперника
        // и прислать новый FEN. Его обязательно нужно применить к доске.
        if (data.new_fen) {
          try {
            const nextGame = new Chess(data.new_fen);
            setGame(nextGame);
            setBoardFen(nextGame.fen());
            if (DEBUG) {
              console.log("[KidsChessBoard] applied new_fen", {
                nextTurn: nextGame.turn() === "w" ? "white" : "black",
                new_fen: "set",
              });
            }
          } catch {
            // Если FEN вдруг некорректный — не ломаем игру полностью.
          }
        }

        setStatus(data.message);
        setAttempts(0);

        if (data.game_over) {
          // Чтобы было видно результат матового хода, подсвечиваем стрелкой сделанный ход.
          setHintArrow({ from: sourceSquare, to: targetSquare });
        } else {
          setHintArrow(null); // Убираем подсказку при правильном ходе (кроме матового)
          // Промежуточный правильный ход (задача из нескольких полуходов)
          speak("Молодец! Ход правильный, продолжай!");
        }

        if (data.game_over) {
          // Короткое поздравление голосом, затем тишина
          speak("Молодец! Мат!");

          /*
           * Очки урока дня (daily): basePoints за попытки → pointsEarned = round(base * currentMultiplier).
           * Накопление сессии: setDailyPoints; звёзды в ленте — отдельно coins (localStorage kids_ribbon_coins_*).
           *
           * Барабан только два раза: (1) первое задание 1-го урока (selectedLessonNum===0, dailyIndex===0) — обычный,
           * множитель дальше в задачах 2–5 того же урока; (2) последнее задание 5-го урока (selectedLessonNum===4) —
           * золотой, бонус к очкам за финал через basePoints, без «наследования» множителя. Все остальные уроки и
           * задачи — без барабана (иначе каждый урок с dailyIndex===0 снова крутил бы колесо и множил ×3×3).
           */
          const basePoints = attempts === 0 ? 100 : attempts === 1 ? 80 : attempts === 2 ? 60 : 40;
          const pointsEarned = Math.round(basePoints * currentMultiplier);

          const newStreak = streak + 1;
          const isLastTask = dailyIndex >= dailyPuzzles.length - 1;
          const showGoldWheel = selectedLessonNum === 4 && isLastTask;
          const showNormalWheel = selectedLessonNum === 0 && dailyIndex === 0;
          const wheelKind: WheelKind | null = showGoldWheel
            ? "gold"
            : showNormalWheel
              ? "normal"
              : null;

          if (isDailyMode) {
            setDailyPoints((prev) => prev + pointsEarned);
            setDailyCompletedPuzzleIds((prev) =>
              prev.includes(puzzle.puzzle_id) ? prev : [...prev, puzzle.puzzle_id]
            );

            setShowSuccessModal({
              points: pointsEarned,
              basePoints,
              streak: newStreak,
              action: isLastTask ? "daily_finish" : "daily_next",
              phase: "success",
              wheelKind,
              wonMultiplier: null,
            });
          } else {
            const newPoints = points + pointsEarned;
            setPoints(newPoints);
            setShowSuccessModal({
              points: pointsEarned,
              basePoints,
              streak: newStreak, // Увеличиваем streak (пока просто +1, потом будет из backend)
              action: "close",
              phase: "success",
              wheelKind: null,
              wonMultiplier: null,
            });
          }

          setStreak(newStreak);
        }
        // НЕ загружаем новую задачу автоматически - только по клику на кнопку
      } else {
        // Неправильный ход (легальный по правилам, но не решение задачи)
        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        setStatus(data.message);

        // Очищаем предыдущий таймер, если есть
        if (undoTimerRef.current) {
          clearTimeout(undoTimerRef.current);
          undoTimerRef.current = null;
        }

        // Утешение и подсказка голосом (до стрелки на 3-й попытке)
        if (newAttempts === 1) {
          speak("Пока не тот ход. Попробуй ещё — у тебя получится!");
        } else if (newAttempts === 2) {
          speak("Нужен другой ход. Подумай, какой ход приводит к победе!");
        }

        // Только на 3-й попытке показываем подсказку-стрелку и говорим голосом
        if (newAttempts >= 3 && data.solution_uci) {
          clearPieceTeachOverlay();
          const from = data.solution_uci.substring(0, 2);
          const to = data.solution_uci.substring(2, 4);
          setHintArrow({ from, to });
          if (newAttempts === 3) {
            speak("Смотри на зелёную стрелку — это подсказка!");
          }
        }

        // Сразу возвращаем доску: фигура не «застывает» на неверном ходе
        if (data.undo_move) {
          try {
            const back = new Chess(oldFen);
            setGame(back);
            setBoardFen(back.fen());
          } catch {
            // ignore
          }
          setShowWrongMoveModal({
            message: data.message || "Ход неверный! Попробуй ещё раз.",
            oldFen: oldFen,
          });
          // Легальный по правилам, но неверный для задачи — раньше линии не показывались вообще
          if (!(newAttempts >= 3 && data.solution_uci)) {
            applyPieceTeachForIllegalMove(oldFen, sourceSquare);
          }
        }
      }
    } catch (e: any) {
      console.error("Ошибка при отправке хода:", e);
      const errorMessage = e?.message || "Неизвестная ошибка";
      setStatus(`❌ Ошибка при отправке хода: ${errorMessage}`);
      // При ошибке тоже откатываем ход
      const oldGame = new Chess(oldFen);
      setGame(oldGame);
      setBoardFen(oldFen);
    }
  };

  const handleCastlingPress = (side: "king" | "queen") => {
    if (!puzzle || !boardFen) return;
    if (!castlingUiAllowed(isDailyMode, puzzle.level)) return;
    const currentFen = boardFen;
    const g = new Chess(currentFen);
    const san = side === "king" ? "O-O" : "O-O-O";
    let res: ReturnType<InstanceType<typeof Chess>["move"]> = null;
    try {
      res = g.move(san);
    } catch {
      speak("Рокировка сейчас невозможна");
      return;
    }
    if (!res) {
      speak("Рокировка сейчас невозможна");
      return;
    }
    clearPieceTeachOverlay();
    setGame(g);
    setBoardFen(g.fen());
    checkMoveWithBackend(res.from, res.to, currentFen, undefined);
  };

  const handleIllegalMove = (fen: string, fromSquare: string, pieceType: string) => {
    applyPieceTeachForIllegalMove(fen, fromSquare);
    // Короткое, по-детски мягкое объяснение, как ходит фигура
    const explanations: { [key: string]: string } = {
      "ладья": "Ладья ходит только по прямой — вперёд, назад и в стороны. Попробуй ещё раз!",
      "конь": "Конь прыгает буквой Г — на две клетки в одну сторону и на одну в другую. Попробуй ещё!",
      "слон": "Слон ходит только по диагонали. Давай ещё разок!",
      "ферзь": "Ферзь ходит прямо и по диагонали, но не как конь. Попробуй по-другому!",
      "король": "Король ходит только на одну клетку вокруг себя. Попробуй ещё!",
      "пешка": "Пешка ходит вперёд. Давай ещё раз!",
    };

    const explanation =
      explanations[pieceType] || "Так эта фигура не ходит. Не расстраивайся — попробуй ещё!";
    speak(explanation);
  };

  const handleContinueWrongMove = () => {
    if (showWrongMoveModal) {
      // Возвращаем доску в позицию до хода.
      try {
        const oldGame = new Chess(showWrongMoveModal.oldFen);
        setGame(oldGame);
        setBoardFen(oldGame.fen());
      } catch {
        // ignore
      }
      setShowWrongMoveModal(null);
    }
  };

  const speak = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const langMap: Record<string, string> = {
      ru: "ru-RU",
      en: "en-US",
      es: "es-ES",
      zh: "zh-CN",
      ar: "ar-SA",
      uz: "uz-UZ",
    };
    utterance.lang = langMap[preferredVoiceLang] || "ru-RU";
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.volume = 1;
    window.speechSynthesis.speak(utterance);
  };

  const finishSuccessFlow = async (payload: NonNullable<typeof showSuccessModal>) => {
    const action = payload.action;
    const earnedPoints = payload.points;

    if (action === "daily_next") {
      if (telegramIdFromQuery != null) {
        await reportChessBackendProgress({
          telegramId: telegramIdFromQuery,
          points: earnedPoints,
        });
      }
      const nextIdx = dailyIndex + 1;
      setShowSuccessModal(null);
      if (nextIdx < dailyPuzzles.length) {
        startDailyTask(nextIdx);
      } else {
        setHintArrow(null);
        setDailyStage("done");
      }
      return;
    }

    if (action === "daily_finish") {
      setShowSuccessModal(null);
      setHintArrow(null);
      setCompletedLessons((prev) => {
        const next = new Set(prev);
        next.add(selectedLessonNum);
        return next;
      });

      if (telegramIdFromQuery != null && levelFromQuery) {
        await reportChessBackendProgress({
          telegramId: telegramIdFromQuery,
          lessonSlug: levelFromQuery,
          points: earnedPoints,
        });
      }

      setDailyStage("done");
      speak("Урок дня завершен!");
      setStatus("Урок дня завершен!");
      // После урока сбрасываем множитель (отдельный тик — не сливается в один batch с setCurrentMultiplier от барабана).
      window.setTimeout(() => {
        setCurrentMultiplier(1);
        persistMultiplierToStorage(1);
      }, 0);
      return;
    }

    if (action === "close" && telegramIdFromQuery != null && levelFromQuery) {
      await reportChessBackendProgress({
        telegramId: telegramIdFromQuery,
        lessonSlug: levelFromQuery,
        points: earnedPoints,
      });
    }

    setShowSuccessModal(null);
    setHintArrow(null);
  };

  const handleSpinWheel = () => {
    if (!showSuccessModal || showSuccessModal.phase !== "wheel" || !showSuccessModal.wheelKind) return;
    playWheelTickSound();
    const options = showSuccessModal.wheelKind === "gold" ? [2, 2.5, 3] : [1.25, 1.5, 1.75];
    const won = options[Math.floor(Math.random() * options.length)];
    setShowSuccessModal((prev) =>
      prev
        ? {
            ...prev,
            phase: "bonus",
            wonMultiplier: won,
          }
        : prev
    );
  };

  const handleSuccessContinue = async () => {
    if (!showSuccessModal) return;

    if (showSuccessModal.phase === "success" && showSuccessModal.wheelKind) {
      setShowSuccessModal((prev) => (prev ? { ...prev, phase: "wheel" } : prev));
      return;
    }

    if (showSuccessModal.phase === "wheel") {
      return;
    }

    if (showSuccessModal.phase === "bonus" && showSuccessModal.wonMultiplier) {
      const won = showSuccessModal.wonMultiplier;
      // Золотой барабан — только разовый бонус к финальным очкам урока; множитель в state не копим (урок кончился).
      if (
        showSuccessModal.wheelKind === "gold" &&
        showSuccessModal.action === "daily_finish" &&
        won > 1
      ) {
        setDailyPoints((p) => p + Math.round(showSuccessModal.basePoints * (won - 1)));
      } else {
        setCurrentMultiplier(won);
      }
    }

    await finishSuccessFlow(showSuccessModal);
  };

  // Любая новая задача — сбрасываем зелёную стрелку (решение/мат), чтобы не «залипала» от прошлой позиции
  useEffect(() => {
    setHintArrow(null);
  }, [puzzle?.puzzle_id]);

  // Убираем useMemo, так как chessboardjsx работает по-другому

  const dailyTotalSteps = Math.max(1, dailyPuzzles.length || 5);
  const dailyLessonProgressPercent = Math.min(
    100,
    ((dailyIndex + 1) / dailyTotalSteps) * 100
  );
  const dailySelectProgressPercent = Math.min(
    100,
    (dailyCompletedPuzzleIds.length / dailyTotalSteps) * 100
  );
  const dailySelectCardPieces = ["♙", "♘", "♗", "♖", "♕"] as const;
  const lessonSets = useMemo(() => Array.from({ length: 24 }, (_, i) => i), []);
  /** Первый непройденный урок по порядку — остальные ниже по списку заблокированы. */
  const firstIncompleteLesson = useMemo(() => {
    for (let i = 0; i < 24; i++) {
      if (!completedLessons.has(i)) return i;
    }
    return null;
  }, [completedLessons]);

  const ribbonListRef = useRef<HTMLDivElement>(null);
  const dailySelectScreenRef = useRef<HTMLDivElement>(null);
  const dailySelectListRef = useRef<HTMLDivElement>(null);
  const [ribbonBezierD, setRibbonBezierD] = useState("");
  const [ribbonSvgBounds, setRibbonSvgBounds] = useState({ w: 320, h: 1200 });

  const computeRibbonBezier = useCallback(() => {
    const root = ribbonListRef.current;
    if (!root) return;
    const nodes = Array.from(
      root.querySelectorAll<HTMLElement>("[data-ribbon-path-node]")
    );
    const w = Math.max(root.scrollWidth, root.clientWidth);
    const h = Math.max(root.scrollHeight, 1);
    setRibbonSvgBounds({ w, h });
    if (nodes.length < 2) {
      setRibbonBezierD("");
      return;
    }
    const rootRect = root.getBoundingClientRect();
    const sl = root.scrollLeft;
    const st = root.scrollTop;
    const parts: string[] = [];
    for (let i = 0; i < nodes.length - 1; i++) {
      const ar = nodes[i].getBoundingClientRect();
      const br = nodes[i + 1].getBoundingClientRect();
      const x1 = sl + ar.left - rootRect.left + ar.width / 2;
      const y1 = st + ar.bottom - rootRect.top;
      const x2 = sl + br.left - rootRect.left + br.width / 2;
      const y2 = st + br.top - rootRect.top;
      const dy = y2 - y1;
      const dx = (x2 - x1) * 0.52;
      parts.push(
        `M ${x1} ${y1} C ${x1 + dx} ${y1 + dy * 0.32}, ${x2 - dx} ${y2 - dy * 0.32}, ${x2} ${y2}`
      );
    }
    setRibbonBezierD(parts.join(" "));
  }, []);

  useLayoutEffect(() => {
    if (dailyStage !== "ribbon") return;
    const run = () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => computeRibbonBezier());
      });
    };
    const onScroll = () => computeRibbonBezier();
    let ro: ResizeObserver | null = null;
    let rootEl: HTMLDivElement | null = null;
    const tid = window.setTimeout(() => {
      rootEl = ribbonListRef.current;
      if (!rootEl) {
        run();
        return;
      }
      ro = new ResizeObserver(() => run());
      ro.observe(rootEl);
      rootEl.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", run);
      run();
    }, 0);
    const tLate = window.setTimeout(run, 450);
    return () => {
      window.clearTimeout(tid);
      window.clearTimeout(tLate);
      window.removeEventListener("resize", run);
      if (ro) ro.disconnect();
      const r = ribbonListRef.current;
      if (r) r.removeEventListener("scroll", onScroll);
    };
  }, [dailyStage, computeRibbonBezier, completedLessons, openedChests]);


  const openChestForLesson = (lessonNum: number) => {
    if (!completedLessons.has(lessonNum)) return;
    if (openedChests.has(lessonNum)) return;
    const reward = 100;
    const target = coins + reward;
    setOpenedChests((prev) => {
      const next = new Set(prev);
      next.add(lessonNum);
      return next;
    });
    setCoins(target);
    let current = coinsDisplay;
    const step = Math.max(1, Math.ceil((target - current) / 20));
    const timer = window.setInterval(() => {
      current += step;
      if (current >= target) {
        setCoinsDisplay(target);
        window.clearInterval(timer);
        return;
      }
      setCoinsDisplay(current);
    }, 45);
  };

  const successConfetti = useMemo(() => {
    if (!showSuccessModal) return [];
    return Array.from({ length: 44 }, (_, i) => {
      const angle = (i / 44) * Math.PI * 2 + (i % 4) * 0.15;
      const dist = 85 + (i % 9) * 22 + ((i * 17) % 80);
      return {
        id: i,
        tx: Math.round(Math.cos(angle) * dist),
        ty: Math.round(Math.sin(angle) * dist),
        delay: i * 0.018,
        hue: (i * 23 + 20) % 360,
        rot: (i * 41) % 360,
      };
    });
  }, [showSuccessModal]);

  useEffect(() => {
    if (!showSuccessModal) return;
    const id = window.setTimeout(() => playSuccessTaDaSound(), 100);
    return () => window.clearTimeout(id);
  }, [showSuccessModal]);

  useEffect(() => {
    if (!isDailyMode || dailyStage !== "ribbon" || welcomeSpokenRef.current) return;
    const byLang: Record<string, string> = {
      ru: "Добро пожаловать в путь чемпиона!",
      en: "Welcome to the champion path!",
      es: "Bienvenido al camino del campeón!",
      zh: "欢迎来到冠军之路！",
      ar: "مرحبًا بك في طريق البطل!",
      uz: "Chempion yo'liga xush kelibsiz!",
    };
    const text = byLang[preferredVoiceLang] || byLang.ru;
    pendingWelcomeRef.current = text;
    // Пытаемся озвучить сразу (сработает там, где autoplay разрешен).
    speak(text);
    welcomeSpokenRef.current = true;
  }, [isDailyMode, dailyStage, preferredVoiceLang]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const trySpeakOnGesture = () => {
      const text = pendingWelcomeRef.current;
      if (!text) return;
      speak(text);
      pendingWelcomeRef.current = null;
    };
    window.addEventListener("pointerdown", trySpeakOnGesture, { passive: true });
    window.addEventListener("keydown", trySpeakOnGesture);
    return () => {
      window.removeEventListener("pointerdown", trySpeakOnGesture);
      window.removeEventListener("keydown", trySpeakOnGesture);
    };
  }, [preferredVoiceLang]);

  useEffect(() => {
    if (!showSuccessModal) return;
    if (showSuccessModal.phase === "wheel") {
      speak(showSuccessModal.wheelKind === "gold" ? "Супер приз!" : "Твой бонус!");
      return;
    }
    if (showSuccessModal.phase === "bonus" && showSuccessModal.wonMultiplier) {
      const m = showSuccessModal.wonMultiplier.toString().replace(".", ",");
      speak(`Победа! Твой бонус икс ${m}.`);
    }
  }, [showSuccessModal]);

  /** Зелёная стрелка решения задачи (библиотека). Жёлтые подсказки ходов — отдельный SVG-слой. */
  const hintBoardArrows = useMemo(() => {
    if (!hintArrow) return undefined;
    return [[hintArrow.from, hintArrow.to, "#66bb6a"]] as [string, string, string][];
  }, [hintArrow]);

  const castlingBar = useMemo(
    () =>
      puzzle && boardFen
        ? getCastlingAvailability(boardFen, puzzle.side_to_move)
        : { kingSide: false, queenSide: false },
    [puzzle, boardFen]
  );

  return (
    <div className="app-root">
      {isDailyMode && dailyStage === "loading" && (
        <div className="daily-screen">Загружаю задания дня…</div>
      )}

      {isDailyMode && dailyStage === "ribbon" && (
        <div className="daily-screen">
          <div
            className="daily-header daily-header--title-only"
            style={{
              position: "sticky",
              top: 0,
              zIndex: 20,
              background: "rgba(255,255,255,0.92)",
              borderRadius: 14,
              paddingTop: 6,
              paddingBottom: 8,
              boxShadow:
                "0 4px 14px rgba(0,0,0,0.07), 0 8px 28px rgba(0,0,0,0.06), 0 1px 0 rgba(255,255,255,0.9) inset",
            }}
          >
            <div className="daily-header-title">
              <span className="daily-header-title-text">Путь чемпиона</span>
              <div className="daily-lesson-progress-wrap" aria-hidden>
                <div className="daily-lesson-progress-track">
                  <div className="daily-lesson-progress-fill" style={{ width: "100%" }} />
                </div>
              </div>
              <div className="daily-stats-line">
                <span className="daily-stat-slot daily-stat-player" aria-hidden>
                  👦
                </span>
                <span
                  className="daily-stat-slot daily-stat-coin-wrap"
                  aria-label={`Монет: ${coinsDisplay}`}
                >
                  <svg
                    className="daily-stat-coin-svg"
                    viewBox="0 0 40 40"
                    aria-hidden
                  >
                    <defs>
                      <linearGradient
                        id="daily-stat-coin-grad"
                        x1="0%"
                        y1="0%"
                        x2="100%"
                        y2="100%"
                      >
                        <stop offset="0%" stopColor="#ffe082" />
                        <stop offset="45%" stopColor="#ffc107" />
                        <stop offset="100%" stopColor="#ff8f00" />
                      </linearGradient>
                    </defs>
                    <circle
                      cx="20"
                      cy="20"
                      r="18"
                      fill="url(#daily-stat-coin-grad)"
                      stroke="#b8860b"
                      strokeWidth="1.8"
                    />
                    <circle
                      cx="20"
                      cy="20"
                      r="13.5"
                      fill="none"
                      stroke="rgba(255,255,255,0.45)"
                      strokeWidth="0.9"
                    />
                  </svg>
                  <span
                    className={[
                      "daily-stat-coin-num daily-stat-inner-num",
                      String(coinsDisplay).length > 2
                        ? "daily-stat-inner-num--compact"
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {coinsDisplay}
                  </span>
                </span>
                <span className="daily-stat-slot daily-stat-fire-wrap">
                  <span className="daily-stat-fire-emoji" aria-hidden>
                    🔥
                  </span>
                  <span
                    className={[
                      "daily-stat-fire-num daily-stat-inner-num",
                      String(Math.max(streak, 1)).length > 2
                        ? "daily-stat-inner-num--compact"
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {Math.max(streak, 1)}
                  </span>
                </span>
                <div
                  className="daily-stat-slot daily-stat-home-back"
                  role="button"
                  tabIndex={0}
                  aria-label="Назад на карту"
                  onClick={() => {
                    if (returnUrl) window.location.replace(returnUrl);
                    else window.history.back();
                  }}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" && e.key !== " ") return;
                    e.preventDefault();
                    if (returnUrl) window.location.replace(returnUrl);
                    else window.history.back();
                  }}
                >
                  <svg
                    className="daily-stat-home-icon"
                    viewBox="0 0 24 24"
                    aria-hidden
                  >
                    <path
                      fill="currentColor"
                      d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8h5z"
                    />
                  </svg>
                </div>
              </div>
            </div>
          </div>
          <div className="daily-ribbon-wrap">
            <div
              ref={ribbonListRef}
              className="daily-tasks-list daily-tasks-list--ribbon"
              style={{ marginTop: 10, maxHeight: "52vh", overflowY: "auto", paddingBottom: 8 }}
            >
              {(ribbonBezierD || ribbonSvgBounds.h > 0) ? (
                <svg
                  className="daily-ribbon-path-svg daily-ribbon-path-svg--bezier"
                  width={Math.max(320, ribbonSvgBounds.w || 0)}
                  height={Math.max(600, ribbonSvgBounds.h || 0)}
                  viewBox={`0 0 ${Math.max(320, ribbonSvgBounds.w || 0)} ${Math.max(600, ribbonSvgBounds.h || 0)}`}
                  aria-hidden
                >
                  <path
                    d={
                      ribbonBezierD ||
                      `M ${ribbonSvgBounds.w * 0.3} 20
                       C ${ribbonSvgBounds.w * 0.62} ${ribbonSvgBounds.h * 0.2},
                         ${ribbonSvgBounds.w * 0.38} ${ribbonSvgBounds.h * 0.28},
                         ${ribbonSvgBounds.w * 0.68} ${ribbonSvgBounds.h * 0.44}
                       C ${ribbonSvgBounds.w * 0.42} ${ribbonSvgBounds.h * 0.58},
                         ${ribbonSvgBounds.w * 0.62} ${ribbonSvgBounds.h * 0.74},
                         ${ribbonSvgBounds.w * 0.36} ${ribbonSvgBounds.h * 0.95}`
                    }
                    fill="none"
                    stroke="rgba(126, 87, 194, 0.42)"
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="1 12"
                    className="daily-ribbon-path-dash"
                  />
                </svg>
              ) : null}
            {lessonSets.map((lessonNum) => {
              const isCompleted = completedLessons.has(lessonNum);
              const isLocked =
                firstIncompleteLesson !== null && lessonNum > firstIncompleteLesson;
              const isCurrent =
                firstIncompleteLesson !== null &&
                lessonNum === firstIncompleteLesson &&
                !isCompleted;
              const showChestAfter = (lessonNum + 1) % 5 === 0;
              const chestOpened = openedChests.has(lessonNum);
              return [
                  <div
                    key={`lesson-${lessonNum}`}
                    className={[
                      "daily-task-card",
                      "ribbon-lesson-card",
                      isCompleted && "ribbon-lesson-card--done",
                      isCurrent && "ribbon-lesson-card--current",
                      isLocked && "ribbon-lesson-card--locked",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    style={{
                      alignSelf: lessonNum % 2 === 0 ? "flex-start" : "flex-end",
                      width: "86%",
                      marginLeft: lessonNum % 2 === 0 ? "0" : "auto",
                      marginRight: lessonNum % 2 === 0 ? "auto" : "0",
                    }}
                    onClick={() => {
                      if (isLocked) {
                        setStatus("Сначала завершите предыдущий урок.");
                        return;
                      }
                      void loadDailyPuzzles(lessonNum);
                    }}
                  >
                    <div
                      data-ribbon-path-node
                      className={[
                        "ribbon-card-shield",
                        isCurrent && "ribbon-card-shield--current",
                        !isCurrent && isCompleted && "ribbon-card-shield--done",
                        isLocked && "ribbon-card-shield--locked",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      aria-label={`Урок ${lessonNum + 1}`}
                    >
                      <span className="ribbon-card-shield-pawn ribbon-card-shield-pawn--tl" aria-hidden>
                        ♟
                      </span>
                      <span className="ribbon-card-shield-pawn ribbon-card-shield-pawn--tr" aria-hidden>
                        ♟
                      </span>
                      <span className="ribbon-card-shield-pawn ribbon-card-shield-pawn--bl" aria-hidden>
                        ♟
                      </span>
                      <span className="ribbon-card-shield-pawn ribbon-card-shield-pawn--br" aria-hidden>
                        ♟
                      </span>
                      <span className="ribbon-card-shield-num">{lessonNum + 1}</span>
                    </div>
                    <div
                      className={[
                        "ribbon-card-figure",
                        isCurrent && "ribbon-card-figure--live",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      {isCompleted ? (
                        <RibbonPawnDone />
                      ) : isLocked ? (
                        <RibbonLockedGoalRing />
                      ) : lessonNum % 2 === 0 ? (
                        <RibbonKnightActive />
                      ) : (
                        <RibbonBishopActive />
                      )}
                    </div>
                  </div>,
                  showChestAfter ? (
                    <div
                      key={`chest-${lessonNum}`}
                      data-ribbon-path-node
                      className={[
                        "daily-task-card",
                        "daily-chest-card",
                        chestOpened && "daily-chest-card--opened",
                        isCompleted && !chestOpened && "daily-chest-card--reward",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      style={{
                        width: "78%",
                        margin: "4px auto 8px",
                        background: chestOpened
                          ? "linear-gradient(135deg,#c8e6c9,#a5d6a7)"
                          : "linear-gradient(135deg,#fff176,#ffca28)",
                        opacity: isCompleted || chestOpened ? 1 : 0.55,
                        cursor: isCompleted && !chestOpened ? "pointer" : "default",
                      }}
                      onClick={() => {
                        if (isCompleted && !chestOpened) openChestForLesson(lessonNum);
                      }}
                      aria-label={
                        chestOpened
                          ? "Сундук открыт, начислено 100 монет"
                          : isCompleted
                            ? "Открыть сундук"
                            : "Сундук после прохождения уроков"
                      }
                    >
                      {chestOpened ? (
                        <div className="daily-chest-body daily-chest-body--opened">
                          <span className="daily-chest-check" aria-hidden />
                        </div>
                      ) : (
                        <div className="daily-chest-body">
                          <svg
                            className="daily-chest-gift-svg"
                            viewBox="0 0 64 64"
                            aria-hidden
                          >
                            <rect
                              x="10"
                              y="28"
                              width="44"
                              height="28"
                              rx="6"
                              fill="#ffb300"
                              stroke="#e65100"
                              strokeWidth="2.5"
                            />
                            <rect
                              x="10"
                              y="12"
                              width="44"
                              height="20"
                              rx="6"
                              fill="#ffca28"
                              stroke="#e65100"
                              strokeWidth="2.5"
                            />
                            <rect
                              x="27"
                              y="12"
                              width="10"
                              height="44"
                              rx="2"
                              fill="#f57c00"
                            />
                            <ellipse
                              cx="32"
                              cy="14"
                              rx="11"
                              ry="7"
                              fill="#e53935"
                            />
                          </svg>
                        </div>
                      )}
                    </div>
                  ) : null,
                ].filter(Boolean);
            })}
            </div>
          </div>
        </div>
      )}

      {isDailyMode && dailyStage === "select" && (
        <div className="daily-screen daily-screen--select" ref={dailySelectScreenRef}>
          <div className="daily-header daily-header--title-only">
            <div className="daily-header-title">
              <div
                className="daily-select-home-btn"
                role="button"
                tabIndex={0}
                aria-label="К ленте уроков"
                onClick={() => {
                  setDailyStage("ribbon");
                }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  setDailyStage("ribbon");
                }}
              >
                <svg className="daily-stat-home-icon" viewBox="0 0 24 24" aria-hidden>
                  <path
                    fill="currentColor"
                    d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8h5z"
                  />
                </svg>
              </div>
              <div className="daily-lesson-progress-wrap" aria-hidden>
                <div className="daily-lesson-progress-track">
                  <div
                    className="daily-lesson-progress-fill"
                    style={{ width: `${dailySelectProgressPercent}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div
            className="daily-tasks-list daily-tasks-list--select"
            ref={dailySelectListRef}
            style={{ marginTop: 10, maxHeight: "52vh", overflowY: "auto", paddingBottom: 8 }}
          >
            {dailyPuzzles.map((p, idx) => {
              const num = idx + 1;
              const isDone = dailyCompletedPuzzleIds.includes(p.puzzle_id);
              const isCurrent = idx === dailyIndex;
              const cardPiece = dailySelectCardPieces[idx % dailySelectCardPieces.length];

              const stars =
                p.level === "kitten"
                  ? 1
                  : p.level === "owl"
                    ? 2
                    : p.level === "robot"
                      ? 3
                      : 4;

              return (
                <div
                  key={p.puzzle_id}
                  className={[
                    "daily-task-card",
                    `task-${p.level}`,
                    isDone ? "task-done" : "",
                    isCurrent ? "task-current" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => startDailyTask(idx)}
                >
                  <div className="task-card-shield-num" aria-label={`Задача ${num}`}>
                    {num}
                  </div>
                  <div className="task-card-stars">{"★".repeat(stars)}</div>
                  <div className="task-card-icon">
                    <span
                      className={[
                        "task-card-piece",
                        isDone ? "task-card-piece--done" : "",
                        isCurrent ? "task-card-piece--current" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      aria-hidden
                    >
                      {cardPiece}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {isDailyMode && dailyStage === "done" && (
        <div className="daily-screen">
          <div className="daily-done-msg">Урок дня завершен!</div>
          {showDailyMultiplierBadge ? (
            <div className="daily-done-msg" style={{ marginTop: 8 }}>
              Активный множитель дня: x{currentMultiplier.toFixed(2).replace(".", ",")}
            </div>
          ) : null}
          <button
            className="play-btn"
            onClick={() => {
              setDailyStage("ribbon");
            }}
          >
            На ленту
          </button>
          {dailyPoints > 0 && (
            <div style={{ marginTop: 10, fontWeight: 800, color: "#4a148c" }}>
              +{dailyPoints} очков
            </div>
          )}
        </div>
      )}

      {(!isDailyMode || dailyStage === "play") && (
        <>
          {isDailyMode && dailyStage === "play" && (
            <div className="daily-header daily-header--title-only">
              <div className="daily-header-title">
                <span>
                  Задание дня
                  {showDailyMultiplierBadge ? (
                    <>
                      {" "}
                      <strong style={{ color: "#ef6c00" }}>
                        x{currentMultiplier.toFixed(2).replace(".", ",")}
                      </strong>
                    </>
                  ) : null}
                </span>
                <div className="daily-lesson-progress-wrap" aria-hidden>
                  <div className="daily-lesson-progress-track">
                    <div
                      className="daily-lesson-progress-fill"
                      style={{ width: `${dailyLessonProgressPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          <h2 className={isDailyMode ? "kids-daily-h2-hidden" : undefined}>
            {isDailyMode ? `🧩 Задание ${dailyIndex + 1}` : "🎯 Головоломка: Мат в 1 ход"}
          </h2>
          {puzzle && !isDailyMode && (
            <div className="kids-turn-indicator">
              Ход (puzzle): {puzzle.side_to_move === "white" ? "Белые" : "Чёрные"}
              {(() => {
                try {
                  const turn = new Chess(boardFen).turn(); // 'w' | 'b'
                  const turnText = turn === "w" ? "Белые" : "Чёрные";
                  return ` | Ход (по FEN): ${turnText}`;
                } catch {
                  return "";
                }
              })()}
            </div>
          )}
          {loading && <div>Загружаю задачу…</div>}

          <div style={{ maxWidth: 400 }}>
            {puzzle && boardFen ? (
              <>
                <div
                  ref={boardWrapRef}
                  className="kids-chess-board-wrap"
                  style={{
                    width: BOARD_WIDTH_PX,
                    minWidth: BOARD_WIDTH_PX,
                    minHeight: BOARD_WIDTH_PX,
                    position: "relative",
                  }}
                >
                  <Chessboard
                    key={`${puzzle.puzzle_id}-${viewportDndKey}`}
                    position={boardFen}
                    onPieceDrop={(from: string, to: string, _piece: any) => onDrop(from, to)}
                    boardWidth={BOARD_WIDTH_PX}
                    boardOrientation={puzzle.side_to_move as any}
                    customArrows={hintBoardArrows as any}
                  />
                </div>
                {!showSuccessModal &&
                  !showWrongMoveModal &&
                  castlingUiAllowed(isDailyMode, puzzle.level) &&
                  (castlingBar.kingSide || castlingBar.queenSide) && (
                    <div className="kids-castling-bar" role="group" aria-label="Рокировка">
                      {castlingBar.kingSide && (
                        <button
                          type="button"
                          className="kids-castling-btn"
                          onClick={() => handleCastlingPress("king")}
                        >
                          Рокировка короткая
                        </button>
                      )}
                      {castlingBar.queenSide && (
                        <button
                          type="button"
                          className="kids-castling-btn"
                          onClick={() => handleCastlingPress("queen")}
                        >
                          Рокировка длинная
                        </button>
                      )}
                    </div>
                  )}
              </>
            ) : (
              <div
                style={{
                  padding: "20px",
                  textAlign: "center",
                  minHeight: "400px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {loading ? "Загрузка задачи..." : "Ожидание задачи..."}
              </div>
            )}
          </div>

          {isDailyMode && dailyStage === "play" && puzzle && boardFen ? (
            <div className="kids-daily-under-board">
              <div className="kids-your-move-bar" aria-live="polite">
                {(() => {
                  try {
                    const g = new Chess(boardFen);
                    const t = g.turn();
                    const pw = puzzle.side_to_move === "white";
                    const yours = (pw && t === "w") || (!pw && t === "b");
                    return yours ? "Ваш ход" : "Ожидайте…";
                  } catch {
                    return "Ваш ход";
                  }
                })()}
              </div>
              <div
                className="daily-back daily-back--wide"
                role="button"
                tabIndex={0}
                onClick={() => setDailyStage("select")}
              >
                ← Назад
              </div>
            </div>
          ) : null}

          <div style={{ textAlign: "center" }}>
            {status.trim() ? <p className="kids-status-line">{status}</p> : null}
            <div
              className="kids-attempts-progress-wrap"
              title={`Попытки: ${attempts} / ${
                puzzle?.max_attempts && puzzle.max_attempts > 0 ? puzzle.max_attempts : 5
              }`}
              aria-label={`Попытки в задаче: ${attempts} из ${
                puzzle?.max_attempts && puzzle.max_attempts > 0 ? puzzle.max_attempts : 5
              }`}
            >
              <div className="kids-attempts-progress-track">
                <div
                  className="kids-attempts-progress-fill"
                  style={{
                    width: `${Math.min(
                      100,
                      (attempts /
                        Math.max(
                          1,
                          puzzle?.max_attempts && puzzle.max_attempts > 0
                            ? puzzle.max_attempts
                            : 5
                        )) *
                        100
                    )}%`,
                  }}
                />
              </div>
            </div>
            {!isDailyMode && <button onClick={loadPuzzle}>Новая задача</button>}
          </div>
        </>
      )}

      {/* Модальное окно для неправильного хода — тап по всему экрану/розовой карточке = «Продолжить» */}
      {showWrongMoveModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="kids-wrong-move-title"
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            cursor: "pointer",
            WebkitTapHighlightColor: "transparent",
            touchAction: "manipulation",
          }}
          onClick={handleContinueWrongMove}
        >
          <div
            style={{
              backgroundColor: "#ff6b9d",
              padding: "30px",
              borderRadius: "15px",
              boxShadow: "0 4px 20px rgba(0, 0, 0, 0.3)",
              maxWidth: "400px",
              textAlign: "center",
              border: "3px solid #ff1744",
              cursor: "pointer",
              userSelect: "none",
            }}
          >
            <h2
              id="kids-wrong-move-title"
              style={{ margin: "0 0 20px 0", color: "#fff", fontSize: "24px" }}
            >
              Ход неверный!
            </h2>
            <p style={{ margin: "0 0 25px 0", color: "#fff", fontSize: "18px" }}>
              {showWrongMoveModal.message}
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleContinueWrongMove();
              }}
              style={{
                backgroundColor: "#fff",
                color: "#ff1744",
                border: "none",
                padding: "12px 30px",
                borderRadius: "8px",
                fontSize: "18px",
                fontWeight: "bold",
                cursor: "pointer",
                boxShadow: "0 2px 10px rgba(0, 0, 0, 0.2)",
              }}
            >
              Продолжить
            </button>
          </div>
        </div>
      )}

      {/* Модальное окно успеха — Framer Motion: пружина + плавный выход */}
      <AnimatePresence mode="wait">
        {showSuccessModal && (
          <motion.div
            key="kids-success-modal"
            className="kids-success-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="kids-success-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            onClick={handleSuccessContinue}
          >
            <div className="kids-success-confetti-layer" aria-hidden>
              {successConfetti.map((c) => (
                <span
                  key={c.id}
                  className="kids-success-confetti-piece"
                  style={
                    {
                      "--tx": `${c.tx}px`,
                      "--ty": `${c.ty}px`,
                      "--delay": `${c.delay}s`,
                      "--rot": `${c.rot}deg`,
                      backgroundColor: `hsl(${c.hue}, 88%, 58%)`,
                    } as CSSProperties
                  }
                />
              ))}
            </div>
            <div
              className={
                showSuccessModal.phase === "bonus" ||
                showSuccessModal.phase === "success"
                  ? "kids-success-dialog kids-success-dialog--tap-all"
                  : "kids-success-dialog"
              }
              onClick={(e) => {
                if (
                  showSuccessModal.phase === "bonus" ||
                  showSuccessModal.phase === "success"
                ) {
                  void handleSuccessContinue();
                  return;
                }
                e.stopPropagation();
              }}
            >
              <motion.div
                className="kids-success-modal-shell"
                initial={{ scale: 0.45, opacity: 0, y: 28 }}
                animate={{
                  scale: 1,
                  opacity: 1,
                  y: 0,
                  transition: {
                    type: "spring",
                    stiffness: 420,
                    damping: 20,
                    mass: 0.55,
                  },
                }}
              >
              <div className="kids-success-title-ribbon" id="kids-success-title">
                <span className="kids-success-title-ribbon__text">
                  {showSuccessModal.phase === "wheel"
                    ? "Твой бонус!"
                    : showSuccessModal.phase === "bonus"
                      ? "Победа!"
                      : showSuccessModal.action === "daily_finish"
                        ? "Урок пройден!"
                        : "Отлично!"}
                </span>
              </div>
              <div className="kids-success-card">
                {showSuccessModal.phase === "wheel" ? (
                  <div className="kids-wheel-wrap">
                    <div
                      className={`kids-wheel-disc kids-wheel-disc--tap${
                        showSuccessModal.wheelKind === "gold" ? " kids-wheel-disc-gold" : ""
                      }`}
                      role="button"
                      tabIndex={0}
                      aria-label="Крутить барабан"
                      onClick={handleSpinWheel}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSpinWheel();
                        }
                      }}
                    >
                      <span>x{showSuccessModal.wheelKind === "gold" ? "2" : "1.25"} 🔥</span>
                      <span>x{showSuccessModal.wheelKind === "gold" ? "2.5" : "1.5"} 🔥</span>
                      <span>x{showSuccessModal.wheelKind === "gold" ? "3" : "1.75"} 🔥</span>
                    </div>
                    <div className="kids-success-btn-wrap">
                      <button type="button" className="kids-success-continue" onClick={handleSpinWheel}>
                        КРУТИТЬ!
                      </button>
                    </div>
                  </div>
                ) : showSuccessModal.phase === "bonus" ? (
                  <div className="kids-wheel-wrap">
                    <div className="kids-success-coin" aria-hidden>
                      <span className="kids-success-coin__shine" />
                      <span className="kids-success-coin__value">
                        x{(showSuccessModal.wonMultiplier ?? 1).toFixed(2).replace(/\.00$/, "")}
                      </span>
                    </div>
                    <div className="kids-success-btn-wrap">
                      <button
                        type="button"
                        className="kids-success-continue"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleSuccessContinue();
                        }}
                      >
                        {showSuccessModal.action === "daily_finish"
                          ? "К новым победам!"
                          : "К следующей задаче!"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                <div className="kids-success-hero" aria-hidden>
                  <svg
                    className="kids-success-hero-svg"
                    viewBox="0 0 100 120"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                  <ellipse cx="50" cy="102" rx="28" ry="8" fill="rgba(0,0,0,0.12)" />
                  <path
                    d="M36 26 L40 16 L44 22 L50 12 L56 22 L60 16 L64 26 L60 34 L40 34 Z"
                    fill="#ffca28"
                    stroke="#f57f17"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <circle cx="50" cy="22" r="3.5" fill="#fff176" />
                  <path
                    d="M35 38 Q50 32 65 38 L68 55 Q50 62 32 55 Z"
                    fill="#f5f5f5"
                    stroke="#1b5e20"
                    strokeWidth="2.2"
                  />
                  <circle cx="42" cy="46" r="3.5" fill="#1b5e20" />
                  <circle cx="58" cy="46" r="3.5" fill="#1b5e20" />
                  <path
                    d="M44 54 Q50 58 56 54"
                    fill="none"
                    stroke="#1b5e20"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M32 55 L28 88 Q50 96 72 88 L68 55"
                    fill="#eceff1"
                    stroke="#1b5e20"
                    strokeWidth="2.2"
                  />
                  <path
                    d="M28 88 L24 98 L76 98 L72 88"
                    fill="#cfd8dc"
                    stroke="#1b5e20"
                    strokeWidth="2"
                  />
                </svg>
              </div>
              <div className="kids-success-reward">
                <div className="kids-success-coin" aria-hidden>
                  <span className="kids-success-coin__shine" />
                  <span className="kids-success-coin__value">
                    +{showSuccessModal.points}
                  </span>
                </div>
              </div>
              <div className="kids-success-streak-block">
                <div className="kids-success-streak-label">
                  <span className="kids-success-streak-fires" aria-hidden>
                    {Array.from({ length: 7 }, (_, i) => (
                      <span
                        key={i}
                        className={
                          i < Math.min(7, showSuccessModal.streak)
                            ? "kids-success-streak-fire kids-success-streak-fire--on"
                            : "kids-success-streak-fire"
                        }
                      >
                        🔥
                      </span>
                    ))}
                  </span>
                  <span>{streakDaysLabel(showSuccessModal.streak)}</span>
                </div>
                <div
                  className="kids-success-streak-track"
                  role="progressbar"
                  aria-valuenow={Math.min(7, showSuccessModal.streak)}
                  aria-valuemin={0}
                  aria-valuemax={7}
                  aria-label="Серия дней"
                >
                  <div
                    className="kids-success-streak-fill"
                    style={{
                      width: `${Math.min(100, (Math.min(7, showSuccessModal.streak) / 7) * 100)}%`,
                    }}
                  />
                </div>
              </div>
              <div className="kids-success-btn-wrap">
                <button
                  type="button"
                  className="kids-success-continue"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleSuccessContinue();
                  }}
                >
                  {showSuccessModal.wheelKind ? "Забрать и удвоить" : "Продолжить"}
                </button>
              </div>
              </>
              )}
            </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {pieceTeachOverlay &&
        pieceTeachOverlay.segments.length > 0 &&
        teachOverlayRect &&
        puzzle &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="kids-teach-overlay-portal"
            style={{
              position: "fixed",
              left: teachOverlayRect.left,
              top: teachOverlayRect.top,
              width: teachOverlayRect.width,
              height: teachOverlayRect.height,
              zIndex: 10050,
              pointerEvents: "none",
            }}
            aria-hidden
          >
            <KidsTeachHintsOverlay
              key={teachAnimateKey}
              from={pieceTeachOverlay.from}
              segments={pieceTeachOverlay.segments}
              boardWidth={BOARD_WIDTH_PX}
              orientation={puzzle.side_to_move === "white" ? "white" : "black"}
              animationKey={teachAnimateKey}
            />
          </div>,
          document.body
        )}
    </div>
  );
}

export default App;

export function AppWithTicker() {
  const appShell =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("appShell") === "1";

  if (appShell) {
    return (
      <Suspense
        fallback={
          <div
            style={{
              minHeight: "100vh",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "#121218",
              color: "#bbb",
              fontSize: 15,
            }}
          >
            Загрузка…
          </div>
        }
      >
        <KidsLiveTicker />
        <AppShellLayout />
      </Suspense>
    );
  }

  return (
    <>
      <KidsLiveTicker />
      <App />
    </>
  );
}
