'use client';
import { useCallback, useState } from 'react';
import type { RoomTurn } from '@/lib/api';

export type TurnPick = { turn: number; quote: string; x: number; y: number };

/**
 * A text selection inside one turn's body (an element with data-turn-text inside data-turn-index)
 * becomes an offer to ask about exactly that sentence. The quote must occur verbatim in that turn.
 */
export function useTurnSelection(turns: RoomTurn[] | undefined) {
  const [pick, setPick] = useState<TurnPick>();
  const read = useCallback(() => {
    const sel = window.getSelection();
    const quote = sel?.toString().trim() ?? '';
    if (!sel || sel.rangeCount === 0 || quote.length < 2 || quote.length > 300) return setPick(undefined);
    const holder = (n: Node | null) => (n instanceof Element ? n : n?.parentElement)?.closest<HTMLElement>('[data-turn-text]') ?? null;
    const a = holder(sel.anchorNode);
    if (!a || a !== holder(sel.focusNode)) return setPick(undefined);
    const turn = Number(a.closest<HTMLElement>('[data-turn-index]')?.dataset.turnIndex);
    if (!Number.isInteger(turn) || !turns?.[turn]?.text.includes(quote)) return setPick(undefined);
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    setPick({ turn, quote, x: Math.min(Math.max(rect.left + rect.width / 2, 90), window.innerWidth - 90), y: rect.bottom + 8 });
  }, [turns]);
  const clear = useCallback(() => {
    setPick(undefined);
    window.getSelection()?.removeAllRanges();
  }, []);
  return { pick, read, clear };
}
