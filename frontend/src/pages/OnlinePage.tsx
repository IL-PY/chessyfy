import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Chess, type Square } from 'chess.js';
import { Board } from '../components/Board';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Piece } from '../components/Piece';
import { Card, Chip, Dialog } from '../components/ui';
import { useOnlineGame, type OnlinePlayer, type OnlineRoom } from '../hooks/useOnlineGame';
import { useAuth } from '../store/useAuth';
import { useSettings, useSfx } from '../store/useSettings';
import type { Color, PieceType } from '../types';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const PROMO_OPTIONS: { type: PieceType; label: string }[] = [
  { type: 'q', label: 'Ферзь' },
  { type: 'r', label: 'Ладья' },
  { type: 'b', label: 'Слон' },
  { type: 'n', label: 'Конь' },
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts.slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || '?';
}

function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => false);
  }
  return Promise.resolve(false);
}

function OnlinePlayerStrip({
  player,
  color,
  active,
  isMe,
  label,
}: {
  player: OnlinePlayer | null;
  color: Color;
  active: boolean;
  isMe: boolean;
  label: string;
}) {
  const name = player?.displayName ?? (isMe ? 'Вы' : 'Ожидаем соперника…');
  return (
    <div className={`online-player ${active ? 'is-active' : ''} ${!player?.connected ? 'is-offline' : ''}`}>
      <span className={`online-player__avatar online-player__avatar--${color}`}>{player ? initials(name) : '?'}</span>
      <div className="online-player__info">
        <strong>{name}{isMe ? ' (вы)' : ''}</strong>
        <span>
          {player ? `${color === 'w' ? 'Белые' : 'Чёрные'} · ${player.rating} Elo` : label}
          {player && !player.connected ? ' · отключён' : ''}
        </span>
      </div>
      {active && <span className="online-player__turn"><Icon name="Clock" size={15} /> ход</span>}
      <span className={`online-player__dot ${player?.connected ? 'is-online' : ''}`} />
    </div>
  );
}

function Lobby({
  status,
  error,
  notice,
  onCreate,
  onJoin,
  onClearError,
}: {
  status: string;
  error: string | null;
  notice: string | null;
  onCreate: () => void;
  onJoin: (code: string) => void;
  onClearError: () => void;
}) {
  const [code, setCode] = useState('');
  const ready = status === 'ready';
  return (
    <div className="online-lobby">
      <div className="page-header">
        <div>
          <span className="section-kicker">Онлайн-игра</span>
          <h2 className="page-title">Играйте с друзьями онлайн</h2>
          <p className="page-lead">
            Создайте комнату и отправьте другу ссылку или код из 6 символов. Партия идёт в реальном времени,
            а после окончания её можно разобрать движком.
          </p>
        </div>
        <div className="page-header__chips">
          <Chip icon={ready ? 'Wifi' : 'WifiOff'} tone={ready ? 'success' : 'warn'}>
            {ready ? 'Сервер онлайн' : status === 'connecting' ? 'Подключаемся…' : 'Нет соединения'}
          </Chip>
        </div>
      </div>

      {(error || notice) && (
        <div className={`online-banner ${error ? 'is-error' : 'is-info'}`} role="status">
          <Icon name={error ? 'TriangleAlert' : 'Info'} size={18} />
          <span>{error ?? notice}</span>
          {error && <button type="button" onClick={onClearError}>Скрыть</button>}
        </div>
      )}

      <div className="online-lobby-grid">
        <Card variant="elevated" className="online-lobby-card online-lobby-card--create">
          <span className="online-lobby-card__icon"><Icon name="Globe" size={30} /></span>
          <h3>Создать комнату</h3>
          <p>Вы играете белыми. Получите код и ссылку-приглашение — отправьте её другу любым способом.</p>
          <Button magnetic size="lg" icon="Plus" onClick={onCreate} disabled={!ready}>
            Создать комнату
          </Button>
          <span className="online-lobby-card__hint">Соперник подключится — партия начнётся автоматически</span>
        </Card>

        <Card variant="filled" className="online-lobby-card">
          <span className="online-lobby-card__icon online-lobby-card__icon--alt"><Icon name="LogIn" size={30} /></span>
          <h3>Войти по коду</h3>
          <p>Друг прислал код комнаты? Введите его здесь — вы сыграете чёрными.</p>
          <form
            className="online-join-form"
            onSubmit={(event) => {
              event.preventDefault();
              onJoin(code);
            }}
          >
            <input
              className="online-code-input"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
              placeholder="ABC123"
              maxLength={6}
              aria-label="Код комнаты"
              autoCapitalize="characters"
              spellCheck={false}
            />
            <Button type="submit" size="lg" icon="ArrowRight" disabled={!ready || code.length < 4}>
              Войти
            </Button>
          </form>
          <span className="online-lobby-card__hint">Код состоит из 6 букв и цифр</span>
        </Card>
      </div>

      <div className="online-steps">
        <div><span>1</span><strong>Создайте комнату</strong><em>или введите код друга</em></div>
        <div><span>2</span><strong>Играйте онлайн</strong><em>ходы передаются мгновенно</em></div>
        <div><span>3</span><strong>Разберите партию</strong><em>движок оценит каждый ход</em></div>
      </div>
    </div>
  );
}

function OnlineGame({
  room,
  color,
  error,
  notice,
  gameRecord,
  onLeave,
  onCopy,
  copied,
  onSendMove,
  onResign,
  onOfferDraw,
  onAcceptDraw,
  onDeclineDraw,
  onRematch,
  onClearError,
}: {
  room: OnlineRoom;
  color: Color;
  error: string | null;
  notice: string | null;
  gameRecord: { id: string } | null;
  onLeave: () => void;
  onCopy: () => void;
  copied: boolean;
  onSendMove: (from: string, to: string, promotion?: string) => void;
  onResign: () => void;
  onOfferDraw: () => void;
  onAcceptDraw: () => void;
  onDeclineDraw: () => void;
  onRematch: () => void;
  onClearError: () => void;
}) {
  const navigate = useNavigate();
  const pieceSet = useSettings((s) => s.pieceSet);
  const [selected, setSelected] = useState<Square | null>(null);
  const [legalTargets, setLegalTargets] = useState<Square[]>([]);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square; color: Color } | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);

  const position = useMemo(() => {
    try {
      return new Chess(room.fen || START_FEN);
    } catch {
      return new Chess();
    }
  }, [room.fen]);

  useEffect(() => {
    setSelected(null);
    setLegalTargets([]);
    setPendingPromotion(null);
  }, [room.fen]);

  const myTurn = !room.over && room.started && room.turn === color;
  const bottomColor = color;
  const topColor: Color = color === 'w' ? 'b' : 'w';
  const myPlayer = room.players[color];
  const opponent = room.players[topColor];
  const opponentColor: Color = topColor;
  const inviteLink = `${window.location.origin}${window.location.pathname}#/online?room=${room.code}`;
  const drawOfferFromMe = room.drawOffer === color;
  const drawOfferFromOpponent = room.drawOffer !== null && room.drawOffer !== color;
  const rematchRequested = Boolean(room.rematch?.[color]);

  const tryMove = (from: Square, to: Square) => {
    if (!myTurn || !room.started) return;
    const piece = position.get(from);
    if (!piece || piece.color !== color) return;
    const lastRank = color === 'w' ? '8' : '1';
    if (piece.type === 'p' && to[1] === lastRank) {
      const promotion = position.moves({ square: from, verbose: true }).some((move) => move.to === to && move.promotion);
      if (promotion) {
        setPendingPromotion({ from, to, color });
        setSelected(null);
        setLegalTargets([]);
        return;
      }
    }
    onSendMove(from, to);
    setSelected(null);
    setLegalTargets([]);
  };

  const handleSquareClick = (square: Square) => {
    if (!myTurn) return;
    if (selected) {
      if (square === selected) {
        setSelected(null);
        setLegalTargets([]);
        return;
      }
      if (legalTargets.includes(square)) {
        tryMove(selected, square);
        return;
      }
    }
    const piece = position.get(square);
    if (piece && piece.color === color) {
      setSelected(square);
      setLegalTargets(Array.from(new Set(position.moves({ square, verbose: true }).map((move) => move.to))));
    } else {
      setSelected(null);
      setLegalTargets([]);
    }
  };

  const handleDrop = (from: Square, to: Square) => {
    if (!myTurn) return;
    tryMove(from, to);
  };

  const pickPromotion = (type: PieceType) => {
    if (!pendingPromotion) return;
    const { from, to } = pendingPromotion;
    setPendingPromotion(null);
    onSendMove(from, to, type);
  };

  const moves = room.moves;
  const rows: { n: number; white?: string; black?: string }[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    rows.push({ n: i / 2 + 1, white: moves[i]?.san, black: moves[i + 1]?.san });
  }

  const myResult = room.over
    ? room.result === '1/2-1/2'
      ? 'draw'
      : (color === 'w' && room.result === '1-0') || (color === 'b' && room.result === '0-1')
        ? 'win'
        : 'loss'
    : null;
  const resultTitle = myResult === 'win' ? 'Победа!' : myResult === 'loss' ? 'Поражение' : 'Ничья';
  const statusText = room.over
    ? resultTitle
    : !room.started
      ? 'Ожидаем соперника…'
      : room.check
        ? myTurn
          ? 'Шах! Ваш ход'
          : 'Шах! Ход соперника'
        : myTurn
          ? 'Ваш ход'
          : 'Ход соперника';

  return (
    <div className="online-game">
      <div className="online-topbar">
        <Button variant="text" icon="ArrowLeft" onClick={onLeave}>В лобби</Button>
        <div className="online-topbar__center">
          <Chip icon="Globe">Комната <strong>{room.code}</strong></Chip>
          <Chip icon={room.over ? 'Flag' : myTurn ? 'Swords' : 'Clock'} tone={room.over ? 'default' : myTurn ? 'success' : 'default'}>
            {statusText}
          </Chip>
        </div>
        <Button variant="tonal" icon={copied ? 'Check' : 'Copy'} onClick={onCopy}>
          {copied ? 'Ссылка скопирована' : 'Пригласить друга'}
        </Button>
      </div>

      {(error || notice) && (
        <div className={`online-banner ${error ? 'is-error' : 'is-info'}`} role="status">
          <Icon name={error ? 'TriangleAlert' : 'Info'} size={18} />
          <span>{error ?? notice}</span>
          {error && <button type="button" onClick={onClearError}>Скрыть</button>}
        </div>
      )}

      <div className="online-layout">
        <section className="online-board-col">
          <OnlinePlayerStrip player={opponent} color={opponentColor} active={!room.over && room.started && room.turn === opponentColor} isMe={false} label="Соперник ещё не присоединился" />
          <div className="online-board-wrap">
            <Board
              fen={room.fen || START_FEN}
              orientation={bottomColor}
              lastMove={room.lastMove}
              selected={selected}
              legalTargets={legalTargets}
              onSquareClick={handleSquareClick}
              onDrop={handleDrop}
              movableColor={myTurn ? color : null}
              interactive={myTurn}
              resetKey={`online-${room.code}-${room.over ? 'over' : 'play'}`}
              size="fluid"
              ariaLabel={`Онлайн-партия ${room.code}`}
            />
            {!room.started && (
              <div className="online-waiting">
                <span className="online-waiting__icon"><Icon name="Users" size={32} /></span>
                <h3>Ждём соперника</h3>
                <p>Отправьте другу код комнаты или ссылку-приглашение.</p>
                <div className="online-waiting__code">{room.code}</div>
                <Button icon={copied ? 'Check' : 'Copy'} onClick={onCopy}>
                  {copied ? 'Скопировано' : 'Скопировать ссылку'}
                </Button>
              </div>
            )}
            {room.over && myResult && (
              <div className={`online-result online-result--${myResult}`}>
                <span className="online-result__icon"><Icon name={myResult === 'win' ? 'Trophy' : myResult === 'loss' ? 'Flag' : 'Shuffle'} size={28} /></span>
                <div>
                  <h3>{resultTitle}</h3>
                  <p>{room.reason} · {room.result}</p>
                </div>
                <div className="online-result__actions">
                  {gameRecord && (
                    <Button icon="LineChart" onClick={() => navigate(`/analysis/${gameRecord.id}`)}>Разобрать партию</Button>
                  )}
                  <Button variant="tonal" icon="RefreshCw" onClick={onRematch} disabled={rematchRequested}>
                    {rematchRequested ? 'Ждём соперника…' : 'Реванш'}
                  </Button>
                  <Button variant="text" icon="ArrowLeft" onClick={onLeave}>В лобби</Button>
                </div>
              </div>
            )}
          </div>
          <OnlinePlayerStrip player={myPlayer} color={color} active={myTurn} isMe label="Вы" />
          <div className="online-actions">
            {!room.over && room.started && (
              <>
                {drawOfferFromOpponent ? (
                  <>
                    <Button variant="tonal" icon="Check" onClick={onAcceptDraw}>Принять ничью</Button>
                    <Button variant="text" icon="X" onClick={onDeclineDraw}>Отклонить</Button>
                  </>
                ) : (
                  <Button variant="tonal" icon="Shuffle" onClick={onOfferDraw} disabled={drawOfferFromMe}>
                    {drawOfferFromMe ? 'Ничья предложена' : 'Предложить ничью'}
                  </Button>
                )}
                <Button variant="outlined" icon="Flag" onClick={() => setConfirmResign(true)}>Сдаться</Button>
              </>
            )}
            {!room.started && <Button variant="text" icon="X" onClick={onLeave}>Отменить комнату</Button>}
          </div>
        </section>

        <aside className="online-side">
          <Card variant="filled" className="online-side-card">
            <div className="card-heading">
              <div>
                <span className="section-kicker">Приглашение</span>
                <h3 className="section-title section-title--sm">Позовите друга</h3>
              </div>
            </div>
            <div className="online-share">
              <div className="online-share__code">
                <span>Код комнаты</span>
                <strong>{room.code}</strong>
              </div>
              <div className="online-share__link">
                <span>Ссылка</span>
                <code>{inviteLink}</code>
              </div>
              <Button icon={copied ? 'Check' : 'Share2'} fullWidth onClick={onCopy}>
                {copied ? 'Скопировано!' : 'Скопировать ссылку'}
              </Button>
            </div>
          </Card>

          <Card variant="filled" className="online-side-card">
            <div className="card-heading">
              <div>
                <span className="section-kicker">Партия</span>
                <h3 className="section-title section-title--sm">Ходы</h3>
              </div>
              <Chip icon="Swords">{Math.ceil(moves.length / 2)}</Chip>
            </div>
            {rows.length === 0 ? (
              <p className="muted-text">Ходов пока нет. {room.started ? 'Сделайте первый ход!' : 'Партия начнётся после подключения соперника.'}</p>
            ) : (
              <div className="online-moves">
                {rows.map((row) => (
                  <div key={row.n} className="online-moves__row">
                    <span className="online-moves__num">{row.n}.</span>
                    <span>{row.white ?? ''}</span>
                    <span>{row.black ?? ''}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card variant="outlined" className="online-side-card online-tip-card">
            <span className="online-tip-card__icon"><Icon name="Lightbulb" size={20} /></span>
            <div>
              <strong>Совет</strong>
              <p>
                После окончания партии нажмите «Разобрать партию» — движок оценит каждый ход и покажет, где были
                зевки, ошибки и бриллиантовые ходы.
              </p>
            </div>
          </Card>
        </aside>
      </div>

      <Dialog
        open={pendingPromotion !== null}
        onClose={() => setPendingPromotion(null)}
        title="Превращение пешки"
        subtitle="Выберите фигуру, в которую превратится пешка"
        icon="Crown"
        size="sm"
      >
        <div className="promotion-picker">
          {PROMO_OPTIONS.map((item) => (
            <button key={item.type} type="button" className="promotion-picker__item" onClick={() => pickPromotion(item.type)} aria-label={item.label}>
              <span className="promotion-picker__piece">
                <Piece type={item.type} color={pendingPromotion?.color ?? color} setId={pieceSet} />
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </Dialog>

      <Dialog
        open={confirmResign}
        onClose={() => setConfirmResign(false)}
        title="Сдаться?"
        subtitle="Партия будет засчитана как поражение"
        icon="Flag"
        size="sm"
        footer={
          <>
            <Button variant="text" onClick={() => setConfirmResign(false)}>Остаться в игре</Button>
            <Button
              variant="danger"
              icon="Flag"
              onClick={() => {
                setConfirmResign(false);
                onResign();
              }}
            >
              Сдаться
            </Button>
          </>
        }
      >
        <p className="muted-text">Вы уверены, что хотите завершить партию? Соперник получит победу.</p>
      </Dialog>
    </div>
  );
}

export function OnlinePage() {
  const navigate = useNavigate();
  const token = useAuth((s) => s.token);
  const [searchParams, setSearchParams] = useSearchParams();
  const online = useOnlineGame();
  const sfx = useSfx();
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | null>(null);
  const lastMoveCountRef = useRef<number | null>(null);
  const joinedCodeRef = useRef<string | null>(null);
  const roomParam = (searchParams.get('room') ?? '').trim().toUpperCase();

  // Auto-join a room from an invite link once the socket is authenticated.
  useEffect(() => {
    if (!token || !roomParam || online.status !== 'ready' || online.room) return;
    if (joinedCodeRef.current === roomParam) return;
    joinedCodeRef.current = roomParam;
    online.joinRoom(roomParam);
  }, [token, roomParam, online.status, online.room, online.joinRoom]);

  // Keep the invite code in the URL so a page refresh reconnects to the room.
  useEffect(() => {
    if (online.room?.code && roomParam !== online.room.code) {
      setSearchParams({ room: online.room.code }, { replace: true });
    }
  }, [online.room?.code, roomParam, setSearchParams]);

  // Play sounds for incoming moves without triggering on initial room sync.
  useEffect(() => {
    const count = online.room?.moves.length ?? 0;
    if (lastMoveCountRef.current === null) {
      lastMoveCountRef.current = count;
      return;
    }
    if (count <= lastMoveCountRef.current) {
      lastMoveCountRef.current = count;
      return;
    }
    lastMoveCountRef.current = count;
    const last = online.room?.moves[count - 1];
    if (!last) return;
    if (last.san.includes('#') || last.san.includes('+')) sfx('check');
    else if (last.promotion) sfx('promote');
    else if (last.san.startsWith('O-O')) sfx('castle');
    else if (last.san.includes('x')) sfx('capture');
    else sfx('move');
  }, [online.room?.moves, sfx]);

  useEffect(() => {
    return () => {
      if (copiedTimer.current) window.clearTimeout(copiedTimer.current);
    };
  }, []);

  const handleCopy = () => {
    const code = online.room?.code;
    if (!code) return;
    const link = `${window.location.origin}${window.location.pathname}#/online?room=${code}`;
    void copyText(link).then((ok) => {
      if (!ok) return;
      setCopied(true);
      if (copiedTimer.current) window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), 2200);
    });
  };

  const handleLeave = () => {
    online.leaveRoom();
    setSearchParams({}, { replace: true });
    joinedCodeRef.current = null;
  };

  if (!token) {
    return (
      <div className="online-page">
        <div className="page-header">
          <div>
            <span className="section-kicker">Онлайн-игра</span>
            <h2 className="page-title">Играйте с друзьями онлайн</h2>
            <p className="page-lead">Создавайте комнаты, играйте в реальном времени и разбирайте партии движком.</p>
          </div>
        </div>
        <Card variant="elevated" className="online-locked">
          <span className="online-locked__icon"><Icon name="Lock" size={34} /></span>
          <h3>Нужен аккаунт</h3>
          <p>
            Чтобы играть онлайн с друзьями, создавать комнаты и сохранять историю партий, войдите или
            зарегистрируйтесь. Это бесплатно и занимает пару секунд.
          </p>
          <div className="online-locked__actions">
            <Button magnetic icon="UserPlus" onClick={() => navigate('/profile')}>Войти или зарегистрироваться</Button>
            <Button variant="tonal" icon="Gamepad2" onClick={() => navigate('/play')}>Играть с ботом</Button>
          </div>
          <div className="online-locked__features">
            <span><Icon name="Globe" size={17} /> Комнаты по ссылке</span>
            <span><Icon name="LineChart" size={17} /> Разбор партий</span>
            <span><Icon name="Trophy" size={17} /> Онлайн-рейтинг</span>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="online-page">
      {online.room && online.color ? (
        <OnlineGame
          room={online.room}
          color={online.color}
          error={online.error}
          notice={online.notice}
          gameRecord={online.gameRecord}
          onLeave={handleLeave}
          onCopy={handleCopy}
          copied={copied}
          onSendMove={online.sendMove}
          onResign={online.resign}
          onOfferDraw={online.offerDraw}
          onAcceptDraw={online.acceptDraw}
          onDeclineDraw={online.declineDraw}
          onRematch={online.requestRematch}
          onClearError={online.clearError}
        />
      ) : (
        <Lobby
          status={online.status}
          error={online.error}
          notice={online.notice}
          onCreate={online.createRoom}
          onJoin={online.joinRoom}
          onClearError={online.clearError}
        />
      )}
    </div>
  );
}
