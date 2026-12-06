export type CardType = 'mortal' | 'hero' | 'olympian' | 'boon' | 'fate';

export type Domain = 'olympus' | 'underworld' | 'labyrinth' | 'argonauts';

export type BattlePosition = 'attack' | 'defense' | 'facedown';

export type TurnPhase = 'DRAW' | 'MAIN' | 'BATTLE' | 'END';

export type Owner = 'player' | 'opponent';

export interface CardData {
  id: string;
  name: string;
  type: CardType;
  domain: Domain;
  offeringCost: 0 | 1 | 2;
  atk?: number;
  def?: number;
  hubrisCost?: number;
  keywords?: string[];
  effectText: string;
  image?: string;
  legacyEvolutionId?: string;
}

/** A live copy of a card inside an active duel */
export interface CardInstance {
  instanceId: string;
  card: CardData;
  position?: BattlePosition;
  isFaceUp: boolean;
  hasAttacked: boolean;
  hasChangedPosition?: boolean;
  tempAtkModifier?: number;
}

export interface PlayerState {
  vitality: number;
  hubris: number;
  deck: CardInstance[];
  hand: CardInstance[];
  monsterZones: [CardInstance | null, CardInstance | null, CardInstance | null];
  boonFateZones: [CardInstance | null, CardInstance | null, CardInstance | null];
  underworld: CardInstance[];
  tartarus: CardInstance[];
  hasNormalSummoned: boolean;
}

export interface AttackEvent {
  side: Owner;
  attackerIdx: number;
  targetIdx: number | null;
  key: number;
}

export interface SpellEvent {
  side: Owner;
  card: CardData;
  targetOwner: Owner;
  targetZoneIdx: number | null;
  key: number;
}

export interface DuelState {
  turn: number;
  activePlayer: Owner;
  phase: TurnPhase;
  winner: Owner | null;
  bossId?: string;
  lastAttackEvent: AttackEvent | null;
  lastSpellEvent: SpellEvent | null;
  playerDeckIds: string[];
  draftChoices: CardData[];
  player: PlayerState;
  opponent: PlayerState;
  log: string[];
}