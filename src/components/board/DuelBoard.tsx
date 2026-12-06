import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Award,
  Ban,
  ChevronRight,
  Crosshair,
  EyeOff,
  Flame,
  HelpCircle,
  Layers,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Shield,
  Skull,
  Sparkles,
  Sword,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { sfx } from '../../audio/sfx';
import { useDuelStore } from '../../engine/duelStore';
import type {
  AttackEvent,
  BattlePosition,
  CardData,
  CardInstance,
  SpellEvent,
} from '../../types/game';
import { CardFrame, DOMAIN_THEME, GreekCardBack } from '../card/CardFrame';

interface DuelBoardProps {
  onReturnToMap?: (won: boolean) => void;
}

const MAX_VITALITY = 4000;

type CombatantReaction = 'idle' | 'attacking' | 'hit' | 'victory' | 'defeat';

type PopupTarget =
  | 'opp-hud'
  | 'player-hud'
  | `opp-zone-${number}`
  | `player-zone-${number}`;

interface CombatPopup {
  id: string;
  text: string;
  tone: 'damage' | 'direct' | 'deflect' | 'boost' | 'nemesis' | 'fate' | 'legacy';
  target: PopupTarget;
}

const POPUP_STYLES: Record<CombatPopup['tone'], string> = {
  damage:
    'bg-rose-950/95 border-rose-400 text-rose-100 shadow-[0_0_14px_rgba(244,63,94,0.85)]',
  direct:
    'bg-gradient-to-r from-rose-600 to-amber-500 border-amber-200 text-white shadow-[0_0_18px_rgba(245,158,11,0.95)]',
  deflect:
    'bg-amber-950/95 border-amber-300 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.85)]',
  boost:
    'bg-emerald-950/95 border-emerald-400 text-emerald-200 shadow-[0_0_14px_rgba(52,211,153,0.85)]',
  nemesis:
    'bg-rose-950 border-rose-300 text-rose-200 shadow-[0_0_18px_rgba(244,63,94,0.95)]',
  fate:
    'bg-purple-950/95 border-purple-300 text-purple-100 shadow-[0_0_14px_rgba(168,85,247,0.85)]',
  legacy:
    'bg-sky-950/95 border-amber-300 text-sky-100 shadow-[0_0_16px_rgba(56,189,248,0.85)]',
};

function FloatingPopups({
  popups,
  target,
}: {
  popups: CombatPopup[];
  target: PopupTarget;
}) {
  const matching = popups.filter((p) => p.target === target);
  if (matching.length === 0) return null;

  return (
    <div className="absolute inset-x-0 top-1/3 flex flex-col items-center gap-0.5 pointer-events-none z-40">
      <AnimatePresence>
        {matching.map((p) => (
          <motion.span
            key={p.id}
            initial={{ opacity: 0, y: 8, scale: 0.72 }}
            animate={{ opacity: [0, 1, 1, 0], y: -28, scale: [0.84, 1.14, 1] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.85, ease: 'easeOut' }}
            className={`px-2 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wider whitespace-nowrap ${POPUP_STYLES[p.tone]}`}
          >
            {p.text}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}

function CombatantMedallion({
  role,
  spriteSrc,
  reaction,
  isActiveTurn,
}: {
  role: 'opponent' | 'player';
  spriteSrc?: string;
  reaction: CombatantReaction;
  isActiveTurn: boolean;
}) {
  const isOpp = role === 'opponent';

  return (
    <motion.div
      animate={
        reaction === 'hit'
          ? { x: [0, -5, 5, -4, 4, 0], scale: [1, 0.94, 1] }
          : reaction === 'attacking'
            ? { y: isOpp ? [0, 6, 0] : [0, -6, 0], scale: [1, 1.15, 1] }
            : reaction === 'victory'
              ? { scale: [1, 1.14, 1.06], y: [0, -3, 0] }
              : reaction === 'defeat'
                ? { scale: 0.9, opacity: 0.5 }
                : { scale: [1, 1.03, 1], y: 0, x: 0, opacity: 1 }
      }
      transition={
        reaction === 'idle'
          ? { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }
          : { duration: 0.34, ease: 'easeOut' }
      }
      className={`relative shrink-0 w-9 h-9 rounded-full border-2 flex items-center justify-center overflow-hidden ${
        isOpp
          ? 'border-amber-400/75 bg-gradient-to-b from-rose-950/90 via-[#140c16] to-[#070a12]'
          : 'border-amber-400/80 bg-gradient-to-b from-sky-950/85 via-[#0e1729] to-[#070a12]'
      } ${
        reaction === 'hit'
          ? 'ring-2 ring-rose-500 shadow-[0_0_16px_rgba(244,63,94,0.85)]'
          : isActiveTurn
            ? 'ring-2 ring-amber-300/75 shadow-[0_0_14px_rgba(245,158,11,0.5)]'
            : 'shadow-md'
      }`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-[2px] rounded-full border border-amber-200/25 pointer-events-none"
      />
      {spriteSrc ? (
        <img
          src={spriteSrc}
          alt={isOpp ? 'Opponent emblem' : 'Hero emblem'}
          draggable={false}
          className="pixel-art w-7 h-7 object-contain"
        />
      ) : (
        <svg
          viewBox="0 0 24 24"
          className="w-5 h-5 text-amber-300 drop-shadow-[0_0_6px_rgba(245,158,11,0.55)]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          {/* Greek Corinthian crest & shield silhouette */}
          <path d="M12 3c-3.5 0-6 2.6-6 6.2V14l3-1.2V18l3 2.5L15 18v-5.2l3 1.2V9.2C18 5.6 15.5 3 12 3Z" />
          <path d="M9.5 9.5h5" strokeLinecap="round" />
        </svg>
      )}
      {reaction === 'hit' && (
        <span className="absolute inset-0 bg-rose-500/45 pointer-events-none" />
      )}
    </motion.div>
  );
}

function ZoneSpellStrike({ event }: { event: SpellEvent }) {
  const isBoon = event.card.type === 'boon';

  return (
    <motion.div
      key={`spell-fx-${event.key}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ duration: 0.65, ease: 'easeOut' }}
      className="absolute inset-0 pointer-events-none z-30 flex items-center justify-center"
    >
      {/* Flash burst */}
      <motion.div
        initial={{ opacity: 0.9, scale: 0.7 }}
        animate={{ opacity: 0, scale: 1.25 }}
        transition={{ duration: 0.5 }}
        className={`absolute inset-0 rounded-lg ${
          isBoon
            ? 'bg-gradient-to-b from-white/90 via-sky-300/80 to-amber-400/70'
            : 'bg-gradient-to-tr from-purple-600/80 via-fuchsia-400/65 to-amber-200/75'
        }`}
      />

      {isBoon ? (
        /* Zeus's Wrath Lightning Bolt Slash */
        <motion.svg
          viewBox="0 0 48 64"
          initial={{ y: -36, opacity: 0, scaleY: 0.6 }}
          animate={{ y: [-36, 0, 4], opacity: [0, 1, 1, 0], scaleY: [0.6, 1.15, 1] }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="relative w-12 h-16 drop-shadow-[0_0_14px_rgba(56,189,248,0.95)]"
          fill="none"
        >
          <path
            d="M28 2 L12 30 H24 L18 62 L38 28 H25 Z"
            fill="#fef08a"
            stroke="#38bdf8"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </motion.svg>
      ) : (
        /* Fate Triggered Amethyst Seal */
        <motion.svg
          viewBox="0 0 48 48"
          initial={{ scale: 0.5, rotate: -35, opacity: 0 }}
          animate={{ scale: [0.5, 1.2, 1], rotate: [-35, 15, 0], opacity: [0, 1, 0] }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className="relative w-12 h-12 text-purple-200 drop-shadow-[0_0_14px_rgba(168,85,247,0.95)]"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <circle cx="24" cy="24" r="18" />
          <path d="M24 4v40M8 14l32 20M40 14L8 34" />
        </motion.svg>
      )}
    </motion.div>
  );
}

function GreekMeanderHairline({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 10"
      preserveAspectRatio="none"
      className={`w-full h-2 text-amber-400/30 pointer-events-none ${className}`}
    >
      <defs>
        <pattern id="duel-meander" width="20" height="10" patternUnits="userSpaceOnUse">
          <path
            d="M0 9 H15 V1 H5 V6 H11 V4 H8 M15 9 H20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="square"
          />
        </pattern>
      </defs>
      <rect width="360" height="10" fill="url(#duel-meander)" />
    </svg>
  );
}

function HubrisMeter({ value, align = 'left' }: { value: number; align?: 'left' | 'right' }) {
  const isWarm = value >= 1 && value <= 2;
  const isWarning = value === 3;
  const isCritical = value >= 4;

  return (
    <div
      className={`flex items-center gap-1.5 ${align === 'right' ? 'justify-end' : 'justify-start'}`}
    >
      <span
        className={`flex items-center gap-0.5 text-[10px] font-bold tabular-nums transition-all duration-300 ${
          isCritical
            ? 'text-rose-300 animate-pulse drop-shadow-[0_0_10px_rgba(244,63,94,0.95)]'
            : isWarning
              ? 'text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.75)]'
              : isWarm
                ? 'text-amber-300/95'
                : 'text-slate-400'
        }`}
      >
        <Flame
          className={`w-3 h-3 ${
            isCritical
              ? 'text-rose-400'
              : isWarning || isWarm
                ? 'text-amber-400'
                : 'text-slate-500'
          }`}
        />
        {value}/5
        {isCritical && (
          <span className="ml-0.5 text-[8px] uppercase tracking-wider text-rose-300 font-black">
            Nemesis
          </span>
        )}
      </span>
      <div
        className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border bg-[#070b14]/90 transition-all duration-300 ${
          isCritical
            ? 'border-rose-500/90 shadow-[0_0_14px_rgba(244,63,94,0.7),0_0_6px_rgba(245,158,11,0.5)] animate-pulse'
            : isWarning
              ? 'border-amber-400/80 shadow-[0_0_12px_rgba(245,158,11,0.55)]'
              : isWarm
                ? 'border-amber-500/45 shadow-[0_0_8px_rgba(245,158,11,0.25)]'
                : 'border-slate-700/80'
        }`}
      >
        {Array.from({ length: 5 }).map((_, idx) => {
          const filled = idx < value;
          return (
            <span
              key={idx}
              className={`w-1.5 h-2 rounded-full transition-all duration-300 ${
                filled
                  ? isCritical
                    ? 'bg-gradient-to-t from-rose-600 via-orange-400 to-amber-300 shadow-[0_0_8px_rgba(244,63,94,0.95)]'
                    : isWarning
                      ? 'bg-gradient-to-t from-amber-600 via-amber-400 to-yellow-200 shadow-[0_0_7px_rgba(251,191,36,0.85)]'
                      : 'bg-gradient-to-t from-amber-700 to-amber-400 shadow-[0_0_5px_rgba(245,158,11,0.65)]'
                  : 'bg-slate-800/90'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}

function VitalityGauge({
  value,
  variant,
}: {
  value: number;
  variant: 'opponent' | 'player';
}) {
  const pct = Math.max(0, Math.min(100, (value / MAX_VITALITY) * 100));
  const isOpponent = variant === 'opponent';

  return (
    <div className="flex items-center gap-1.5">
      <div
        className={`relative w-20 h-2.5 bg-[#070b14] rounded-full overflow-hidden border shadow-[inset_0_1px_3px_rgba(0,0,0,0.9)] ${
          isOpponent ? 'border-rose-500/35' : 'border-emerald-500/35'
        }`}
      >
        <motion.div
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ type: 'spring', stiffness: 180, damping: 24 }}
          className={`h-full rounded-full ${
            isOpponent
              ? 'bg-gradient-to-r from-rose-700 via-rose-500 to-amber-400/90 shadow-[0_0_10px_rgba(244,63,94,0.55)]'
              : 'bg-gradient-to-r from-emerald-600 via-emerald-400 to-amber-300/85 shadow-[0_0_10px_rgba(52,211,153,0.5)]'
          }`}
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[1px] bg-white/25 pointer-events-none"
        />
      </div>
      <span
        className={`text-xs font-black tabular-nums tracking-tight ${
          isOpponent ? 'text-rose-200' : 'text-emerald-200'
        }`}
      >
        {value}
      </span>
    </div>
  );
}

function getLogStyle(entry: string): string {
  if (entry.startsWith('NEMESIS')) return 'text-rose-300 font-bold';
  if (entry.startsWith('NEMEAN HIDE')) return 'text-amber-300 font-bold';
  if (entry.startsWith('LEGACY')) return 'text-sky-300 font-bold';
  if (entry.startsWith('FATE TRIGGERED')) return 'text-purple-300 font-bold';
  if (entry.startsWith('VICTORY')) return 'text-amber-300 font-black';
  if (entry.startsWith('DEFEAT')) return 'text-rose-400 font-black';
  if (entry.startsWith('---')) return 'text-amber-400/80 font-bold uppercase tracking-wider text-[10px] pt-1';
  return 'text-slate-200';
}

export function DuelBoard({ onReturnToMap }: DuelBoardProps) {
  const {
    turn,
    activePlayer,
    phase,
    winner,
    bossId,
    lastAttackEvent,
    lastSpellEvent,
    playerDeckIds,
    draftChoices,
    player,
    opponent,
    log,
    startDuel,
    claimDraftReward,
    skipDraftReward,
    nextPhase,
    summonUnit,
    toggleUnitPosition,
    channelHubris,
    playBoon,
    setFate,
    attack,
  } = useDuelStore();

  const [selectedHandId, setSelectedHandId] = useState<string | null>(null);
  const [summonPos, setSummonPos] = useState<BattlePosition>('attack');
  const [offeringIndices, setOfferingIndices] = useState<number[]>([]);
  const [attackerIdx, setAttackerIdx] = useState<number | null>(null);
  const [selectedBoardIdx, setSelectedBoardIdx] = useState<number | null>(null);
  const [selectedRewardId, setSelectedRewardId] = useState<string | null>(null);
  const [isSurgeTargeting, setIsSurgeTargeting] = useState(false);
  const [inspectedCard, setInspectedCard] = useState<CardData | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [liveEvent, setLiveEvent] = useState<{ text: string; key: number } | null>(null);
  const [inspectedPile, setInspectedPile] = useState<{
    title: string;
    cards: CardInstance[];
    variant: 'underworld' | 'tartarus';
  } | null>(null);
  const [isMuted, setIsMuted] = useState(() => sfx.isMuted());
  const [attackAnim, setAttackAnim] = useState<AttackEvent | null>(null);
  const [spellAnim, setSpellAnim] = useState<SpellEvent | null>(null);
  const [popups, setPopups] = useState<CombatPopup[]>([]);
  const [arenaShakeKey, setArenaShakeKey] = useState(0);
  const [hitFlashSide, setHitFlashSide] = useState<'player' | 'opponent' | null>(null);
  const [phaseBanner, setPhaseBanner] = useState<{
    title: string;
    subLabel: string;
    tone: 'main' | 'battle' | 'opponent';
    key: number;
  } | null>(null);

  const longPressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);
  const attackAnimTimerRef = useRef<number | null>(null);
  const hitReactionTimerRef = useRef<number | null>(null);
  const lastBannerSigRef = useRef<string | null>(null);
  const prevLogLenRef = useRef(log.length);
  const prevOppHpRef = useRef(opponent.vitality);
  const prevPlayerHpRef = useRef(player.vitality);

  const spawnPopup = (
    text: string,
    tone: CombatPopup['tone'],
    target: PopupTarget
  ) => {
    const id = `${Date.now()}-${Math.random()}`;
    setPopups((prev) => [...prev.slice(-6), { id, text, tone, target }]);
    window.setTimeout(() => {
      setPopups((prev) => prev.filter((p) => p.id !== id));
    }, 900);
  };

  useEffect(() => {
    const unsub = sfx.subscribeMute(setIsMuted);
    return () => {
      unsub();
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
      if (attackAnimTimerRef.current) window.clearTimeout(attackAnimTimerRef.current);
      if (hitReactionTimerRef.current) window.clearTimeout(hitReactionTimerRef.current);
    };
  }, []);

  // Animate both player and AI attack events + target reactions
  useEffect(() => {
    if (!lastAttackEvent) return;
    if (attackAnimTimerRef.current) window.clearTimeout(attackAnimTimerRef.current);
    if (hitReactionTimerRef.current) window.clearTimeout(hitReactionTimerRef.current);
    setAttackAnim(lastAttackEvent);

    const struckSide = lastAttackEvent.side === 'player' ? 'opponent' : 'player';
    setHitFlashSide(struckSide);

    const latestLog = log[log.length - 1] ?? '';
    if (latestLog.startsWith('NEMEAN HIDE')) {
      sfx.deflect();
      if (lastAttackEvent.targetIdx !== null) {
        spawnPopup('DEFLECTED', 'deflect', `opp-zone-${lastAttackEvent.targetIdx}`);
      }
    } else {
      sfx.attackClash();
      if (lastAttackEvent.targetIdx === null) {
        setArenaShakeKey((k) => k + 1);
      }
    }

    attackAnimTimerRef.current = window.setTimeout(() => {
      setAttackAnim(null);
    }, 360);
    hitReactionTimerRef.current = window.setTimeout(() => {
      setHitFlashSide(null);
    }, 380);
  }, [lastAttackEvent]);

  // Animate Boon (Zeus's Wrath) & Fate (Achilles' Heel) activations
  useEffect(() => {
    if (!lastSpellEvent) return;
    setSpellAnim(lastSpellEvent);

    if (lastSpellEvent.card.type === 'boon') {
      setArenaShakeKey((k) => k + 1);
      if (lastSpellEvent.targetZoneIdx !== null) {
        const prefix = lastSpellEvent.targetOwner === 'opponent' ? 'opp' : 'player';
        spawnPopup('SMITE!', 'direct', `${prefix}-zone-${lastSpellEvent.targetZoneIdx}`);
      }
    }
  }, [lastSpellEvent]);

  // Auto-dismiss spell cut-in animation (StrictMode-safe)
  useEffect(() => {
    if (!spellAnim) return;
    const timer = window.setTimeout(() => {
      setSpellAnim(null);
    }, 880);
    return () => window.clearTimeout(timer);
  }, [spellAnim]);

  // Spawn HP damage popups & heavy hit arena shake whenever vitality drops
  useEffect(() => {
    const oppDelta = prevOppHpRef.current - opponent.vitality;
    if (oppDelta > 0) {
      const isDirect = lastAttackEvent?.side === 'player' && lastAttackEvent.targetIdx === null;
      const target: PopupTarget =
        !isDirect && lastAttackEvent?.side === 'player' && lastAttackEvent.targetIdx !== null
          ? `opp-zone-${lastAttackEvent.targetIdx}`
          : 'opp-hud';
      spawnPopup(isDirect ? `DIRECT -${oppDelta}` : `-${oppDelta}`, isDirect ? 'direct' : 'damage', target);
      if (oppDelta >= 1000 || isDirect) setArenaShakeKey((k) => k + 1);
    }
    prevOppHpRef.current = opponent.vitality;
  }, [opponent.vitality]);

  useEffect(() => {
    const playerDelta = prevPlayerHpRef.current - player.vitality;
    if (playerDelta > 0) {
      const isDirect = lastAttackEvent?.side === 'opponent' && lastAttackEvent.targetIdx === null;
      const target: PopupTarget =
        !isDirect && lastAttackEvent?.side === 'opponent' && lastAttackEvent.targetIdx !== null
          ? `player-zone-${lastAttackEvent.targetIdx}`
          : 'player-hud';
      spawnPopup(
        isDirect ? `DIRECT -${playerDelta}` : `-${playerDelta}`,
        isDirect ? 'direct' : 'damage',
        target
      );
      if (playerDelta >= 1000 || isDirect) setArenaShakeKey((k) => k + 1);
    }
    prevPlayerHpRef.current = player.vitality;
  }, [player.vitality]);

  // Reset reward pick when new draft choices arrive
  useEffect(() => {
    setSelectedRewardId(null);
  }, [draftChoices]);

  // Play SFX for victory / defeat
  useEffect(() => {
    if (winner === 'player') sfx.victory();
    else if (winner === 'opponent') sfx.defeat();
  }, [winner]);

  useEffect(() => {
    if (log.length > prevLogLenRef.current) {
      const added = log.slice(prevLogLenRef.current);
      const meaningful = [...added]
        .reverse()
        .find((entry) => !entry.startsWith('---') && !entry.startsWith('Entered'));
      if (meaningful) {
        setLiveEvent({ text: meaningful, key: Date.now() + Math.random() });
      }

      for (const entry of added) {
        if (entry.startsWith('NEMESIS STRIKES You')) {
          sfx.nemesisStrike();
          spawnPopup('NEMESIS!', 'nemesis', 'player-hud');
          setArenaShakeKey((k) => k + 1);
        } else if (entry.startsWith('NEMESIS STRIKES Opponent')) {
          sfx.nemesisStrike();
          spawnPopup('NEMESIS!', 'nemesis', 'opp-hud');
          setArenaShakeKey((k) => k + 1);
        } else if (entry.startsWith('FATE TRIGGERED')) {
          sfx.fateTrigger();
          const fTarget: PopupTarget =
            lastAttackEvent?.side === 'player' ? 'opp-hud' : 'player-hud';
          spawnPopup('ATK → 0!', 'fate', fTarget);
        } else if (entry.startsWith('LEGACY')) {
          sfx.legacyAwaken();
          if (lastAttackEvent?.side === 'player') {
            spawnPopup('LEGACY!', 'legacy', `player-zone-${lastAttackEvent.attackerIdx}`);
          }
        } else if (entry.includes("Zeus's Wrath")) {
          sfx.boonThunder();
          setArenaShakeKey((k) => k + 1);
        } else if (entry.startsWith('Opponent summoned') || entry.startsWith('Opponent offered')) {
          sfx.summon();
        } else if (entry.startsWith('You drew') || entry.startsWith('Opponent drew')) {
          sfx.cardDraw();
        }
      }
    }
    prevLogLenRef.current = log.length;
  }, [log]);

  const selectedHandCard = player.hand.find((c) => c.instanceId === selectedHandId) ?? null;
  const isPlayerTurn = activePlayer === 'player' && !winner;

  // Non-blocking Phase & Turn transition banner (~820ms)
  useEffect(() => {
    if (winner) {
      setPhaseBanner(null);
      lastBannerSigRef.current = null;
      return;
    }

    let nextBanner: {
      sig: string;
      title: string;
      subLabel: string;
      tone: 'main' | 'battle' | 'opponent';
    } | null = null;

    if (isPlayerTurn && phase === 'MAIN') {
      nextBanner = {
        sig: `player-MAIN-${turn}`,
        title: 'MAIN PHASE',
        subLabel: `T${turn}`,
        tone: 'main',
      };
    } else if (isPlayerTurn && phase === 'BATTLE') {
      nextBanner = {
        sig: `player-BATTLE-${turn}`,
        title: 'BATTLE PHASE',
        subLabel: `T${turn}`,
        tone: 'battle',
      };
    } else if (!isPlayerTurn) {
      nextBanner = {
        sig: `opponent-${turn}`,
        title: 'OPPONENT TURN',
        subLabel: `T${turn}`,
        tone: 'opponent',
      };
    }

    if (!nextBanner || nextBanner.sig === lastBannerSigRef.current) return;
    lastBannerSigRef.current = nextBanner.sig;

    setPhaseBanner({
      title: nextBanner.title,
      subLabel: nextBanner.subLabel,
      tone: nextBanner.tone,
      key: Date.now() + Math.random(),
    });
  }, [turn, isPlayerTurn, phase, winner]);

  // Auto-dismiss phase banner after animation (StrictMode-safe)
  useEffect(() => {
    if (!phaseBanner) return;
    const timer = window.setTimeout(() => {
      setPhaseBanner(null);
    }, 820);
    return () => window.clearTimeout(timer);
  }, [phaseBanner]);

  // Auto-dismiss live event banner (StrictMode-safe)
  useEffect(() => {
    if (!liveEvent) return;
    const timer = window.setTimeout(() => {
      setLiveEvent(null);
    }, 2800);
    return () => window.clearTimeout(timer);
  }, [liveEvent]);
  const oppHasMonsters = opponent.monsterZones.some((z) => z !== null);
  const oppHasFaceUpMonsters = opponent.monsterZones.some((z) => z !== null && z.isFaceUp);
  const playerHasMonsters = player.monsterZones.some((z) => z !== null);
  const selectedBoardUnit =
    isPlayerTurn &&
    phase === 'MAIN' &&
    !selectedHandCard &&
    selectedBoardIdx !== null
      ? player.monsterZones[selectedBoardIdx]
      : null;

  const clearSelection = () => {
    setSelectedHandId(null);
    setOfferingIndices([]);
    setAttackerIdx(null);
    setSelectedBoardIdx(null);
    setIsSurgeTargeting(false);
  };

  const toggleMute = () => {
    const next = !isMuted;
    sfx.setMuted(next);
    setIsMuted(next);
  };

  const startLongPress = (card: CardData) => {
    longPressFiredRef.current = false;
    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      setInspectedCard(card);
    }, 420);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const consumeLongPressGuard = () => {
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return true;
    }
    return false;
  };

  const handleSelectHandCard = (card: CardInstance) => {
    if (consumeLongPressGuard()) return;
    if (!isPlayerTurn || phase !== 'MAIN') return;
    sfx.cardSelect();
    if (selectedHandId === card.instanceId) {
      clearSelection();
      return;
    }
    setSelectedHandId(card.instanceId);
    setOfferingIndices([]);
    setAttackerIdx(null);
    setSelectedBoardIdx(null);
    setIsSurgeTargeting(false);
  };

  const handlePlayerMonsterZoneClick = (zoneIdx: number) => {
    if (consumeLongPressGuard()) return;
    if (!isPlayerTurn) return;

    // BATTLE PHASE: Select an attacker
    if (phase === 'BATTLE') {
      const unit = player.monsterZones[zoneIdx];
      if (unit && unit.position === 'attack' && !unit.hasAttacked) {
        sfx.cardSelect();
        setAttackerIdx(attackerIdx === zoneIdx ? null : zoneIdx);
      }
      return;
    }

    // MAIN PHASE: Hubris Surge target selection
    if (phase === 'MAIN' && isSurgeTargeting) {
      if (player.monsterZones[zoneIdx]) {
        sfx.hubrisSurge();
        channelHubris(zoneIdx);
        spawnPopup('+500 ATK', 'boost', `player-zone-${zoneIdx}`);
        setIsSurgeTargeting(false);
      }
      return;
    }

    // MAIN PHASE: Summoning a Mortal, Hero, or Olympian
    if (phase === 'MAIN' && selectedHandCard) {
      const { type, offeringCost } = selectedHandCard.card;
      if (type !== 'mortal' && type !== 'hero' && type !== 'olympian') return;
      if (player.hasNormalSummoned) return;

      if (offeringCost > 0 && offeringIndices.length < offeringCost) {
        if (player.monsterZones[zoneIdx] && !offeringIndices.includes(zoneIdx)) {
          const nextOfferings = [...offeringIndices, zoneIdx];
          if (nextOfferings.length === offeringCost) {
            sfx.summon();
            summonUnit(selectedHandCard.instanceId, zoneIdx, summonPos, nextOfferings);
            clearSelection();
          } else {
            sfx.cardSelect();
            setOfferingIndices(nextOfferings);
          }
        }
        return;
      }

      if (player.monsterZones[zoneIdx] === null || offeringIndices.includes(zoneIdx)) {
        sfx.summon();
        summonUnit(selectedHandCard.instanceId, zoneIdx, summonPos, offeringIndices);
        clearSelection();
      }
      return;
    }

    // MAIN PHASE (no hand card selected): First tap selects cleanly; second tap toggles stance
    if (phase === 'MAIN' && !selectedHandCard && player.monsterZones[zoneIdx]) {
      if (selectedBoardIdx === zoneIdx) {
        sfx.stanceFlip();
        toggleUnitPosition(zoneIdx);
      } else {
        sfx.cardSelect();
        setSelectedBoardIdx(zoneIdx);
      }
    }
  };

  const handlePlayerBoonFateZoneClick = (zoneIdx: number) => {
    if (consumeLongPressGuard()) return;
    if (!isPlayerTurn || phase !== 'MAIN' || !selectedHandCard) return;
    if (selectedHandCard.card.type === 'fate' && player.boonFateZones[zoneIdx] === null) {
      sfx.summon();
      setFate(selectedHandCard.instanceId, zoneIdx);
      clearSelection();
    }
  };

  const handleOpponentMonsterZoneClick = (zoneIdx: number) => {
    if (consumeLongPressGuard()) return;
    if (!isPlayerTurn) return;

    // MAIN PHASE: Casting Zeus's Wrath on a face-up opponent monster
    if (
      phase === 'MAIN' &&
      selectedHandCard?.card.type === 'boon' &&
      opponent.monsterZones[zoneIdx]?.isFaceUp
    ) {
      playBoon(selectedHandCard.instanceId, zoneIdx);
      clearSelection();
      return;
    }

    // BATTLE PHASE: Attacking an opponent's monster (or empty zone for direct attack)
    if (phase === 'BATTLE' && attackerIdx !== null) {
      if (opponent.monsterZones[zoneIdx] !== null) {
        attack(attackerIdx, zoneIdx);
        clearSelection();
      } else if (!oppHasMonsters) {
        attack(attackerIdx, null);
        clearSelection();
      }
    }
  };

  const getPromptInfo = (): { tag: string; tagStyle: string; text: string } => {
    if (!isPlayerTurn) {
      return {
        tag: 'ENEMY',
        tagStyle: 'bg-rose-500/20 border-rose-400/50 text-rose-200',
        text:
          phase === 'DRAW'
            ? 'Opponent is drawing cards...'
            : phase === 'MAIN'
              ? 'Opponent is playing cards from hand...'
              : 'Opponent is attacking in Battle Phase!',
      };
    }

    if (phase === 'BATTLE') {
      if (attackerIdx !== null) {
        const atkUnit = player.monsterZones[attackerIdx];
        const atkName = atkUnit?.card.name ?? 'Unit';
        return {
          tag: 'ATTACK',
          tagStyle: 'bg-rose-500/20 border-rose-400/60 text-rose-200',
          text: oppHasMonsters
            ? `${atkName}: Tap a highlighted enemy unit to strike.`
            : `${atkName}: Enemy field is open — tap any enemy slot to attack directly!`,
        };
      }
      const hasAttackers = player.monsterZones.some(
        (u) => u && u.position === 'attack' && !u.hasAttacked
      );
      return {
        tag: 'BATTLE',
        tagStyle: 'bg-amber-500/20 border-amber-400/55 text-amber-200',
        text: hasAttackers
          ? 'Tap one of your glowing ATK units to attack, or press End Turn.'
          : 'No ATK units left to attack — press End Turn.',
      };
    }

    if (isSurgeTargeting) {
      return {
        tag: 'SURGE',
        tagStyle: 'bg-rose-500/25 border-rose-400/65 text-rose-200',
        text:
          player.hubris >= 4
            ? 'NEMESIS RISK (4/5)! Tap an ally unit for +500 ATK (+1 Hubris).'
            : 'Tap an ally unit to grant +500 ATK this turn (+1 Hubris).',
      };
    }

    if (selectedHandCard) {
      const { type, offeringCost, name } = selectedHandCard.card;
      if (type === 'boon') {
        return {
          tag: 'BOON',
          tagStyle: 'bg-sky-500/20 border-sky-400/60 text-sky-200',
          text: oppHasFaceUpMonsters
            ? `${name}: Tap a glowing face-up enemy unit to destroy it.`
            : `${name}: Needs a face-up enemy unit on the field.`,
        };
      }
      if (type === 'fate') {
        return {
          tag: 'FATE',
          tagStyle: 'bg-purple-500/20 border-purple-400/60 text-purple-200',
          text: `${name}: Tap a glowing purple Boon/Fate slot to set face-down.`,
        };
      }
      if (player.hasNormalSummoned) {
        return {
          tag: 'MAIN',
          tagStyle: 'bg-slate-800 border-slate-600 text-slate-300',
          text: '1 Normal Summon already used this turn — play Boons/Fates or enter Battle.',
        };
      }
      if (offeringCost > 0) {
        const remaining = offeringCost - offeringIndices.length;
        return {
          tag: 'OFFER',
          tagStyle: 'bg-amber-500/20 border-amber-400/65 text-amber-200',
          text: `${name} costs ★${offeringCost}: Tap ${remaining} ally unit${remaining > 1 ? 's' : ''} on board to tribute.`,
        };
      }
      return {
        tag: 'SUMMON',
        tagStyle: 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200',
        text: `${name}: Tap an empty Unit slot (toggle ATK/Set below).`,
      };
    }

    if (selectedBoardUnit) {
      return {
        tag: 'UNIT',
        tagStyle: 'bg-amber-500/20 border-amber-400/55 text-amber-200',
        text: `${selectedBoardUnit.card.name}: Use To DEF/ATK to swap stance, or Hubris Surge for +500 ATK.`,
      };
    }

    return {
      tag: turn === 1 ? 'TURN 1' : 'MAIN',
      tagStyle: 'bg-amber-500/15 border-amber-400/45 text-amber-200',
      text:
        turn === 1
          ? 'Tap a card in hand to Summon/Set, or tap a unit on board (no Battle on Turn 1).'
          : 'Tap a hand card to play, tap your unit for Stance/Surge, or press Battle.',
    };
  };

  const promptInfo = getPromptInfo();

  const isUnitType = (type: CardData['type']) =>
    type === 'mortal' || type === 'hero' || type === 'olympian';

  const selectedUnitNeedsOfferings =
    phase === 'MAIN' &&
    selectedHandCard !== null &&
    isUnitType(selectedHandCard.card.type) &&
    !player.hasNormalSummoned &&
    selectedHandCard.card.offeringCost > 0 &&
    offeringIndices.length < selectedHandCard.card.offeringCost;

  const selectedUnitReadyToPlace =
    phase === 'MAIN' &&
    selectedHandCard !== null &&
    isUnitType(selectedHandCard.card.type) &&
    !player.hasNormalSummoned &&
    !selectedUnitNeedsOfferings;

  const oppReaction: CombatantReaction =
    winner === 'opponent'
      ? 'victory'
      : winner === 'player'
        ? 'defeat'
        : hitFlashSide === 'opponent'
          ? 'hit'
          : attackAnim?.side === 'opponent'
            ? 'attacking'
            : 'idle';

  const playerReaction: CombatantReaction =
    winner === 'player'
      ? 'victory'
      : winner === 'opponent'
        ? 'defeat'
        : hitFlashSide === 'player'
          ? 'hit'
          : attackAnim?.side === 'player'
            ? 'attacking'
            : 'idle';

  const oppSpriteSrc =
    bossId === 'nemean-lion' ? './sprites/nemean-lion.png' : './sprites/raider.png';

  return (
    <motion.div
      animate={arenaShakeKey > 0 ? { x: [0, -4, 4, -2.5, 2.5, 0] } : { x: 0 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
      className="relative flex flex-col w-full max-w-[430px] h-full max-h-[932px] bg-[#0B1120] border-x border-amber-500/30 shadow-[0_0_50px_rgba(0,0,0,0.9)] overflow-hidden text-slate-100 select-none"
    >
      {/* MIDNIGHT-NAVY & OBSIDIAN TEMPLE ARENA BACKDROP */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 0%, rgba(244, 63, 94, 0.11), transparent 46%), radial-gradient(ellipse at 50% 100%, rgba(245, 158, 11, 0.16), transparent 48%), radial-gradient(circle at 50% 50%, rgba(245, 158, 11, 0.08) 0%, rgba(15, 23, 42, 0.5) 45%, rgba(5, 8, 16, 0.96) 85%)',
        }}
      />

      {/* Carved marble sanctuary grid lines */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(251, 191, 36, 0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(251, 191, 36, 0.09) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
        }}
      />

      {/* Fine gold & slate temple border trim + sanctuary astrolabe rings */}
      <div
        aria-hidden="true"
        className="absolute inset-1.5 rounded-xl border border-amber-400/15 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 rounded-full border border-amber-400/15 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 rounded-full border border-slate-400/10 pointer-events-none"
      />

      {/* OPPONENT HUD */}
      <header className="relative z-20 bg-[#070b14]/92 backdrop-blur-md border-b border-amber-500/25">
        <GreekMeanderHairline className="opacity-70" />
        <FloatingPopups popups={popups} target="opp-hud" />
        <div className="px-3 py-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <CombatantMedallion
              role="opponent"
              spriteSrc={oppSpriteSrc}
              reaction={oppReaction}
              isActiveTurn={!isPlayerTurn && !winner}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1 flex-wrap">
                <p className="text-[10px] uppercase tracking-widest text-rose-300 font-extrabold truncate">
                  {bossId === 'nemean-lion' ? 'The Nemean Lion' : 'Opponent'}
                </p>
                <span
                  title="Deck remaining"
                  className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded-full bg-slate-900/90 border border-slate-700/80 text-slate-300 font-semibold tabular-nums"
                >
                  <Layers className="w-2.5 h-2.5 text-amber-400/80" />
                  {opponent.deck.length}
                </span>
                <button
                  type="button"
                  title="Inspect Opponent Underworld"
                  onClick={() =>
                    setInspectedPile({
                      title: 'Opponent Underworld',
                      cards: opponent.underworld,
                      variant: 'underworld',
                    })
                  }
                  className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded-full bg-slate-900/90 border border-slate-700/80 hover:border-purple-400/60 text-slate-300 font-semibold tabular-nums transition"
                >
                  <Skull className="w-2.5 h-2.5 text-purple-300" />
                  {opponent.underworld.length}
                </button>
                {opponent.tartarus.length > 0 && (
                  <button
                    type="button"
                    title="Inspect Opponent Tartarus (Banished)"
                    onClick={() =>
                      setInspectedPile({
                        title: 'Opponent Tartarus',
                        cards: opponent.tartarus,
                        variant: 'tartarus',
                      })
                    }
                    className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded-full bg-rose-950/80 border border-rose-500/50 text-rose-200 font-semibold tabular-nums"
                  >
                    <Ban className="w-2.5 h-2.5 text-rose-400" />
                    {opponent.tartarus.length}
                  </button>
                )}
                {bossId === 'nemean-lion' && (
                  <span
                    title="Nemean Hide: Unboosted Mortals cannot destroy enemy units in battle. Use Heroes, Hubris Surge, or Boons!"
                    className="text-[8px] px-1.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/55 text-amber-200 font-extrabold uppercase tracking-wider"
                  >
                    Nemean Hide
                  </span>
                )}
              </div>
              <div className="mt-1">
                <VitalityGauge value={opponent.vitality} variant="opponent" />
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1 shrink-0">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={isMuted ? 'Unmute sound effects' : 'Mute sound effects'}
                onClick={toggleMute}
                className="w-5 h-5 rounded-full bg-slate-900/90 border border-slate-700/80 hover:border-amber-400/50 text-slate-300 flex items-center justify-center transition"
              >
                {isMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
              </button>
              <span
                className={`text-[9px] px-2 py-0.5 rounded-full border font-bold tracking-wide uppercase ${
                  isPlayerTurn
                    ? 'bg-amber-500/15 border-amber-400/45 text-amber-200'
                    : 'bg-rose-500/20 border-rose-400/50 text-rose-200 animate-pulse'
                }`}
              >
                T{turn} · {phase}
              </span>
            </div>
            <HubrisMeter value={opponent.hubris} align="right" />
          </div>
        </div>
      </header>

      {/* DUEL BOARD */}
      <section className="relative z-10 flex-1 flex flex-col justify-between px-3 py-2 gap-1.5 overflow-hidden">
        {/* Opponent Boon/Fate Zones */}
        <div className="grid grid-cols-3 gap-2">
          {opponent.boonFateZones.map((card, i) => (
            <div
              key={`opp-bf-${i}`}
              className="relative h-12 rounded-lg border border-slate-600/55 bg-gradient-to-b from-[#111827]/85 via-[#0b1120]/95 to-[#060911] shadow-[inset_0_2px_10px_rgba(0,0,0,0.85)] flex items-center justify-center overflow-hidden"
            >
              <div
                aria-hidden="true"
                className="absolute inset-[3px] rounded-[5px] border border-slate-400/10 pointer-events-none"
              />
              {!card && (
                <span className="inline-flex items-center gap-1 text-[8px] uppercase tracking-widest text-slate-500/75 font-semibold pointer-events-none">
                  <Sparkles className="w-2.5 h-2.5 opacity-50" /> Boon / Fate
                </span>
              )}
              <AnimatePresence mode="popLayout">
                {card && (
                  <motion.div
                    key={card.instanceId}
                    initial={{ scale: 0.72, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.75, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 24 }}
                    className="absolute inset-0"
                  >
                    <GreekCardBack compact />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>

        {/* Opponent Monster Zones */}
        <div className="grid grid-cols-3 gap-2">
          {opponent.monsterZones.map((unit, i) => {
            const isBoonTarget =
              isPlayerTurn &&
              phase === 'MAIN' &&
              selectedHandCard?.card.type === 'boon' &&
              unit !== null &&
              unit.isFaceUp;
            const isAttackTarget =
              isPlayerTurn &&
              phase === 'BATTLE' &&
              attackerIdx !== null &&
              (unit !== null || !oppHasMonsters);
            const isOpponentLunging =
              attackAnim?.side === 'opponent' && attackAnim.attackerIdx === i;
            const isHitTarget =
              attackAnim?.side === 'player' &&
              (attackAnim.targetIdx === i || (attackAnim.targetIdx === null && i === 1));
            const isOppSpellTarget =
              spellAnim?.targetOwner === 'opponent' && spellAnim.targetZoneIdx === i;

            return (
              <div
                key={`opp-m-${i}`}
                role="button"
                tabIndex={0}
                onClick={() => handleOpponentMonsterZoneClick(i)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handleOpponentMonsterZoneClick(i);
                }}
                onPointerDown={() => unit && unit.isFaceUp && startLongPress(unit.card)}
                onPointerUp={cancelLongPress}
                onPointerLeave={cancelLongPress}
                onPointerCancel={cancelLongPress}
                className={`relative h-[104px] rounded-lg border transition-all cursor-pointer ${
                  isOpponentLunging ? 'z-30' : 'z-10'
                } ${
                  isBoonTarget
                    ? 'border-sky-300 ring-2 ring-sky-400 shadow-[0_0_20px_rgba(56,189,248,0.55)]'
                    : isAttackTarget
                      ? 'border-rose-400 ring-2 ring-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.6)]'
                      : 'border-slate-600/55'
                } bg-gradient-to-b from-[#111827]/85 via-[#0b1120]/95 to-[#060911] shadow-[inset_0_2px_12px_rgba(0,0,0,0.88)] flex items-center justify-center`}
              >
                {/* Carved stone inner bevel */}
                <div
                  aria-hidden="true"
                  className="absolute inset-[3px] rounded-[5px] border border-slate-400/10 pointer-events-none"
                />

                {/* Empty recessed marble label */}
                {!unit && (
                  <span className="text-[9px] uppercase tracking-widest font-bold text-slate-500/75 pointer-events-none">
                    {isAttackTarget ? (
                      <span className="inline-flex items-center gap-0.5 text-rose-300 animate-pulse">
                        <Crosshair className="w-3 h-3" /> Direct
                      </span>
                    ) : (
                      <span className="inline-flex flex-col items-center gap-1 opacity-60">
                        <Sword className="w-3.5 h-3.5 text-slate-500" />
                        Unit
                      </span>
                    )}
                  </span>
                )}

                {/* Animated Monster Card */}
                <AnimatePresence mode="popLayout">
                  {unit && (
                    <motion.div
                      key={unit.instanceId}
                      initial={{ scale: 0.55, opacity: 0, y: -14 }}
                      animate={
                        isOpponentLunging
                          ? { scale: [1, 1.14, 0.98, 1], y: [0, 32, -4, 0], opacity: 1 }
                          : isHitTarget
                            ? { x: [0, -5, 5, -3, 3, 0], scale: [1, 0.95, 1], opacity: 1 }
                            : { scale: 1, opacity: 1, y: 0, x: 0 }
                      }
                      exit={{ scale: 0.68, opacity: 0, y: -8 }}
                      transition={
                        isOpponentLunging || isHitTarget
                          ? { duration: 0.32, ease: 'easeOut' }
                          : { type: 'spring', stiffness: 390, damping: 24 }
                      }
                      className="absolute inset-0"
                    >
                      <CardFrame
                        card={unit.card}
                        compact
                        faceDown={!unit.isFaceUp}
                        position={unit.position}
                        atkModifier={unit.tempAtkModifier ?? 0}
                        onInspect={unit.isFaceUp ? () => setInspectedCard(unit.card) : undefined}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <FloatingPopups popups={popups} target={`opp-zone-${i}`} />

                {/* Target Action Pill */}
                {isBoonTarget && (
                  <span className="absolute top-1 left-1/2 -translate-x-1/2 z-20 px-1.5 py-0.5 rounded-full bg-sky-500/95 text-slate-950 text-[8px] font-black uppercase tracking-wider shadow pointer-events-none flex items-center gap-0.5">
                    <Zap className="w-2.5 h-2.5" /> Strike
                  </span>
                )}
                {isAttackTarget && unit && (
                  <span className="absolute top-1 left-1/2 -translate-x-1/2 z-20 px-1.5 py-0.5 rounded-full bg-rose-500/95 text-white text-[8px] font-black uppercase tracking-wider shadow pointer-events-none flex items-center gap-0.5">
                    <Sword className="w-2.5 h-2.5" /> Attack
                  </span>
                )}

                {/* Impact flash overlay on attack */}
                {isHitTarget && (
                  <motion.div
                    key={`hit-${attackAnim?.key}`}
                    initial={{ opacity: 0.92, scale: 0.85 }}
                    animate={{ opacity: 0, scale: 1.12 }}
                    transition={{ duration: 0.32 }}
                    className="absolute inset-0 rounded-lg bg-gradient-to-tr from-rose-500/85 via-amber-300/80 to-white/85 pointer-events-none z-20"
                  />
                )}

                {isOppSpellTarget && spellAnim && <ZoneSpellStrike event={spellAnim} />}
              </div>
            );
          })}
        </div>

        {/* LIVE EVENT CALLOUT + CENTER SANCTUARY ACTION PROMPT */}
        <div className="relative flex flex-col gap-1">
          <AnimatePresence mode="wait">
            {liveEvent && (
              <motion.div
                key={liveEvent.key}
                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className={`px-2.5 py-1 rounded-lg border text-[10px] leading-snug font-semibold backdrop-blur-md shadow ${
                  liveEvent.text.startsWith('NEMESIS')
                    ? 'bg-rose-950/90 border-rose-400/70 text-rose-100'
                    : liveEvent.text.startsWith('NEMEAN HIDE')
                      ? 'bg-amber-950/90 border-amber-400/70 text-amber-100'
                      : liveEvent.text.startsWith('FATE TRIGGERED')
                        ? 'bg-purple-950/90 border-purple-400/70 text-purple-100'
                        : liveEvent.text.startsWith('LEGACY')
                          ? 'bg-sky-950/90 border-sky-400/70 text-sky-100'
                          : 'bg-[#0b1326]/95 border-amber-500/35 text-amber-100'
                }`}
              >
                {liveEvent.text}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="py-1.5 px-2.5 rounded-xl bg-[#070b14]/92 backdrop-blur-md border border-amber-400/30 shadow-[0_0_18px_rgba(245,158,11,0.12)] flex items-center justify-between gap-2">
            <div className="flex items-start gap-1.5 min-w-0">
              <span
                className={`shrink-0 mt-0.5 text-[8px] px-1.5 py-0.5 rounded border font-black uppercase tracking-wider ${promptInfo.tagStyle}`}
              >
                {promptInfo.tag}
              </span>
              <p className="text-[10.5px] leading-[1.3] text-amber-50/95 font-medium line-clamp-2">
                {promptInfo.text}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                aria-label="Duel rules guide"
                title="How to Duel"
                onClick={() => setShowGuide(true)}
                className="w-6 h-6 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-amber-400/25 text-amber-200/85 flex items-center justify-center transition"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                aria-label="Open battle log"
                title="Battle Log"
                onClick={() => setShowLog(true)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-amber-400/25 text-amber-200/90 text-[10px] font-bold transition"
              >
                <ScrollText className="w-3 h-3" />
                Log
              </button>

              {isPlayerTurn && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.phaseChange();
                    clearSelection();
                    nextPhase();
                  }}
                  className="flex items-center gap-0.5 px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 text-[11px] font-extrabold shadow-[0_0_12px_rgba(245,158,11,0.3)] transition"
                >
                  {phase === 'MAIN' ? (turn === 1 ? 'End Turn' : 'Battle') : 'End Turn'}
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Player Monster Zones */}
        <div className="grid grid-cols-3 gap-2">
          {player.monsterZones.map((unit, i) => {
            const isSelectedAttacker = phase === 'BATTLE' && attackerIdx === i;
            const isOffered = offeringIndices.includes(i);
            const isOfferCandidate = selectedUnitNeedsOfferings && unit !== null && !isOffered;
            const isSurgeCandidate =
              isPlayerTurn && phase === 'MAIN' && isSurgeTargeting && unit !== null;
            const isSelectedBoardUnit =
              isPlayerTurn &&
              phase === 'MAIN' &&
              !selectedHandCard &&
              selectedBoardIdx === i &&
              unit !== null;
            const canAttack =
              isPlayerTurn &&
              phase === 'BATTLE' &&
              Boolean(unit && unit.position === 'attack' && !unit.hasAttacked);
            const isValidSummonZone =
              selectedUnitReadyToPlace && (unit === null || isOffered);
            const isLunging =
              attackAnim?.side === 'player' && attackAnim.attackerIdx === i;
            const isPlayerHitTarget =
              attackAnim?.side === 'opponent' &&
              (attackAnim.targetIdx === i || (attackAnim.targetIdx === null && i === 1));
            const isPlayerSpellTarget =
              spellAnim?.targetOwner === 'player' && spellAnim.targetZoneIdx === i;

            return (
              <div
                key={`p-m-${i}`}
                role="button"
                tabIndex={0}
                title={
                  isSelectedBoardUnit
                    ? 'Tap again to switch stance'
                    : isSurgeCandidate
                      ? 'Tap to channel +1 Hubris for +500 ATK'
                      : unit && isPlayerTurn && phase === 'MAIN'
                        ? 'Tap to select unit'
                        : undefined
                }
                onClick={() => handlePlayerMonsterZoneClick(i)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handlePlayerMonsterZoneClick(i);
                }}
                onPointerDown={() => unit && startLongPress(unit.card)}
                onPointerUp={cancelLongPress}
                onPointerLeave={cancelLongPress}
                onPointerCancel={cancelLongPress}
                className={`relative h-[104px] rounded-lg border transition-all cursor-pointer ${
                  isLunging ? 'z-30' : 'z-10'
                } ${
                  isSelectedAttacker || isSelectedBoardUnit
                    ? 'border-amber-300 ring-2 ring-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.7)]'
                    : isSurgeCandidate
                      ? 'border-rose-400 ring-2 ring-amber-400 shadow-[0_0_18px_rgba(244,63,94,0.6)]'
                      : isOffered
                        ? 'border-rose-400 ring-2 ring-rose-500 shadow-[0_0_16px_rgba(244,63,94,0.55)]'
                        : isOfferCandidate
                          ? 'border-amber-400 ring-2 ring-amber-400/90 shadow-[0_0_16px_rgba(245,158,11,0.5)]'
                          : isValidSummonZone
                            ? 'border-emerald-400 ring-2 ring-emerald-400/85 bg-emerald-950/20 shadow-[0_0_16px_rgba(52,211,153,0.45)]'
                            : 'border-slate-600/55'
                } bg-gradient-to-b from-[#111827]/85 via-[#0b1120]/95 to-[#060911] shadow-[inset_0_2px_12px_rgba(0,0,0,0.88)] flex items-center justify-center`}
              >
                {/* Carved stone inner bevel */}
                <div
                  aria-hidden="true"
                  className="absolute inset-[3px] rounded-[5px] border border-slate-400/10 pointer-events-none"
                />

                {/* Empty recessed marble label */}
                {!unit && (
                  <span className="text-[9px] uppercase tracking-widest font-bold text-slate-500/75 pointer-events-none">
                    {isValidSummonZone ? (
                      <span className="text-emerald-300 animate-pulse">
                        {summonPos === 'facedown' ? 'Set' : 'Summon'}
                      </span>
                    ) : (
                      <span className="inline-flex flex-col items-center gap-1 opacity-60">
                        <Sword className="w-3.5 h-3.5 text-slate-500" />
                        Unit
                      </span>
                    )}
                  </span>
                )}

                {/* Animated Monster Card */}
                <AnimatePresence mode="popLayout">
                  {unit && (
                    <motion.div
                      key={unit.instanceId}
                      initial={{ scale: 0.52, opacity: 0, y: 18 }}
                      whileHover={
                        isPlayerTurn && (phase === 'MAIN' || canAttack)
                          ? { y: -3, scale: 1.02 }
                          : undefined
                      }
                      animate={
                        isLunging
                          ? { scale: [1, 1.14, 0.98, 1], y: [0, -32, 4, 0], opacity: 1 }
                          : isPlayerHitTarget
                            ? { x: [0, -5, 5, -3, 3, 0], scale: [1, 0.95, 1], opacity: 1 }
                            : canAttack
                              ? { scale: 1, opacity: 1, y: [0, -2.5, 0], x: 0 }
                              : { scale: 1, opacity: 1, y: 0, x: 0 }
                      }
                      exit={{ scale: 0.68, opacity: 0, y: 10 }}
                      transition={
                        isLunging || isPlayerHitTarget
                          ? { duration: 0.32, ease: 'easeOut' }
                          : canAttack
                            ? {
                                y: { duration: 2.1, repeat: Infinity, ease: 'easeInOut' },
                                scale: { type: 'spring', stiffness: 400, damping: 24 },
                              }
                            : { type: 'spring', stiffness: 400, damping: 24 }
                      }
                      className="absolute inset-0"
                    >
                      <CardFrame
                        card={unit.card}
                        compact
                        faceDown={!unit.isFaceUp}
                        position={unit.position}
                        canAttack={canAttack}
                        isSelected={isSelectedAttacker || isSelectedBoardUnit}
                        atkModifier={unit.tempAtkModifier ?? 0}
                        onInspect={() => setInspectedCard(unit.card)}
                      />

                      {isLunging && (
                        <motion.div
                          key={`atk-flash-${attackAnim?.key}`}
                          initial={{ opacity: 0.8 }}
                          animate={{ opacity: 0 }}
                          transition={{ duration: 0.28 }}
                          className="absolute inset-0 rounded-lg bg-amber-300/60 pointer-events-none z-20"
                        />
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                <FloatingPopups popups={popups} target={`player-zone-${i}`} />

                {/* Enemy attack impact flash */}
                {isPlayerHitTarget && (
                  <motion.div
                    key={`p-hit-${attackAnim?.key}`}
                    initial={{ opacity: 0.9, scale: 0.85 }}
                    animate={{ opacity: 0, scale: 1.12 }}
                    transition={{ duration: 0.32 }}
                    className="absolute inset-0 rounded-lg bg-gradient-to-tr from-rose-500/80 via-amber-300/75 to-white/80 pointer-events-none z-20"
                  />
                )}

                {isPlayerSpellTarget && spellAnim && <ZoneSpellStrike event={spellAnim} />}

                {/* Surge / Offering / Offered state badge */}
                {isSurgeCandidate && (
                  <span className="absolute top-1 left-1/2 -translate-x-1/2 z-20 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-rose-500 text-slate-950 text-[8px] font-black uppercase tracking-wider shadow pointer-events-none flex items-center gap-0.5 whitespace-nowrap">
                    <Flame className="w-2.5 h-2.5" /> +500
                  </span>
                )}
                {isOfferCandidate && (
                  <span className="absolute top-1 left-1/2 -translate-x-1/2 z-20 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[8px] font-black uppercase tracking-wider shadow pointer-events-none">
                    Offer
                  </span>
                )}
                {isOffered && (
                  <span className="absolute top-1 left-1/2 -translate-x-1/2 z-20 px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[8px] font-black uppercase tracking-wider shadow pointer-events-none">
                    Offered
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Player Boon/Fate Zones */}
        <div className="grid grid-cols-3 gap-2">
          {player.boonFateZones.map((card, i) => {
            const canSet =
              isPlayerTurn &&
              phase === 'MAIN' &&
              selectedHandCard?.card.type === 'fate' &&
              card === null;
            return (
              <div
                key={`p-bf-${i}`}
                role="button"
                tabIndex={0}
                onClick={() => handlePlayerBoonFateZoneClick(i)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handlePlayerBoonFateZoneClick(i);
                }}
                onPointerDown={() => card && startLongPress(card.card)}
                onPointerUp={cancelLongPress}
                onPointerLeave={cancelLongPress}
                onPointerCancel={cancelLongPress}
                className={`relative h-12 rounded-lg border transition-all cursor-pointer overflow-hidden ${
                  canSet
                    ? 'border-purple-400 ring-2 ring-purple-400/75 bg-purple-950/35 shadow-[0_0_16px_rgba(168,85,247,0.4)]'
                    : 'border-slate-600/55 bg-gradient-to-b from-[#111827]/85 via-[#0b1120]/95 to-[#060911] shadow-[inset_0_2px_10px_rgba(0,0,0,0.85)]'
                } flex items-center justify-center`}
              >
                <div
                  aria-hidden="true"
                  className="absolute inset-[3px] rounded-[5px] border border-slate-400/10 pointer-events-none"
                />
                {!card && (
                  <span className="inline-flex items-center gap-1 text-[8px] uppercase tracking-widest font-semibold text-slate-500/75 pointer-events-none">
                    {canSet ? (
                      <span className="text-purple-200 animate-pulse font-bold">Set Fate</span>
                    ) : (
                      <>
                        <Sparkles className="w-2.5 h-2.5 opacity-50" /> Boon / Fate
                      </>
                    )}
                  </span>
                )}
                <AnimatePresence mode="popLayout">
                  {card && (
                    <motion.div
                      key={card.instanceId}
                      initial={{ scale: 0.72, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.75, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 380, damping: 24 }}
                      className="absolute inset-0"
                    >
                      <GreekCardBack
                        compact
                        label="Fate"
                        onInspect={() => setInspectedCard(card.card)}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* SELECTED UNIT ACTION BAR (STANCE TOGGLE + HUBRIS SURGE) */}
      <AnimatePresence>
        {selectedBoardUnit && selectedBoardIdx !== null && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 px-2.5 py-1.5 bg-[#090e1b]/95 border-t border-amber-500/30 flex items-center justify-between gap-1.5"
          >
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[10px] font-bold text-amber-200 truncate max-w-[82px]">
                {selectedBoardUnit.card.name}
              </span>
              <button
                type="button"
                disabled={selectedBoardUnit.hasAttacked}
                onClick={() => {
                  sfx.stanceFlip();
                  toggleUnitPosition(selectedBoardIdx);
                }}
                className="inline-flex items-center gap-1 text-[9px] px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-sky-400/50 text-sky-200 font-bold transition disabled:opacity-45"
              >
                <RefreshCw className="w-2.5 h-2.5" />
                {!selectedBoardUnit.isFaceUp
                  ? 'Flip'
                  : selectedBoardUnit.position === 'attack'
                    ? 'To DEF'
                    : 'To ATK'}
              </button>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  sfx.hubrisSurge();
                  channelHubris(selectedBoardIdx);
                  spawnPopup('+500 ATK', 'boost', `player-zone-${selectedBoardIdx}`);
                }}
                className={`inline-flex items-center gap-1 text-[9px] px-2 py-1 rounded-lg border font-extrabold transition shadow ${
                  player.hubris >= 4
                    ? 'bg-rose-950/90 border-rose-400 text-rose-100 shadow-[0_0_14px_rgba(244,63,94,0.65)] animate-pulse hover:bg-rose-900'
                    : 'bg-gradient-to-r from-amber-950/95 to-rose-950/90 border-amber-400/65 text-amber-200 hover:border-amber-300'
                }`}
              >
                <Flame
                  className={`w-2.5 h-2.5 ${player.hubris >= 4 ? 'text-rose-300' : 'text-amber-400'}`}
                />
                Hubris Surge (+500 ATK / +1 Hubris)
                {player.hubris >= 4 && (
                  <span className="text-[8px] uppercase text-rose-300 font-black">4/5!</span>
                )}
              </button>
              <button
                type="button"
                aria-label="Deselect unit"
                onClick={() => setSelectedBoardIdx(null)}
                className="w-5 h-5 rounded-full bg-slate-900 border border-slate-700 text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PLAYER HUD + POSITION TOGGLE / PILE COUNTERS */}
      <div className="relative z-20 px-3 py-1.5 bg-[#070b14]/92 backdrop-blur-md border-t border-amber-500/25 flex items-center justify-between gap-1.5">
        <FloatingPopups popups={popups} target="player-hud" />
        <div className="flex items-center gap-2">
          <CombatantMedallion
            role="player"
            reaction={playerReaction}
            isActiveTurn={isPlayerTurn}
          />
          <VitalityGauge value={player.vitality} variant="player" />
        </div>

        {selectedHandCard && isUnitType(selectedHandCard.card.type) ? (
          <button
            type="button"
            onClick={() => setSummonPos(summonPos === 'attack' ? 'facedown' : 'attack')}
            className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-slate-900 border border-amber-400/45 text-slate-200 hover:border-amber-300 transition shadow"
          >
            {summonPos === 'attack' ? (
              <Sword className="w-2.5 h-2.5 text-amber-300" />
            ) : (
              <EyeOff className="w-2.5 h-2.5 text-amber-300" />
            )}
            <strong className="text-amber-300 uppercase">
              {summonPos === 'attack' ? 'ATK' : 'Set'}
            </strong>
          </button>
        ) : (
          isPlayerTurn &&
          phase === 'MAIN' &&
          !selectedHandCard &&
          !selectedBoardUnit && (
            <div className="flex items-center gap-1">
              <span
                className={`text-[8px] px-1.5 py-0.5 rounded-full border font-bold uppercase tracking-wider ${
                  player.hasNormalSummoned
                    ? 'bg-slate-900 border-slate-700 text-slate-400'
                    : 'bg-emerald-950/70 border-emerald-500/45 text-emerald-300'
                }`}
              >
                {player.hasNormalSummoned ? 'Summoned' : '1 Summon'}
              </span>
              {playerHasMonsters && (
                <button
                  type="button"
                  onClick={() => setIsSurgeTargeting((prev) => !prev)}
                  title="Spend +1 Hubris to give an ally unit +500 ATK this turn"
                  className={`inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded-full border font-extrabold uppercase tracking-wide transition shadow ${
                    isSurgeTargeting
                      ? 'bg-rose-500 border-rose-300 text-white shadow-[0_0_12px_rgba(244,63,94,0.7)] animate-pulse'
                      : player.hubris >= 4
                        ? 'bg-rose-950/90 border-rose-400 text-rose-100 shadow-[0_0_12px_rgba(244,63,94,0.55)] animate-pulse'
                        : 'bg-gradient-to-r from-amber-950/90 to-rose-950/90 border-amber-400/55 text-amber-200 hover:border-amber-300'
                  }`}
                >
                  <Flame
                    className={`w-2.5 h-2.5 ${player.hubris >= 4 ? 'text-rose-300' : 'text-amber-400'}`}
                  />
                  {isSurgeTargeting ? 'Cancel' : 'Surge'}
                </button>
              )}
            </div>
          )
        )}

        <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
          <HubrisMeter value={player.hubris} />
          <span
            title="Your Deck"
            className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded-full bg-slate-900/90 border border-slate-700/80 text-slate-300 font-semibold tabular-nums"
          >
            <Layers className="w-2.5 h-2.5 text-amber-400/80" />
            {player.deck.length}
          </span>
          <button
            type="button"
            title="Inspect Your Underworld"
            onClick={() =>
              setInspectedPile({
                title: 'Your Underworld',
                cards: player.underworld,
                variant: 'underworld',
              })
            }
            className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded-full bg-slate-900/90 border border-slate-700/80 hover:border-purple-400/60 text-slate-300 font-semibold tabular-nums transition"
          >
            <Skull className="w-2.5 h-2.5 text-purple-300" />
            {player.underworld.length}
          </button>
          {player.tartarus.length > 0 && (
            <button
              type="button"
              title="Inspect Your Tartarus (Banished)"
              onClick={() =>
                setInspectedPile({
                  title: 'Your Tartarus',
                  cards: player.tartarus,
                  variant: 'tartarus',
                })
              }
              className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded-full bg-rose-950/80 border border-rose-500/50 text-rose-200 font-semibold tabular-nums"
            >
              <Ban className="w-2.5 h-2.5 text-rose-400" />
              {player.tartarus.length}
            </button>
          )}
        </div>
      </div>

      {/* PLAYER HAND */}
      <footer className="relative z-10 px-2.5 pt-3 pb-2 bg-[#060911]/95 border-t border-amber-500/20 flex gap-2 overflow-x-auto">
        <AnimatePresence mode="popLayout">
          {player.hand.map((item) => {
            const isSelected = selectedHandId === item.instanceId;
            return (
              <motion.div
                key={item.instanceId}
                layout
                role="button"
                tabIndex={0}
                initial={{ opacity: 0, y: 22, scale: 0.85 }}
                whileHover={{ y: isSelected ? -10 : -6, scale: isSelected ? 1.05 : 1.03 }}
                whileTap={{ scale: 0.96 }}
                animate={{
                  opacity: 1,
                  y: isSelected ? -10 : 0,
                  scale: isSelected ? 1.05 : 1,
                }}
                exit={{ opacity: 0, y: -16, scale: 0.82 }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                onClick={() => handleSelectHandCard(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handleSelectHandCard(item);
                }}
                onPointerDown={() => startLongPress(item.card)}
                onPointerUp={cancelLongPress}
                onPointerLeave={cancelLongPress}
                onPointerCancel={cancelLongPress}
                className="shrink-0 w-24 h-32 cursor-pointer"
              >
                <CardFrame
                  card={item.card}
                  isSelected={isSelected}
                  onInspect={() => setInspectedCard(item.card)}
                />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </footer>

      {/* BOON / FATE ACTIVATION CUT-IN BANNER */}
      <div className="absolute inset-x-0 top-[24%] z-30 flex items-center justify-center pointer-events-none px-5">
        <AnimatePresence mode="wait">
          {spellAnim && (
            <motion.div
              key={spellAnim.key}
              initial={{ opacity: 0, scale: 0.78, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.88, y: -12 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
              className={`flex items-center gap-3 px-3.5 py-2 rounded-2xl border-2 bg-[#0B1120]/95 backdrop-blur-md shadow-2xl ${
                spellAnim.card.type === 'boon'
                  ? 'border-sky-300/85 shadow-[0_0_32px_rgba(56,189,248,0.5),0_0_16px_rgba(245,158,11,0.3)]'
                  : 'border-purple-400/85 shadow-[0_0_32px_rgba(168,85,247,0.5)]'
              }`}
            >
              <div className="w-12 h-16 shrink-0">
                <CardFrame card={spellAnim.card} compact />
              </div>
              <div className="text-left">
                <p
                  className={`text-[9px] font-black uppercase tracking-[0.22em] flex items-center gap-1 ${
                    spellAnim.card.type === 'boon' ? 'text-sky-300' : 'text-purple-300'
                  }`}
                >
                  {spellAnim.card.type === 'boon' ? (
                    <>
                      <Zap className="w-3 h-3 text-amber-300" />
                      {spellAnim.side === 'player' ? 'Your Boon' : 'Enemy Boon'}
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3 text-purple-300" />
                      Fate Triggered
                    </>
                  )}
                </p>
                <p className="text-sm font-black text-slate-50 leading-tight mt-0.5">
                  {spellAnim.card.name}
                </p>
                <p className="text-[10px] text-slate-300 leading-tight mt-0.5 max-w-[180px] line-clamp-2">
                  {spellAnim.card.effectText}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* NON-BLOCKING PHASE & TURN TRANSITION BANNER */}
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 z-30 flex items-center justify-center pointer-events-none px-6">
        <AnimatePresence mode="wait">
          {phaseBanner && (
            <motion.div
              key={phaseBanner.key}
              initial={{ opacity: 0, scaleX: 0.72, scaleY: 0.9, x: -24 }}
              animate={{ opacity: 1, scaleX: 1, scaleY: 1, x: 0 }}
              exit={{ opacity: 0, scaleX: 0.88, x: 28 }}
              transition={{ type: 'spring', stiffness: 460, damping: 30 }}
              className={`relative w-full max-w-[300px] py-2.5 px-5 rounded-xl border-2 bg-[#0B1120]/95 backdrop-blur-md text-center overflow-hidden ${
                phaseBanner.tone === 'opponent'
                  ? 'border-rose-400/80 shadow-[0_0_30px_rgba(244,63,94,0.45)]'
                  : phaseBanner.tone === 'battle'
                    ? 'border-amber-300/90 shadow-[0_0_32px_rgba(245,158,11,0.5),0_0_16px_rgba(244,63,94,0.28)]'
                    : 'border-amber-400/80 shadow-[0_0_28px_rgba(245,158,11,0.4)]'
              }`}
            >
              {/* Inner hairline trim & corner Greek diamonds */}
              <div
                aria-hidden="true"
                className={`absolute inset-[3px] rounded-lg border pointer-events-none ${
                  phaseBanner.tone === 'opponent'
                    ? 'border-rose-300/25'
                    : 'border-amber-200/30'
                }`}
              />
              <span
                aria-hidden="true"
                className={`absolute top-1.5 left-1.5 w-1.5 h-1.5 rotate-45 ${
                  phaseBanner.tone === 'opponent' ? 'bg-rose-400/85' : 'bg-amber-300/85'
                }`}
              />
              <span
                aria-hidden="true"
                className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rotate-45 ${
                  phaseBanner.tone === 'opponent' ? 'bg-rose-400/85' : 'bg-amber-300/85'
                }`}
              />
              <span
                aria-hidden="true"
                className={`absolute bottom-1.5 left-1.5 w-1.5 h-1.5 rotate-45 ${
                  phaseBanner.tone === 'opponent' ? 'bg-rose-400/85' : 'bg-amber-300/85'
                }`}
              />
              <span
                aria-hidden="true"
                className={`absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rotate-45 ${
                  phaseBanner.tone === 'opponent' ? 'bg-rose-400/85' : 'bg-amber-300/85'
                }`}
              />

              <p
                className={`text-[9px] font-extrabold uppercase tracking-[0.28em] leading-none mb-1 ${
                  phaseBanner.tone === 'opponent' ? 'text-rose-300/85' : 'text-amber-300/85'
                }`}
              >
                {phaseBanner.subLabel}
              </p>
              <p
                className={`text-base font-black uppercase tracking-[0.22em] leading-none ${
                  phaseBanner.tone === 'opponent'
                    ? 'text-rose-100'
                    : phaseBanner.tone === 'battle'
                      ? 'text-amber-200'
                      : 'text-amber-100'
                }`}
              >
                {phaseBanner.title}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* DUEL RULES GUIDE MODAL */}
      <AnimatePresence>
        {showGuide && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowGuide(false)}
            className="absolute inset-0 z-40 bg-[#050810]/85 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 10 }}
              transition={{ type: 'spring', stiffness: 360, damping: 26 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[340px] rounded-2xl border border-amber-400/45 bg-gradient-to-b from-[#131b2e] to-[#070a12] p-4 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-2 border-b border-amber-500/20">
                <div className="flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-amber-300" />
                  <h3 className="text-xs font-black uppercase tracking-widest text-amber-200">
                    How to Duel
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Close guide"
                  onClick={() => setShowGuide(false)}
                  className="w-6 h-6 rounded-full bg-slate-900 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="mt-3 space-y-2.5 text-xs text-slate-200 leading-relaxed">
                <p>
                  <strong className="text-amber-300">4-Card Refill:</strong> Both players refill back up to 4 cards in hand at the start of their turn.
                </p>
                <p>
                  <strong className="text-emerald-300">Main Phase:</strong> Summon or Set 1 unit per turn (★1 Heroes require tributing 1 ally unit). Cast Boons, Set Fates, or tap a unit on board to swap ATK/DEF or use <strong>Hubris Surge</strong>.
                </p>
                <p>
                  <strong className="text-rose-300">Hubris & Nemesis (0/5):</strong> Boons and Surges raise Hubris. Hitting 5 triggers <strong>Nemesis</strong>, banishing your strongest unit to Tartarus!
                </p>
                <p>
                  <strong className="text-sky-300">Battle Phase:</strong> Tap an ATK unit, then tap an enemy unit (or empty enemy slot for Direct Damage). No attacking on Turn 1.
                </p>
                {bossId === 'nemean-lion' && (
                  <p className="p-2 rounded-lg bg-amber-950/60 border border-amber-400/40 text-amber-100">
                    <strong className="text-amber-300">Nemean Hide:</strong> Unboosted Mortals bounce off enemy units. Break through with Heroes, Hubris Surge (+500 ATK), or Zeus&apos;s Wrath!
                  </p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* BATTLE LOG DRAWER MODAL */}
      <AnimatePresence>
        {showLog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowLog(false)}
            className="absolute inset-0 z-40 bg-[#050810]/80 backdrop-blur-sm flex items-end justify-center p-3"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 36, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-2xl border border-amber-400/40 bg-gradient-to-b from-[#131b2e] to-[#070a12] p-4 shadow-2xl max-h-[68%] flex flex-col"
            >
              <div className="flex items-center justify-between pb-2 border-b border-amber-500/20">
                <div className="flex items-center gap-2">
                  <ScrollText className="w-4 h-4 text-amber-300" />
                  <h3 className="text-xs font-black uppercase tracking-widest text-amber-200">
                    Battle Chronicle
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Close battle log"
                  onClick={() => setShowLog(false)}
                  className="w-6 h-6 rounded-full bg-slate-900 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="mt-2.5 overflow-y-auto space-y-1.5 pr-1 text-xs">
                {[...log].reverse().map((entry, idx) => (
                  <p key={idx} className={`leading-snug ${getLogStyle(entry)}`}>
                    {entry}
                  </p>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* UNDERWORLD / TARTARUS PILE INSPECTOR MODAL */}
      <AnimatePresence>
        {inspectedPile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setInspectedPile(null)}
            className="absolute inset-0 z-40 bg-[#050810]/85 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 10 }}
              transition={{ type: 'spring', stiffness: 360, damping: 26 }}
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-[340px] rounded-2xl border-2 bg-gradient-to-b from-[#131b2e] to-[#070a12] p-4 shadow-2xl max-h-[70%] flex flex-col ${
                inspectedPile.variant === 'tartarus'
                  ? 'border-rose-500/60'
                  : 'border-purple-400/60'
              }`}
            >
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <div className="flex items-center gap-2">
                  {inspectedPile.variant === 'tartarus' ? (
                    <Ban className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Skull className="w-4 h-4 text-purple-300" />
                  )}
                  <h3 className="text-xs font-black uppercase tracking-widest text-slate-100">
                    {inspectedPile.title} ({inspectedPile.cards.length})
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Close pile modal"
                  onClick={() => setInspectedPile(null)}
                  className="w-6 h-6 rounded-full bg-slate-900 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {inspectedPile.cards.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  No cards in this realm yet.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-3 gap-2 overflow-y-auto pr-1">
                  {inspectedPile.cards.map((item) => (
                    <div
                      key={item.instanceId}
                      onClick={() => setInspectedCard(item.card)}
                      className="h-28 cursor-pointer"
                    >
                      <CardFrame
                        card={item.card}
                        compact
                        onInspect={() => setInspectedCard(item.card)}
                      />
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TAP-TO-INSPECT CARD MODAL */}
      <AnimatePresence>
        {inspectedCard && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setInspectedCard(null)}
            className="absolute inset-0 z-50 bg-[#050810]/85 backdrop-blur-md flex items-center justify-center p-5"
          >
            <motion.div
              initial={{ scale: 0.86, y: 18, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 12, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 26 }}
              onClick={(e) => e.stopPropagation()}
              className={`relative w-full max-w-[320px] rounded-2xl border-2 bg-gradient-to-b from-[#131b2e] via-[#0B1120] to-[#060911] p-4 shadow-2xl ${
                DOMAIN_THEME[inspectedCard.domain].border
              }`}
            >
              <button
                type="button"
                aria-label="Close inspect modal"
                onClick={() => setInspectedCard(null)}
                className="absolute top-3 right-3 w-7 h-7 rounded-full bg-slate-900/90 border border-white/20 text-slate-300 hover:text-white hover:border-amber-400/60 flex items-center justify-center z-10 transition"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Full Artwork */}
              <div
                className={`relative w-full aspect-square rounded-xl overflow-hidden border-2 bg-slate-950 ${
                  DOMAIN_THEME[inspectedCard.domain].border
                }`}
              >
                {inspectedCard.image ? (
                  <img
                    src={inspectedCard.image}
                    alt={inspectedCard.name}
                    className="pixel-art w-full h-full object-cover object-top"
                    draggable={false}
                  />
                ) : (
                  <div className="w-full h-full bg-slate-900 flex items-center justify-center">
                    <Sparkles className="w-10 h-10 text-amber-400/30" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#060911]/80 via-transparent to-transparent pointer-events-none" />
              </div>

              {/* Metadata & Domain Badge */}
              <div className="mt-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-black tracking-tight text-slate-50">
                      {inspectedCard.name}
                    </h3>
                    <p className="text-[10px] uppercase tracking-widest text-amber-200/75 font-semibold">
                      {inspectedCard.type}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-[10px] px-2 py-0.5 rounded-full border font-bold uppercase tracking-wider ${
                      DOMAIN_THEME[inspectedCard.domain].badge
                    }`}
                  >
                    {DOMAIN_THEME[inspectedCard.domain].label}
                  </span>
                </div>

                {/* Stats, Costs & Keywords */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {inspectedCard.atk !== undefined && (
                    <span className="px-2 py-1 rounded-lg bg-slate-900/90 border border-amber-500/45 text-amber-300 text-xs font-extrabold flex items-center gap-1 tabular-nums">
                      <Sword className="w-3.5 h-3.5" /> ATK {inspectedCard.atk}
                    </span>
                  )}
                  {inspectedCard.def !== undefined && (
                    <span className="px-2 py-1 rounded-lg bg-slate-900/90 border border-sky-500/45 text-sky-300 text-xs font-extrabold flex items-center gap-1 tabular-nums">
                      <Shield className="w-3.5 h-3.5" /> DEF {inspectedCard.def}
                    </span>
                  )}
                  {inspectedCard.offeringCost > 0 && (
                    <span className="px-2 py-1 rounded-lg bg-amber-950/75 border border-amber-400/55 text-amber-200 text-xs font-bold flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-amber-400" /> ★{inspectedCard.offeringCost}
                    </span>
                  )}
                  {inspectedCard.hubrisCost !== undefined && inspectedCard.hubrisCost > 0 && (
                    <span className="px-2 py-1 rounded-lg bg-rose-950/75 border border-rose-400/55 text-rose-200 text-xs font-bold flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 text-amber-400" /> Hubris +{inspectedCard.hubrisCost}
                    </span>
                  )}
                  {inspectedCard.keywords?.map((kw) => (
                    <span
                      key={kw}
                      className="px-2 py-1 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-200 text-[10px] font-bold uppercase tracking-wider"
                    >
                      {kw}
                    </span>
                  ))}
                </div>

                {/* Effect Text */}
                <div className="mt-3 p-2.5 rounded-xl bg-[#070b14]/90 border border-amber-400/15">
                  <p className="text-xs leading-relaxed text-slate-200">
                    {inspectedCard.effectText}
                  </p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* VICTORY DRAFT REWARD / DEFEAT OVERLAY */}
      <AnimatePresence>
        {winner && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }}
            className="absolute inset-0 bg-[#050810]/88 backdrop-blur-md flex flex-col items-center justify-center p-4 text-center z-30"
          >
            {winner === 'player' && draftChoices.length > 0 ? (
              <motion.div
                initial={{ scale: 0.88, y: 18, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 0.92, y: 10, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 340, damping: 25 }}
                className="relative w-full max-w-[370px] rounded-2xl border-2 border-amber-400/65 bg-gradient-to-b from-[#151e34] via-[#0B1120] to-[#070a12] p-4 shadow-[0_0_40px_rgba(245,158,11,0.25)] overflow-hidden"
              >
                <div
                  aria-hidden="true"
                  className="mx-auto mb-2 w-10 h-10 rounded-full border bg-amber-500/15 border-amber-400/65 text-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.35)] flex items-center justify-center"
                >
                  <Trophy className="w-5 h-5" />
                </div>

                <h2 className="text-sm font-black tracking-wider uppercase text-amber-300">
                  VICTORY — CLAIM A GOD&apos;S REWARD
                </h2>
                <p className="text-[11px] text-slate-300 mt-1">
                  Select 1 card to add to your deck ({playerDeckIds.length} →{' '}
                  {playerDeckIds.length + 1} cards).
                </p>

                {/* 3-Card Draft Choices */}
                <div className="mt-3.5 grid grid-cols-3 gap-2">
                  {draftChoices.map((card, idx) => {
                    const isPicked = selectedRewardId === card.id;
                    return (
                      <motion.div
                        key={card.id}
                        role="button"
                        tabIndex={0}
                        initial={{ opacity: 0, y: 16, scale: 0.86 }}
                        animate={{
                          opacity: 1,
                          y: isPicked ? -6 : 0,
                          scale: isPicked ? 1.05 : 1,
                        }}
                        whileHover={{ y: -4, scale: 1.03 }}
                        whileTap={{ scale: 0.96 }}
                        transition={{
                          delay: idx * 0.08,
                          type: 'spring',
                          stiffness: 360,
                          damping: 24,
                        }}
                        onClick={() => {
                          sfx.cardSelect();
                          setSelectedRewardId(card.id);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            sfx.cardSelect();
                            setSelectedRewardId(card.id);
                          }
                        }}
                        className="h-36 cursor-pointer text-left"
                      >
                        <CardFrame
                          card={card}
                          isSelected={isPicked}
                          onInspect={() => setInspectedCard(card)}
                        />
                      </motion.div>
                    );
                  })}
                </div>

                {/* Selected Card Preview Summary */}
                <div className="mt-3 min-h-[44px] p-2 rounded-xl bg-[#070b14]/90 border border-amber-400/20 text-left flex items-center">
                  {selectedRewardId ? (
                    (() => {
                      const picked = draftChoices.find((c) => c.id === selectedRewardId);
                      return picked ? (
                        <p className="text-[11px] leading-snug text-slate-200">
                          <strong className="text-amber-300">{picked.name}:</strong>{' '}
                          {picked.effectText}
                        </p>
                      ) : null;
                    })()
                  ) : (
                    <p className="text-[11px] text-slate-400 mx-auto">
                      Tap a reward card above (or tap <strong className="text-slate-200">i</strong>{' '}
                      to inspect).
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={!selectedRewardId}
                    onClick={() => {
                      if (!selectedRewardId) return;
                      sfx.legacyAwaken();
                      clearSelection();
                      claimDraftReward(selectedRewardId);
                      onReturnToMap?.(true);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 disabled:opacity-40 disabled:pointer-events-none text-slate-950 font-black text-xs uppercase tracking-wider shadow-[0_0_16px_rgba(245,158,11,0.35)] transition"
                  >
                    Claim &amp; Return to Island
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearSelection();
                      skipDraftReward();
                      onReturnToMap?.(true);
                    }}
                    className="w-full py-2 px-4 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 font-bold text-[11px] transition"
                  >
                    Skip Reward
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                initial={{ scale: 0.86, y: 16, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 0.9, y: 10, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 340, damping: 25 }}
                className={`relative w-full max-w-[320px] rounded-2xl border-2 bg-gradient-to-b from-[#151e34] via-[#0B1120] to-[#070a12] p-6 shadow-2xl overflow-hidden ${
                  winner === 'player' ? 'border-amber-400/60' : 'border-rose-500/50'
                }`}
              >
                <div
                  aria-hidden="true"
                  className={`mx-auto mb-3 w-12 h-12 rounded-full border flex items-center justify-center ${
                    winner === 'player'
                      ? 'bg-amber-500/15 border-amber-400/60 text-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.35)]'
                      : 'bg-rose-500/15 border-rose-400/50 text-rose-300 shadow-[0_0_20px_rgba(244,63,94,0.3)]'
                  }`}
                >
                  {winner === 'player' ? (
                    <Trophy className="w-6 h-6" />
                  ) : (
                    <Flame className="w-6 h-6" />
                  )}
                </div>

                <h2
                  className={`text-2xl font-black tracking-wider uppercase ${
                    winner === 'player' ? 'text-amber-300' : 'text-rose-300'
                  }`}
                >
                  {winner === 'player' ? 'Victory' : 'Defeat'}
                </h2>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                  {winner === 'player'
                    ? 'You rewrote your fate and claimed the duel.'
                    : 'Your thread was severed. Rise and duel again.'}
                </p>

                <div className="mt-5 flex items-center justify-center gap-2.5">
                  {onReturnToMap && (
                    <button
                      type="button"
                      onClick={() => {
                        clearSelection();
                        onReturnToMap(winner === 'player');
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-600/80 text-slate-100 font-bold text-xs transition"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Return to Map
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      clearSelection();
                      startDuel(bossId);
                    }}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold text-xs shadow-[0_0_14px_rgba(245,158,11,0.35)] transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Play Again
                  </button>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
