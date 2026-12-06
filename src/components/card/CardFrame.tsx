import { Award, EyeOff, Flame, Info, Shield, Sparkles, Sword } from 'lucide-react';
import type { BattlePosition, CardData, Domain } from '../../types/game';

export const DOMAIN_THEME: Record<
  Domain,
  {
    label: string;
    border: string;
    badge: string;
    glow: string;
    innerTrim: string;
    corner: string;
  }
> = {
  olympus: {
    label: 'Olympus',
    border: 'border-amber-400/80 ring-1 ring-[#F59E0B]/40',
    badge: 'bg-amber-500/20 border-amber-400/65 text-amber-200',
    glow: 'shadow-[inset_0_0_16px_rgba(245,158,11,0.3)]',
    innerTrim: 'border-amber-300/25',
    corner: 'bg-amber-400/85',
  },
  underworld: {
    label: 'Underworld',
    border: 'border-purple-400/80 ring-1 ring-purple-300/35',
    badge: 'bg-purple-500/20 border-purple-400/65 text-purple-200',
    glow: 'shadow-[inset_0_0_16px_rgba(168,85,247,0.32)]',
    innerTrim: 'border-purple-300/25',
    corner: 'bg-purple-400/85',
  },
  labyrinth: {
    label: 'Labyrinth',
    border: 'border-rose-500/80 ring-1 ring-amber-600/45',
    badge: 'bg-rose-500/20 border-rose-400/65 text-rose-200',
    glow: 'shadow-[inset_0_0_16px_rgba(244,63,94,0.32)]',
    innerTrim: 'border-amber-500/25',
    corner: 'bg-rose-400/85',
  },
  argonauts: {
    label: 'Argonauts',
    border: 'border-sky-400/80 ring-1 ring-amber-400/45',
    badge: 'bg-sky-500/20 border-sky-400/65 text-sky-200',
    glow: 'shadow-[inset_0_0_16px_rgba(56,189,248,0.3)]',
    innerTrim: 'border-amber-300/25',
    corner: 'bg-sky-400/85',
  },
};

interface CardFrameProps {
  card: CardData;
  faceDown?: boolean;
  compact?: boolean;
  position?: BattlePosition;
  canAttack?: boolean;
  isSelected?: boolean;
  atkModifier?: number;
  onInspect?: () => void;
}

export function GreekCardBack({
  compact = false,
  label,
  onInspect,
}: {
  compact?: boolean;
  label?: string;
  onInspect?: () => void;
}) {
  return (
    <div className="relative w-full h-full rounded-lg overflow-hidden border-2 border-amber-500/80 bg-gradient-to-br from-[#191324] via-[#0B1120] to-[#1e1408] shadow-[inset_0_0_18px_rgba(245,158,11,0.28)] flex items-center justify-center">
      {/* Dark-gold Greek geometric lattice overlay */}
      <svg
        aria-hidden="true"
        viewBox="0 0 100 140"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full text-amber-400/20 pointer-events-none"
      >
        <defs>
          <pattern id="cardback-greek-geo" width="20" height="20" patternUnits="userSpaceOnUse">
            <path
              d="M0 10 L10 0 L20 10 L10 20 Z M5 10 L10 5 L15 10 L10 15 Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.9"
            />
          </pattern>
        </defs>
        <rect width="100" height="140" fill="url(#cardback-greek-geo)" />
      </svg>

      {/* Ornate double gold inner border */}
      <div className="absolute inset-[3px] rounded-[5px] border border-amber-400/45 pointer-events-none" />
      {!compact && (
        <div className="absolute inset-[6px] rounded-[3px] border border-amber-500/20 pointer-events-none" />
      )}

      {/* Radial golden aura behind medallion */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-25 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 50%, rgba(245,158,11,0.6) 0%, transparent 62%)',
        }}
      />

      {/* Geometric corner diamonds */}
      <span className="absolute top-1.5 left-1.5 w-1.5 h-1.5 rotate-45 bg-amber-400/80 pointer-events-none" />
      <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rotate-45 bg-amber-400/80 pointer-events-none" />
      <span className="absolute bottom-1.5 left-1.5 w-1.5 h-1.5 rotate-45 bg-amber-400/80 pointer-events-none" />
      <span className="absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rotate-45 bg-amber-400/80 pointer-events-none" />

      {/* Center Fate Thread & Laurel Medallion */}
      <div className="relative flex flex-col items-center gap-0.5 pointer-events-none">
        <div
          className={`rounded-full border border-amber-400/80 bg-[#070b14]/90 flex items-center justify-center shadow-[0_0_12px_rgba(245,158,11,0.45)] ${
            compact ? 'w-6 h-6' : 'w-10 h-10'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            className={`${compact ? 'w-3.5 h-3.5' : 'w-5 h-5'} text-amber-300`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          >
            <circle cx="12" cy="12" r="8" />
            <circle cx="12" cy="12" r="3" />
            <path d="M12 2v20M4.5 7l15 10M19.5 7l-15 10" />
          </svg>
        </div>
        {label && (
          <span
            className={`uppercase tracking-widest text-amber-300/90 font-extrabold leading-none ${
              compact ? 'text-[7px]' : 'text-[8px]'
            }`}
          >
            {label}
          </span>
        )}
      </div>

      {onInspect && (
        <button
          type="button"
          aria-label="Inspect set card"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onInspect();
          }}
          className="absolute top-1 left-1 w-4 h-4 rounded-full bg-slate-950/90 border border-amber-400/60 text-amber-200 hover:bg-amber-400 hover:text-slate-950 flex items-center justify-center z-10 transition"
        >
          <Info className="w-2.5 h-2.5" />
        </button>
      )}
    </div>
  );
}

export function CardFrame({
  card,
  faceDown = false,
  compact = false,
  position,
  canAttack = false,
  isSelected = false,
  atkModifier = 0,
  onInspect,
}: CardFrameProps) {
  if (faceDown) {
    return (
      <GreekCardBack
        compact={compact}
        label={position === 'facedown' ? 'Set' : undefined}
        onInspect={onInspect}
      />
    );
  }

  const theme = DOMAIN_THEME[card.domain];
  const effectiveAtk = card.atk !== undefined ? Math.max(0, card.atk + atkModifier) : undefined;
  const isBoon = card.type === 'boon';
  const isFate = card.type === 'fate';

  return (
    <div
      className={`relative w-full h-full rounded-lg overflow-hidden border-2 bg-[#0B1120] transition-transform duration-200 ${
        position === 'defense'
          ? 'border-sky-400/80 ring-1 ring-sky-300/40 shadow-[inset_0_0_16px_rgba(56,189,248,0.28)] -rotate-1'
          : `${theme.border} ${theme.glow}`
      } ${
        canAttack && !isSelected
          ? 'ring-1 ring-amber-300/75 shadow-[0_0_14px_rgba(245,158,11,0.45)]'
          : ''
      } ${
        isSelected ? 'ring-2 ring-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.65)]' : ''
      }`}
    >
      {/* Full-bleed pixel-art illustration */}
      {card.image ? (
        <img
          src={card.image}
          alt={card.name}
          draggable={false}
          className="pixel-art absolute inset-0 w-full h-full object-cover object-top"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-b from-slate-800 via-[#0B1120] to-slate-950 flex items-center justify-center">
          <Sparkles className="w-6 h-6 text-amber-400/25" />
        </div>
      )}

      {/* Top micro-vignette so cost/inspect pills stay crisp */}
      <div className="absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-[#060911]/70 to-transparent pointer-events-none" />

      {/* Bottom dark gradient scrim for crisp title, type, and stat readability */}
      <div className="absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-[#050810] via-[#070b14]/88 to-transparent pointer-events-none" />

      {/* Domain metallic inner hairline trim */}
      <div
        className={`absolute inset-[2px] rounded-[5px] border ${theme.innerTrim} pointer-events-none`}
      />

      {/* Subtle corner domain studs */}
      <span
        aria-hidden="true"
        className={`absolute bottom-1 right-1 w-1 h-1 rotate-45 ${theme.corner} opacity-75 pointer-events-none`}
      />

      {/* Defense stance subtle frosted-sky aura */}
      {position === 'defense' && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-sky-500/12 border border-sky-400/35 rounded-lg pointer-events-none"
        />
      )}

      {/* Top Overlay: Inspect Icon (left) + Stance / Attack / Offering Laurel / Hubris Flame Badges (right) */}
      <div className="absolute top-1 inset-x-1 flex items-start justify-between gap-1 z-10 pointer-events-none">
        <div className="flex items-center gap-0.5">
          {onInspect && (
            <button
              type="button"
              aria-label={`Inspect ${card.name}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onInspect();
              }}
              className="pointer-events-auto w-4 h-4 rounded-full bg-slate-950/90 border border-white/35 text-slate-100 hover:bg-amber-400 hover:text-slate-950 hover:border-amber-200 flex items-center justify-center transition shadow"
            >
              <Info className="w-2.5 h-2.5" />
            </button>
          )}
          {position === 'defense' && (
            <span
              title="Defense Stance"
              className="px-1 py-0.5 rounded-full bg-sky-950/95 border border-sky-400/80 text-sky-200 text-[7px] font-black uppercase tracking-wider leading-none flex items-center gap-0.5 shadow"
            >
              <Shield className="w-2 h-2 text-sky-300" />
              DEF
            </span>
          )}
          {position === 'attack' && (
            <span
              title="Attack Stance"
              className="px-1 py-0.5 rounded-full bg-amber-950/95 border border-amber-400/75 text-amber-200 text-[7px] font-black uppercase tracking-wider leading-none flex items-center gap-0.5 shadow"
            >
              <Sword className="w-2 h-2 text-amber-300" />
              ATK
            </span>
          )}
          {position === 'facedown' && (
            <span className="px-1 py-0.5 rounded bg-slate-950/90 border border-slate-500/70 text-[8px] text-slate-200 flex items-center gap-0.5">
              <EyeOff className="w-2 h-2" />
            </span>
          )}
        </div>

        <div className="flex items-center gap-0.5">
          {atkModifier > 0 && (
            <span
              title={`+${atkModifier} ATK Surge`}
              className="px-1 py-0.5 rounded-full bg-emerald-950/95 border border-emerald-400/80 text-emerald-300 text-[7px] font-black leading-none flex items-center gap-0.5 shadow"
            >
              <Flame className="w-2 h-2 text-amber-300" />+{atkModifier}
            </span>
          )}
          {canAttack && (
            <span
              title="Ready to attack"
              className="w-4 h-4 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shadow-[0_0_10px_rgba(245,158,11,0.95)] animate-pulse"
            >
              <Sparkles className="w-2.5 h-2.5" />
            </span>
          )}
          {card.offeringCost > 0 && (
            <span className="px-1 py-0.5 rounded-full bg-amber-950/95 border border-amber-400/85 text-amber-200 text-[8px] font-black leading-none flex items-center gap-0.5 shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
              <Award className="w-2.5 h-2.5 text-amber-400" />
              ★{card.offeringCost}
            </span>
          )}
          {card.hubrisCost !== undefined && card.hubrisCost > 0 && (
            <span className="px-1 py-0.5 rounded-full bg-rose-950/95 border border-rose-400/80 text-rose-200 text-[8px] font-black leading-none flex items-center gap-0.5 shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
              <Flame className="w-2.5 h-2.5 text-amber-400" />
              +{card.hubrisCost}
            </span>
          )}
        </div>
      </div>

      {/* Bottom Overlay: Title, Type & Stat / Keyword Badges */}
      <div
        className={`absolute inset-x-0 bottom-0 flex flex-col justify-end ${
          compact ? 'p-1 gap-0.5' : 'p-1.5 gap-0.5'
        } pointer-events-none`}
      >
        <p
          className={`font-bold text-slate-50 drop-shadow-[0_1px_3px_rgba(0,0,0,0.98)] ${
            compact
              ? 'text-[8.5px] leading-[1.1] line-clamp-1'
              : 'text-[9.5px] leading-[1.1] line-clamp-2'
          }`}
        >
          {card.name}
        </p>

        {!compact && (
          <span className="text-[8px] uppercase tracking-wider text-amber-200/75 font-semibold leading-none">
            {card.type} · {theme.label}
          </span>
        )}

        {effectiveAtk !== undefined ? (
          <div className="flex items-center justify-between gap-1 mt-0.5">
            <span
              className={`px-1 py-0.5 rounded bg-slate-950/95 border text-[8px] font-extrabold tabular-nums leading-none flex items-center gap-0.5 ${
                atkModifier > 0
                  ? 'border-emerald-400/75 text-emerald-300 shadow-[0_0_6px_rgba(52,211,153,0.4)]'
                  : atkModifier < 0
                    ? 'border-rose-400/65 text-rose-300'
                    : position === 'attack'
                      ? 'border-amber-400/80 text-amber-200'
                      : position === 'defense'
                        ? 'border-slate-700/70 text-slate-400 opacity-75'
                        : 'border-amber-500/50 text-amber-300'
              }`}
            >
              <Sword className="w-2 h-2" />
              {effectiveAtk}
            </span>
            <span
              className={`px-1 py-0.5 rounded bg-slate-950/95 border text-[8px] font-extrabold tabular-nums leading-none flex items-center gap-0.5 ${
                position === 'defense'
                  ? 'border-sky-400/85 text-sky-200 shadow-[0_0_6px_rgba(56,189,248,0.4)]'
                  : position === 'attack'
                    ? 'border-slate-700/70 text-slate-400 opacity-75'
                    : 'border-sky-500/50 text-sky-300'
              }`}
            >
              <Shield className="w-2 h-2" />
              {card.def}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1 mt-0.5 overflow-hidden">
            <span
              className={`px-1.5 py-0.5 rounded bg-slate-950/95 border text-[8px] font-bold uppercase tracking-wide leading-none truncate ${
                isBoon
                  ? 'border-amber-400/55 text-amber-200'
                  : isFate
                    ? 'border-purple-400/60 text-purple-200'
                    : 'border-slate-500/60 text-slate-200'
              }`}
            >
              {card.keywords?.[0] ?? card.type}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
