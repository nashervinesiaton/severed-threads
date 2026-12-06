import { create } from 'zustand';
import type {
  BattlePosition,
  CardInstance,
  DuelState,
  Owner,
  PlayerState,
  SpellEvent,
} from '../types/game';
import {
  ALL_CARDS,
  STARTER_DECK_IDS,
  buildDeckFromIds,
  buildTestDeck,
  generateDraftChoices,
} from '../data/cards';

const STARTING_VITALITY = 4000;
const MAX_HAND_SIZE = 4;
const STARTING_HAND_SIZE = MAX_HAND_SIZE;
const HUBRIS_CAP = 5;

let activeDuelRunId = 0;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createInitialPlayer(
  prefix: string,
  bossId?: string,
  customDeckIds?: string[]
): PlayerState {
  const deck = customDeckIds
    ? buildDeckFromIds(prefix, customDeckIds)
    : buildTestDeck(prefix, bossId);
  const hand = deck.splice(0, STARTING_HAND_SIZE);
  return {
    vitality: STARTING_VITALITY,
    hubris: 0,
    deck,
    hand,
    monsterZones: [null, null, null],
    boonFateZones: [null, null, null],
    underworld: [],
    tartarus: [],
    hasNormalSummoned: false,
  };
}

/**
 * Refills hand back up to MAX_HAND_SIZE (4) at the start of each turn.
 * Never lets a hand exceed 4 cards.
 */
function refillHandToLimit(
  p: PlayerState,
  ownerLabel: 'You' | 'Opponent',
  logs: string[]
): PlayerState {
  const nextDeck = [...p.deck];
  const nextHand = [...p.hand];
  const nextUnderworld = [...p.underworld];

  // Defensive cap in case hand ever exceeded MAX_HAND_SIZE
  while (nextHand.length > MAX_HAND_SIZE) {
    const excess = nextHand.pop()!;
    nextUnderworld.push(excess);
    logs.push(
      `${ownerLabel === 'You' ? 'Your' : "Opponent's"} excess card (${excess.card.name}) went to the Underworld (4-card limit).`
    );
  }

  const drawnCards: CardInstance[] = [];
  while (nextHand.length < MAX_HAND_SIZE && nextDeck.length > 0) {
    const drawn = nextDeck.shift()!;
    nextHand.push(drawn);
    drawnCards.push(drawn);
  }

  if (drawnCards.length > 0) {
    if (ownerLabel === 'You') {
      logs.push(
        `You drew ${drawnCards.map((c) => c.card.name).join(', ')} (${nextHand.length}/${MAX_HAND_SIZE} in hand).`
      );
    } else {
      logs.push(
        `Opponent drew ${drawnCards.length} card${drawnCards.length > 1 ? 's' : ''} (${nextHand.length}/${MAX_HAND_SIZE} in hand).`
      );
    }
  } else if (nextHand.length < MAX_HAND_SIZE && nextDeck.length === 0) {
    logs.push(
      ownerLabel === 'You' ? 'Your deck is empty.' : "Opponent's deck is empty."
    );
  }

  return {
    ...p,
    deck: nextDeck,
    hand: nextHand,
    underworld: nextUnderworld,
  };
}

/** Applies explicit combat or card-effect HP damage (never negative). */
function applyVitalityDamage(p: PlayerState, rawDamage: number): {
  nextState: PlayerState;
  applied: number;
} {
  const dmg = Math.max(0, Math.floor(rawDamage));
  const nextVitality = Math.max(0, p.vitality - dmg);
  return {
    nextState: { ...p, vitality: nextVitality },
    applied: p.vitality - nextVitality,
  };
}

/** Checks if Hubris hit 5 -> triggers Nemesis (banishes highest-ATK unit to Tartarus) */
function applyHubris(
  p: PlayerState,
  amount: number,
  ownerLabel: string,
  logs: string[]
): PlayerState {
  const nextHubris = p.hubris + amount;
  if (nextHubris < HUBRIS_CAP) {
    return { ...p, hubris: nextHubris };
  }

  // Nemesis strikes: find highest-ATK unit on board
  const zones = [...p.monsterZones] as PlayerState['monsterZones'];
  let bestIdx = -1;
  let bestAtk = -1;

  zones.forEach((unit, idx) => {
    const effectiveAtk = unit ? (unit.card.atk ?? 0) + (unit.tempAtkModifier ?? 0) : -1;
    if (unit && effectiveAtk > bestAtk) {
      bestAtk = effectiveAtk;
      bestIdx = idx;
    }
  });

  const tartarus = [...p.tartarus];
  if (bestIdx !== -1 && zones[bestIdx]) {
    const banished = zones[bestIdx]!;
    zones[bestIdx] = null;
    tartarus.push(banished);
    logs.push(
      `NEMESIS STRIKES ${ownerLabel}! ${banished.card.name} is banished to Tartarus!`
    );
  } else {
    logs.push(`NEMESIS STRIKES ${ownerLabel}! Hubris resets to 0.`);
  }

  return { ...p, hubris: 0, monsterZones: zones, tartarus };
}

interface DuelActions {
  startDuel: (bossId?: string) => void;
  claimDraftReward: (cardId: string) => void;
  skipDraftReward: () => void;
  nextPhase: () => void;
  summonUnit: (
    handInstanceId: string,
    zoneIndex: number,
    position: BattlePosition,
    offeringZoneIndices?: number[]
  ) => void;
  toggleUnitPosition: (zoneIndex: number) => void;
  channelHubris: (targetZoneIndex: number) => void;
  playBoon: (handInstanceId: string, targetOpponentZoneIndex?: number) => void;
  setFate: (handInstanceId: string, zoneIndex: number) => void;
  attack: (attackerZoneIndex: number, targetZoneIndex: number | null) => void;
  runAiTurn: (runId?: number) => Promise<void>;
}

export const useDuelStore = create<DuelState & DuelActions>((set, get) => ({
  turn: 1,
  activePlayer: 'player',
  phase: 'MAIN',
  winner: null,
  bossId: undefined,
  lastAttackEvent: null,
  lastSpellEvent: null,
  playerDeckIds: [...STARTER_DECK_IDS],
  draftChoices: [],
  player: createInitialPlayer('p', undefined, STARTER_DECK_IDS),
  opponent: createInitialPlayer('ai'),
  log: ['Turn 1: Summon or Set (no Battle on Turn 1).'],

  startDuel: (bossId) => {
    activeDuelRunId += 1;
    const deckIds = get().playerDeckIds;
    set({
      turn: 1,
      activePlayer: 'player',
      phase: 'MAIN',
      winner: null,
      bossId,
      lastAttackEvent: null,
      lastSpellEvent: null,
      draftChoices: [],
      player: createInitialPlayer('p', undefined, deckIds),
      opponent: createInitialPlayer('ai', bossId),
      log: [
        bossId === 'nemean-lion'
          ? 'BOSS: The Nemean Lion! Nemean Hide deflects unboosted Mortals.'
          : 'Turn 1: Summon or Set (no Battle on Turn 1).',
      ],
    });
  },

  claimDraftReward: (cardId) => {
    activeDuelRunId += 1;
    const state = get();
    const nextDeckIds = ALL_CARDS[cardId]
      ? [...state.playerDeckIds, cardId]
      : state.playerDeckIds;

    set({
      turn: 1,
      activePlayer: 'player',
      phase: 'MAIN',
      winner: null,
      bossId: undefined,
      lastAttackEvent: null,
      lastSpellEvent: null,
      playerDeckIds: nextDeckIds,
      draftChoices: [],
      player: createInitialPlayer('p', undefined, nextDeckIds),
      opponent: createInitialPlayer('ai'),
      log: ALL_CARDS[cardId]
        ? [`Claimed ${ALL_CARDS[cardId].name}! Added to your deck (${nextDeckIds.length} cards).`]
        : ['Returned to the island.'],
    });
  },

  skipDraftReward: () => {
    activeDuelRunId += 1;
    const deckIds = get().playerDeckIds;
    set({
      turn: 1,
      activePlayer: 'player',
      phase: 'MAIN',
      winner: null,
      bossId: undefined,
      lastAttackEvent: null,
      lastSpellEvent: null,
      draftChoices: [],
      player: createInitialPlayer('p', undefined, deckIds),
      opponent: createInitialPlayer('ai'),
      log: ['Returned to the island.'],
    });
  },

  nextPhase: () => {
    const state = get();
    if (state.winner || state.activePlayer !== 'player') return;

    if (state.phase === 'MAIN') {
      // Turn 1 cannot enter Battle Phase
      if (state.turn === 1) {
        set((s) => ({
          phase: 'END',
          log: [...s.log, 'Turn 1: Skipping Battle Phase.'],
        }));
        get().nextPhase();
        return;
      }
      set((s) => ({ phase: 'BATTLE', log: [...s.log, 'Entered Battle Phase.'] }));
      return;
    }

    if (state.phase === 'BATTLE') {
      set({ phase: 'END' });
      get().nextPhase();
      return;
    }

    if (state.phase === 'END') {
      const resetPlayer: PlayerState = {
        ...state.player,
        hasNormalSummoned: false,
        monsterZones: state.player.monsterZones.map((u) =>
          u ? { ...u, hasAttacked: false, hasChangedPosition: false, tempAtkModifier: 0 } : null
        ) as PlayerState['monsterZones'],
      };

      const runId = activeDuelRunId;
      set((s) => ({
        activePlayer: 'opponent',
        phase: 'DRAW',
        turn: s.turn + 1,
        player: resetPlayer,
        log: [...s.log, `--- Turn ${s.turn + 1}: Opponent's Turn ---`],
      }));

      void get().runAiTurn(runId);
    }
  },

  summonUnit: (handInstanceId, zoneIndex, position, offeringZoneIndices = []) => {
    const state = get();
    if (state.winner || state.activePlayer !== 'player' || state.phase !== 'MAIN') return;

    const p = state.player;
    if (p.hasNormalSummoned) return;

    const cardIdx = p.hand.findIndex((c) => c.instanceId === handInstanceId);
    if (cardIdx === -1) return;

    const unit = p.hand[cardIdx];
    const cost = unit.card.offeringCost;

    // Validate offerings
    if (offeringZoneIndices.length < cost) return;
    if (p.monsterZones[zoneIndex] !== null && !offeringZoneIndices.includes(zoneIndex)) {
      return;
    }

    const nextZones = [...p.monsterZones] as PlayerState['monsterZones'];
    const nextUnderworld = [...p.underworld];

    for (const offIdx of offeringZoneIndices) {
      const offered = nextZones[offIdx];
      if (!offered) return;
      nextUnderworld.push(offered);
      nextZones[offIdx] = null;
    }

    const nextHand = p.hand.filter((_, i) => i !== cardIdx);
    nextZones[zoneIndex] = {
      ...unit,
      position,
      isFaceUp: position !== 'facedown',
      hasAttacked: false,
      hasChangedPosition: false,
    };

    const actionText =
      position === 'facedown'
        ? 'set a unit face-down'
        : `summoned ${unit.card.name} (${position.toUpperCase()})`;

    set({
      player: {
        ...p,
        hand: nextHand,
        monsterZones: nextZones,
        underworld: nextUnderworld,
        hasNormalSummoned: true,
      },
      log: [...state.log, `You ${actionText}.`],
    });
  },

  toggleUnitPosition: (zoneIndex) => {
    const state = get();
    if (state.winner || state.activePlayer !== 'player' || state.phase !== 'MAIN') return;

    const p = state.player;
    const unit = p.monsterZones[zoneIndex];
    if (!unit || unit.hasAttacked) return;

    const wasFaceDown = !unit.isFaceUp || unit.position === 'facedown';
    const nextPosition: BattlePosition = wasFaceDown
      ? 'defense'
      : unit.position === 'attack'
        ? 'defense'
        : 'attack';

    const nextZones = [...p.monsterZones] as PlayerState['monsterZones'];
    nextZones[zoneIndex] = {
      ...unit,
      position: nextPosition,
      isFaceUp: true,
    };

    const logMsg = wasFaceDown
      ? `Flipped ${unit.card.name} face-up into ${nextPosition.toUpperCase()} stance.`
      : `Shifted ${unit.card.name} to ${nextPosition.toUpperCase()} stance.`;

    set({
      player: {
        ...p,
        monsterZones: nextZones,
      },
      log: [...state.log, logMsg],
    });
  },

  channelHubris: (targetZoneIndex) => {
    const state = get();
    if (state.winner || state.activePlayer !== 'player' || state.phase !== 'MAIN') return;

    const p = state.player;
    const target = p.monsterZones[targetZoneIndex];
    if (!target) return;

    const nextZones = [...p.monsterZones] as PlayerState['monsterZones'];
    nextZones[targetZoneIndex] = {
      ...target,
      tempAtkModifier: (target.tempAtkModifier ?? 0) + 500,
    };

    const logs = [
      ...state.log,
      `Hubris Surge! Channeled +1 Hubris into ${target.card.name} (+500 ATK this turn).`,
    ];

    const nextPlayer = applyHubris(
      {
        ...p,
        monsterZones: nextZones,
      },
      1,
      'You',
      logs
    );

    set({
      player: nextPlayer,
      log: logs,
    });
  },

  playBoon: (handInstanceId, targetOpponentZoneIndex) => {
    const state = get();
    if (state.winner || state.activePlayer !== 'player' || state.phase !== 'MAIN') return;

    const p = state.player;
    const opp = state.opponent;
    const cardIdx = p.hand.findIndex((c) => c.instanceId === handInstanceId);
    if (cardIdx === -1) return;

    const boon = p.hand[cardIdx];
    if (boon.card.type !== 'boon') return;

    const logs = [...state.log];
    let nextPlayer: PlayerState = {
      ...p,
      hand: p.hand.filter((_, i) => i !== cardIdx),
      underworld: [...p.underworld, boon],
    };
    let nextOpp = { ...opp };

    // Handle Zeus's Wrath (must target a face-up enemy unit)
    if (boon.card.id === 'zeus-wrath') {
      const target =
        targetOpponentZoneIndex !== undefined
          ? opp.monsterZones[targetOpponentZoneIndex]
          : null;
      if (!target || !target.isFaceUp) {
        return;
      }
      const oppZones = [...opp.monsterZones] as PlayerState['monsterZones'];
      oppZones[targetOpponentZoneIndex!] = null;

      nextOpp = {
        ...opp,
        monsterZones: oppZones,
        underworld: [...opp.underworld, target],
      };
      logs.push(`You cast Zeus's Wrath! Destroyed ${target.card.name}.`);
    }

    if (boon.card.hubrisCost) {
      nextPlayer = applyHubris(nextPlayer, boon.card.hubrisCost, 'You', logs);
    }

    set({
      player: nextPlayer,
      opponent: nextOpp,
      lastSpellEvent: {
        side: 'player',
        card: boon.card,
        targetOwner: 'opponent',
        targetZoneIdx: targetOpponentZoneIndex ?? null,
        key: Date.now() + Math.random(),
      },
      log: logs,
    });
  },

  setFate: (handInstanceId, zoneIndex) => {
    const state = get();
    if (state.winner || state.activePlayer !== 'player' || state.phase !== 'MAIN') return;

    const p = state.player;
    if (p.boonFateZones[zoneIndex] !== null) return;

    const cardIdx = p.hand.findIndex((c) => c.instanceId === handInstanceId);
    if (cardIdx === -1) return;

    const fate = p.hand[cardIdx];
    if (fate.card.type !== 'fate') return;

    const nextBoonFate = [...p.boonFateZones] as PlayerState['boonFateZones'];
    nextBoonFate[zoneIndex] = { ...fate, isFaceUp: false };

    set({
      player: {
        ...p,
        hand: p.hand.filter((_, i) => i !== cardIdx),
        boonFateZones: nextBoonFate,
      },
      log: [...state.log, 'You set a Fate card face-down.'],
    });
  },

  attack: (attackerZoneIndex, targetZoneIndex) => {
    const state = get();
    if (state.winner || state.phase !== 'BATTLE') return;

    const isPlayerAtk = state.activePlayer === 'player';
    const atkOwner: Owner = isPlayerAtk ? 'player' : 'opponent';
    const defOwner: Owner = isPlayerAtk ? 'opponent' : 'player';
    const atkOwnerLabel = isPlayerAtk ? 'Your' : "Opponent's";
    const defOwnerLabel = isPlayerAtk ? 'Opponent' : 'You';

    let atkState = { ...state[atkOwner] };
    let defState = { ...state[defOwner] };
    const atkZones = [...atkState.monsterZones] as PlayerState['monsterZones'];
    const defZones = [...defState.monsterZones] as PlayerState['monsterZones'];
    const defBoonFate = [...defState.boonFateZones] as PlayerState['boonFateZones'];

    const attacker = atkZones[attackerZoneIndex];
    if (!attacker || attacker.position !== 'attack' || attacker.hasAttacked) return;

    const logs = [...state.log];
    let effectiveAtk = (attacker.card.atk ?? 0) + (attacker.tempAtkModifier ?? 0);

    let triggeredSpellEvent: SpellEvent | null = null;

    // Check if defender has Achilles' Heel set face-down
    const trapIdx = defBoonFate.findIndex(
      (c) => c && c.card.id === 'achilles-heel' && !c.isFaceUp
    );
    if (trapIdx !== -1) {
      const trap = defBoonFate[trapIdx]!;
      defBoonFate[trapIdx] = null;
      defState.underworld = [...defState.underworld, trap];
      effectiveAtk = 0;
      triggeredSpellEvent = {
        side: defOwner,
        card: trap.card,
        targetOwner: atkOwner,
        targetZoneIdx: attackerZoneIndex,
        key: Date.now() + Math.random(),
      };
      logs.push(`FATE TRIGGERED! Achilles' Heel reduces ${attacker.card.name}'s ATK to 0!`);
    }

    let destroyedHero = false;

    // Direct Attack (only when defending monster zones are empty)
    if (targetZoneIndex === null) {
      const hasDefenders = defZones.some((z) => z !== null);
      if (hasDefenders) return;

      atkZones[attackerZoneIndex] = { ...attacker, hasAttacked: true };
      const res = applyVitalityDamage(defState, effectiveAtk);
      defState = res.nextState;
      logs.push(
        `${atkOwnerLabel} ${attacker.card.name} attacks directly for ${res.applied} dmg! (${defOwnerLabel} HP: ${defState.vitality})`
      );
    } else {
      const rawDefender = defZones[targetZoneIndex];
      if (!rawDefender) return;

      atkZones[attackerZoneIndex] = { ...attacker, hasAttacked: true };

      const defender = {
        ...rawDefender,
        isFaceUp: true,
        position: rawDefender.position === 'facedown' ? 'defense' : rawDefender.position,
      };
      defZones[targetZoneIndex] = defender;

      const isNemeanBoss = state.bossId === 'nemean-lion' && defOwner === 'opponent';
      const isUnboostedMortal =
        attacker.card.type === 'mortal' && (attacker.tempAtkModifier ?? 0) <= 0;
      const nemeanDeflects = isNemeanBoss && isUnboostedMortal;

      if (defender.position === 'attack') {
        const defAtk = (defender.card.atk ?? 0) + (defender.tempAtkModifier ?? 0);
        if (effectiveAtk > defAtk) {
          if (nemeanDeflects) {
            logs.push(
              `NEMEAN HIDE! ${defender.card.name} deflects ${attacker.card.name}'s blow and remains standing!`
            );
          } else {
            const dmg = effectiveAtk - defAtk;
            defZones[targetZoneIndex] = null;
            defState.underworld = [...defState.underworld, defender];
            destroyedHero = defender.card.type === 'hero';
            const res = applyVitalityDamage(defState, dmg);
            defState = res.nextState;
            logs.push(
              `${attacker.card.name} destroyed ${defender.card.name} (${res.applied} dmg to ${defOwnerLabel}; HP: ${defState.vitality})!`
            );
          }
        } else if (effectiveAtk < defAtk) {
          const dmg = defAtk - effectiveAtk;
          atkZones[attackerZoneIndex] = null;
          atkState.underworld = [...atkState.underworld, attacker];
          const res = applyVitalityDamage(atkState, dmg);
          atkState = res.nextState;
          logs.push(
            `${attacker.card.name} crashed into ${defender.card.name} (${res.applied} recoil dmg; HP: ${atkState.vitality})!`
          );
        } else {
          if (nemeanDeflects) {
            atkZones[attackerZoneIndex] = null;
            atkState.underworld = [...atkState.underworld, attacker];
            logs.push(
              `NEMEAN HIDE! ${defender.card.name} deflects ${attacker.card.name}'s equal blow and remains standing!`
            );
          } else {
            atkZones[attackerZoneIndex] = null;
            defZones[targetZoneIndex] = null;
            atkState.underworld = [...atkState.underworld, attacker];
            defState.underworld = [...defState.underworld, defender];
            logs.push(`${attacker.card.name} and ${defender.card.name} destroyed each other!`);
          }
        }
      } else {
        // ATK vs DEF
        const defStat = defender.card.def ?? 0;
        if (effectiveAtk > defStat) {
          if (nemeanDeflects) {
            logs.push(
              `NEMEAN HIDE! ${defender.card.name} deflects ${attacker.card.name}'s blow and remains standing!`
            );
          } else {
            defZones[targetZoneIndex] = null;
            defState.underworld = [...defState.underworld, defender];
            destroyedHero = defender.card.type === 'hero';
            logs.push(`${attacker.card.name} shattered ${defender.card.name} in Defense!`);
          }
        } else if (effectiveAtk < defStat) {
          const dmg = defStat - effectiveAtk;
          const res = applyVitalityDamage(atkState, dmg);
          atkState = res.nextState;
          logs.push(
            `${defender.card.name} blocked ${attacker.card.name} (${res.applied} recoil dmg; HP: ${atkState.vitality})!`
          );
        } else {
          logs.push(`${defender.card.name} held the line against ${attacker.card.name}.`);
        }
      }
    }

    // Legacy Evolution: if attacker survived, destroyed a Hero, and has legacyEvolutionId
    const survivingAttacker = atkZones[attackerZoneIndex];
    if (
      destroyedHero &&
      survivingAttacker &&
      survivingAttacker.card.legacyEvolutionId &&
      ALL_CARDS[survivingAttacker.card.legacyEvolutionId]
    ) {
      const evolvedCard = ALL_CARDS[survivingAttacker.card.legacyEvolutionId];
      atkZones[attackerZoneIndex] = {
        ...survivingAttacker,
        card: evolvedCard,
      };
      logs.push(
        `LEGACY AWAKENED! ${survivingAttacker.card.name} evolved into ${evolvedCard.name}!`
      );
    }

    atkState.monsterZones = atkZones;
    defState.monsterZones = defZones;
    defState.boonFateZones = defBoonFate;

    let winner: Owner | null = state.winner;
    if (defState.vitality <= 0) winner = atkOwner;
    if (atkState.vitality <= 0) winner = defOwner;

    if (winner) {
      logs.push(winner === 'player' ? 'VICTORY! You won the duel.' : 'DEFEAT! You fell in battle.');
    }

    const draftChoices =
      winner === 'player' && !state.winner
        ? generateDraftChoices(state.bossId)
        : state.draftChoices;

    set({
      [atkOwner]: atkState,
      [defOwner]: defState,
      winner,
      draftChoices,
      ...(triggeredSpellEvent ? { lastSpellEvent: triggeredSpellEvent } : {}),
      lastAttackEvent: {
        side: atkOwner,
        attackerIdx: attackerZoneIndex,
        targetIdx: targetZoneIndex,
        key: Date.now() + Math.random(),
      },
      log: logs,
    } as Partial<DuelState>);
  },

  runAiTurn: async (runId = activeDuelRunId) => {
    const isCancelled = () => {
      const s = get();
      return runId !== activeDuelRunId || Boolean(s.winner) || s.activePlayer !== 'opponent';
    };

    // Beat 1: AI Draw Phase
    await sleep(340);
    if (isCancelled()) return;

    {
      const state = get();
      const logs = [...state.log];
      const nextAi = refillHandToLimit(state.opponent, 'Opponent', logs);
      set({ opponent: nextAi, phase: 'MAIN', log: logs });
    }

    // Beat 2: AI Main Phase (Boon -> Summon -> Fate)
    await sleep(420);
    if (isCancelled()) return;

    {
      const state = get();
      const logs = [...state.log];
      let ai = { ...state.opponent };
      let player = { ...state.player };
      let aiSpellEvent: SpellEvent | null = null;

      // AI Boon: Zeus's Wrath against strong face-up player unit if safe from Nemesis
      const wrathIdx = ai.hand.findIndex((c) => c.card.id === 'zeus-wrath');
      if (wrathIdx !== -1 && ai.hubris + 2 < HUBRIS_CAP) {
        let bestTargetIdx = -1;
        let bestTargetAtk = -1;
        player.monsterZones.forEach((u, idx) => {
          if (u && u.isFaceUp) {
            const uPower = Math.max(u.card.atk ?? 0, u.card.def ?? 0);
            if (uPower > bestTargetAtk) {
              bestTargetAtk = uPower;
              bestTargetIdx = idx;
            }
          }
        });

        if (bestTargetIdx !== -1 && bestTargetAtk >= 1400) {
          const boon = ai.hand[wrathIdx];
          const destroyed = player.monsterZones[bestTargetIdx]!;
          const nextPlayerZones = [...player.monsterZones] as PlayerState['monsterZones'];
          nextPlayerZones[bestTargetIdx] = null;

          player = {
            ...player,
            monsterZones: nextPlayerZones,
            underworld: [...player.underworld, destroyed],
          };
          ai = {
            ...ai,
            hand: ai.hand.filter((_, i) => i !== wrathIdx),
            underworld: [...ai.underworld, boon],
          };
          aiSpellEvent = {
            side: 'opponent',
            card: boon.card,
            targetOwner: 'player',
            targetZoneIdx: bestTargetIdx,
            key: Date.now() + Math.random(),
          };
          logs.push(`Opponent cast Zeus's Wrath! Destroyed ${destroyed.card.name}.`);
          if (boon.card.hubrisCost) {
            ai = applyHubris(ai, boon.card.hubrisCost, 'Opponent', logs);
          }
        }
      }

      // AI Normal Summon (supports Offering summons for Heroes/Olympians + 0-cost Mortals)
      if (!ai.hasNormalSummoned) {
        const occupiedZones = ai.monsterZones
          .map((unit, idx) => ({ unit, idx }))
          .filter((entry): entry is { unit: CardInstance; idx: number } => entry.unit !== null)
          .sort((a, b) => (a.unit.card.atk ?? 0) - (b.unit.card.atk ?? 0));

        const emptyZoneIdx = ai.monsterZones.findIndex((z) => z === null);

        const offeringCandidates = ai.hand
          .filter(
            (c) =>
              (c.card.type === 'hero' || c.card.type === 'olympian') &&
              c.card.offeringCost > 0 &&
              occupiedZones.length >= c.card.offeringCost
          )
          .sort((a, b) => (b.card.atk ?? 0) - (a.card.atk ?? 0));

        let summoned = false;

        if (offeringCandidates.length > 0) {
          const hero = offeringCandidates[0];
          const offerings = occupiedZones.slice(0, hero.card.offeringCost);
          const maxOfferedAtk = Math.max(...offerings.map((o) => o.unit.card.atk ?? 0));
          const shouldUpgrade =
            (hero.card.atk ?? 0) > maxOfferedAtk || emptyZoneIdx === -1;

          if (shouldUpgrade) {
            const nextZones = [...ai.monsterZones] as PlayerState['monsterZones'];
            const nextUnderworld = [...ai.underworld];
            const offeredNames: string[] = [];

            for (const off of offerings) {
              nextUnderworld.push(off.unit);
              nextZones[off.idx] = null;
              offeredNames.push(off.unit.card.name);
            }

            const targetSlot = emptyZoneIdx !== -1 ? emptyZoneIdx : offerings[0].idx;
            nextZones[targetSlot] = {
              ...hero,
              position: 'attack',
              isFaceUp: true,
              hasAttacked: false,
              hasChangedPosition: false,
            };

            ai = {
              ...ai,
              hand: ai.hand.filter((c) => c.instanceId !== hero.instanceId),
              monsterZones: nextZones,
              underworld: nextUnderworld,
              hasNormalSummoned: true,
            };
            logs.push(
              `Opponent offered ${offeredNames.join(', ')} to summon ${hero.card.name}.`
            );
            summoned = true;
          }
        }

        if (!summoned && emptyZoneIdx !== -1) {
          const mortals = ai.hand
            .filter((c) => c.card.type === 'mortal' && c.card.offeringCost === 0)
            .sort((a, b) => (b.card.atk ?? 0) - (a.card.atk ?? 0));

          if (mortals.length > 0) {
            const chosen = mortals[0];
            const nextZones = [...ai.monsterZones] as PlayerState['monsterZones'];
            nextZones[emptyZoneIdx] = {
              ...chosen,
              position: 'attack',
              isFaceUp: true,
              hasAttacked: false,
              hasChangedPosition: false,
            };
            ai = {
              ...ai,
              hand: ai.hand.filter((c) => c.instanceId !== chosen.instanceId),
              monsterZones: nextZones,
              hasNormalSummoned: true,
            };
            logs.push(`Opponent summoned ${chosen.card.name} in ATTACK.`);
          }
        }
      }

      // AI Fate: set 1 Fate card face-down if an open Boon/Fate slot exists
      const emptyBfIdx = ai.boonFateZones.findIndex((z) => z === null);
      const fateIdx = ai.hand.findIndex((c) => c.card.type === 'fate');
      if (emptyBfIdx !== -1 && fateIdx !== -1) {
        const fateCard = ai.hand[fateIdx];
        const nextBf = [...ai.boonFateZones] as PlayerState['boonFateZones'];
        nextBf[emptyBfIdx] = { ...fateCard, isFaceUp: false };
        ai = {
          ...ai,
          hand: ai.hand.filter((_, i) => i !== fateIdx),
          boonFateZones: nextBf,
        };
        logs.push('Opponent set a Fate card face-down.');
      }

      set({
        opponent: ai,
        player,
        phase: 'BATTLE',
        ...(aiSpellEvent ? { lastSpellEvent: aiSpellEvent } : {}),
        log: logs,
      });
    }

    // Beat 3: AI Battle Phase (step through each attacker with visual pauses)
    for (let idx = 0; idx < 3; idx++) {
      await sleep(420);
      if (isCancelled()) return;

      const latest = get();
      const unit = latest.opponent.monsterZones[idx];
      if (!unit || unit.position !== 'attack' || unit.hasAttacked) continue;

      const myAtk = (unit.card.atk ?? 0) + (unit.tempAtkModifier ?? 0);
      const pZones = latest.player.monsterZones;
      const hasAnyDefender = pZones.some((z) => z !== null);

      if (!hasAnyDefender) {
        latest.attack(idx, null);
        continue;
      }

      let chosenTarget: number | null = null;
      let bestScore = -1;

      pZones.forEach((target, tIdx) => {
        if (!target) return;
        if (!target.isFaceUp) {
          if (myAtk >= 1400 && bestScore < 100) {
            bestScore = 100;
            chosenTarget = tIdx;
          }
          return;
        }
        if (target.position === 'attack') {
          const tAtk = (target.card.atk ?? 0) + (target.tempAtkModifier ?? 0);
          if (myAtk > tAtk && 1000 + tAtk > bestScore) {
            bestScore = 1000 + tAtk;
            chosenTarget = tIdx;
          }
        } else {
          const tDef = target.card.def ?? 0;
          if (myAtk > tDef && 500 + tDef > bestScore) {
            bestScore = 500 + tDef;
            chosenTarget = tIdx;
          }
        }
      });

      if (chosenTarget !== null) {
        latest.attack(idx, chosenTarget);
      }
    }

    // Beat 4: Hand turn back to Player & refill Player hand up to 4 cards
    await sleep(360);
    if (isCancelled()) return;

    const afterBattle = get();
    const endLogs = [...afterBattle.log, `--- Turn ${afterBattle.turn + 1}: Your Turn ---`];
    const nextPlayer = refillHandToLimit(afterBattle.player, 'You', endLogs);

    const resetAi: PlayerState = {
      ...afterBattle.opponent,
      hasNormalSummoned: false,
      monsterZones: afterBattle.opponent.monsterZones.map((u) =>
        u ? { ...u, hasAttacked: false, hasChangedPosition: false, tempAtkModifier: 0 } : null
      ) as PlayerState['monsterZones'],
    };

    set({
      turn: afterBattle.turn + 1,
      activePlayer: 'player',
      phase: 'MAIN',
      opponent: resetAi,
      player: nextPlayer,
      log: endLogs,
    });
  },
}));
