import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ChevronRight, Compass, Swords } from 'lucide-react';
import { sfx } from '../../audio/sfx';
import type { StoryNode } from '../../data/act1';

interface DialogueScreenProps {
  node: StoryNode;
  onBack: () => void;
  onFinishDialogue: () => void;
}

const SPEAKER_PORTRAITS: Record<string, string> = {
  'Corinthian Raider': './portraits/corinthian-raider.jpg',
  Athena: './portraits/athena.jpg',
  'The Nemean Lion': './portraits/nemean-lion.jpg',
};

const SPEAKER_STYLES: Record<
  string,
  {
    frameBorder: string;
    rimGlow: string;
    backdropGlow: string;
    badge: string;
    ringColor: string;
  }
> = {
  'Corinthian Raider': {
    frameBorder: 'border-rose-400/85 ring-1 ring-amber-500/30',
    rimGlow: 'shadow-[0_0_34px_rgba(244,63,94,0.42)]',
    backdropGlow:
      'radial-gradient(circle at 50% 42%, rgba(225,29,72,0.2), rgba(11,17,32,0.4) 55%, transparent 75%)',
    badge: 'bg-rose-950/85 border-rose-400/55 text-rose-200',
    ringColor: 'border-rose-400/15',
  },
  Athena: {
    frameBorder: 'border-amber-300/90 ring-1 ring-amber-200/45',
    rimGlow: 'shadow-[0_0_42px_rgba(251,191,36,0.52)]',
    backdropGlow:
      'radial-gradient(circle at 50% 42%, rgba(251,191,36,0.24), rgba(11,17,32,0.35) 58%, transparent 78%)',
    badge: 'bg-amber-950/80 border-amber-300/65 text-amber-200',
    ringColor: 'border-amber-300/20',
  },
  'The Nemean Lion': {
    frameBorder: 'border-amber-400/90 ring-1 ring-rose-500/45',
    rimGlow: 'shadow-[0_0_44px_rgba(245,158,11,0.48),0_0_24px_rgba(244,63,94,0.35)]',
    backdropGlow:
      'radial-gradient(circle at 50% 42%, rgba(234,88,12,0.25), rgba(185,28,28,0.12) 48%, transparent 76%)',
    badge: 'bg-gradient-to-r from-amber-950/90 to-rose-950/90 border-amber-400/65 text-amber-200',
    ringColor: 'border-orange-400/20',
  },
  Narrator: {
    frameBorder: 'border-amber-500/70 ring-1 ring-amber-400/25',
    rimGlow: 'shadow-[0_0_28px_rgba(245,158,11,0.26)]',
    backdropGlow:
      'radial-gradient(circle at 50% 42%, rgba(245,158,11,0.14), rgba(15,23,42,0.35) 55%, transparent 75%)',
    badge: 'bg-slate-900/90 border-amber-500/45 text-amber-300',
    ringColor: 'border-amber-400/15',
  },
};

const CHAR_INTERVAL_MS = 25;

function GreekMeanderHairline() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 10"
      preserveAspectRatio="none"
      className="w-full h-2 text-amber-400/35 pointer-events-none"
    >
      <defs>
        <pattern id="dialogue-meander" width="20" height="10" patternUnits="userSpaceOnUse">
          <path
            d="M0 9 H15 V1 H5 V6 H11 V4 H8 M15 9 H20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="square"
          />
        </pattern>
      </defs>
      <rect width="360" height="10" fill="url(#dialogue-meander)" />
    </svg>
  );
}

export function DialogueScreen({ node, onBack, onFinishDialogue }: DialogueScreenProps) {
  const [lineIndex, setLineIndex] = useState(0);
  const [revealedCount, setRevealedCount] = useState(0);

  const safeIndex = Math.min(lineIndex, Math.max(0, node.dialogue.length - 1));
  const currentLine = node.dialogue[safeIndex];
  const isLastLine = safeIndex === node.dialogue.length - 1;
  const fullText = currentLine?.text ?? '';
  const isTyping = revealedCount < fullText.length;

  const portraitSrc = currentLine ? SPEAKER_PORTRAITS[currentLine.speaker] : undefined;
  const style = (currentLine && SPEAKER_STYLES[currentLine.speaker]) || SPEAKER_STYLES.Narrator;
  const isAthena = currentLine?.speaker === 'Athena';
  const isLion = currentLine?.speaker === 'The Nemean Lion';

  // Reset to first line when switching story nodes
  useEffect(() => {
    setLineIndex(0);
    setRevealedCount(0);
  }, [node.id]);

  // Speaker entrance audio cues
  useEffect(() => {
    if (isLion) sfx.lionRoar();
    else if (isAthena) sfx.athenaShimmer();
  }, [node.id, safeIndex, isLion, isAthena]);

  // Single clean typewriter interval per line (~25ms/char)
  useEffect(() => {
    setRevealedCount(0);
    if (!fullText.length) return;

    const speaker = currentLine?.speaker ?? 'Narrator';
    const timer = window.setInterval(() => {
      setRevealedCount((prev) => {
        if (prev >= fullText.length) {
          window.clearInterval(timer);
          return prev;
        }
        const next = prev + 1;
        if (fullText[prev] && fullText[prev] !== ' ') {
          sfx.typeBlip(speaker);
        }
        if (next >= fullText.length) {
          window.clearInterval(timer);
        }
        return next;
      });
    }, CHAR_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [node.id, safeIndex, fullText, currentLine?.speaker]);

  const handleAdvance = useCallback(() => {
    if (isTyping) {
      sfx.cardSelect();
      setRevealedCount(fullText.length);
      return;
    }
    if (!isLastLine) {
      sfx.cardSelect();
      setLineIndex((i) => i + 1);
    } else {
      sfx.nodeEnter();
      onFinishDialogue();
    }
  }, [isTyping, fullText.length, isLastLine, onFinishDialogue]);

  // Keyboard Space/Enter convenience
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleAdvance();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleAdvance]);

  return (
    <motion.div
      key={node.id}
      animate={
        isLion
          ? {
              x: [0, -7, 7, -5, 5, -2, 0],
              y: [0, 3, -3, 2, -2, 0],
            }
          : { x: 0, y: 0 }
      }
      transition={isLion ? { duration: 0.44, ease: 'easeOut' } : { duration: 0.1 }}
      className="relative flex flex-col w-full max-w-[430px] h-full max-h-[932px] bg-[#0B1120] border-x border-amber-500/30 shadow-[0_0_50px_rgba(0,0,0,0.9)] overflow-hidden text-slate-100 select-none"
    >
      {/* Dynamic speaker atmosphere backdrop */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none transition-all duration-500"
        style={{ background: style.backdropGlow }}
      />

      {/* Temple sanctuary geometric rings behind portrait */}
      <div
        aria-hidden="true"
        className={`absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full border ${style.ringColor} pointer-events-none transition-colors duration-500`}
      />
      <div
        aria-hidden="true"
        className={`absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 w-64 h-64 rounded-full border ${style.ringColor} pointer-events-none transition-colors duration-500`}
      />

      {/* Top Bar */}
      <header className="relative z-10 bg-[#070b14]/92 backdrop-blur-md border-b border-amber-500/25">
        <GreekMeanderHairline />
        <div className="px-4 py-2.5 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Return to map"
            className="p-1.5 rounded-lg bg-slate-900/90 border border-amber-500/30 text-slate-300 hover:text-white hover:border-amber-400/65 transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-widest text-amber-400 font-bold">
              {node.subtitle}
            </p>
            <h2 className="text-sm font-extrabold tracking-tight truncate text-slate-50">
              {node.title}
            </h2>
          </div>
        </div>
      </header>

      {/* Character Portrait Stage */}
      <section className="relative z-10 flex-1 flex flex-col items-center justify-center p-6 overflow-hidden">
        {/* Dramatic impact pulse for Nemean Lion */}
        {isLion && (
          <motion.div
            key={`roar-${safeIndex}`}
            initial={{ opacity: 0.6, scale: 0.82 }}
            animate={{ opacity: 0, scale: 1.4 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            className="absolute w-72 h-72 rounded-full bg-gradient-to-tr from-rose-500/40 via-amber-500/35 to-orange-400/35 blur-2xl pointer-events-none"
          />
        )}

        {/* Soft golden shimmer pulse for Athena */}
        {isAthena && (
          <motion.div
            animate={{
              opacity: [0.35, 0.78, 0.35],
              scale: [0.95, 1.07, 0.95],
            }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute w-72 h-72 rounded-full bg-amber-300/25 blur-2xl pointer-events-none"
          />
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={currentLine.speaker}
            initial={{ scale: 0.84, opacity: 0, y: 16 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: -10 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            className="relative"
          >
            {/* Gentle breathing/idle float while speaking */}
            <motion.div
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
              className={`relative p-2.5 rounded-2xl bg-gradient-to-b from-[#2f2414] via-[#171d2c] to-[#1d150a] border-2 ${style.frameBorder} ${style.rimGlow}`}
            >
              {/* Ornate gold-and-marble inner frame trim */}
              <div
                aria-hidden="true"
                className="absolute inset-1 rounded-[14px] border border-amber-200/25 pointer-events-none"
              />

              {/* Ornate Greek corner diamonds */}
              <span className="absolute top-1.5 left-1.5 w-2 h-2 rotate-45 bg-amber-300/85 z-20 pointer-events-none shadow-[0_0_6px_rgba(251,191,36,0.65)]" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rotate-45 bg-amber-300/85 z-20 pointer-events-none shadow-[0_0_6px_rgba(251,191,36,0.65)]" />
              <span className="absolute bottom-1.5 left-1.5 w-2 h-2 rotate-45 bg-amber-300/85 z-20 pointer-events-none shadow-[0_0_6px_rgba(251,191,36,0.65)]" />
              <span className="absolute bottom-1.5 right-1.5 w-2 h-2 rotate-45 bg-amber-300/85 z-20 pointer-events-none shadow-[0_0_6px_rgba(251,191,36,0.65)]" />

              {/* Inner marble portrait window */}
              <div className="relative w-52 h-52 sm:w-56 sm:h-56 rounded-xl overflow-hidden border border-amber-200/40 bg-[#070b14]">
                {portraitSrc ? (
                  <>
                    <img
                      src={portraitSrc}
                      alt={currentLine.speaker}
                      draggable={false}
                      className="pixel-art w-full h-full object-cover object-top"
                    />
                    {/* Subtle bottom vignette inside portrait */}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#060911]/65 via-transparent to-transparent pointer-events-none" />

                    {/* Divine Athena golden shimmer sweep & pulse */}
                    {isAthena && (
                      <motion.div
                        animate={{ opacity: [0.1, 0.32, 0.1] }}
                        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                        className="absolute inset-0 bg-gradient-to-tr from-amber-300/0 via-amber-200/40 to-white/15 pointer-events-none"
                      />
                    )}
                  </>
                ) : (
                  /* Stylized Greek Compass & Laurel Emblem for Narrator */
                  <div className="w-full h-full flex flex-col items-center justify-center bg-[radial-gradient(circle_at_center,_rgba(245,158,11,0.2),_#070b14_74%)] relative">
                    <div className="absolute inset-3 rounded-lg border border-amber-400/20 pointer-events-none" />
                    <div className="relative w-24 h-24 rounded-full border-2 border-amber-400/65 bg-[#060911]/85 flex items-center justify-center shadow-[0_0_26px_rgba(245,158,11,0.34)]">
                      <svg
                        viewBox="0 0 80 80"
                        className="absolute inset-0 w-full h-full text-amber-300/75"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M18 58 C10 46, 12 28, 24 18" strokeLinecap="round" />
                        <path d="M62 58 C70 46, 68 28, 56 18" strokeLinecap="round" />
                        <path d="M14 42 L20 40 M15 32 L21 32 M19 23 L25 25" strokeLinecap="round" />
                        <path d="M66 42 L60 40 M65 32 L59 32 M61 23 L55 25" strokeLinecap="round" />
                      </svg>
                      <Compass className="w-9 h-9 text-amber-300" />
                    </div>
                    <span className="mt-3 text-[10px] uppercase tracking-[0.25em] text-amber-300/85 font-bold">
                      Chronicle
                    </span>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </section>

      {/* Animated Dialogue Box (tap anywhere on box to reveal or advance) */}
      <motion.footer
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
        onClick={handleAdvance}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleAdvance();
          }
        }}
        className="relative z-10 p-4 bg-gradient-to-b from-[#0a101f]/95 to-[#050810] border-t border-amber-400/35 shadow-[0_-12px_30px_rgba(0,0,0,0.65)] cursor-pointer"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={`line-${safeIndex}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            <span
              className={`inline-block text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded-full border mb-2 ${style.badge}`}
            >
              {currentLine.speaker}
            </span>

            <p className="text-sm leading-relaxed text-slate-100 min-h-[76px]">
              {fullText.slice(0, revealedCount)}
              {isTyping && (
                <motion.span
                  aria-hidden="true"
                  animate={{ opacity: [1, 0, 1] }}
                  transition={{ duration: 0.7, repeat: Infinity, ease: 'linear' }}
                  className="inline-block w-[2px] h-4 ml-0.5 align-middle bg-amber-300"
                />
              )}
            </p>
          </motion.div>
        </AnimatePresence>

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[10px] text-slate-400">
            <div className="flex items-center gap-1">
              {node.dialogue.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    idx === safeIndex
                      ? 'w-3.5 bg-amber-400 shadow-[0_0_6px_rgba(245,158,11,0.8)]'
                      : idx < safeIndex
                        ? 'w-1.5 bg-amber-400/45'
                        : 'w-1.5 bg-slate-700'
                  }`}
                />
              ))}
            </div>
            <span className="font-bold tabular-nums text-slate-300">
              {safeIndex + 1}/{node.dialogue.length}
            </span>
            <span className="text-slate-600">·</span>
            <span>{isTyping ? 'Tap to reveal' : 'Tap to continue'}</span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleAdvance();
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold text-xs shadow-[0_0_16px_rgba(245,158,11,0.35)] active:scale-95 transition"
          >
            {isTyping ? (
              <>
                Skip <ChevronRight className="w-4 h-4" />
              </>
            ) : isLastLine ? (
              node.kind === 'story' ? (
                <>
                  Continue Voyage <ChevronRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  <Swords className="w-4 h-4" /> Begin Duel
                </>
              )
            ) : (
              <>
                Next <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </motion.footer>
    </motion.div>
  );
}
