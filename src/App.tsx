import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Volume2, VolumeX } from 'lucide-react';
import { sfx } from './audio/sfx';
import { DuelBoard } from './components/board/DuelBoard';
import { TitleScreen } from './components/story/TitleScreen';
import { WorldMap } from './components/story/WorldMap';
import { DialogueScreen } from './components/story/DialogueScreen';
import { useDuelStore } from './engine/duelStore';
import type { StoryNode } from './data/act1';

type Screen = 'title' | 'map' | 'dialogue' | 'duel';

export default function App() {
  const [screen, setScreen] = useState<Screen>('title');
  const [activeNode, setActiveNode] = useState<StoryNode | null>(null);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [isMuted, setIsMuted] = useState(() => sfx.isMuted());
  const startDuel = useDuelStore((s) => s.startDuel);
  const bossId = useDuelStore((s) => s.bossId);

  useEffect(() => {
    return sfx.subscribeMute(setIsMuted);
  }, []);

  useEffect(() => {
    if (screen === 'title') sfx.setBgm('title');
    else if (screen === 'map' || screen === 'dialogue') sfx.setBgm('explore');
    else if (screen === 'duel') sfx.setBgm(bossId === 'nemean-lion' ? 'boss' : 'duel');
  }, [screen, bossId]);

  const handleSelectNode = (node: StoryNode) => {
    setActiveNode(node);
    setScreen('dialogue');
  };

  const handleFinishDialogue = () => {
    if (!activeNode) return;

    if (activeNode.kind === 'story') {
      if (!completedIds.includes(activeNode.id)) {
        setCompletedIds((prev) => [...prev, activeNode.id]);
      }
      setScreen('map');
    } else {
      startDuel(activeNode.id === 'nemean-cave' ? 'nemean-lion' : undefined);
      setScreen('duel');
    }
  };

  const handleReturnToMap = (won: boolean) => {
    if (won && activeNode && !completedIds.includes(activeNode.id)) {
      setCompletedIds((prev) => [...prev, activeNode.id]);
    }
    setScreen('map');
  };

  return (
    <main className="relative h-dvh w-full flex items-center justify-center bg-[#05070a] overflow-hidden">
      {screen !== 'duel' && (
        <button
          type="button"
          aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
          title={isMuted ? 'Unmute audio' : 'Mute audio'}
          onClick={() => sfx.setMuted(!isMuted)}
          className="fixed top-3 right-3 z-50 w-8 h-8 rounded-full bg-slate-950/85 border border-amber-500/35 text-amber-200 hover:border-amber-300 flex items-center justify-center shadow-lg backdrop-blur-sm transition"
        >
          {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      )}
      <AnimatePresence mode="wait">
        {screen === 'title' && (
          <motion.div
            key="title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.28 }}
            className="w-full h-full flex items-center justify-center"
          >
            <TitleScreen onStartVoyage={() => setScreen('map')} />
          </motion.div>
        )}

        {screen === 'map' && (
          <motion.div
            key="map"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28 }}
            className="w-full h-full flex items-center justify-center"
          >
            <WorldMap completedIds={completedIds} onSelectNode={handleSelectNode} />
          </motion.div>
        )}

        {screen === 'dialogue' && activeNode && (
          <motion.div
            key="dialogue"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="w-full h-full flex items-center justify-center"
          >
            <DialogueScreen
              node={activeNode}
              onBack={() => setScreen('map')}
              onFinishDialogue={handleFinishDialogue}
            />
          </motion.div>
        )}

        {screen === 'duel' && (
          <motion.div
            key="duel"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="w-full h-full flex items-center justify-center"
          >
            <DuelBoard onReturnToMap={handleReturnToMap} />
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}