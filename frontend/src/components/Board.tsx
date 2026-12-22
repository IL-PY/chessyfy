import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { Chess, type Color, type Square } from 'chess.js';
import { createPortal } from 'react-dom';
import { getBoardTheme } from '../data/boardThemes';
import { getPieceSet } from '../data/pieceSets';
import { displayToSquare, getCheckSquare, squareToDisplay } from '../lib/chess-utils';
import { useSettings } from '../store/useSettings';
import type { Arrow, PieceType } from '../types';
import { Piece } from './Piece';

interface BoardPiece {
  id: number;
  type: PieceType;
  color: Color;
  square: Square;
}

interface ParsedPiece {
  type: PieceType;
  color: Color;
  square: Square;
}

export interface BoardProps {
  fen: string;
  orientation?: Color;
  lastMove?: { from: string; to: string } | null;
  selected?: string | null;
  legalTargets?: string[];
  onSquareClick?: (square: Square) => void;
  onDrop?: (from: Square, to: Square) => void;
  /** Which side's pieces may be dragged. Null disables dragging. */
  movableColor?: Color | null;
  interactive?: boolean;
  arrows?: Arrow[];
  circles?: string[];
  hint?: { from: string; to: string } | null;
  resetKey?: string | number;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'fluid';
  className?: string;
  ariaLabel?: string;
  shake?: boolean;
  captureFlash?: string | null;
  showCoordinates?: boolean;
  pieceSetOverride?: string;
  boardThemeOverride?: string;
  customColorsOverride?: { light: string; dark: string };
  frameOverride?: 'rounded' | 'classic' | 'glass' | 'minimal';
  children?: ReactNode;
}

function parseBoard(fen: string): ParsedPiece[] {
  try {
    const chess = new Chess(fen);
    const out: ParsedPiece[] = [];
    for (const row of chess.board()) {
      for (const cell of row) {
        if (cell) out.push({ type: cell.type, color: cell.color, square: cell.square });
      }
    }
    return out;
  } catch {
    return [];
  }
}

function squareDistance(a: string, b: string): number {
  const dx = a.charCodeAt(0) - b.charCodeAt(0);
  const dy = Number(a[1]) - Number(b[1]);
  return dx * dx + dy * dy;
}

function useBoardPieces(
  fen: string,
  resetKey: string | number | undefined,
  lastMove: { from: string; to: string } | null | undefined,
  nextId: { current: number },
): BoardPiece[] {
  const [pieces, setPieces] = useState<BoardPiece[]>(() =>
    parseBoard(fen).map((piece) => ({ ...piece, id: (nextId.current += 1) })),
  );
  const resetRef = useRef(resetKey);
  const lastMoveRef = useRef(lastMove);
  lastMoveRef.current = lastMove;

  useLayoutEffect(() => {
    const newBoard = parseBoard(fen);
    if (resetRef.current !== resetKey) {
      resetRef.current = resetKey;
      setPieces(newBoard.map((piece) => ({ ...piece, id: (nextId.current += 1) })));
      return;
    }
    setPieces((previous) => {
      const used = new Set<number>();
      const oldBySquare = new Map(previous.map((piece) => [piece.square, piece]));
      const next: BoardPiece[] = [];
      const unmatched: ParsedPiece[] = [];

      for (const np of newBoard) {
        const old = oldBySquare.get(np.square);
        if (old && old.type === np.type && old.color === np.color && !used.has(old.id)) {
          used.add(old.id);
          next.push({ ...np, id: old.id });
        } else {
          unmatched.push(np);
        }
      }

      const lm = lastMoveRef.current;
      for (const np of unmatched) {
        let candidates = previous.filter((p) => !used.has(p.id) && p.type === np.type && p.color === np.color);
        // A promotion creates a brand-new piece on the destination square.
        if (lm && np.square === lm.to) {
          const promotedPawn = previous.some(
            (p) => !used.has(p.id) && p.square === lm.from && p.type === 'p' && p.color === np.color,
          );
          if (promotedPawn) candidates = [];
        }
        if (candidates.length === 0) {
          next.push({ ...np, id: (nextId.current += 1) });
          continue;
        }
        candidates.sort((a, b) => {
          const aMain = lm && a.square === lm.from && np.square === lm.to ? -1000 : 0;
          const bMain = lm && b.square === lm.from && np.square === lm.to ? -1000 : 0;
          return aMain - bMain + (squareDistance(a.square, np.square) - squareDistance(b.square, np.square));
        });
        const chosen = candidates[0];
        used.add(chosen.id);
        next.push({ ...np, id: chosen.id });
      }
      return next;
    });
  }, [fen, resetKey, nextId]);

  return pieces;
}

export function Board({
  fen,
  orientation = 'w',
  lastMove,
  selected = null,
  legalTargets = [],
  onSquareClick,
  onDrop,
  movableColor = null,
  interactive = false,
  arrows,
  circles,
  hint,
  resetKey,
  size = 'fluid',
  className = '',
  ariaLabel = 'Шахматная доска',
  shake = false,
  captureFlash = null,
  showCoordinates,
  pieceSetOverride,
  boardThemeOverride,
  customColorsOverride,
  frameOverride,
  children,
}: BoardProps) {
  const settings = useSettings();
  const pieceSet = pieceSetOverride ?? settings.pieceSet;
  const pieceSetData = getPieceSet(pieceSet);
  const boardThemeId = boardThemeOverride ?? settings.boardTheme;
  const theme = getBoardTheme(boardThemeId);
  const isCustom = boardThemeId === 'custom';
  const light = isCustom ? (customColorsOverride?.light ?? settings.customBoardLight) : theme.light;
  const dark = isCustom ? (customColorsOverride?.dark ?? settings.customBoardDark) : theme.dark;
  const glow = isCustom ? (customColorsOverride?.dark ?? settings.customBoardDark) : theme.glow;
  const frame = frameOverride ?? settings.boardFrame;
  const coordinates = showCoordinates ?? settings.showCoordinates;
  const highlightLast = settings.highlightLastMove;
  const showLegal = settings.showLegalMoves;

  const gridRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(0);
  const markerBase = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const pieces = useBoardPieces(fen, resetKey, lastMove, nextId);

  const occupied = useMemo(() => new Map(pieces.map((p) => [p.square, p])), [pieces]);
  const checkSquare = useMemo(() => {
    try {
      return getCheckSquare(new Chess(fen));
    } catch {
      return null;
    }
  }, [fen]);
  const targetSet = useMemo(() => new Set(showLegal ? legalTargets : []), [legalTargets, showLegal]);

  // Drag state.
  const pendingRef = useRef<{
    from: Square;
    piece: { type: PieceType; color: Color };
    pointerId: number;
    startX: number;
    startY: number;
    /** Grab point relative to the piece centre, so the piece never jumps under the finger. */
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const [drag, setDrag] = useState<{
    from: Square;
    piece: { type: PieceType; color: Color };
    x: number;
    y: number;
    size: number;
  } | null>(null);
  const dragRef = useRef(drag);
  dragRef.current = drag;

  // Keyboard cursor.
  const [cursor, setCursor] = useState<Square | null>(null);
  const [keyboardActive, setKeyboardActive] = useState(false);

  useEffect(() => {
    if (!keyboardActive) setCursor(null);
  }, [keyboardActive]);

  const squareFromPoint = useCallback(
    (clientX: number, clientY: number): Square | null => {
      const grid = gridRef.current;
      if (!grid) return null;
      const rect = grid.getBoundingClientRect();
      if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
      const col = Math.min(7, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * 8)));
      const row = Math.min(7, Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * 8)));
      return displayToSquare(col, row, orientation);
    },
    [orientation],
  );

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const square = squareFromPoint(event.clientX, event.clientY);
    if (!square) return;
    setKeyboardActive(false);

    // Let the parent handle selection / click-to-move immediately.
    onSquareClick?.(square);

    const piece = occupied.get(square);
    if (!piece || !movableColor || piece.color !== movableColor || !onDrop) return;
    const grid = gridRef.current;
    let offsetX = 0;
    let offsetY = 0;
    if (grid) {
      const rect = grid.getBoundingClientRect();
      const size = rect.width / 8;
      const { col, row } = squareToDisplay(square, orientation);
      offsetX = event.clientX - (rect.left + (col + 0.5) * size);
      offsetY = event.clientY - (rect.top + (row + 0.5) * size);
    }
    pendingRef.current = {
      from: square,
      piece: { type: piece.type, color: piece.color },
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX,
      offsetY,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // ignore browsers without pointer capture
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pending = pendingRef.current;
    if (!pending || pending.pointerId !== event.pointerId) return;
    const grid = gridRef.current;
    if (!grid) return;
    const distance = Math.hypot(event.clientX - pending.startX, event.clientY - pending.startY);
    const current = dragRef.current;
    if (!current && distance < 5) return;
    event.preventDefault();
    const rect = grid.getBoundingClientRect();
    setDrag({
      from: pending.from,
      piece: pending.piece,
      x: event.clientX - pending.offsetX,
      y: event.clientY - pending.offsetY,
      size: rect.width / 8,
    });
  };

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const pending = pendingRef.current;
    if (!pending || pending.pointerId !== event.pointerId) return;
    const current = dragRef.current;
    pendingRef.current = null;
    setDrag(null);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // ignore
    }
    if (cancelled || !current) return;
    const target = squareFromPoint(event.clientX, event.clientY);
    if (target && target !== pending.from) {
      onDrop?.(pending.from, target);
    }
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!interactive) return;
    const current = cursor ?? (orientation === 'w' ? 'e2' : 'e7');
    let { col, row } = squareToDisplay(current, orientation);
    let handled = true;
    switch (event.key) {
      case 'ArrowLeft':
        col = Math.max(0, col - 1);
        break;
      case 'ArrowRight':
        col = Math.min(7, col + 1);
        break;
      case 'ArrowUp':
        row = Math.max(0, row - 1);
        break;
      case 'ArrowDown':
        row = Math.min(7, row + 1);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (cursor) onSquareClick?.(cursor);
        return;
      case 'Escape':
        setKeyboardActive(false);
        return;
      default:
        handled = false;
    }
    if (!handled) return;
    event.preventDefault();
    const next = displayToSquare(col, row, orientation);
    if (next) {
      setCursor(next);
      setKeyboardActive(true);
    }
  };

  const style = {
    '--sq-light': light,
    '--sq-dark': dark,
    '--board-glow': glow,
    '--p-stroke-w': pieceSetData.strokeWidth,
  } as CSSProperties;

  const cells = [];
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const square = displayToSquare(col, row, orientation);
      if (!square) continue;
      const lightSquare = (col + row) % 2 === 0;
      const isLast = highlightLast && lastMove && (square === lastMove.from || square === lastMove.to);
      const isSelected = selected === square;
      const isCheck = checkSquare === square;
      const isTarget = targetSet.has(square);
      const isCapture = isTarget && occupied.has(square);
      const isCircled = circles?.includes(square);
      const classes = [
        'sq',
        lightSquare ? 'sq--light' : 'sq--dark',
        isLast ? 'is-last-move' : '',
        isSelected ? 'is-selected' : '',
        isCheck ? 'is-check' : '',
        isTarget ? 'is-legal' : '',
        isCapture ? 'is-legal-capture' : '',
        isCircled ? 'is-circled' : '',
        captureFlash === square ? 'is-capture-flash' : '',
        keyboardActive && cursor === square ? 'is-cursor' : '',
      ]
        .filter(Boolean)
        .join(' ');
      cells.push(
        <div key={square} className={classes} data-square={square} role="gridcell" aria-label={square}>
          {coordinates && row === 7 && <span className="sq__coord sq__coord--file">{square[0]}</span>}
          {coordinates && col === 0 && <span className="sq__coord sq__coord--rank">{square[1]}</span>}
          {isTarget && !isCapture && <span className="sq__dot" />}
        </div>,
      );
    }
  }

  const allArrows: Arrow[] = [...(arrows ?? [])];
  if (hint) allArrows.push({ from: hint.from, to: hint.to, color: '#ffd166' });

  const renderArrows = () => {
    if (allArrows.length === 0) return null;
    return (
      <svg className="board-arrows" viewBox="0 0 8 8" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          {allArrows.map((arrow, index) => (
            <marker
              key={`${arrow.from}-${arrow.to}-${index}`}
              id={`${markerBase}-arrow-${index}`}
              viewBox="0 0 10 10"
              refX="7.5"
              refY="5"
              markerWidth="3.2"
              markerHeight="3.2"
              orient="auto-start-reverse"
              markerUnits="strokeWidth"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill={arrow.color ?? '#ffd166'} />
            </marker>
          ))}
        </defs>
        {allArrows.map((arrow, index) => {
          const from = squareToDisplay(arrow.from, orientation);
          const to = squareToDisplay(arrow.to, orientation);
          const x1 = from.col + 0.5;
          const y1 = from.row + 0.5;
          const x2 = to.col + 0.5;
          const y2 = to.row + 0.5;
          const dx = x2 - x1;
          const dy = y2 - y1;
          const length = Math.hypot(dx, dy) || 1;
          const startTrim = 0.22;
          const endTrim = 0.34;
          const sx = x1 + (dx / length) * startTrim;
          const sy = y1 + (dy / length) * startTrim;
          const ex = x2 - (dx / length) * endTrim;
          const ey = y2 - (dy / length) * endTrim;
          return (
            <line
              key={`${arrow.from}-${arrow.to}-${index}`}
              x1={sx}
              y1={sy}
              x2={ex}
              y2={ey}
              stroke={arrow.color ?? '#ffd166'}
              strokeWidth="0.13"
              strokeLinecap="round"
              markerEnd={`url(#${markerBase}-arrow-${index})`}
              opacity="0.92"
            />
          );
        })}
      </svg>
    );
  };

  return (
    <div
      className={`board-shell board-frame--${frame} board-size--${size} ${shake ? 'is-shaking' : ''} ${className}`}
      style={style}
    >
      <div
        ref={gridRef}
        className={`board-grid ${interactive ? 'is-interactive' : ''}`}
        role="grid"
        aria-label={ariaLabel}
        tabIndex={interactive ? 0 : -1}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => finishDrag(event, false)}
        onPointerCancel={(event) => finishDrag(event, true)}
        onKeyDown={handleKeyDown}
        onFocus={(event) => {
          // Mouse/touch clicks focus the grid too, but the keyboard cursor ring
          // should only appear when the board was reached with the keyboard.
          if (interactive && event.currentTarget.matches(':focus-visible')) setKeyboardActive(true);
        }}
        onBlur={() => setKeyboardActive(false)}
        onDragStart={(event) => event.preventDefault()}
      >
        <div className="board-squares">{cells}</div>
        {renderArrows()}
        <div className="board-pieces">
          {pieces.map((piece) => {
            const { col, row } = squareToDisplay(piece.square, orientation);
            const isDraggingSource = drag?.from === piece.square;
            return (
              <div
                key={piece.id}
                className={`board-piece board-piece--${piece.color} ${isDraggingSource ? 'is-drag-source' : ''}`}
                style={{ '--col': col, '--row': row } as CSSProperties}
              >
                <Piece type={piece.type} color={piece.color} setId={pieceSet} />
              </div>
            );
          })}
        </div>
      </div>
      {drag &&
        createPortal(
          <div
            className="board-drag-piece"
            style={{
              width: drag.size,
              height: drag.size,
              transform: `translate3d(${drag.x - drag.size / 2}px, ${drag.y - drag.size / 2}px, 0) scale(1.06)`,
            }}
          >
            <Piece type={drag.piece.type} color={drag.piece.color} setId={pieceSet} />
          </div>,
          document.body,
        )}
      {children}
    </div>
  );
}
