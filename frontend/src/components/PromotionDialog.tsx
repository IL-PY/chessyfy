import { Piece } from './Piece';
import { Dialog } from './ui';
import { useGame } from '../store/useGame';
import { useSettings } from '../store/useSettings';

const OPTIONS = [
  { type: 'q', label: 'Ферзь' },
  { type: 'r', label: 'Ладья' },
  { type: 'b', label: 'Слон' },
  { type: 'n', label: 'Конь' },
] as const;

/** Pawn promotion picker bound to the global game store. */
export function PromotionDialog() {
  const promotion = useGame((s) => s.promotion);
  const pickPromotion = useGame((s) => s.pickPromotion);
  const cancelPromotion = useGame((s) => s.cancelPromotion);
  const pieceSet = useSettings((s) => s.pieceSet);

  return (
    <Dialog
      open={promotion !== null}
      onClose={cancelPromotion}
      title="Превращение пешки"
      subtitle="Выберите фигуру, в которую превратится пешка"
      icon="Crown"
      size="sm"
    >
      <div className="promotion-picker">
        {OPTIONS.map((item) => (
          <button
            key={item.type}
            type="button"
            className="promotion-picker__item"
            onClick={() => pickPromotion(item.type)}
            aria-label={item.label}
          >
            <span className="promotion-picker__piece">
              <Piece type={item.type} color={promotion?.color ?? 'w'} setId={pieceSet} />
            </span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}
