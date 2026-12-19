import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Board } from '../components/Board';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Card, Chip, DifficultyDots, ProgressRing, Segmented } from '../components/ui';
import { OPENINGS, OPENING_CATEGORIES, type Opening } from '../data/openings';
import { TACTICS, type TacticLesson } from '../data/tactics';
import { lineFens } from '../lib/chess-utils';
import { useProgress } from '../store/useProgress';
import { useSettings } from '../store/useSettings';
import type { OpeningCategory } from '../types';

type LearnTab = 'openings' | 'tactics';

const CATEGORY_LABEL: Record<OpeningCategory, string> = {
  open: 'Открытые начала',
  semi: 'Полузакрытые начала',
  closed: 'Закрытые начала',
  flank: 'Фланговые начала',
};

const DIFFICULTY_LABEL: Record<1 | 2 | 3, string> = {
  1: 'Новичок',
  2: 'Любитель',
  3: 'Эксперт',
};

function OpeningCard({ opening, onOpen }: { opening: Opening; onOpen: () => void }) {
  const pieceSet = useSettings((s) => s.pieceSet);
  const progress = useProgress((s) => s.openings[opening.id]);
  const previewFen = useMemo(() => {
    const sans = opening.steps.slice(0, Math.min(7, opening.steps.length)).map((s) => s.san);
    const line = lineFens(undefined, sans);
    return line ? line.fens[line.fens.length - 1] : 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  }, [opening]);
  const completed = progress?.completed ?? false;
  const pct = completed ? 1 : Math.min(1, (progress?.step ?? 0) / Math.max(1, opening.steps.length - 1));

  return (
    <button type="button" className={`opening-card ${completed ? 'is-completed' : ''}`} onClick={onOpen}>
      <div className="opening-card__preview">
        <Board
          fen={previewFen}
          orientation={opening.color}
          interactive={false}
          showCoordinates={false}
          resetKey={`opening-preview-${opening.id}`}
          pieceSetOverride={pieceSet}
          size="fluid"
          ariaLabel={`Позиция из дебюта ${opening.name}`}
        />
        <span className="opening-card__eco">{opening.eco}</span>
        {completed && (
          <span className="opening-card__done">
            <Icon name="CheckCircle2" size={16} /> Пройдено
          </span>
        )}
      </div>
      <div className="opening-card__body">
        <div className="opening-card__title-row">
          <span className="opening-card__icon" style={{ background: `${opening.accent}22`, color: opening.accent }}>
            <Icon name={opening.icon} size={20} />
          </span>
          <div>
            <h3>{opening.name}</h3>
            <p>{opening.subtitle}</p>
          </div>
        </div>
        <div className="opening-card__meta">
          <Chip>{CATEGORY_LABEL[opening.category]}</Chip>
          <Chip>{opening.color === 'w' ? 'За белых' : 'За чёрных'}</Chip>
          <DifficultyDots level={opening.difficulty} label={DIFFICULTY_LABEL[opening.difficulty]} />
        </div>
        <div className="opening-card__footer">
          <div className="opening-card__progress">
            <div className="progress-bar">
              <span style={{ width: `${Math.round(pct * 100)}%` }} />
            </div>
            <span>
              {completed
                ? 'Дебют пройден'
                : progress?.step
                  ? `Изучено ${progress.step} из ${opening.steps.length} ходов`
                  : `${opening.steps.length} ходов · ${opening.ideas.length} идеи`}
            </span>
          </div>
          <span className="opening-card__go">
            {completed ? 'Повторить' : progress?.step ? 'Продолжить' : 'Начать'} <Icon name="ArrowRight" size={16} />
          </span>
        </div>
      </div>
    </button>
  );
}

function TacticCard({ tactic, onOpen }: { tactic: TacticLesson; onOpen: () => void }) {
  const done = useProgress((s) => s.tactics[tactic.id]?.completed ?? false);
  return (
    <button type="button" className={`tactic-card ${done ? 'is-completed' : ''}`} onClick={onOpen}>
      <div className="tactic-card__head">
        <span className="tactic-card__icon" style={{ background: `${tactic.accent}22`, color: tactic.accent }}>
          <Icon name={tactic.icon} size={24} />
        </span>
        <div className="tactic-card__badges">
          <Chip>{tactic.group}</Chip>
          {done ? (
            <Chip icon="CheckCircle2" tone="success" selected>
              Пройдено
            </Chip>
          ) : (
            <DifficultyDots level={tactic.difficulty} label={DIFFICULTY_LABEL[tactic.difficulty]} />
          )}
        </div>
      </div>
      <h3>{tactic.title}</h3>
      <p className="tactic-card__subtitle">{tactic.subtitle}</p>
      <p className="tactic-card__text">{tactic.theory[0]}</p>
      <div className="tactic-card__footer">
        <span>{tactic.quiz.moves.length > 1 ? 'Комбинация из нескольких ходов' : 'Один точный ход'}</span>
        <span className="opening-card__go">
          {done ? 'Повторить' : 'Изучить'} <Icon name="ArrowRight" size={16} />
        </span>
      </div>
    </button>
  );
}

export function LearnPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<LearnTab>('openings');
  const [category, setCategory] = useState<'all' | OpeningCategory>('all');
  const openingsProgress = useProgress((s) => s.openings);
  const tacticsProgress = useProgress((s) => s.tactics);

  const openingsDone = useMemo(() => OPENINGS.filter((o) => openingsProgress[o.id]?.completed).length, [openingsProgress]);
  const tacticsDone = useMemo(() => TACTICS.filter((t) => tacticsProgress[t.id]?.completed).length, [tacticsProgress]);
  const filteredOpenings = useMemo(
    () => (category === 'all' ? OPENINGS : OPENINGS.filter((o) => o.category === category)),
    [category],
  );
  const totalDone = openingsDone + tacticsDone;
  const totalItems = OPENINGS.length + TACTICS.length;

  return (
    <div className="learn-page">
      <div className="page-header">
        <div>
          <span className="section-kicker">Академия Chessyfy</span>
          <h2 className="page-title">Учись играть красиво</h2>
          <p className="page-lead">
            Интерактивные дебюты с пояснением каждого хода и тактические приёмы, которые сразу закрепляются на доске.
          </p>
        </div>
        <div className="learn-summary">
          <Card variant="filled" className="learn-summary__card">
            <ProgressRing value={openingsDone / OPENINGS.length} size={52} label={`${openingsDone}/${OPENINGS.length}`} />
            <div>
              <strong>Дебюты</strong>
              <span>открытые, полузакрытые, закрытые</span>
            </div>
          </Card>
          <Card variant="filled" className="learn-summary__card">
            <ProgressRing
              value={tacticsDone / TACTICS.length}
              size={52}
              label={`${tacticsDone}/${TACTICS.length}`}
              color="var(--md-sys-color-tertiary)"
            />
            <div>
              <strong>Тактика</strong>
              <span>приёмы, матовые узоры, комбинации</span>
            </div>
          </Card>
        </div>
      </div>

      <div className="learn-toolbar">
        <Segmented<LearnTab>
          ariaLabel="Раздел обучения"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'openings', label: `Дебюты · ${OPENINGS.length}`, icon: 'BookOpen' },
            { value: 'tactics', label: `Тактика · ${TACTICS.length}`, icon: 'Target' },
          ]}
        />
        <div className="learn-toolbar__progress">
          <Icon name="Award" size={18} />
          <span>
            Пройдено <strong>{totalDone}</strong> из {totalItems}
          </span>
          <div className="progress-bar progress-bar--wide">
            <span style={{ width: `${Math.round((totalDone / totalItems) * 100)}%` }} />
          </div>
        </div>
      </div>

      {tab === 'openings' ? (
        <>
          <div className="chip-row chip-row--filters">
            {OPENING_CATEGORIES.map((cat) => (
              <Chip key={cat.id} selected={category === cat.id} onClick={() => setCategory(cat.id)}>
                {cat.label}
              </Chip>
            ))}
          </div>
          <div className="openings-grid">
            {filteredOpenings.map((opening) => (
              <OpeningCard key={opening.id} opening={opening} onOpen={() => navigate(`/learn/openings/${opening.id}`)} />
            ))}
          </div>
          {filteredOpenings.length === 0 && (
            <div className="empty-state">
              <Icon name="BookOpen" size={32} />
              <strong>В этой категории пока нет дебютов</strong>
              <Button variant="tonal" onClick={() => setCategory('all')}>
                Показать все
              </Button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="tactics-grid">
            {TACTICS.map((tactic) => (
              <TacticCard key={tactic.id} tactic={tactic} onOpen={() => navigate(`/learn/tactics/${tactic.id}`)} />
            ))}
          </div>
          <Card variant="tonal" className="learn-tip-banner">
            <span className="learn-tip-banner__icon">
              <Icon name="Lightbulb" size={22} />
            </span>
            <div>
              <strong>Как заниматься тактикой?</strong>
              <p>
                Сначала прочитайте идею приёма, затем решите задачу на доске. Если не получается — возьмите подсказку,
                но постарайтесь найти ход сами: узнавание мотива важнее заучивания ходов.
              </p>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
