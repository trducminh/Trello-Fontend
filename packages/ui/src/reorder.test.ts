import { describe, expect, it } from 'vitest';
import { moveCard, moveItem } from './reorder';
import { dueStatus } from './utils';

const lists = () => [
  { id: 'L1', cards: [{ id: 'a', listId: 'L1' }, { id: 'b', listId: 'L1' }, { id: 'c', listId: 'L1' }] },
  { id: 'L2', cards: [{ id: 'd', listId: 'L2' }] },
  { id: 'L3', cards: [] as { id: string; listId: string }[] },
];

const ids = (l: { cards: { id: string }[] }) => l.cards.map((c) => c.id);

describe('moveItem', () => {
  it('reorders lists and returns neighbours', () => {
    const r = moveItem(lists(), 'L3', 0);
    expect(r.items.map((l) => l.id)).toEqual(['L3', 'L1', 'L2']);
    expect(r).toMatchObject({ prevId: null, nextId: 'L1' });
  });

  it('clamps index to the end', () => {
    const r = moveItem(lists(), 'L1', 99);
    expect(r.items.map((l) => l.id)).toEqual(['L2', 'L3', 'L1']);
    expect(r).toMatchObject({ prevId: 'L3', nextId: null });
  });
});

describe('moveCard', () => {
  it('moves within the same list', () => {
    const r = moveCard(lists(), 'a', 'L1', 2);
    expect(ids(r.lists[0])).toEqual(['b', 'c', 'a']);
    expect(r).toMatchObject({ prevId: 'c', nextId: null });
  });

  it('moves across lists and updates listId', () => {
    const r = moveCard(lists(), 'b', 'L2', 0);
    expect(ids(r.lists[0])).toEqual(['a', 'c']);
    expect(ids(r.lists[1])).toEqual(['b', 'd']);
    expect(r.lists[1].cards[0].listId).toBe('L2');
    expect(r).toMatchObject({ prevId: null, nextId: 'd' });
  });

  it('moves into an empty list', () => {
    const r = moveCard(lists(), 'c', 'L3', 0);
    expect(ids(r.lists[2])).toEqual(['c']);
    expect(r).toMatchObject({ prevId: null, nextId: null });
  });

  it('does not mutate input', () => {
    const input = lists();
    moveCard(input, 'a', 'L2', 1);
    expect(ids(input[0])).toEqual(['a', 'b', 'c']);
  });
});

describe('dueStatus', () => {
  const now = new Date('2026-12-06T12:00:00Z');
  it('classifies due dates', () => {
    expect(dueStatus(null, false, now)).toBeNull();
    expect(dueStatus('2026-12-06T11:00:00Z', false, now)).toBe('overdue');
    expect(dueStatus('2026-12-07T10:00:00Z', false, now)).toBe('soon');
    expect(dueStatus('2026-12-09T10:00:00Z', false, now)).toBe('normal');
    expect(dueStatus('2026-12-01T10:00:00Z', true, now)).toBe('done');
  });
});
