import type { Color, PieceType } from '../types';

import bb from '../assets/pieces/chesscom/bb.png';
import bk from '../assets/pieces/chesscom/bk.png';
import bn from '../assets/pieces/chesscom/bn.png';
import bp from '../assets/pieces/chesscom/bp.png';
import bq from '../assets/pieces/chesscom/bq.png';
import br from '../assets/pieces/chesscom/br.png';
import wb from '../assets/pieces/chesscom/wb.png';
import wk from '../assets/pieces/chesscom/wk.png';
import wn from '../assets/pieces/chesscom/wn.png';
import wp from '../assets/pieces/chesscom/wp.png';
import wq from '../assets/pieces/chesscom/wq.png';
import wr from '../assets/pieces/chesscom/wr.png';

/**
 * Official Chess.com "Neo" piece sprites (300×300, palette-optimised PNG).
 * Kept as separate assets so the classic Chess.com look is pixel-identical to
 * the original platform while the other shape families stay pure vector.
 */
export const CHESSCOM_PIECES: Record<Color, Record<PieceType, string>> = {
  w: { p: wp, n: wn, b: wb, r: wr, q: wq, k: wk },
  b: { p: bp, n: bn, b: bb, r: br, q: bq, k: bk },
};
