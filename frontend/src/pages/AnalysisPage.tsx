import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Board } from '../components/Board';
import { Button } from '../components/Button';
import { EvalBar } from '../components/EvalBar';
import { Icon } from '../components/Icon';
import { Card, Chip } from '../components/ui';
import { fetchGameApi } from '../lib/accountApi';
import { analyzeGame, QUALITY_META, QUALITY_ORDER, type AnalysisProgress } from '../lib/analysis';
import { formatEval } from '../lib/engine';
import { useAuth } from '../store/useAuth';
import { useGames } from '../store/useGames';
import type { AnalyzedMove, GameAnalysis, MoveQuality, UserGame } from '../types';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function formatDate(value: string): string {
  try {
    return new Date(value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return value;
  }
}

function resultLabel(game: UserGame): string {
  if (game.result === 'win') return 'Победа';
  if (game.result === 'loss') return 'Поражение';
  return 'Ничья';
}

function qualityBadge(quality: MoveQuality, compact = false) {
  const meta = QUALITY_META[quality];
  return (
    <span
      className={`quality-badge ${compact ? 'quality-badge--compact' : ''}`}
      style={{ '--q-color': meta.color } as CSSProperties}
      title={meta.label}
    >
      <span className="quality-badge__mark">{meta.short}</span>
      {!compact && <span className="quality-badge__label">{meta.label}</span>}
    </span>
  );
}

function EvalGraph({
  analysis,
  moves,
  currentIndex,
  onSelect,
}: {
  analysis: GameAnalysis;
  moves: AnalyzedMove[];
  currentIndex: number;
  onSelect: (ply: number) => void;
}) {
  const W = 640;
  const H = 190;
  const pad = { left: 40, right: 12, top: 14, bottom: 24 };
  const values = analysis.evalGraph.map((value) => Math.max(-900, Math.min(900, value)));
  const maxAbs = Math.max(300, ...values.map((value) => Math.abs(value)));
  const roundedMax = Math.ceil(maxAbs / 100) * 100;
  const count = Math.max(1, values.length);
  const x = (index: number) => pad.left + (count <= 1 ? 0.5 : index / (count - 1)) * (W - pad.left - pad.right);
  const y = (value: number) => pad.top + (1 - (value + roundedMax) / (roundedMax * 2)) * (H - pad.top - pad.bottom);
  const zeroY = y(0);
  const points = values.map((value, index) => `${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(' ');
  const area = `${pad.left},${zeroY} ${points} ${x(count - 1).toFixed(1)},${zeroY}`;

  return (
    <div className="eval-graph">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="График оценки партии">
        <defs>
          <linearGradient id="eval-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--md-sys-color-primary)" stopOpacity="0.4" />
            <stop offset="50%" stopColor="var(--md-sys-color-primary)" stopOpacity="0.05" />
            <stop offset="100%" stopColor="var(--md-sys-color-primary)" stopOpacity="0.05" />
          </linearGradient>
        </defs>
        {[roundedMax, roundedMax / 2, 0, -roundedMax / 2, -roundedMax].map((tick) => (
          <g key={tick}>
            <line x1={pad.left} x2={W - pad.right} y1={y(tick)} y2={y(tick)} className={tick === 0 ? 'chart-zero-line' : 'chart-grid-line'} />
            <text x={pad.left - 6} y={y(tick) + 4} textAnchor="end" className="chart-axis-label">
              {tick === 0 ? '0' : `${tick > 0 ? '+' : ''}${(tick / 100).toFixed(1)}`}
            </text>
          </g>
        ))}
        <polygon points={area} fill="url(#eval-area)" />
        <polyline points={points} fill="none" stroke="var(--md-sys-color-primary)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        {moves.map((move, index) => {
          const meta = QUALITY_META[move.quality];
          const px = x(index + 1);
          const py = y(values[index + 1] ?? 0);
          const active = index === currentIndex;
          return (
            <circle
              key={move.ply}
              cx={px}
              cy={py}
              r={active ? 5.2 : move.quality === 'brilliant' || move.quality === 'blunder' ? 3.8 : 2.6}
              fill={meta.color}
              stroke={active ? 'var(--md-sys-color-surface)' : 'transparent'}
              strokeWidth={active ? 2 : 0}
              className="eval-graph__dot"
              onClick={() => onSelect(index)}
            >
              <title>{`${move.moveNumber}${move.color === 'w' ? '.' : '...'} ${move.san} — ${meta.label}`}</title>
            </circle>
          );
        })}
        <line x1={x(currentIndex + 1)} x2={x(currentIndex + 1)} y1={pad.top} y2={H - pad.bottom} className="eval-graph__cursor" />
      </svg>
    </div>
  );
}

export function AnalysisPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const token = useAuth((s) => s.token);
  const games = useGames((s) => s.games);
  const localGame = useMemo(() => games.find((game) => game.id === id), [games, id]);
  const [fetching, setFetching] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [ply, setPly] = useState(-1);
  const [orientation, setOrientation] = useState<'w' | 'b'>('w');
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState<AnalysisProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const startedRef = useRef<string | null>(null);

  // Redirect /analysis to the latest game when one exists.
  useEffect(() => {
    if (!id && games.length > 0) navigate(`/analysis/${games[0].id}`, { replace: true });
  }, [id, games, navigate]);

  // Load a game from the account when it is not cached in localStorage.
  useEffect(() => {
    if (!id || localGame) return;
    if (!token) {
      setNotFound(true);
      return;
    }
    let alive = true;
    setFetching(true);
    setNotFound(false);
    fetchGameApi(token, id)
      .then(({ game }) => {
        if (!alive) return;
        useGames.getState().addGame(game);
        setFetching(false);
      })
      .catch(() => {
        if (!alive) return;
        setFetching(false);
        setNotFound(true);
      });
    return () => {
      alive = false;
    };
  }, [id, token, localGame]);

  const game = localGame;

  useEffect(() => {
    if (!game) return;
    setPly(game.moves.length > 0 ? game.moves.length - 1 : -1);
    setOrientation(game.playerColor ?? 'w');
    startedRef.current = null;
  }, [game?.id]);

  const runAnalysis = useCallback(async () => {
    if (!game || analyzing) return;
    if (game.moves.length === 0) {
      setError('В этой партии нет ходов для разбора');
      return;
    }
    setAnalyzing(true);
    setError(null);
    setProgress({ done: 0, total: game.moves.length + 1, stage: 'engine' });
    try {
      const analysis = await analyzeGame(game, (next) => setProgress(next));
      useGames.getState().updateAnalysis(game.id, analysis);
      if (useAuth.getState().token) {
        void useAuth.getState().saveAnalysis(game.id, analysis);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось разобрать партию');
    } finally {
      setAnalyzing(false);
    }
  }, [game, analyzing]);

  useEffect(() => {
    if (!game || game.analysis || analyzing || startedRef.current === game.id) return;
    startedRef.current = game.id;
    void runAnalysis();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.id, game?.analysis, analyzing]);

  const analysis = game?.analysis ?? null;
  const current = analysis && ply >= 0 ? analysis.moves[ply] ?? null : null;
  const fen = current ? current.fenAfter : game?.initialFen || START_FEN;
  const evalNow = current ? current.evalAfter : analysis?.evalGraph[0] ?? 0;
  const bestArrow =
    current && current.bestFrom && current.bestTo && !current.isBest
      ? [{ from: current.bestFrom, to: current.bestTo, color: '#34d399' }]
      : [];

  // Keyboard navigation through moves.
  useEffect(() => {
    if (!game || !analysis) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setPly((prev) => Math.max(-1, prev - 1));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setPly((prev) => Math.min(game.moves.length - 1, prev + 1));
      } else if (event.key === 'Home') {
        setPly(-1);
      } else if (event.key === 'End') {
        setPly(game.moves.length - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game, analysis]);

  if (!id && games.length === 0) {
    return (
      <div className="analysis-page">
        <div className="empty-state">
          <Icon name="LineChart" size={38} />
          <strong>Нет партий для разбора</strong>
          <p>Сыграйте партию с ботом или другом онлайн — после окончания её можно разобрать движком.</p>
          <div className="empty-state__actions">
            <Button icon="Gamepad2" onClick={() => navigate('/play')}>Играть с ботом</Button>
            <Button variant="tonal" icon="Globe" onClick={() => navigate('/online')}>Играть онлайн</Button>
          </div>
        </div>
      </div>
    );
  }

  if (fetching) {
    return (
      <div className="analysis-page">
        <div className="analysis-loading"><span className="spinner" /><p>Загружаем партию…</p></div>
      </div>
    );
  }

  if (notFound || !game) {
    return (
      <div className="analysis-page">
        <div className="empty-state">
          <Icon name="TriangleAlert" size={38} />
          <strong>Партия не найдена</strong>
          <p>Возможно, она была удалена или сохранена в другом аккаунте.</p>
          <Button icon="LayoutDashboard" onClick={() => navigate('/dashboard')}>На дашборд</Button>
        </div>
      </div>
    );
  }

  const whiteSummary = analysis?.summary.white;
  const blackSummary = analysis?.summary.black;
  const moveRows: { n: number; white?: AnalyzedMove; black?: AnalyzedMove }[] = [];
  if (analysis) {
    for (let i = 0; i < analysis.moves.length; i += 2) {
      moveRows.push({ n: i / 2 + 1, white: analysis.moves[i], black: analysis.moves[i + 1] });
    }
  }

  const progressPct = progress ? Math.min(100, (progress.done / Math.max(1, progress.total)) * 100) : 0;

  return (
    <div className="analysis-page">
      <div className="analysis-topbar">
        <Button variant="text" icon="ArrowLeft" onClick={() => navigate('/dashboard')}>На дашборд</Button>
        <div className="analysis-topbar__title">
          <span className="section-kicker">Разбор партии</span>
          <h2>{game.opponent} <span>· {resultLabel(game)}</span></h2>
        </div>
        <div className="analysis-topbar__actions">
          <Chip icon="Clock">{formatDate(game.createdAt)}</Chip>
          <Chip icon="Swords">{Math.ceil(game.moves.length / 2)} ходов</Chip>
          {analysis && <Chip icon="Brain">глубина {analysis.depth}</Chip>}
          {analysis && (
            <Button variant="tonal" icon="RefreshCw" onClick={() => void runAnalysis()} disabled={analyzing}>
              {analyzing ? 'Считаем…' : 'Пересчитать'}
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="online-banner is-error" role="alert">
          <Icon name="TriangleAlert" size={18} />
          <span>{error}</span>
          <button type="button" onClick={() => { setError(null); startedRef.current = null; void runAnalysis(); }}>Повторить</button>
        </div>
      )}

      {analyzing && !analysis && (
        <Card variant="elevated" className="analysis-progress-card">
          <span className="spinner" />
          <div>
            <strong>Движок разбирает партию…</strong>
            <p>Оцениваем каждый ход: от зевков до бриллиантовых ходов. Обычно это занимает 10–20 секунд.</p>
            <div className="progress-bar"><span style={{ width: `${progressPct}%` }} /></div>
            <em>{progress ? `${progress.done} из ${progress.total} позиций` : 'Подготовка…'}</em>
          </div>
        </Card>
      )}

      <div className="analysis-layout">
        <section className="analysis-board-col">
          <div className="analysis-board-wrap">
            <div className="analysis-eval">
              <EvalBar evalCp={evalNow} flipped={orientation === 'b'} />
            </div>
            <Board
              fen={fen}
              orientation={orientation}
              lastMove={current ? { from: current.from, to: current.to } : null}
              arrows={bestArrow}
              interactive={false}
              resetKey={`analysis-${game.id}`}
              size="fluid"
              ariaLabel="Доска разбора партии"
            />
          </div>

          <div className="analysis-controls">
            <Button variant="tonal" icon="ChevronLeft" onClick={() => setPly(-1)} disabled={ply <= -1}>В начало</Button>
            <Button variant="tonal" icon="ArrowLeft" onClick={() => setPly((p) => Math.max(-1, p - 1))} disabled={ply <= -1}>Назад</Button>
            <span className="analysis-controls__counter">
              {ply >= 0 && current
                ? `${current.moveNumber}${current.color === 'w' ? '.' : '...'} ${current.san}`
                : 'Начальная позиция'}
            </span>
            <Button variant="tonal" iconAfter="ArrowRight" onClick={() => setPly((p) => Math.min(game.moves.length - 1, p + 1))} disabled={!analysis || ply >= game.moves.length - 1}>Вперёд</Button>
            <Button variant="tonal" iconAfter="ChevronRight" onClick={() => setPly(game.moves.length - 1)} disabled={!analysis || ply >= game.moves.length - 1}>В конец</Button>
            <Button variant="text" icon="FlipVertical2" onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}>Перевернуть</Button>
          </div>

          {current ? (
            <Card variant="filled" className={`analysis-move-card analysis-move-card--${current.quality}`} style={{ '--q-color': QUALITY_META[current.quality].color } as CSSProperties}>
              <div className="analysis-move-card__head">
                <span className="analysis-move-card__move">
                  {current.moveNumber}{current.color === 'w' ? '.' : '...'} <strong>{current.san}</strong>
                </span>
                {qualityBadge(current.quality)}
                <span className="analysis-move-card__eval">
                  Оценка: {formatEval(current.evalBefore)} → {formatEval(current.evalAfter)}
                </span>
              </div>
              <p className="analysis-move-card__desc">
                {QUALITY_META[current.quality].description}.
                {current.lossCp > 0 && current.quality !== 'brilliant' && current.quality !== 'best' && current.quality !== 'great' && (
                  <> Потеря: <strong>{(current.lossCp / 100).toFixed(1)}</strong> пешки.</>
                )}
                {current.isSacrifice && current.quality === 'brilliant' && ' Ход связан с жертвой материала — и движок подтверждает, что она оправдана.'}
              </p>
              {current.bestSan && !current.isBest && (
                <div className="analysis-move-card__better">
                  <Icon name="Lightbulb" size={18} />
                  Лучше было: <strong>{current.bestSan}</strong>
                  <span>— стрелка на доске показывает этот ход.</span>
                </div>
              )}
            </Card>
          ) : (
            <Card variant="filled" className="analysis-move-card">
              <div className="analysis-move-card__head">
                <span className="analysis-move-card__move">Начальная позиция</span>
                {analysis && <span className="analysis-move-card__eval">Оценка: {formatEval(analysis.evalGraph[0] ?? 0)}</span>}
              </div>
              <p className="analysis-move-card__desc">Нажимайте на ходы в списке или на точки графика, чтобы перейти к нужной позиции.</p>
            </Card>
          )}

          {analysis && (
            <Card variant="filled" className="analysis-graph-card">
              <div className="card-heading">
                <div>
                  <span className="section-kicker">Оценка партии</span>
                  <h3 className="section-title section-title--sm">График перевеса</h3>
                </div>
                <div className="analysis-graph-legend">
                  {QUALITY_ORDER.slice(0, 5).map((quality) => (
                    <span key={quality}><i style={{ background: QUALITY_META[quality].color }} />{QUALITY_META[quality].label}</span>
                  ))}
                </div>
              </div>
              <EvalGraph analysis={analysis} moves={analysis.moves} currentIndex={ply} onSelect={(nextPly) => setPly(nextPly)} />
            </Card>
          )}
        </section>

        <aside className="analysis-side">
          {analysis ? (
            <>
              <Card variant="filled" className="analysis-summary-card">
                <div className="card-heading">
                  <div>
                    <span className="section-kicker">Точность</span>
                    <h3 className="section-title section-title--sm">Итоги разбора</h3>
                  </div>
                  <Chip icon="Brain">глубина {analysis.depth}</Chip>
                </div>
                <div className="accuracy-grid">
                  <div className="accuracy-card accuracy-card--white">
                    <span>Белые</span>
                    <strong>{whiteSummary?.accuracy.toFixed(1)}%</strong>
                    <em>средняя потеря {(whiteSummary?.acpl ?? 0).toFixed(0)} cp</em>
                  </div>
                  <div className="accuracy-card accuracy-card--black">
                    <span>Чёрные</span>
                    <strong>{blackSummary?.accuracy.toFixed(1)}%</strong>
                    <em>средняя потеря {(blackSummary?.acpl ?? 0).toFixed(0)} cp</em>
                  </div>
                </div>
                <div className="quality-summary">
                  {QUALITY_ORDER.map((quality) => {
                    const meta = QUALITY_META[quality];
                    const whiteCount = whiteSummary?.counts[quality] ?? 0;
                    const blackCount = blackSummary?.counts[quality] ?? 0;
                    if (whiteCount + blackCount === 0) return null;
                    return (
                      <div key={quality} className="quality-summary__row" style={{ '--q-color': meta.color } as CSSProperties}>
                        <span className="quality-summary__label">{qualityBadge(quality, true)} {meta.label}</span>
                        <span className="quality-summary__counts"><strong>{whiteCount}</strong><em>белые</em> · <strong>{blackCount}</strong><em>чёрные</em></span>
                      </div>
                    );
                  })}
                </div>
              </Card>

              <Card variant="filled" className="analysis-moves-card">
                <div className="card-heading">
                  <div>
                    <span className="section-kicker">Ходы</span>
                    <h3 className="section-title section-title--sm">Оценка каждого хода</h3>
                  </div>
                  <Chip icon="List">{analysis.moves.length}</Chip>
                </div>
                <div className="analysis-moves">
                  {moveRows.map((row) => (
                    <div key={row.n} className="analysis-moves__row">
                      <span className="analysis-moves__num">{row.n}.</span>
                      {[row.white, row.black].map((move, index) =>
                        move ? (
                          <button
                            key={move.ply}
                            type="button"
                            className={`analysis-moves__move ${ply === move.ply ? 'is-active' : ''} analysis-moves__move--${move.quality}`}
                            onClick={() => setPly(move.ply)}
                            title={`${QUALITY_META[move.quality].label} · ${formatEval(move.evalAfter)}`}
                          >
                            <span>{move.san}</span>
                            <i style={{ background: QUALITY_META[move.quality].color }}>{QUALITY_META[move.quality].short}</i>
                          </button>
                        ) : (
                          <span key={`empty-${index}`} className="analysis-moves__empty" />
                        ),
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            </>
          ) : (
            <Card variant="outlined" className="analysis-side-empty">
              <Icon name="Brain" size={30} />
              <strong>Разбор появится здесь</strong>
              <p>Движок оценит каждый ход и покажет, где были зевки, ошибки, лучшие и бриллиантовые ходы.</p>
              {!analyzing && (
                <Button icon="Play" onClick={() => { startedRef.current = null; void runAnalysis(); }}>Запустить разбор</Button>
              )}
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
