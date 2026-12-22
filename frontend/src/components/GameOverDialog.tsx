import { useLocation, useNavigate } from 'react-router-dom';
import { TIME_CONTROLS, getBotProfile } from '../data/bots';
import { useGame, useGameOutcome } from '../store/useGame';
import { useGames } from '../store/useGames';
import { Button } from './Button';
import { Dialog } from './ui';

interface GameOverDialogProps {
  /** Opens the new-game setup dialog in the page that hosts this dialog. */
  onOpenSetup: () => void;
}

/** Result dialog for a finished game; shared by the board and the game hub. */
export function GameOverDialog({ onOpenSetup }: GameOverDialogProps) {
  const outcome = useGameOutcome();
  const open = useGame((s) => s.gameOverOpen);
  const setOpen = useGame((s) => s.setGameOverOpen);
  const startGame = useGame((s) => s.startGame);
  const historyLength = useGame((s) => s.snap.history.length);
  const config = useGame((s) => s.config);
  const navigate = useNavigate();
  const location = useLocation();

  const profile = getBotProfile(config.profileId);
  const timeLabel = TIME_CONTROLS.find((t) => t.id === config.timeId)?.label ?? 'Без часов';
  const onHub = location.pathname.startsWith('/game');
  const latestGame = useGames((s) => s.games[0]);

  const handleAnalyze = () => {
    setOpen(false);
    if (latestGame) navigate(`/analysis/${latestGame.id}`);
    else if (!onHub) navigate('/game');
  };

  return (
    <Dialog
      open={open && outcome !== null}
      onClose={() => setOpen(false)}
      title={outcome?.title ?? 'Партия завершена'}
      subtitle={outcome?.subtitle}
      icon={outcome?.icon ?? 'Trophy'}
      size="md"
      footer={
        <>
          <Button variant="text" onClick={handleAnalyze}>
            Разобрать партию
          </Button>
          <Button
            variant="tonal"
            icon="Settings"
            onClick={() => {
              setOpen(false);
              onOpenSetup();
            }}
          >
            Новая настройка
          </Button>
          <Button magnetic icon="RefreshCw" onClick={startGame}>
            Реванш
          </Button>
        </>
      }
    >
      <div className={`game-over game-over--${outcome?.tone ?? 'draw'}`}>
        <div className="game-over__score">{outcome?.result}</div>
        <div className="game-over__details">
          <div>
            <span>Ходов</span>
            <strong>{Math.ceil(historyLength / 2)}</strong>
          </div>
          <div>
            <span>Соперник</span>
            <strong>{config.mode === 'bot' ? profile.name : 'Локальная игра'}</strong>
          </div>
          <div>
            <span>Время</span>
            <strong>{timeLabel}</strong>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
