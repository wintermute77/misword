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

// Picks a random identity whose handle is not already taken. Falls back to scanning every
// pair, so it always succeeds while any pair is free (1,680 pairs; sessions hold 12 players).
export function generateIdentity(
  random: () => number,
  takenHandles: readonly string[] = [],
): Identity {
  const taken = new Set(takenHandles.map(handleKey))
  const make = (adjective: string, animal: (typeof ANIMALS)[number]): Identity => ({
    handle: `${adjective} ${animal.name}`,
    icon: animal.emoji,
  })

  for (let attempt = 0; attempt < 20; attempt++) {
    const identity = make(pick(ADJECTIVES, random), pick(ANIMALS, random))
    if (!taken.has(handleKey(identity.handle))) return identity
  }
  for (const adjective of ADJECTIVES) {
    for (const animal of ANIMALS) {
      const identity = make(adjective, animal)
      if (!taken.has(handleKey(identity.handle))) return identity
    }
  }
  throw new Error('No generated handle is available')
}
