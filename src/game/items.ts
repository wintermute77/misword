// The item bank: curated sets of five items, bundled from data/items.csv (ADR 6).
// The difficulty column is kept in the data but ignored by the game (agreed default).

export const ITEMS_PER_SET = 5

export interface ItemSet {
  // Stable across edits to the CSV, so sessions still recognise the sets they have used.
  id: string
  category: string
  items: readonly string[]
}

const itemKey = (item: string) => item.trim().toLocaleLowerCase('en-GB')

// The five items, in lower case, sorted and joined: the same set in any order has the same ID.
export const itemSetId = (items: readonly string[]) => items.map(itemKey).sort().join('|')

// A minimal CSV parser: quoted values, doubled quotes inside them, and CRLF line ends.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let value = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        value += '"'
        i++
      } else if (char === '"') {
        quoted = false
      } else {
        value += char
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === ',') {
      row.push(value)
      value = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++
      row.push(value)
      if (row.some((v) => v !== '')) rows.push(row)
      row = []
      value = ''
    } else {
      value += char
    }
  }
  row.push(value)
  if (row.some((v) => v !== '')) rows.push(row)
  return rows
}

// Parses and checks the bank. Throws on any set that breaks the rules (ticket 08, Scenario 1),
// so a bad edit to the CSV fails the tests before it can deploy.
export function parseItemBank(csv: string): ItemSet[] {
  const [header, ...rows] = parseCsv(csv)
  const expected = ['category', 'difficulty', 'item_1', 'item_2', 'item_3', 'item_4', 'item_5']
  if (header?.join(',') !== expected.join(',')) {
    throw new Error(`Item bank header must be ${expected.join(',')}`)
  }
  const seen = new Map<string, number>()
  return rows.map((row, index) => {
    const line = index + 2
    const items = row.slice(2).map((item) => item.trim())
    if (row.length !== expected.length || items.some((item) => item === '')) {
      throw new Error(`Item bank line ${line} must have ${ITEMS_PER_SET} non-blank items`)
    }
    if (new Set(items.map(itemKey)).size !== ITEMS_PER_SET) {
      throw new Error(`Item bank line ${line} repeats an item`)
    }
    const id = itemSetId(items)
    const earlier = seen.get(id)
    if (earlier !== undefined) {
      throw new Error(`Item bank line ${line} repeats the set on line ${earlier}`)
    }
    seen.set(id, line)
    return { id, category: row[0]!.trim(), items }
  })
}

// Picks the item set for a new round from the sets not yet used in the session (Scenarios 2
// and 5). Once every set has been used, they all become available again, except the previous
// round's set (Scenario 6); the caller then clears its used list.
export function chooseItemSet(
  bank: readonly ItemSet[],
  used: readonly string[],
  previousId: string | null,
  random: () => number,
): { itemSet: ItemSet; exhausted: boolean } {
  const usedIds = new Set(used)
  let pool = bank.filter((s) => !usedIds.has(s.id) && s.id !== previousId)
  const exhausted = pool.length === 0
  if (exhausted) pool = bank.filter((s) => s.id !== previousId)
  if (pool.length === 0) pool = [...bank]
  const itemSet = pool[Math.floor(random() * pool.length) % pool.length]
  if (!itemSet) throw new Error('The item bank is empty')
  return { itemSet, exhausted }
}

// A set counts as used once its items have been revealed to players (ticket 08, Scenarios 7
// and 8). Ticket 10 calls this when the countdown ends; a round voided before that leaves its
// set unused, with nothing to undo.
export const markRevealed = (used: readonly string[], id: string): string[] =>
  used.includes(id) ? [...used] : [...used, id]
