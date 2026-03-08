import { useEffect, useState } from "react";
import { Chess } from "chess.js";
import React from "react";

interface SimpleChessBoardProps {
  fen: string;
  onMove?: (from: string, to: string) => boolean;
  onIllegalMove?: (from: string, to: string, pieceType: string) => void; // Обработчик нелегального хода
  orientation?: "white" | "black";
  hintArrow?: { from: string; to: string } | null; // Подсказка в виде стрелки
}

const PIECE_SYMBOLS: { [key: string]: string } = {
  "K": "♔", "Q": "♕", "R": "♖", "B": "♗", "N": "♘", "P": "♙",
  "k": "♚", "q": "♛", "r": "♜", "b": "♝", "n": "♞", "p": "♟"
};

export function SimpleChessBoard({ fen, onMove, onIllegalMove, orientation = "white", hintArrow = null }: SimpleChessBoardProps) {
  
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [draggedPiece, setDraggedPiece] = useState<{ square: string; piece: string; mouseX?: number; mouseY?: number } | null>(null);
  const [tempFen, setTempFen] = useState<string | null>(null); // Временный FEN для анимации хода
  const [dragOverSquare, setDragOverSquare] = useState<string | null>(null); // Клетка, над которой сейчас перетаскиваем
  const [illegalMove, setIllegalMove] = useState<{ from: string; to: string } | null>(null); // Нелегальный ход для визуализации
  const [error, setError] = useState<string | null>(null);

  // Безопасное создание Chess объекта с обработкой ошибок
  const createGame = (fenString: string): Chess | null => {
    try {
      // Проверяем, что Chess доступен
      if (typeof Chess === 'undefined') {
        console.error('❌ SimpleChessBoard: Chess.js не загружен!');
        setError('Chess.js не загружен');
        return null;
      }
      
      const gameInstance = new Chess(fenString);
      return gameInstance;
    } catch (e: any) {
      console.error("❌ SimpleChessBoard: Ошибка при создании Chess из FEN:", e, "FEN:", fenString);
      setError(`Ошибка FEN: ${e?.message || "неизвестная ошибка"}`);
      return null;
    }
  };

  // Всегда используем fen prop для отображения - это гарантирует синхронизацию с родителем
  const game = createGame(fen);
  
  console.log('♟️ SimpleChessBoard: game создан:', game ? '✅' : '❌');
  
  // Если не удалось создать игру, показываем ошибку
  if (!game) {
    return (
      <div style={{ padding: "20px", textAlign: "center", color: "red" }}>
        <p>❌ Ошибка загрузки доски</p>
        <p>{error || "Неверный формат позиции"}</p>
        <p style={{ fontSize: "12px", color: "#666" }}>FEN: {fen}</p>
      </div>
    );
  }

  // Сбрасываем временный FEN при изменении основного fen
  // НО не сразу, а с небольшой задержкой, чтобы дать время увидеть движение
  useEffect(() => {
    setError(null); // Сбрасываем ошибку при изменении FEN
    const timer = setTimeout(() => {
      setTempFen(null);
      setSelectedSquare(null);
      setDraggedPiece(null);
      setDragOverSquare(null);
    }, 100); // Небольшая задержка для плавности
    
    return () => clearTimeout(timer);
  }, [fen]);

  // Используем временный FEN, если есть, иначе основной fen
  const displayGame = tempFen ? createGame(tempFen) : game;
  
  if (!displayGame) {
    return (
      <div style={{ padding: "20px", textAlign: "center", color: "red" }}>
        <p>❌ Ошибка отображения доски</p>
      </div>
    );
  }

  const getSquareColor = (row: number, col: number): string => {
    return (row + col) % 2 === 0 ? "#eeeed2" : "#769656";
  };

  const getSquareName = (row: number, col: number): string => {
    const files = "abcdefgh";
    const ranks = "87654321";
    return `${files[col]}${ranks[row]}`;
  };

  const handleSquareClick = (square: string) => {
    if (!onMove) return;

    const piece = displayGame.get(square as any);
    
    if (selectedSquare) {
      // Попытка сделать ход
      if (selectedSquare !== square) {
        const move = { from: selectedSquare, to: square, promotion: "q" } as const;
        const testGame = new Chess(displayGame.fen());
        
        // Проверяем, легален ли ход по правилам шахмат
        try {
          const result = testGame.move(move);
          
          if (result) {
            // Ход легальный по правилам - ВСЕГДА показываем визуально
            setTempFen(testGame.fen());
            // Вызываем onMove (он откатит ход через изменение fen prop, если неправильный по задаче)
            onMove(selectedSquare, square);
            setSelectedSquare(null);
          } else {
            // Нелегальный ход по правилам - показываем визуально и вызываем обработчик
            const fromPiece = displayGame.get(selectedSquare as any);
            if (fromPiece && onIllegalMove) {
              const pieceType = fromPiece.type === "p" ? "пешка" :
                               fromPiece.type === "r" ? "ладья" :
                               fromPiece.type === "n" ? "конь" :
                               fromPiece.type === "b" ? "слон" :
                               fromPiece.type === "q" ? "ферзь" : "король";
              onIllegalMove(selectedSquare, square, pieceType);
              // Показываем красную подсветку на нелегальном ходе
              setIllegalMove({ from: selectedSquare, to: square });
              setTimeout(() => {
                setIllegalMove(null);
              }, 1500);
            }
            setSelectedSquare(null);
          }
        } catch (e) {
          // Ошибка при ходе - показываем визуально
          const fromPiece = displayGame.get(selectedSquare as any);
          if (fromPiece && onIllegalMove) {
            const pieceType = fromPiece.type === "p" ? "пешка" :
                             fromPiece.type === "r" ? "ладья" :
                             fromPiece.type === "n" ? "конь" :
                             fromPiece.type === "b" ? "слон" :
                             fromPiece.type === "q" ? "ферзь" : "король";
            onIllegalMove(selectedSquare, square, pieceType);
            setIllegalMove({ from: selectedSquare, to: square });
            setTimeout(() => {
              setIllegalMove(null);
            }, 1500);
          }
          setSelectedSquare(null);
        }
      } else {
        // Клик на ту же клетку - снимаем выделение
        setSelectedSquare(null);
      }
    } else if (piece && piece.color === displayGame.turn()) {
      // Выбор фигуры того цвета, чей сейчас ход
      setSelectedSquare(square);
    } else if (piece) {
      // Клик на фигуру другого цвета - просто снимаем выделение, если было
      setSelectedSquare(null);
    }
  };

  const handleSquareMouseDown = (e: React.MouseEvent, square: string, piece: string | null) => {
    if (piece && onMove) {
      const pieceObj = displayGame.get(square as any);
      // Разрешаем drag только для фигур того цвета, чей ход
      if (pieceObj && pieceObj.color === displayGame.turn()) {
        setDraggedPiece({ 
          square, 
          piece,
          mouseX: e.clientX,
          mouseY: e.clientY,
        });
        setSelectedSquare(square); // Также выделяем при начале drag
        e.preventDefault(); // Предотвращаем стандартное поведение
      }
    }
  };

  const handleSquareMouseEnter = (square: string) => {
    if (draggedPiece) {
      setDragOverSquare(square);
    }
  };

  const handleSquareMouseUp = (e: React.MouseEvent, square: string) => {
    if (draggedPiece && draggedPiece.square !== square && onMove) {
      const move = { from: draggedPiece.square, to: square, promotion: "q" } as const;
      const testGame = new Chess(displayGame.fen());
      
      try {
        const result = testGame.move(move);
        
        if (result) {
          // Ход легальный по правилам - ВСЕГДА показываем визуально
          setTempFen(testGame.fen());
          // Вызываем onMove (он откатит ход через изменение fen prop, если неправильный по задаче)
          onMove(draggedPiece.square, square);
        } else {
          // Нелегальный ход по правилам - показываем визуально и вызываем обработчик
          const fromPiece = displayGame.get(draggedPiece.square as any);
          if (fromPiece && onIllegalMove) {
            const pieceType = fromPiece.type === "p" ? "пешка" :
                             fromPiece.type === "r" ? "ладья" :
                             fromPiece.type === "n" ? "конь" :
                             fromPiece.type === "b" ? "слон" :
                             fromPiece.type === "q" ? "ферзь" : "король";
            onIllegalMove(draggedPiece.square, square, pieceType);
            setIllegalMove({ from: draggedPiece.square, to: square });
            setTimeout(() => {
              setIllegalMove(null);
            }, 1500);
          }
        }
      } catch (e) {
        // Ошибка при ходе - показываем визуально
        const fromPiece = displayGame.get(draggedPiece.square as any);
        if (fromPiece && onIllegalMove) {
          const pieceType = fromPiece.type === "p" ? "пешка" :
                           fromPiece.type === "r" ? "ладья" :
                           fromPiece.type === "n" ? "конь" :
                           fromPiece.type === "b" ? "слон" :
                           fromPiece.type === "q" ? "ферзь" : "король";
          onIllegalMove(draggedPiece.square, square, pieceType);
          setIllegalMove({ from: draggedPiece.square, to: square });
          setTimeout(() => {
            setIllegalMove(null);
          }, 1500);
        }
      }
    }
    setDraggedPiece(null);
    setSelectedSquare(null);
    setDragOverSquare(null);
    e.preventDefault();
  };

  // Обработчики глобальных событий мыши для drag-and-drop
  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (draggedPiece) {
        setDraggedPiece({
          ...draggedPiece,
          mouseX: e.clientX,
          mouseY: e.clientY,
        });
      }
    };

    const handleGlobalMouseUp = () => {
      if (draggedPiece) {
        setDraggedPiece(null);
        setSelectedSquare(null);
        setDragOverSquare(null);
      }
    };

    if (draggedPiece) {
      window.addEventListener("mousemove", handleGlobalMouseMove);
      window.addEventListener("mouseup", handleGlobalMouseUp);
    }

    return () => {
      window.removeEventListener("mousemove", handleGlobalMouseMove);
      window.removeEventListener("mouseup", handleGlobalMouseUp);
    };
  }, [draggedPiece]);

  const rows = orientation === "white" ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const cols = orientation === "white" ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const files = "abcdefgh";
  const ranks = "87654321";

  // Вычисляем координаты для стрелки
  const getSquareCoords = (square: string) => {
    const file = files.indexOf(square[0]);
    const rank = ranks.indexOf(square[1]);
    const x = file * 50 + 25; // центр клетки
    const y = rank * 50 + 25;
    return { x, y };
  };

  const arrowCoords = hintArrow ? {
    from: getSquareCoords(hintArrow.from),
    to: getSquareCoords(hintArrow.to),
  } : null;

  const SQUARE_SIZE = 50;

  console.log('♟️ SimpleChessBoard: рендерим доску', {
    rows: rows.length,
    cols: cols.length,
    squareSize: SQUARE_SIZE,
    hasArrow: !!arrowCoords,
    selectedSquare,
    draggedPiece: !!draggedPiece,
  });

  // Финальная проверка перед рендером
  console.log('♟️ SimpleChessBoard: финальная проверка перед рендером', {
    game: game ? '✅' : '❌',
    displayGame: displayGame ? '✅' : '❌',
    rowsLength: rows.length,
    colsLength: cols.length,
    SQUARE_SIZE,
  });

  return (
    <div style={{ 
      display: "inline-block",
      position: "relative",
    }}>
      {/* Координаты сверху (буквы) */}
      <div style={{ display: "flex", marginLeft: "25px" }}>
        {cols.map((col) => {
          const file = files[col];
          return (
            <div
              key={`file-${file}`}
              style={{
                width: `${SQUARE_SIZE}px`,
                height: "20px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "14px",
                fontWeight: "bold",
                color: "#333",
              }}
            >
              {file}
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex" }}>
        {/* Координаты слева (цифры) */}
        <div style={{ display: "flex", flexDirection: "column" }}>
          {rows.map((row) => {
            const rank = ranks[row];
            return (
              <div
                key={`rank-${rank}`}
                style={{
                  width: "25px",
                  height: `${SQUARE_SIZE}px`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "14px",
                  fontWeight: "bold",
                  color: "#333",
                }}
              >
                {rank}
              </div>
            );
          })}
        </div>

        {/* Доска */}
        <div style={{ 
          position: "relative",
          border: "2px solid #333",
          borderRadius: "4px",
          boxShadow: "0 2px 10px rgba(0, 0, 0, 0.5)",
        }}>
          {rows.map((row) => (
            <div key={row} style={{ display: "flex" }}>
              {cols.map((col) => {
                const square = getSquareName(row, col);
                const piece = displayGame.get(square as any);
                const pieceSymbol = piece ? PIECE_SYMBOLS[piece.color === "w" ? piece.type.toUpperCase() : piece.type.toLowerCase()] : "";
                const isSelected = selectedSquare === square;
                const isDragged = draggedPiece?.square === square;
                const isDragOver = dragOverSquare === square;
                const isHintFrom = hintArrow?.from === square;
                const isHintTo = hintArrow?.to === square;
                const isIllegalFrom = illegalMove?.from === square;
                const isIllegalTo = illegalMove?.to === square;

                return (
                  <div
                    key={square}
                    onClick={() => handleSquareClick(square)}
                    onMouseDown={(e) => handleSquareMouseDown(e, square, piece ? pieceSymbol : null)}
                    onMouseEnter={() => handleSquareMouseEnter(square)}
                    onMouseUp={(e) => handleSquareMouseUp(e, square)}
                    style={{
                      width: `${SQUARE_SIZE}px`,
                      height: `${SQUARE_SIZE}px`,
                      backgroundColor: isSelected ? "#f6f669" : isIllegalFrom || isIllegalTo ? "#ffcdd2" : isDragOver ? "#b3e5fc" : isHintFrom ? "#ffeb3b" : isHintTo ? "#4caf50" : getSquareColor(row, col),
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "40px",
                      cursor: piece && piece.color === displayGame.turn() ? "grab" : draggedPiece ? "grabbing" : "default",
                      position: "relative",
                      border: isSelected ? "2px solid #ff0000" : isIllegalFrom || isIllegalTo ? "3px solid #f44336" : isHintFrom || isHintTo ? "3px solid #ff9800" : "none",
                      animation: isIllegalFrom || isIllegalTo ? "shake 0.5s" : "none",
                    }}
                  >
                    {pieceSymbol && !isDragged && (
                      <span style={{ userSelect: "none", opacity: 1 }}>{pieceSymbol}</span>
                    )}
                  </div>
                );
              })}
            </div>
          ))}

          {/* SVG стрелка поверх доски */}
          {arrowCoords && (
            <svg
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: "100%",
                pointerEvents: "none",
                zIndex: 10,
              }}
            >
              <defs>
                <marker
                  id="arrowhead"
                  markerWidth="10"
                  markerHeight="10"
                  refX="9"
                  refY="3"
                  orient="auto"
                >
                  <polygon
                    points="0 0, 10 3, 0 6"
                    fill="#ff5722"
                  />
                </marker>
              </defs>
              <line
                x1={arrowCoords.from.x}
                y1={arrowCoords.from.y}
                x2={arrowCoords.to.x}
                y2={arrowCoords.to.y}
                stroke="#ff5722"
                strokeWidth="4"
                markerEnd="url(#arrowhead)"
                opacity="0.9"
              />
            </svg>
          )}
        </div>

        {/* Перетаскиваемая фигура, следующая за курсором */}
        {draggedPiece && draggedPiece.mouseX !== undefined && draggedPiece.mouseY !== undefined && (
          <div
            style={{
              position: "fixed",
              left: `${draggedPiece.mouseX - 25}px`,
              top: `${draggedPiece.mouseY - 25}px`,
              fontSize: "40px",
              pointerEvents: "none",
              zIndex: 1000,
              userSelect: "none",
              opacity: 0.8,
            }}
          >
            {draggedPiece.piece}
          </div>
        )}

        {/* Координаты справа (цифры) */}
        <div style={{ display: "flex", flexDirection: "column" }}>
          {rows.map((row) => {
            const rank = ranks[row];
            return (
              <div
                key={`rank-right-${rank}`}
                style={{
                  width: "25px",
                  height: `${SQUARE_SIZE}px`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "14px",
                  fontWeight: "bold",
                  color: "#333",
                }}
              >
                {rank}
              </div>
            );
          })}
        </div>
      </div>

      {/* Координаты снизу (буквы) */}
      <div style={{ display: "flex", marginLeft: "25px" }}>
        {cols.map((col) => {
          const file = files[col];
          return (
            <div
              key={`file-bottom-${file}`}
              style={{
                width: `${SQUARE_SIZE}px`,
                height: "20px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "14px",
                fontWeight: "bold",
                color: "#333",
              }}
            >
              {file}
            </div>
          );
        })}
      </div>
    </div>
  );
}
