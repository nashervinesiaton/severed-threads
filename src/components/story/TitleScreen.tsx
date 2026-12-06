import { motion } from 'motion/react';
import { ChevronRight, Compass } from 'lucide-react';
import { sfx } from '../../audio/sfx';

interface TitleScreenProps {
  onStartVoyage: () => void;
}

const AMBIENT_MOTES = [
  { left: '14%', top: '22%', size: 3, duration: 8.5, delay: 0.2 },
  { left: '28%', top: '72%', size: 4, duration: 10.5, delay: 1.4 },
  { left: '44%', top: '16%', size: 3, duration: 9.2, delay: 2.8 },
  { left: '66%', top: '32%', size: 4, duration: 11.0, delay: 0.8 },
  { left: '82%', top: '64%', size: 3, duration: 9.8, delay: 2.1 },
  { left: '22%', top: '48%', size: 3, duration: 10.8, delay: 3.5 },
  { left: '74%', top: '82%', size: 4, duration: 12.0, delay: 1.1 },
  { left: '54%', top: '56%', size: 3, duration: 9.4, delay: 4.0 },
  { left: '88%', top: '18%', size: 3, duration: 11.4, delay: 2.6 },
];

function GreekMeanderStrip() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 16"
      className="w-full h-3.5 text-amber-500/45"
      preserveAspectRatio="none"
    >
      <defs>
        <pattern id="greek-meander" width="24" height="16" patternUnits="userSpaceOnUse">
          <path
            d="M0 14 H18 V2 H6 V10 H14 V6 H10 M18 14 H24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="square"
          />
        </pattern>
      </defs>
      <rect width="360" height="16" fill="url(#greek-meander)" />
    </svg>
  );
}

export function TitleScreen({ onStartVoyage }: TitleScreenProps) {
  return (
    <div className="relative flex flex-col justify-between w-full max-w-[430px] h-dvh max-h-[932px] bg-[#0B1120] border-x border-amber-500/30 shadow-2xl overflow-hidden text-slate-100 select-none">
      {/* Midnight-navy & obsidian radial atmosphere */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 40%, rgba(245, 158, 11, 0.2), transparent 55%), radial-gradient(circle at 50% 50%, transparent 45%, rgba(3, 6, 14, 0.85) 100%)',
        }}
      />

      {/* Subtle geometric temple rings behind emblem */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full border border-amber-500/10 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 w-60 h-60 rounded-full border border-amber-400/15 pointer-events-none"
      />

      {/* Ambient drifting golden dust motes */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
        {AMBIENT_MOTES.map((mote, idx) => (
          <span
            key={idx}
            className="absolute rounded-full bg-amber-300/75 shadow-[0_0_8px_rgba(245,158,11,0.75)]"
            style={{
              left: mote.left,
              top: mote.top,
              width: mote.size,
              height: mote.size,
              animation: `dustDrift ${mote.duration}s ease-in-out ${mote.delay}s infinite`,
            }}
          />
        ))}
      </div>

      {/* Inner bronze/gold ornamental border */}
      <div
        aria-hidden="true"
        className="absolute inset-2.5 rounded-2xl border border-amber-500/20 pointer-events-none"
      />

      {/* Top Greek Meander Trim */}
      <div className="relative z-10 px-4 pt-4">
        <GreekMeanderStrip />
      </div>

      {/* Center Mythological Emblem & Title */}
      <section className="relative z-10 flex-1 flex flex-col items-center justify-center px-7 text-center">
        {/* Soft radial golden glow pulsing behind emblem */}
        <motion.div
          animate={{ opacity: [0.4, 0.75, 0.4], scale: [0.94, 1.06, 0.94] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-24 w-52 h-52 rounded-full bg-amber-500/25 blur-2xl pointer-events-none"
        />

        {/* Severed Thread Medallion Emblem */}
        <motion.div
          initial={{ scale: 0.78, opacity: 0, y: 14 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          className="relative mb-6 w-28 h-28 rounded-full border-2 border-amber-400/75 bg-gradient-to-b from-[#1a2238] to-[#080c17] flex items-center justify-center shadow-[0_0_32px_rgba(245,158,11,0.35)]"
        >
          <div className="absolute inset-1.5 rounded-full border border-amber-300/35 pointer-events-none" />
          <svg
            viewBox="0 0 80 80"
            className="w-16 h-16 text-amber-300 drop-shadow-[0_0_10px_rgba(245,158,11,0.6)]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
          >
            {/* Laurel wreath arcs */}
            <path d="M18 58 C10 44, 13 24, 27 14" strokeLinecap="round" opacity="0.7" />
            <path d="M62 58 C70 44, 67 24, 53 14" strokeLinecap="round" opacity="0.7" />
            {/* Fate ring & severed golden thread */}
            <circle cx="40" cy="40" r="17" strokeOpacity="0.45" strokeWidth="1.5" />
            <path d="M26 54 L37 43" stroke="#F59E0B" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M43 37 L54 26" stroke="#FCD34D" strokeWidth="2.8" strokeLinecap="round" />
            {/* Sever flash spark */}
            <path d="M37 35 L43 45 M35 42 L45 38" stroke="#FEF3C7" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </motion.div>

        {/* Subtitle Badge */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16, duration: 0.45 }}
          className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-500/10 border border-amber-400/35 mb-3"
        >
          <span className="w-1.5 h-1.5 rotate-45 bg-amber-400" />
          <span className="text-[10px] font-extrabold uppercase tracking-[0.24em] text-amber-300">
            Act I • Shores of Greece
          </span>
          <span className="w-1.5 h-1.5 rotate-45 bg-amber-400" />
        </motion.div>

        {/* Prominent Mythological Title */}
        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.28, duration: 0.5 }}
          className="text-3xl font-black uppercase tracking-[0.14em] leading-tight bg-gradient-to-b from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-transparent drop-shadow-[0_2px_12px_rgba(245,158,11,0.3)]"
        >
          The Severed
          <br />
          Thread
        </motion.h1>

        {/* Ornamental Divider & Tagline */}
        <motion.div
          initial={{ opacity: 0, scaleX: 0.7 }}
          animate={{ opacity: 1, scaleX: 1 }}
          transition={{ delay: 0.4, duration: 0.45 }}
          className="mt-4 flex items-center gap-3 w-48"
        >
          <div className="h-px flex-1 bg-gradient-to-r from-transparent to-amber-500/60" />
          <span className="w-2 h-2 rotate-45 border border-amber-400 bg-amber-500/30" />
          <div className="h-px flex-1 bg-gradient-to-l from-transparent to-amber-500/60" />
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.48, duration: 0.5 }}
          className="mt-3 text-xs text-slate-300/85 max-w-[260px] leading-relaxed"
        >
          Unbound from the Loom of Fate, challenge legends across the Aegean.
        </motion.p>
      </section>

      {/* Bottom CTA & Meander Trim */}
      <footer className="relative z-10 px-6 pb-5 flex flex-col items-center gap-4">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.58, type: 'spring', stiffness: 280, damping: 24 }}
          className="relative w-full"
        >
          {/* Gentle breathing glow behind CTA */}
          <motion.div
            animate={{ opacity: [0.35, 0.75, 0.35], scale: [0.98, 1.02, 0.98] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -inset-1 rounded-2xl bg-amber-500/35 blur-md pointer-events-none"
          />

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              sfx.uiStart();
              onStartVoyage();
            }}
            className="relative w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:from-amber-400 hover:via-amber-300 hover:to-amber-400 border border-amber-200/80 text-slate-950 font-black text-sm uppercase tracking-[0.16em] shadow-xl flex items-center justify-center gap-2 cursor-pointer"
          >
            <Compass className="w-4 h-4 stroke-[2.5]" />
            Start Voyage
            <ChevronRight className="w-4 h-4 stroke-[2.75]" />
          </motion.button>
        </motion.div>

        <GreekMeanderStrip />
      </footer>
    </div>
  );
}
