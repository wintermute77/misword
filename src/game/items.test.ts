import { describe, expect, it } from 'vitest'
import bankCsv from '../../data/items.csv?raw'
import { chooseItemSet, itemSetId, markRevealed, parseCsv, parseItemBank } from './items.ts'
import { setUpRound, shuffle } from './round.ts'

// Ticket 08: the item bank and round set-up.

const seeded = (seed: number) => {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31
    return s / 2 ** 31
  }
}
const HEADER = 'category,difficulty,item_1,item_2,item_3,item_4,item_5\n'

describe('the item bank in data/items.csv', () => {
  const bank = parseItemBank(bankCsv)

  // Scenario 1. parseItemBank throws on any set that breaks the rules, so parsing is the check.
  it('has 196 sets of five distinct, non-blank items, and no repeated set', () => {
    expect(bank).toHaveLength(196)
    for (const set of bank) {
      expect(set.items).toHaveLength(5)
      expect(new Set(set.items.map((i) => i.toLowerCase())).size).toBe(5)
    }
    expect(new Set(bank.map((s) => s.id)).size).toBe(bank.length)
  })
})

describe('parseItemBank', () => {
  it('reads quoted values, doubled quotes and CRLF line ends', () => {
    expect(parseCsv('"a,b","say ""hi""",c\r\nd,e,f\r\n')).toEqual([
      ['a,b', 'say "hi"', 'c'],
      ['d', 'e', 'f'],
    ])
  })

  it.each([
    ['a blank item', 'X,easy,A,B,C,D,\n', /line 2 must have 5 non-blank items/],
    ['four items', 'X,easy,A,B,C,D\n', /line 2 must have 5/],
    ['a repeated item, ignoring case', 'X,easy,A,B,C,D,a\n', /line 2 repeats an item/],
    [
      'a repeated set in another order',
      'X,easy,A,B,C,D,E\nY,easy,E,D,C,B,A\n',
      /line 3 repeats the set on line 2/,
    ],
  ])('refuses %s', (_, rows, error) => {
    expect(() => parseItemBank(HEADER + rows)).toThrow(error)
  })

  it('gives a set the same ID whatever the order and case of its items', () => {
    expect(itemSetId(['Tea', 'Coffee'])).toBe(itemSetId(['coffee', ' TEA ']))
  })
})

describe('chooseItemSet', () => {
  const bank = parseItemBank(
    HEADER + ['A', 'B', 'C', 'D'].map((x) => `X,easy,${x}1,${x}2,${x}3,${x}4,${x}5`).join('\n'),
  )
  const ids = bank.map((s) => s.id)
  const draws = (used: string[], previous: string | null) =>
    new Set(
      Array.from(
        { length: 200 },
        (_, seed) => chooseItemSet(bank, used, previous, seeded(seed + 1)).itemSet.id,
      ),
    )

  // Scenarios 2 and 5.
  it('picks only unused sets, and reaches every one of them', () => {
    expect(draws([ids[0]!, ids[1]!], ids[1]!)).toEqual(new Set([ids[2], ids[3]]))
  })

  // Scenario 6.
  it('makes every set available again once all are used, except the previous one', () => {
    const result = chooseItemSet(bank, ids, ids[2]!, seeded(3))
    expect(result.exhausted).toBe(true)
    expect(draws(ids, ids[2]!)).toEqual(new Set([ids[0], ids[1], ids[3]]))
  })

  // Scenarios 7 and 8.
  it('records a set as used once revealed, only once', () => {
    expect(markRevealed([], ids[0]!)).toEqual([ids[0]])
    expect(markRevealed([ids[0]!], ids[0]!)).toEqual([ids[0]])
  })
})

describe('setUpRound', () => {
  const itemSet = parseItemBank(HEADER + 'X,easy,A,B,C,D,E\n')[0]!
  const players = ['p1', 'p2', 'p3', 'p4']
  const setUp = (target: number, order: number) =>
    setUpRound({
      number: 1,
      participants: players,
      itemSet,
      random: { target: seeded(target), order: seeded(order) },
      guesserId: 'p1',
    })

  // Scenario 3.
  it('picks every item as the target across draws', () => {
    const targets = new Set(Array.from({ length: 100 }, (_, n) => setUp(n + 1, 1).targetIndex))
    expect(targets).toEqual(new Set([0, 1, 2, 3, 4]))
  })

  // Scenario 4.
  it('gives a speaking order of every participant, independent of the target draw', () => {
    const round = setUp(1, 5)
    expect([...round.speakingOrder].sort()).toEqual(players)
    expect(setUp(99, 5).speakingOrder).toEqual(round.speakingOrder)
    const orders = new Set(
      Array.from({ length: 200 }, (_, n) => setUp(1, n + 1).speakingOrder.join()),
    )
    expect(orders.size).toBe(24)
  })

  // Scenario 9: one list of items and one speaking order per round.
  it('keeps the items in the set order', () => {
    expect(setUp(1, 1).items).toEqual(['A', 'B', 'C', 'D', 'E'])
  })

  it('shuffles without losing or repeating anything', () => {
    expect(shuffle([1, 2, 3, 4, 5], seeded(9)).sort()).toEqual([1, 2, 3, 4, 5])
  })
})
