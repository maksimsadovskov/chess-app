import { useEffect, useState, useRef } from "react";
import { Chess } from "chess.js";
import { SimpleChessBoard } from "./SimpleChessBoard";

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

function App() {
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
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null); // Для хранения таймера отката
  const [showWrongMoveModal, setShowWrongMoveModal] = useState<{ message: string; oldFen: string } | null>(null); // Модальное окно для неправильного хода
  const [points, setPoints] = useState<number>(0); // Очки за решение
  const [streak, setStreak] = useState<number>(0); // Дни подряд без пропусков
  const [showSuccessModal, setShowSuccessModal] = useState<{ points: number; streak: number } | null>(null); // Модальное окно успеха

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
        
        loadPuzzle();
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
        const res = await fetch(`${backendUrl}/api/puzzle?level=kitten`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
          // Добавляем таймаут для предотвращения зависания
          signal: AbortSignal.timeout(10000), // 10 секунд
        });
        if (!res.ok) {
          const errorText = await res.text();
          console.error("Ошибка HTTP:", res.status, errorText);
          throw new Error(`HTTP error! status: ${res.status}, message: ${errorText}`);
        }
        const data: PuzzleResponse = await res.json();
        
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
          setAttempts(0);
          setHintArrow(null); // Убираем подсказку при загрузке новой задачи
          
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

  const onDrop = (sourceSquare: string, targetSquare: string): boolean => {
    if (!puzzle) {
      return false;
    }

    const move = {
      from: sourceSquare,
      to: targetSquare,
      promotion: "q",
    } as const;

    const currentFen = game.fen(); // Сохраняем FEN до хода
    const newGame = new Chess(currentFen);
    const result = newGame.move(move);

    if (result === null) {
      // Нелегальный ход
      return false;
    }

    // Применяем ход визуально (временно)
    const newFen = newGame.fen();
    setGame(newGame);
    setBoardFen(newFen);

    // Проверяем на backend асинхронно (он откатит ход, если неправильный)
    checkMoveWithBackend(sourceSquare, targetSquare, currentFen);

    // Всегда возвращаем true для легальных ходов
    // Откат произойдет в checkMoveWithBackend, если ход неправильный
    return true;
  };

  const checkMoveWithBackend = async (
    sourceSquare: string,
    targetSquare: string,
    oldFen: string
  ) => {
    if (!puzzle) return;

    try {
      const moveUci = `${sourceSquare}${targetSquare}`;
      const payload = {
        puzzle_id: puzzle.puzzle_id,
        fen: oldFen, // FEN до хода
        move_uci: moveUci,
        attempts,
      };

      const backendUrl = getBackendUrl();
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

      if (data.correct) {
        setStatus(data.message);
        setAttempts(0);
        setHintArrow(null); // Убираем подсказку при правильном ходе

        if (data.game_over) {
          // Короткое поздравление голосом, затем тишина
          speak("Молодец! Мат!");
          
          // Рассчитываем очки: меньше попыток = больше очков
          const pointsEarned = attempts === 0 ? 100 : attempts === 1 ? 80 : attempts === 2 ? 60 : 40;
          const newPoints = points + pointsEarned;
          setPoints(newPoints);
          
          // Показываем модальное окно с результатами
          setShowSuccessModal({
            points: pointsEarned,
            streak: streak + 1, // Увеличиваем streak (пока просто +1, потом будет из backend)
          });
          setStreak(streak + 1);
        }
        // НЕ загружаем новую задачу автоматически - только по клику на кнопку
      } else {
        // Неправильный ход
        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        setStatus(data.message);

        // Очищаем предыдущий таймер, если есть
        if (undoTimerRef.current) {
          clearTimeout(undoTimerRef.current);
          undoTimerRef.current = null;
        }

        // Только на 3-й попытке показываем подсказку-стрелку и говорим голосом
        if (newAttempts >= 3 && data.solution_uci) {
          const from = data.solution_uci.substring(0, 2);
          const to = data.solution_uci.substring(2, 4);
          setHintArrow({ from, to });
          if (newAttempts === 3) {
            // Только один раз на 3-й попытке - короткая подсказка
            speak("Смотри стрелку!");
          }
        }

        // Показываем модальное окно с сообщением о неправильном ходе
        // НЕ откатываем ход автоматически - только после нажатия "Продолжить"
        if (data.undo_move) {
          setShowWrongMoveModal({
            message: data.message || "Ход неверный! Попробуй еще раз.",
            oldFen: oldFen,
          });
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

  const handleIllegalMove = (_from: string, _to: string, pieceType: string) => {
    // Короткое объяснение, как ходит фигура
    const explanations: { [key: string]: string } = {
      "ладья": "Ладья ходит только прямо!",
      "конь": "Конь ходит буквой Г!",
      "слон": "Слон ходит только по диагонали!",
      "ферзь": "Ферзь ходит прямо и по диагонали!",
      "король": "Король ходит на одну клетку!",
      "пешка": "Пешка ходит только вперед!",
    };
    
    const explanation = explanations[pieceType] || "Так не ходит эта фигура!";
    speak(explanation);
  };

  const handleContinueWrongMove = () => {
    if (showWrongMoveModal) {
      // Возвращаем фигуру на место
      const oldGame = new Chess(showWrongMoveModal.oldFen);
      setGame(oldGame);
      setBoardFen(showWrongMoveModal.oldFen);
      // Закрываем модальное окно
      setShowWrongMoveModal(null);
    }
  };

  const speak = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "ru-RU";
    window.speechSynthesis.speak(utterance);
  };

  // Убираем useMemo, так как chessboardjsx работает по-другому

  return (
    <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: 16, alignItems: "center" }}>
      <h2>🎯 Головоломка: Мат в 1 ход</h2>
      {loading && <div>Загружаю задачу…</div>}
      
      <div style={{ maxWidth: 400 }}>
        {puzzle && boardFen ? (
          <SimpleChessBoard
            fen={boardFen}
            onMove={onDrop}
            onIllegalMove={handleIllegalMove}
            orientation="white"
            hintArrow={hintArrow}
          />
        ) : (
          <div style={{ padding: "20px", textAlign: "center", minHeight: "400px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {loading ? "Загрузка задачи..." : "Ожидание задачи..."}
          </div>
        )}
      </div>
      <div style={{ textAlign: "center" }}>
        <p>{status}</p>
        <p>Попыток: {attempts}</p>
        <button onClick={loadPuzzle}>Новая задача</button>
      </div>

      {/* Модальное окно для неправильного хода */}
      {showWrongMoveModal && (
        <div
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
          }}
          onClick={handleContinueWrongMove}
        >
          <div
            style={{
              backgroundColor: "#ff6b9d", // Розово-красный цвет
              padding: "30px",
              borderRadius: "15px",
              boxShadow: "0 4px 20px rgba(0, 0, 0, 0.3)",
              maxWidth: "400px",
              textAlign: "center",
              border: "3px solid #ff1744",
            }}
            onClick={(e) => e.stopPropagation()} // Предотвращаем закрытие при клике на окно
          >
            <h2 style={{ margin: "0 0 20px 0", color: "#fff", fontSize: "24px" }}>
              Ход неверный!
            </h2>
            <p style={{ margin: "0 0 25px 0", color: "#fff", fontSize: "18px" }}>
              {showWrongMoveModal.message}
            </p>
            <button
              onClick={handleContinueWrongMove}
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

      {/* Модальное окно успеха с очками */}
      {showSuccessModal && (
        <div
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
          }}
          onClick={() => setShowSuccessModal(null)}
        >
          <div
            style={{
              backgroundColor: "#4caf50",
              padding: "30px",
              borderRadius: "15px",
              boxShadow: "0 4px 20px rgba(0, 0, 0, 0.3)",
              maxWidth: "400px",
              textAlign: "center",
              border: "3px solid #2e7d32",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ margin: "0 0 20px 0", color: "#fff", fontSize: "28px" }}>
              🎉 Отлично!
            </h2>
            <p style={{ margin: "0 0 15px 0", color: "#fff", fontSize: "20px" }}>
              Ты решил задачу!
            </p>
            <p style={{ margin: "0 0 15px 0", color: "#fff", fontSize: "24px", fontWeight: "bold" }}>
              +{showSuccessModal.points} очков
            </p>
            <p style={{ margin: "0 0 25px 0", color: "#fff", fontSize: "18px" }}>
              🔥 Дней подряд: {showSuccessModal.streak}
            </p>
            <button
              onClick={() => setShowSuccessModal(null)}
              style={{
                backgroundColor: "#fff",
                color: "#4caf50",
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
    </div>
  );
}

export default App;
