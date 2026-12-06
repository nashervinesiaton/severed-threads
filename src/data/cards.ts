import type { CardData, CardInstance } from '../types/game';

export const STARTER_CARDS: Record<string, CardData> = {
  // --- 3 MORTALS (0 Offerings) ---
  'spartan-hoplite': {
    id: 'spartan-hoplite',
    name: 'Spartan Hoplite',
    type: 'mortal',
    domain: 'argonauts',
    offeringCost: 0,
    atk: 1400,
    def: 1200,
    keywords: ['Legacy'],
    effectText: 'If this unit destroys a Hero in battle, it evolves into Leonidas.',
    image: './cards/spartan-hoplite.jpg',
    legacyEvolutionId: 'leonidas-shield',
  },
  'athenian-sentinel': {
    id: 'athenian-sentinel',
    name: 'Athenian Sentinel',
    type: 'mortal',
    domain: 'olympus',
    offeringCost: 0,
    atk: 1000,
    def: 1600,
    effectText: 'A steadfast defender of the polis. Ideal for holding the line.',
    image: './cards/athenian-sentinel.jpg',
  },
  'stygian-shade': {
    id: 'stygian-shade',
    name: 'Stygian Shade',
    type: 'mortal',
    domain: 'underworld',
    offeringCost: 0,
    atk: 1500,
    def: 600,
    effectText: 'Fast and aggressive, but shatters easily if caught in Defense.',
    image: './cards/stygian-shade.jpg',
  },

  // --- 1 HERO (1 Offering) ---
  'perseus-hero': {
    id: 'perseus-hero',
    name: 'Perseus, Reluctant Hero',
    type: 'hero',
    domain: 'argonauts',
    offeringCost: 1,
    atk: 2100,
    def: 1600,
    keywords: ['Offering 1'],
    effectText: 'Requires 1 Offering to summon. Overwhelms most mortals in battle.',
    image: './cards/perseus-hero.jpg',
  },

  // --- 1 BOON (Spell) ---
  'zeus-wrath': {
    id: 'zeus-wrath',
    name: "Zeus's Wrath",
    type: 'boon',
    domain: 'olympus',
    offeringCost: 0,
    hubrisCost: 2,
    keywords: ['Hubris +2'],
    effectText: 'Gain 2 Hubris. Destroy 1 face-up unit your opponent controls.',
    image: './cards/zeus-wrath.jpg',
  },

  // --- 1 FATE (Trap) ---
  'achilles-heel': {
    id: 'achilles-heel',
    name: "Achilles' Heel",
    type: 'fate',
    domain: 'argonauts',
    offeringCost: 0,
    keywords: ['Fate'],
    effectText: "Set face-down. When an opponent's unit attacks, reduce its ATK to 0 for this battle.",
    image: './cards/achilles-heel.jpg',
  },
};

export const SPECIAL_CARDS: Record<string, CardData> = {
  'leonidas-shield': {
    id: 'leonidas-shield',
    name: 'Leonidas, Shield of Sparta',
    type: 'hero',
    domain: 'argonauts',
    offeringCost: 1,
    atk: 2400,
    def: 2100,
    keywords: ['Legacy', 'Evolved'],
    effectText: 'Awakened through Legacy after defeating a Hero in battle. Commands unmatched Spartan might.',
    image: './cards/spartan-hoplite.jpg',
  },
  'nemean-lion-boss': {
    id: 'nemean-lion-boss',
    name: 'Nemean Apex',
    type: 'hero',
    domain: 'labyrinth',
    offeringCost: 1,
    atk: 2200,
    def: 1900,
    keywords: ['Nemean Hide'],
    effectText: 'Armored in impervious golden fur. Deflects unboosted Mortal strikes.',
    image: './portraits/nemean-lion.jpg',
  },
  'nemean-prowler': {
    id: 'nemean-prowler',
    name: 'Cavern Stalker',
    type: 'mortal',
    domain: 'labyrinth',
    offeringCost: 0,
    atk: 1550,
    def: 1050,
    keywords: ['Nemean Hide'],
    effectText: 'A fierce Labyrinth predator sheltered by Nemean Hide.',
    image: './portraits/nemean-lion.jpg',
  },
  'athena-patron': {
    id: 'athena-patron',
    name: 'Athena, Owl Strategist',
    type: 'olympian',
    domain: 'olympus',
    offeringCost: 1,
    atk: 2350,
    def: 2200,
    keywords: ['Olympian', 'Offering 1'],
    effectText: 'Goddess of wisdom and war. Commands overwhelming might and impenetrable poise.',
    image: './portraits/athena.jpg',
  },
};

export const ALL_CARDS: Record<string, CardData> = {
  ...STARTER_CARDS,
  ...SPECIAL_CARDS,
};

const STARTER_RECIPE: { id: string; count: number }[] = [
  { id: 'spartan-hoplite', count: 4 },
  { id: 'athenian-sentinel', count: 4 },
  { id: 'stygian-shade', count: 4 },
  { id: 'perseus-hero', count: 3 },
  { id: 'zeus-wrath', count: 3 },
  { id: 'achilles-heel', count: 2 },
];

export const STARTER_DECK_IDS: string[] = STARTER_RECIPE.flatMap((entry) =>
  Array.from({ length: entry.count }, () => entry.id)
);

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildDeckFromIds(ownerPrefix: string, cardIds: string[]): CardInstance[] {
  const deck: CardInstance[] = [];
  let counter = 1;

  for (const id of cardIds) {
    const cardData = ALL_CARDS[id];
    if (!cardData) continue;
    deck.push({
      instanceId: `${ownerPrefix}-${id}-${counter++}`,
      card: cardData,
      isFaceUp: false,
      hasAttacked: false,
    });
  }

  return shuffleArray(deck);
}

function buildFromRecipe(
  ownerPrefix: string,
  recipe: { id: string; count: number }[]
): CardInstance[] {
  const ids = recipe.flatMap((entry) =>
    Array.from({ length: entry.count }, () => entry.id)
  );
  return buildDeckFromIds(ownerPrefix, ids);
}

/** Generates 3 distinct reward card options on duel victory */
export function generateDraftChoices(bossId?: string): CardData[] {
  const pool = Object.values(ALL_CARDS);

  if (bossId === 'nemean-lion') {
    const highTier = shuffleArray(
      pool.filter(
        (c) =>
          c.type === 'olympian' ||
          c.type === 'hero' ||
          c.type === 'boon' ||
          c.offeringCost > 0
      )
    );
    const fallback = shuffleArray(
      pool.filter((c) => !highTier.some((h) => h.id === c.id))
    );
    return [...highTier, ...fallback].slice(0, 3);
  }

  return shuffleArray(pool.filter((c) => c.id !== 'nemean-lion-boss')).slice(0, 3);
}

/** Builds a 20-card deck from the starter pool or a boss-specific deck */
export function buildTestDeck(ownerPrefix: string, bossId?: string): CardInstance[] {
  if (bossId === 'nemean-lion') {
    return buildFromRecipe(ownerPrefix, [
      { id: 'nemean-prowler', count: 5 },
      { id: 'stygian-shade', count: 4 },
      { id: 'athenian-sentinel', count: 3 },
      { id: 'nemean-lion-boss', count: 3 },
      { id: 'zeus-wrath', count: 3 },
      { id: 'achilles-heel', count: 2 },
    ]);
  }

  return buildDeckFromIds(ownerPrefix, STARTER_DECK_IDS);
}
