import type { Membership, SessionPhase } from '../shared/protocol.ts'
import { ROUND_PHASES } from './session.ts'

// Generated player identities: "<Adjective> <Animal>", with the animal's emoji as the icon.
// Every adjective + animal pair fits the 20-character handle limit (checked by a test).

export const MAX_HANDLE_LENGTH = 20

export const ANIMALS = [
  { name: 'Panda', emoji: '🐼' },
  { name: 'Fox', emoji: '🦊' },
  { name: 'Owl', emoji: '🦉' },
  { name: 'Otter', emoji: '🦦' },
  { name: 'Badger', emoji: '🦡' },
  { name: 'Hedgehog', emoji: '🦔' },
  { name: 'Koala', emoji: '🐨' },
  { name: 'Tiger', emoji: '🐯' },
  { name: 'Lion', emoji: '🦁' },
  { name: 'Frog', emoji: '🐸' },
  { name: 'Penguin', emoji: '🐧' },
  { name: 'Octopus', emoji: '🐙' },
  { name: 'Sloth', emoji: '🦥' },
  { name: 'Llama', emoji: '🦙' },
  { name: 'Giraffe', emoji: '🦒' },
  { name: 'Zebra', emoji: '🦓' },
  { name: 'Flamingo', emoji: '🦩' },
  { name: 'Parrot', emoji: '🦜' },
  { name: 'Peacock', emoji: '🦚' },
  { name: 'Swan', emoji: '🦢' },
  { name: 'Dolphin', emoji: '🐬' },
  { name: 'Whale', emoji: '🐳' },
  { name: 'Shark', emoji: '🦈' },
  { name: 'Turtle', emoji: '🐢' },
  { name: 'Crab', emoji: '🦀' },
  { name: 'Snail', emoji: '🐌' },
  { name: 'Bee', emoji: '🐝' },
  { name: 'Butterfly', emoji: '🦋' },
  { name: 'Unicorn', emoji: '🦄' },
  { name: 'Dragon', emoji: '🐉' },
  { name: 'Rabbit', emoji: '🐰' },
  { name: 'Mouse', emoji: '🐭' },
  { name: 'Hamster', emoji: '🐹' },
  { name: 'Bear', emoji: '🐻' },
  { name: 'Wolf', emoji: '🐺' },
  { name: 'Monkey', emoji: '🐵' },
  { name: 'Elephant', emoji: '🐘' },
  { name: 'Hippo', emoji: '🦛' },
  { name: 'Kangaroo', emoji: '🦘' },
  { name: 'Camel', emoji: '🐫' },
  { name: 'Beaver', emoji: '🦫' },
  { name: 'Seal', emoji: '🦭' },
] as const

export const ADJECTIVES = [
  'Bemused',
  'Curious',
  'Dapper',
  'Wistful',
  'Jaunty',
  'Sleepy',
  'Grumpy',
  'Cheerful',
  'Sneaky',
  'Dashing',
  'Puzzled',
  'Fearless',
  'Gentle',
  'Mighty',
  'Nimble',
  'Plucky',
  'Quirky',
  'Serene',
  'Stoic',
  'Thrifty',
  'Zesty',
  'Brave',
  'Clever',
  'Dizzy',
  'Eager',
  'Fancy',
  'Giddy',
  'Humble',
  'Jolly',
  'Lucky',
  'Merry',
  'Noble',
  'Polite',
  'Rowdy',
  'Witty',
  'Breezy',
  'Cosmic',
  'Dreamy',
  'Frosty',
  'Mellow',
] as const

export interface Identity {
  handle: string
  icon: string
}

const pick = <T>(list: readonly T[], random: () => number): T =>
  list[Math.floor(random() * list.length) % list.length]!

// Handles are unique within a session, ignoring case (UI spec §6).
export const handleKey = (handle: string) => handle.trim().toLocaleLowerCase('en-GB')

// The adjectives and animal names already in use in a session, as handle keys (feedback
// ticket 06). `players` includes departed players, whose words stay in use (Scenario 3).
export function wordsInUse(players: readonly Identity[]): Set<string> {
  const used = new Set<string>()
  for (const player of players) {
    // Every word, wherever it sits: a chosen handle needn't be "<Adjective> <Animal>".
    for (const word of handleKey(player.handle).split(/\s+/)) used.add(word)
    // The icon's animal, which a renamed player keeps (Scenario 4).
    const animal = ANIMALS.find((a) => a.emoji === player.icon)
    if (animal) used.add(handleKey(animal.name))
  }
  return used
}

// The words of a list that aren't in use, or the whole list when every word is (Scenario 5).
const unusedOrAll = <T>(list: readonly T[], isUsed: (word: T) => boolean): readonly T[] => {
  const unused = list.filter((word) => !isUsed(word))
  return unused.length > 0 ? unused : list
}

// Picks a random identity from words not in use in the session, and whose handle is not
// already taken. Falls back to scanning every pair, so it always succeeds while any pair is
// free (1,680 pairs; sessions hold 12 players).
export function generateIdentity(
  random: () => number,
  players: readonly Identity[] = [],
): Identity {
  const taken = new Set(players.map((p) => handleKey(p.handle)))
  const used = wordsInUse(players)
  const adjectives = unusedOrAll(ADJECTIVES, (a) => used.has(handleKey(a)))
  const animals = unusedOrAll(ANIMALS, (a) => used.has(handleKey(a.name)))
  const make = (adjective: string, animal: (typeof ANIMALS)[number]): Identity => ({
    handle: `${adjective} ${animal.name}`,
    icon: animal.emoji,
  })

  for (let attempt = 0; attempt < 20; attempt++) {
    const identity = make(pick(adjectives, random), pick(animals, random))
    if (!taken.has(handleKey(identity.handle))) return identity
  }
  // Unused words first, then any pair at all.
  for (const [adjectiveList, animalList] of [
    [adjectives, animals],
    [ADJECTIVES, ANIMALS],
  ] as const) {
    for (const adjective of adjectiveList) {
      for (const animal of animalList) {
        const identity = make(adjective, animal)
        if (!taken.has(handleKey(identity.handle))) return identity
      }
    }
  }
  throw new Error('No generated handle is available')
}

// Players choose their icon from the same animals (ticket 06).
export const isSupportedIcon = (icon: string) => ANIMALS.some((a) => a.emoji === icon)

export const animalName = (emoji: string) =>
  ANIMALS.find((a) => a.emoji === emoji)?.name ?? 'Player icon'

// Whether a player may change their identity now: never while taking part in a round, never once
// the session has ended, and otherwise at any time, including as a waiting player or a player
// left out of the current round (tickets 06 and 10).
export function canEditIdentity(
  phase: SessionPhase,
  membership: Membership,
  inRound: boolean,
): boolean {
  if (phase === 'ended' || membership === 'departed') return false
  return !(inRound && ROUND_PHASES.includes(phase))
}

export type IdentityRefusal = 'required' | 'too-long' | 'taken' | 'unsupported-icon' | 'not-allowed'

// Checks a requested identity change for one player. Works on server state and on a client's
// view alike, so the identity sheet can show most errors before sending.
export function checkIdentity(
  session: {
    phase: SessionPhase
    players: ReadonlyArray<{ id: string; handle: string; membership: Membership }>
  },
  playerId: string,
  request: Identity,
  // Whether the player is taking part in the current round.
  inRound: boolean,
): { ok: true; identity: Identity } | { ok: false; reason: IdentityRefusal } {
  const me = session.players.find((p) => p.id === playerId)
  if (!me || !canEditIdentity(session.phase, me.membership, inRound)) {
    return { ok: false, reason: 'not-allowed' }
  }
  const handle = request.handle.trim()
  if (handle === '') return { ok: false, reason: 'required' }
  // Counted in UTF-16 units, the way the browser counts the field's maxLength.
  if (handle.length > MAX_HANDLE_LENGTH) return { ok: false, reason: 'too-long' }
  const key = handleKey(handle)
  const taken = session.players.some(
    (p) => p.id !== playerId && p.membership !== 'departed' && handleKey(p.handle) === key,
  )
  if (taken) return { ok: false, reason: 'taken' }
  if (!isSupportedIcon(request.icon)) return { ok: false, reason: 'unsupported-icon' }
  return { ok: true, identity: { handle, icon: request.icon } }
}
