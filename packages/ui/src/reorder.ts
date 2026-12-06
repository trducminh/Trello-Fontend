interface Identified {
  id: string;
}

export interface Neighbours {
  prevId: string | null;
  nextId: string | null;
}

export function neighbours<T extends Identified>(items: T[], id: string): Neighbours {
  const i = items.findIndex((x) => x.id === id);
  if (i < 0) return { prevId: null, nextId: null };
  return { prevId: items[i - 1]?.id ?? null, nextId: items[i + 1]?.id ?? null };
}

/** Moves item `id` to `toIndex` (index in the resulting array). */
export function moveItem<T extends Identified>(items: T[], id: string, toIndex: number): { items: T[] } & Neighbours {
  const from = items.findIndex((x) => x.id === id);
  if (from < 0) return { items, prevId: null, nextId: null };
  const next = items.slice();
  const [moved] = next.splice(from, 1);
  const to = Math.max(0, Math.min(toIndex, next.length));
  next.splice(to, 0, moved);
  return { items: next, ...neighbours(next, id) };
}

interface CardLike extends Identified {
  listId: string;
}

interface ListLike<C extends CardLike> extends Identified {
  cards: C[];
}

/** Moves a card to `toIndex` inside `toListId` (same or other list). Returns new lists and neighbours. */
export function moveCard<C extends CardLike, L extends ListLike<C>>(
  lists: L[],
  cardId: string,
  toListId: string,
  toIndex: number,
): { lists: L[] } & Neighbours {
  const fromList = lists.find((l) => l.cards.some((c) => c.id === cardId));
  const target = lists.find((l) => l.id === toListId);
  if (!fromList || !target) return { lists, prevId: null, nextId: null };
  const card = fromList.cards.find((c) => c.id === cardId)!;
  const moved = { ...card, listId: toListId };
  let targetCards: C[] = [];
  const result = lists.map((l) => {
    if (l.id !== fromList.id && l.id !== toListId) return l;
    const cards = l.cards.filter((c) => c.id !== cardId);
    if (l.id === toListId) {
      cards.splice(Math.max(0, Math.min(toIndex, cards.length)), 0, moved);
      targetCards = cards;
    }
    return { ...l, cards };
  });
  return { lists: result, ...neighbours(targetCards, cardId) };
}
