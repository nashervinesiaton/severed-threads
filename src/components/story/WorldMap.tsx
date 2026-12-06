import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Compass,
  Lock,
  Sparkles,
} from 'lucide-react';
import { ACT_1_NODES } from '../../data/act1';
import type { StoryNode } from '../../data/act1';
import { sfx } from '../../audio/sfx';

interface WorldMapProps {
  completedIds: string[];
  onSelectNode: (node: StoryNode) => void;
}

type Direction = 'down' | 'left' | 'right' | 'up';

const TILE_SIZE = 48;
const MAP_COLS = 20;
const MAP_ROWS = 24;
const MAP_WIDTH = MAP_COLS * TILE_SIZE;
const MAP_HEIGHT = MAP_ROWS * TILE_SIZE;

// 20 cols x 24 rows:
// W=Water, D=Coastal Dock, S=Sand, G=Grass, P=Cobble/Dirt Trail,
// R=Ancient Ruins Plaza, M=Rocky Cliff, T=Olive Tree (on Grass)
const MAP_GRID = [
  'WWWWWWWWWWWWWWWWWWWW', // 00
  'WWWMMMMMMMMMMMMMMWWW', // 01 - Northern cliffs & Nemean Cave arch at (10,1)
  'WWMMGGGGPPPPGGGGMMWW', // 02 - Cave clearing, Nemean Lion at (10,2)
  'WWMGGTGGPPPPGGTGGMWW', // 03
  'WWMGGGGGGPPGGGGGGMWW', // 04
  'WWMTTTGGGPPGGGTTTMMW', // 05 - Olive groves
  'WWMMGGGGPPPPGGGGMMWW', // 06
  'WWMGGGGGPRRPGGGGGGMW', // 07
  'WWMGGTTGRRRRRRGGGGMW', // 08 - Ancient Greek Ruins courtyard
  'WWMGGGGGRRRRRRGGGGMW', // 09 - Athena's Shrine at (10,9)
  'WWMGGGGGRRRRRRGGTTMW', // 10
  'WWMGGPPPPPGGGGGGTTMW', // 11 - Winding trail down
  'WWMGGPPGGGGTTTGGGGMW', // 12
  'WWMGGPPGGGGTTGGGGGMW', // 13
  'WWSSGPPGGGGGGGGGGSSW', // 14
  'WWSSSPPPPPPGGGGGGSSW', // 15
  'WWSSSSSSSPPPSSSSSSSW', // 16 - Corinthian Raider at (10,16)
  'WWSSSSSSSSPSSSSSSSSW', // 17 - Southern beach
  'WWWSSSSSSSPSSSSSSWWW', // 18
  'WWWWWWSSSSPSSSSWWWWW', // 19
  'WWWWWWWWWWDWWWWWWWWW', // 20 - Coastal Dock
  'WWWWWWWWWWDWWWWWWWWW', // 21 - Player starts at (10,21)
  'WWWWWWWWWWDWWWWWWWWW', // 22
  'WWWWWWWWWWWWWWWWWWWW', // 23
];

const TILE_IMAGES: Record<string, string> = {
  W: './tiles/water.jpg',
  S: './tiles/sand.jpg',
  G: './tiles/grass.jpg',
  P: './tiles/path.jpg',
  M: './tiles/mountain.jpg',
  T: './tiles/tree.jpg',
};

const NODE_POSITIONS: Record<string, { x: number; y: number }> = {
  'corinth-shore': { x: 10, y: 16 },
  'athena-shrine': { x: 10, y: 9 },
  'nemean-cave': { x: 10, y: 2 },
};

const NODE_ACTION_LABELS: Record<string, string> = {
  'corinth-shore': 'Challenge Raider',
  'athena-shrine': 'Enter Shrine',
  'nemean-cave': 'Face Nemean Lion',
};

const DUST_MOTES = [
  { left: '12%', top: '18%', size: 3, duration: 9, delay: 0 },
  { left: '28%', top: '62%', size: 4, duration: 11, delay: 1.8 },
  { left: '46%', top: '34%', size: 3, duration: 10, delay: 3.1 },
  { left: '68%', top: '22%', size: 4, duration: 12, delay: 0.7 },
  { left: '82%', top: '48%', size: 3, duration: 9.5, delay: 2.4 },
  { left: '20%', top: '80%', size: 3, duration: 11.5, delay: 4.2 },
  { left: '58%', top: '74%', size: 4, duration: 10.5, delay: 1.1 },
  { left: '76%', top: '86%', size: 3, duration: 12.5, delay: 3.6 },
  { left: '36%', top: '14%', size: 3, duration: 9.8, delay: 5.0 },
  { left: '90%', top: '30%', size: 3, duration: 11.2, delay: 2.0 },
];

const PILLARS: { x: number; y: number }[] = [
  { x: 8, y: 8 },
  { x: 13, y: 8 },
  { x: 8, y: 10 },
  { x: 13, y: 10 },
];

const TORCHES: { x: number; y: number }[] = [
  { x: 9, y: 8 },
  { x: 12, y: 8 },
  { x: 8, y: 2 },
  { x: 12, y: 2 },
];

const SOLID_TILES = new Set(['W', 'M', 'T']);
const SOLID_PROP_KEYS = new Set([
  ...PILLARS.map((p) => `${p.x},${p.y}`),
  ...TORCHES.map((t) => `${t.x},${t.y}`),
]);

function isRoadTile(tile: string): boolean {
  return tile === 'P' || tile === 'R' || tile === 'D';
}

const DIRECTION_ROW: Record<Direction, number> = {
  down: 0,
  left: 1,
  right: 2,
  up: 3,
};

function getTileAt(x: number, y: number): string {
  return MAP_GRID[y]?.[x] ?? 'W';
}

function HeroSprite({ direction, frame }: { direction: Direction; frame: number }) {
  const row = DIRECTION_ROW[direction];
  const col = frame % 4;
  return (
    <div
      aria-label="Hero"
      className="pixel-art w-[52px] h-[52px] pointer-events-none select-none"
      style={{
        backgroundImage: "url('./sprites/hero.png')",
        backgroundSize: '400% 400%',
        backgroundPosition: `${(col / 3) * 100}% ${(row / 3) * 100}%`,
      }}
    />
  );
}

function OliveTreeProp({ x, y }: { x: number; y: number }) {
  const duration = 3.8 + ((x + y) % 3) * 0.65;
  const delay = ((x * 3 + y * 5) % 7) * 0.35;

  return (
    <div
      className="absolute pointer-events-none"
      style={{
        left: x * TILE_SIZE - 8,
        top: y * TILE_SIZE - 20,
        width: 64,
        height: 64,
        zIndex: y + 2,
      }}
    >
      {/* Subtle ground shadow ellipse */}
      <div className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-11 h-3.5 rounded-full bg-slate-950/50 blur-[2px]" />
      <img
        src="./props/olive-tree.png"
        alt="Olive tree"
        className="pixel-art relative w-full h-full object-contain drop-shadow-md will-change-transform"
        style={{
          transformOrigin: '50% 92%',
          animation: `treeSway ${duration}s ease-in-out ${delay}s infinite`,
        }}
        draggable={false}
      />
    </div>
  );
}

function MarblePillarProp({ x, y }: { x: number; y: number }) {
  return (
    <div
      className="absolute pointer-events-none"
      style={{
        left: x * TILE_SIZE - 2,
        top: y * TILE_SIZE - 24,
        width: 52,
        height: 70,
        zIndex: y + 2,
      }}
    >
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-9 h-3 rounded-full bg-slate-950/50 blur-[2px]" />
      <img
        src="./props/marble-pillar.png"
        alt="Marble pillar"
        className="pixel-art relative w-full h-full object-contain drop-shadow-md"
        draggable={false}
      />
    </div>
  );
}

function TorchProp({ x, y }: { x: number; y: number }) {
  const flickerDelay = ((x + y) % 5) * 0.18;

  return (
    <div
      className="absolute pointer-events-none flex items-end justify-center"
      style={{
        left: x * TILE_SIZE,
        top: y * TILE_SIZE - 14,
        width: TILE_SIZE,
        height: TILE_SIZE + 14,
        zIndex: y + 2,
      }}
    >
      {/* Ground shadow & warm flickering firelight pool */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-3 rounded-full bg-slate-950/55 blur-[1.5px]" />
      <div
        className="absolute -top-1 left-1/2 -translate-x-1/2 w-16 h-16 rounded-full bg-amber-500/25 blur-md"
        style={{ animation: `flameFlicker 1.4s ease-in-out ${flickerDelay}s infinite` }}
      />

      {/* Rising pixel ember sparks */}
      <span
        aria-hidden="true"
        className="absolute top-3 left-[44%] w-1 h-1 bg-amber-300"
        style={{ animation: `emberRise 1.6s linear ${flickerDelay}s infinite` }}
      />
      <span
        aria-hidden="true"
        className="absolute top-4 left-[54%] w-1 h-1 bg-orange-400"
        style={{ animation: `emberRise 1.9s linear ${flickerDelay + 0.65}s infinite` }}
      />

      {/* 16-bit Pixel-Art Greek Bronze Tripod Brazier */}
      <svg
        viewBox="0 0 16 20"
        shapeRendering="crispEdges"
        className="pixel-art relative w-9 h-11 drop-shadow-md"
      >
        {/* Animated Pixel Flame */}
        <g
          style={{
            transformOrigin: '8px 8px',
            animation: `flameFlicker 0.85s ease-in-out ${flickerDelay}s infinite`,
          }}
        >
          <rect x="7" y="1" width="2" height="2" fill="#fef08a" />
          <rect x="6" y="3" width="4" height="2" fill="#facc15" />
          <rect x="5" y="4" width="6" height="3" fill="#f97316" />
          <rect x="7" y="4" width="2" height="3" fill="#fef08a" />
          <rect x="6" y="7" width="4" height="1" fill="#ea580c" />
        </g>

        {/* Bronze Brazier Bowl & Handles */}
        <rect x="3" y="8" width="10" height="1" fill="#78350f" />
        <rect x="4" y="8" width="8" height="1" fill="#d97706" />
        <rect x="4" y="9" width="8" height="2" fill="#92400e" />
        <rect x="5" y="9" width="6" height="1" fill="#b45309" />
        <rect x="5" y="11" width="6" height="1" fill="#451a03" />

        {/* Carved Marble/Stone Tripod Stand & Pedestal */}
        <rect x="6" y="12" width="4" height="1" fill="#78716c" />
        <rect x="7" y="12" width="2" height="4" fill="#a8a29e" />
        <rect x="5" y="13" width="1" height="4" fill="#57534e" />
        <rect x="10" y="13" width="1" height="4" fill="#57534e" />
        <rect x="4" y="17" width="8" height="2" fill="#78716c" />
        <rect x="5" y="17" width="6" height="1" fill="#d6d3d1" />
        <rect x="4" y="18" width="8" height="1" fill="#292524" />
      </svg>
    </div>
  );
}

function CaveEntranceProp({ x, y }: { x: number; y: number }) {
  return (
    <div
      className="absolute pointer-events-none"
      style={{
        left: x * TILE_SIZE - 24,
        top: y * TILE_SIZE - 40,
        width: 96,
        height: 96,
        zIndex: y + 1,
      }}
    >
      <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-20 h-4 rounded-full bg-slate-950/60 blur-[2px]" />
      <img
        src="./props/nemean-cave.png"
        alt="Nemean Cave entrance"
        className="pixel-art relative w-full h-full object-contain drop-shadow-xl"
        draggable={false}
      />
    </div>
  );
}

export function WorldMap({ completedIds, onSelectNode }: WorldMapProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const cameraElRef = useRef<HTMLDivElement>(null);
  const heroElRef = useRef<HTMLDivElement>(null);
  const heroBobElRef = useRef<HTMLDivElement>(null);

  const [viewport, setViewport] = useState({ width: 430, height: 800 });
  const [pos, setPos] = useState({ x: 10, y: 21 });
  const [direction, setDirection] = useState<Direction>('up');
  const [walkFrame, setWalkFrame] = useState(0);
  const [statusMsg, setStatusMsg] = useState('Disembark the dock and explore the island.');

  const viewportSizeRef = useRef({ width: 430, height: 800 });
  const logicalPosRef = useRef({ x: 10, y: 21 });
  const pixelPosRef = useRef({ x: 10 * TILE_SIZE, y: 21 * TILE_SIZE });
  const camPosRef = useRef<{ x: number; y: number } | null>(null);
  const moveSegRef = useRef<{
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    progress: number;
  } | null>(null);
  const heldDpadRef = useRef<[number, number] | null>(null);
  const heldKeysRef = useRef<string[]>([]);
  const walkClockRef = useRef(0);
  const walkFrameRef = useRef(0);

  // Measure full-bleed mobile viewport for exact camera clamping
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const updateSize = () => {
      const next = {
        width: el.clientWidth || 430,
        height: el.clientHeight || 800,
      };
      viewportSizeRef.current = next;
      setViewport(next);
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const getNodeAt = useCallback((x: number, y: number): { node: StoryNode; index: number } | null => {
    const index = ACT_1_NODES.findIndex((n) => {
      const coord = NODE_POSITIONS[n.id];
      return coord && coord.x === x && coord.y === y;
    });
    return index !== -1 ? { node: ACT_1_NODES[index], index } : null;
  }, []);

  const isNodeUnlocked = useCallback(
    (index: number) => index === 0 || completedIds.includes(ACT_1_NODES[index - 1].id),
    [completedIds]
  );

  const adjacentEncounter = useMemo(() => {
    const dirs = [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ];
    for (const [dx, dy] of dirs) {
      const found = getNodeAt(pos.x + dx, pos.y + dy);
      if (found) return found;
    }
    return null;
  }, [pos, getNodeAt]);

  const attemptStep = useCallback(
    (dx: number, dy: number, triggerEncounterOnBump = true): boolean => {
      if (dy < 0) setDirection('up');
      else if (dy > 0) setDirection('down');
      else if (dx < 0) setDirection('left');
      else if (dx > 0) setDirection('right');

      const curr = logicalPosRef.current;
      const nx = curr.x + dx;
      const ny = curr.y + dy;

      if (ny < 0 || ny >= MAP_ROWS || nx < 0 || nx >= MAP_COLS) return false;

      const encounter = getNodeAt(nx, ny);
      if (encounter) {
        if (triggerEncounterOnBump) {
          if (isNodeUnlocked(encounter.index)) {
            sfx.nodeEnter();
            onSelectNode(encounter.node);
          } else {
            sfx.nodeLocked();
            setStatusMsg(`Locked! Clear "${ACT_1_NODES[encounter.index - 1].title}" first.`);
          }
        }
        return false;
      }

      const tile = getTileAt(nx, ny);
      if (SOLID_TILES.has(tile) || SOLID_PROP_KEYS.has(`${nx},${ny}`)) return false;

      logicalPosRef.current = { x: nx, y: ny };
      moveSegRef.current = {
        fromX: curr.x,
        fromY: curr.y,
        toX: nx,
        toY: ny,
        progress: 0,
      };

      setPos({ x: nx, y: ny });
      sfx.step(tile);

      if (tile === 'D') setStatusMsg('Corinthian Dock');
      else if (tile === 'S') setStatusMsg('Sunlit Shore');
      else if (tile === 'R') setStatusMsg('Ruins of Athena');
      else if (tile === 'P') setStatusMsg('Ancient Cobble Trail');
      else setStatusMsg('Shores of Greece');

      return true;
    },
    [getNodeAt, isNodeUnlocked, onSelectNode]
  );

  const attemptStepRef = useRef(attemptStep);
  attemptStepRef.current = attemptStep;

  const getDirForKey = (key: string): [number, number] | null => {
    switch (key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        return [0, -1];
      case 'ArrowDown':
      case 's':
      case 'S':
        return [0, 1];
      case 'ArrowLeft':
      case 'a':
      case 'A':
        return [-1, 0];
      case 'ArrowRight':
      case 'd':
      case 'D':
        return [1, 0];
      default:
        return null;
    }
  };

  const getActiveInputDir = (): [number, number] | null => {
    if (heldDpadRef.current) return heldDpadRef.current;
    if (heldKeysRef.current.length > 0) {
      return getDirForKey(heldKeysRef.current[heldKeysRef.current.length - 1]);
    }
    return null;
  };

  const stopHoldMove = useCallback(() => {
    heldDpadRef.current = null;
  }, []);

  const startHoldMove = useCallback((dx: number, dy: number) => {
    heldDpadRef.current = [dx, dy];
    if (!moveSegRef.current) {
      attemptStepRef.current(dx, dy, true);
    }
  }, []);

  // Smooth 60fps requestAnimationFrame loop for continuous grid movement & camera lerp
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    const TILES_PER_SEC = 5.4;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      let seg = moveSegRef.current;
      if (!seg) {
        const dir = getActiveInputDir();
        if (dir) {
          attemptStepRef.current(dir[0], dir[1], false);
          seg = moveSegRef.current;
        }
      }

      if (seg) {
        seg.progress += dt * TILES_PER_SEC;
        while (seg && seg.progress >= 1) {
          const overflow = seg.progress - 1;
          const nextDir = getActiveInputDir();
          if (nextDir && attemptStepRef.current(nextDir[0], nextDir[1], false)) {
            const nextSeg = moveSegRef.current;
            if (nextSeg) {
              nextSeg.progress = Math.min(0.95, overflow);
            }
            seg = nextSeg;
          } else {
            pixelPosRef.current = {
              x: seg.toX * TILE_SIZE,
              y: seg.toY * TILE_SIZE,
            };
            moveSegRef.current = null;
            seg = null;
            if (walkFrameRef.current !== 0) {
              walkFrameRef.current = 0;
              setWalkFrame(0);
            }
          }
        }

        if (seg) {
          const t = seg.progress;
          pixelPosRef.current = {
            x: (seg.fromX + (seg.toX - seg.fromX) * t) * TILE_SIZE,
            y: (seg.fromY + (seg.toY - seg.fromY) * t) * TILE_SIZE,
          };
          walkClockRef.current += dt * 10.5;
          const nextFrame = Math.floor(walkClockRef.current) % 4;
          if (nextFrame !== walkFrameRef.current) {
            walkFrameRef.current = nextFrame;
            setWalkFrame(nextFrame);
          }
          if (heroBobElRef.current) {
            const bob = -Math.abs(Math.sin(t * Math.PI)) * 2.5;
            heroBobElRef.current.style.transform = `translate3d(0, ${bob.toFixed(2)}px, 0)`;
          }
        } else if (heroBobElRef.current) {
          heroBobElRef.current.style.transform = 'translate3d(0, 0, 0)';
        }
      } else if (heroBobElRef.current) {
        heroBobElRef.current.style.transform = 'translate3d(0, 0, 0)';
      }

      // Smooth damped camera tracking clamped to map bounds
      const vp = viewportSizeRef.current;
      const px = pixelPosRef.current;
      const minCamX = Math.min(0, vp.width - MAP_WIDTH);
      const minCamY = Math.min(0, vp.height - MAP_HEIGHT);
      const targetCamX = Math.max(minCamX, Math.min(0, vp.width / 2 - (px.x + TILE_SIZE / 2)));
      const targetCamY = Math.max(minCamY, Math.min(0, vp.height / 2 - (px.y + TILE_SIZE / 2)));

      if (!camPosRef.current) {
        camPosRef.current = { x: targetCamX, y: targetCamY };
      } else {
        const lerp = 1 - Math.exp(-12 * dt);
        camPosRef.current.x += (targetCamX - camPosRef.current.x) * lerp;
        camPosRef.current.y += (targetCamY - camPosRef.current.y) * lerp;
      }

      if (heroElRef.current) {
        heroElRef.current.style.transform = `translate3d(${px.x.toFixed(2)}px, ${px.y.toFixed(2)}px, 0)`;
      }
      if (cameraElRef.current && camPosRef.current) {
        cameraElRef.current.style.transform = `translate3d(${camPosRef.current.x.toFixed(2)}px, ${camPosRef.current.y.toFixed(2)}px, 0)`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }

      if (e.key === ' ' || e.key === 'Enter') {
        if (!e.repeat && adjacentEncounter) {
          if (isNodeUnlocked(adjacentEncounter.index)) {
            sfx.nodeEnter();
            onSelectNode(adjacentEncounter.node);
          } else {
            sfx.nodeLocked();
            setStatusMsg(`Locked! Clear "${ACT_1_NODES[adjacentEncounter.index - 1].title}" first.`);
          }
        }
        return;
      }

      const dir = getDirForKey(e.key);
      if (!dir) return;

      if (!heldKeysRef.current.includes(e.key)) {
        heldKeysRef.current.push(e.key);
        if (!moveSegRef.current) {
          attemptStepRef.current(dir[0], dir[1], true);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (!getDirForKey(e.key)) return;
      heldKeysRef.current = heldKeysRef.current.filter((k) => k !== e.key);
    };

    const handleBlur = () => {
      heldKeysRef.current = [];
      stopHoldMove();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [adjacentEncounter, isNodeUnlocked, onSelectNode, stopHoldMove]);

  // Keep unused viewport state read for resize re-centering
  void viewport;

  const oliveTrees = useMemo(() => {
    const trees: { x: number; y: number }[] = [];
    MAP_GRID.forEach((row, y) => {
      row.split('').forEach((tile, x) => {
        if (tile === 'T') trees.push({ x, y });
      });
    });
    return trees;
  }, []);

  const canInteract = Boolean(adjacentEncounter && isNodeUnlocked(adjacentEncounter.index));

  return (
    <div
      ref={viewportRef}
      className="relative w-full max-w-[430px] h-full max-h-[932px] overflow-hidden bg-[#0a2a3f] border-x border-amber-500/20 shadow-2xl text-slate-100 select-none"
    >
      {/* CAMERA WORLD CONTAINER (driven at 60fps by requestAnimationFrame) */}
      <div
        ref={cameraElRef}
        className="relative will-change-transform"
        style={{
          width: MAP_WIDTH,
          height: MAP_HEIGHT,
        }}
      >
        {/* LAYER 1: SEAMLESS GROUND (strict 48x48px flush tiles, zero borders/gaps) */}
        <div
          className="grid gap-0"
          style={{
            width: MAP_WIDTH,
            height: MAP_HEIGHT,
            gridTemplateColumns: `repeat(${MAP_COLS}, ${TILE_SIZE}px)`,
            gridTemplateRows: `repeat(${MAP_ROWS}, ${TILE_SIZE}px)`,
          }}
        >
          {MAP_GRID.map((row, y) =>
            row.split('').map((tile, x) => {
              const north = getTileAt(x, y - 1);
              const south = getTileAt(x, y + 1);
              const west = getTileAt(x - 1, y);
              const east = getTileAt(x + 1, y);

              const isWater = tile === 'W' || tile === 'D';
              const touchesLand =
                isWater &&
                [north, south, west, east].some((n) => n !== 'W' && n !== 'D');

              const cliffNorth = tile !== 'M' && north === 'M';
              const cliffWest = tile !== 'M' && west === 'M';
              const cliffEast = tile !== 'M' && east === 'M';

              const sandBorderN = tile === 'S' && (north === 'G' || north === 'P');
              const sandBorderS = tile === 'S' && (south === 'G' || south === 'P');
              const sandBorderW = tile === 'S' && (west === 'G' || west === 'P');
              const sandBorderE = tile === 'S' && (east === 'G' || east === 'P');

              const worldOffset = `${-(x % 4) * TILE_SIZE}px ${-(y % 4) * TILE_SIZE}px`;

              const isHorizontalPath =
                tile === 'P' &&
                (isRoadTile(west) || isRoadTile(east)) &&
                !isRoadTile(north) &&
                !isRoadTile(south);

              const hasGrassDetail = (tile === 'G' || tile === 'T') && (x * 7 + y * 13) % 9 === 0;
              const hasFlowerDetail = tile === 'G' && (x * 11 + y * 3) % 17 === 0;
              const hasCliffPebble = tile === 'M' && (x * 5 + y * 9) % 6 === 0;

              return (
                <div
                  key={`${x}-${y}`}
                  className="relative w-[48px] h-[48px] overflow-hidden"
                >
                  {/* 1. WATER (world-locked 192x192 seamless tiling) */}
                  {isWater && (
                    <div
                      className="pixel-art absolute inset-0"
                      style={{
                        backgroundImage: `url('${TILE_IMAGES.W}')`,
                        backgroundSize: '192px 192px',
                        backgroundPosition: worldOffset,
                      }}
                    />
                  )}

                  {/* 2. SAND (world-locked 192x192 seamless tiling) */}
                  {tile === 'S' && (
                    <div
                      className="pixel-art absolute inset-0"
                      style={{
                        backgroundImage: `url('${TILE_IMAGES.S}')`,
                        backgroundSize: '192px 192px',
                        backgroundPosition: worldOffset,
                      }}
                    />
                  )}

                  {/* 3. GRASS & OLIVE GROVE FLOOR (world-locked 192x192 + soft sage tint) */}
                  {(tile === 'G' || tile === 'T') && (
                    <>
                      <div
                        className="pixel-art absolute inset-0"
                        style={{
                          backgroundImage: `url('${TILE_IMAGES.G}')`,
                          backgroundSize: '192px 192px',
                          backgroundPosition: worldOffset,
                        }}
                      />
                      <div className="absolute inset-0 bg-[#527a34]/20 pointer-events-none" />
                      {hasGrassDetail && (
                        <div
                          className="absolute bottom-2 left-3 w-2 h-1.5 border-l-2 border-r-2 border-[#84b55c]/85 pointer-events-none"
                          style={{
                            transformOrigin: '50% 100%',
                            animation: `grassSway ${2.6 + ((x + y) % 3) * 0.4}s ease-in-out ${((x * 2 + y) % 5) * 0.3}s infinite`,
                          }}
                        />
                      )}
                      {hasFlowerDetail && (
                        <div
                          className="absolute top-3 right-3 flex gap-0.5 pointer-events-none"
                          style={{
                            transformOrigin: '50% 100%',
                            animation: `grassSway 3.1s ease-in-out ${(x % 4) * 0.4}s infinite`,
                          }}
                        >
                          <span className="w-1 h-1 rounded-full bg-amber-200/90" />
                          <span className="w-1 h-1 rounded-full bg-white/85 translate-y-1" />
                        </div>
                      )}
                    </>
                  )}

                  {/* 4. COBBLE TRAIL (center-cropped cobbles + auto-tiled earth edges) */}
                  {tile === 'P' && (
                    <>
                      <div
                        className="pixel-art absolute inset-0"
                        style={{
                          backgroundImage: `url('${TILE_IMAGES.P}')`,
                          backgroundSize: '92px 96px',
                          backgroundPosition: `center ${-(y % 2) * TILE_SIZE}px`,
                          transform: isHorizontalPath ? 'rotate(90deg)' : undefined,
                        }}
                      />
                      {!isRoadTile(north) && (
                        <div className="absolute top-0 inset-x-0 h-1 bg-[#8f7148]/80 pointer-events-none" />
                      )}
                      {!isRoadTile(south) && (
                        <div className="absolute bottom-0 inset-x-0 h-1 bg-[#755a36]/80 pointer-events-none" />
                      )}
                      {!isRoadTile(west) && (
                        <div className="absolute left-0 inset-y-0 w-1 bg-[#8f7148]/80 pointer-events-none" />
                      )}
                      {!isRoadTile(east) && (
                        <div className="absolute right-0 inset-y-0 w-1 bg-[#755a36]/80 pointer-events-none" />
                      )}
                    </>
                  )}

                  {/* 5. ANCIENT GREEK MARBLE RUINS PLAZA */}
                  {tile === 'R' && (
                    <div
                      className={`absolute inset-0 ${
                        (x + y) % 2 === 0 ? 'bg-[#d8ceb8]' : 'bg-[#ccc0a7]'
                      }`}
                    >
                      <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
                        <div className="border-r border-b border-[#9e927c]/45" />
                        <div className="border-b border-[#9e927c]/45" />
                        <div className="border-r border-[#9e927c]/45" />
                        <div />
                      </div>
                      <div className="absolute inset-0 bg-gradient-to-br from-white/15 to-amber-950/10 pointer-events-none" />
                    </div>
                  )}

                  {/* 6. UNIFIED AUTO-TILED ROCKY CLIFFS / MOUNTAINS */}
                  {tile === 'M' && (
                    <div className="absolute inset-0 bg-[#6e6a63]">
                      {/* Subtle rock plateau surface variation */}
                      <div
                        className="absolute inset-0 opacity-35"
                        style={{
                          backgroundImage:
                            'radial-gradient(circle at 28% 30%, #8b857c 0%, transparent 45%), radial-gradient(circle at 75% 65%, #524e48 0%, transparent 50%)',
                        }}
                      />
                      {hasCliffPebble && (
                        <div className="absolute top-2.5 left-3.5 w-2.5 h-1.5 rounded-sm bg-[#8f897f]/70 border-b border-[#44403c]/70 pointer-events-none" />
                      )}

                      {/* Outer plateau rims only where M meets non-M */}
                      {north !== 'M' && (
                        <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-b from-[#a8a29e] to-transparent border-t-2 border-[#292524] pointer-events-none" />
                      )}
                      {west !== 'M' && (
                        <div className="absolute left-0 inset-y-0 w-1.5 bg-gradient-to-r from-[#8d877f] to-transparent border-l-2 border-[#292524] pointer-events-none" />
                      )}
                      {east !== 'M' && (
                        <div className="absolute right-0 inset-y-0 w-1.5 bg-gradient-to-l from-[#44403c] to-transparent border-r-2 border-[#292524] pointer-events-none" />
                      )}

                      {/* Vertical southern cliff face wall */}
                      {south !== 'M' && (
                        <div className="absolute bottom-0 inset-x-0 h-[22px] bg-gradient-to-b from-[#57534e] via-[#44403c] to-[#292524] border-t-2 border-[#948d84]/75 border-b-2 border-[#1c1917] pointer-events-none flex justify-around items-stretch px-1">
                          <span className="w-[1px] bg-[#1c1917]/55" />
                          <span className="w-[1px] bg-[#78716c]/35 translate-y-1" />
                          <span className="w-[1px] bg-[#1c1917]/55" />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Gentle Aegean water shimmer & rolling pixel wave crests */}
                  {isWater && (
                    <>
                      <div className="absolute inset-0 bg-sky-900/15 pointer-events-none" />
                      <div
                        className="absolute inset-0 bg-gradient-to-tr from-transparent via-cyan-200/30 to-transparent pointer-events-none"
                        style={{
                          animation: `waterShimmer 3.6s ease-in-out ${((x + y) % 4) * 0.7}s infinite`,
                        }}
                      />
                      {(x * 5 + y * 7) % 5 === 0 && (
                        <div
                          className="absolute top-4 left-2 w-4 h-[2px] rounded-full bg-cyan-100/70 pointer-events-none"
                          style={{
                            animation: `waterCrest 3.2s ease-in-out ${((x + y) % 5) * 0.55}s infinite`,
                          }}
                        />
                      )}
                      {(x * 3 + y * 11) % 7 === 0 && (
                        <div
                          className="absolute bottom-3 right-2 w-3 h-[2px] rounded-full bg-sky-100/55 pointer-events-none"
                          style={{
                            animation: `waterCrest 4.0s ease-in-out ${((x * 2 + y) % 4) * 0.6}s infinite`,
                          }}
                        />
                      )}
                    </>
                  )}

                  {/* Water-meets-land animated shoreline foam */}
                  {touchesLand && (
                    <>
                      {north !== 'W' && north !== 'D' && (
                        <div
                          className="absolute top-0 inset-x-0 h-2.5 bg-gradient-to-b from-cyan-100/60 via-teal-200/30 to-transparent pointer-events-none"
                          style={{ animation: `shoreLap 2.8s ease-in-out ${(x % 3) * 0.4}s infinite` }}
                        />
                      )}
                      {south !== 'W' && south !== 'D' && (
                        <div
                          className="absolute bottom-0 inset-x-0 h-2.5 bg-gradient-to-t from-cyan-100/60 via-teal-200/30 to-transparent pointer-events-none"
                          style={{ animation: `shoreLap 2.8s ease-in-out ${(x % 3) * 0.4 + 0.5}s infinite` }}
                        />
                      )}
                      {west !== 'W' && west !== 'D' && (
                        <div
                          className="absolute left-0 inset-y-0 w-2.5 bg-gradient-to-r from-cyan-100/60 via-teal-200/30 to-transparent pointer-events-none"
                          style={{ animation: `shoreLap 3.0s ease-in-out ${(y % 3) * 0.4}s infinite` }}
                        />
                      )}
                      {east !== 'W' && east !== 'D' && (
                        <div
                          className="absolute right-0 inset-y-0 w-2.5 bg-gradient-to-l from-cyan-100/60 via-teal-200/30 to-transparent pointer-events-none"
                          style={{ animation: `shoreLap 3.0s ease-in-out ${(y % 3) * 0.4 + 0.4}s infinite` }}
                        />
                      )}
                    </>
                  )}

                  {/* Cliff-meets-ground elevation shadow */}
                  {cliffNorth && (
                    <div className="absolute top-0 inset-x-0 h-4 bg-gradient-to-b from-slate-950/65 to-transparent pointer-events-none" />
                  )}
                  {cliffWest && (
                    <div className="absolute left-0 inset-y-0 w-3 bg-gradient-to-r from-slate-950/45 to-transparent pointer-events-none" />
                  )}
                  {cliffEast && (
                    <div className="absolute right-0 inset-y-0 w-3 bg-gradient-to-l from-slate-950/45 to-transparent pointer-events-none" />
                  )}

                  {/* Sand-meets-grass soft transition */}
                  {sandBorderN && (
                    <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-b from-emerald-950/25 to-transparent pointer-events-none" />
                  )}
                  {sandBorderS && (
                    <div className="absolute bottom-0 inset-x-0 h-2 bg-gradient-to-t from-emerald-950/25 to-transparent pointer-events-none" />
                  )}
                  {sandBorderW && (
                    <div className="absolute left-0 inset-y-0 w-2 bg-gradient-to-r from-emerald-950/25 to-transparent pointer-events-none" />
                  )}
                  {sandBorderE && (
                    <div className="absolute right-0 inset-y-0 w-2 bg-gradient-to-l from-emerald-950/25 to-transparent pointer-events-none" />
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* LAYER 2: PROPS & LANDMARKS (Coastal Dock, Trees, Pillars, Torches, Cave) */}
        {/* Coastal Dock wooden pier at (10,20)..(10,22) */}
        <div
          className="absolute pointer-events-none"
          style={{
            left: 10 * TILE_SIZE + 2,
            top: 20 * TILE_SIZE - 4,
            width: 44,
            height: TILE_SIZE * 3 + 4,
            zIndex: 5,
          }}
        >
          <div className="w-full h-full bg-[#784b2a] border-x-2 border-b-2 border-[#3e2310] shadow-lg flex flex-col justify-between py-1">
            {Array.from({ length: 12 }).map((_, idx) => (
              <div key={idx} className="w-full h-[2px] bg-[#4c2d16]/80" />
            ))}
          </div>
          {/* Mooring posts */}
          <div className="absolute top-2 -left-1 w-2.5 h-3.5 rounded-sm bg-[#4a2b13] border border-[#241205]" />
          <div className="absolute top-2 -right-1 w-2.5 h-3.5 rounded-sm bg-[#4a2b13] border border-[#241205]" />
          <div className="absolute bottom-2 -left-1 w-2.5 h-3.5 rounded-sm bg-[#4a2b13] border border-[#241205]" />
          <div className="absolute bottom-2 -right-1 w-2.5 h-3.5 rounded-sm bg-[#4a2b13] border border-[#241205]" />
        </div>

        {/* Nemean Cave Entrance carved into cliff at (10,1) */}
        <CaveEntranceProp x={10} y={1} />

        {/* Olive Groves */}
        {oliveTrees.map((t) => (
          <OliveTreeProp key={`tree-${t.x}-${t.y}`} x={t.x} y={t.y} />
        ))}

        {/* Ancient Greek Marble Pillars */}
        {PILLARS.map((p) => (
          <MarblePillarProp key={`pillar-${p.x}-${p.y}`} x={p.x} y={p.y} />
        ))}

        {/* Flickering Torches */}
        {TORCHES.map((t) => (
          <TorchProp key={`torch-${t.x}-${t.y}`} x={t.x} y={t.y} />
        ))}

        {/* LAYER 3: ENTITIES (Encounters + Player HeroSprite) */}
        {ACT_1_NODES.map((node, index) => {
          const coord = NODE_POSITIONS[node.id];
          if (!coord) return null;

          const unlocked = isNodeUnlocked(index);
          const done = completedIds.includes(node.id);
          const isAdjacent = adjacentEncounter?.node.id === node.id;

          return (
            <div
              key={node.id}
              className="absolute flex items-center justify-center pointer-events-none"
              style={{
                left: coord.x * TILE_SIZE,
                top: coord.y * TILE_SIZE,
                width: TILE_SIZE,
                height: TILE_SIZE,
                zIndex: isAdjacent ? 40 : coord.y + 3,
              }}
            >
              {/* Ground shadow ellipse */}
              <div
                className={`absolute bottom-0.5 rounded-full bg-slate-950/60 blur-[1.5px] ${
                  node.id === 'nemean-cave' ? 'w-11 h-3.5' : 'w-8 h-3'
                }`}
              />

              {/* Floating Action Label Pill when standing adjacent */}
              {isAdjacent && (
                <div
                  className={`absolute ${
                    unlocked && !done ? '-top-14' : '-top-10'
                  } left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-0.5 rounded-full backdrop-blur-md text-[10px] font-bold tracking-wide shadow-lg z-20 ${
                    unlocked
                      ? 'bg-slate-950/85 border border-amber-400/70 text-amber-200'
                      : 'bg-slate-950/85 border border-slate-600 text-slate-400'
                  }`}
                >
                  {unlocked ? (NODE_ACTION_LABELS[node.id] ?? node.title) : 'Locked'}
                </div>
              )}

              {/* Bobbing "!" Quest / Boss Indicator */}
              {unlocked && !done && (
                <div className="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-amber-400 border-2 border-amber-950 text-slate-950 text-[11px] font-black leading-none shadow-lg animate-bounce z-10">
                  !
                </div>
              )}

              {/* Cleared Checkmark or Locked Badge */}
              {done && (
                <div className="absolute -top-2.5 -right-1 w-5 h-5 rounded-full bg-emerald-500 border border-emerald-950 text-slate-950 flex items-center justify-center shadow-md z-10">
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
              )}
              {!unlocked && !done && (
                <div className="absolute -top-2.5 -right-1 w-5 h-5 rounded-full bg-slate-800 border border-slate-600 text-slate-400 flex items-center justify-center shadow-md z-10">
                  <Lock className="w-2.5 h-2.5" />
                </div>
              )}

              {/* 16-bit Pixel Art Sprites per encounter */}
              {node.id === 'corinth-shore' && (
                <img
                  src="./sprites/raider.png"
                  alt="Corinthian Raider"
                  draggable={false}
                  className={`pixel-art relative w-[54px] h-[54px] -mt-2 object-contain drop-shadow-md transition-opacity ${
                    done ? 'opacity-65 grayscale-[30%]' : unlocked ? 'opacity-100' : 'opacity-60'
                  }`}
                />
              )}

              {node.id === 'athena-shrine' && (
                <div className="relative flex items-center justify-center -mt-2">
                  {/* Soft golden aura glow behind Athena */}
                  <div
                    className={`absolute w-12 h-12 rounded-full blur-md transition-opacity ${
                      unlocked && !done
                        ? 'bg-amber-300/45 animate-pulse'
                        : done
                          ? 'bg-emerald-400/20'
                          : 'bg-amber-300/15'
                    }`}
                  />
                  <img
                    src="./sprites/athena.png"
                    alt="Athena"
                    draggable={false}
                    className={`pixel-art relative w-[54px] h-[54px] object-contain drop-shadow-[0_0_8px_rgba(251,191,36,0.5)] transition-opacity ${
                      done ? 'opacity-75' : unlocked ? 'opacity-100' : 'opacity-60'
                    }`}
                  />
                </div>
              )}

              {node.id === 'nemean-cave' && (
                <div className="relative flex items-center justify-center -mt-3">
                  {unlocked && !done && (
                    <div className="absolute w-14 h-14 rounded-full bg-amber-500/30 blur-md animate-pulse" />
                  )}
                  <img
                    src="./sprites/nemean-lion.png"
                    alt="The Nemean Lion"
                    draggable={false}
                    className={`pixel-art relative w-[60px] h-[60px] object-contain drop-shadow-lg transition-opacity ${
                      done
                        ? 'opacity-65 grayscale-[35%]'
                        : unlocked
                          ? 'opacity-100 animate-[bossBreathe_2.8s_ease-in-out_infinite]'
                          : 'opacity-60'
                    }`}
                  />
                </div>
              )}
            </div>
          );
        })}

        {/* Player HeroSprite with 60fps requestAnimationFrame interpolation & stride bob */}
        <div
          ref={heroElRef}
          className="absolute top-0 left-0 flex items-center justify-center pointer-events-none will-change-transform"
          style={{
            width: TILE_SIZE,
            height: TILE_SIZE,
            zIndex: pos.y + 4,
          }}
        >
          <div className="absolute bottom-0.5 w-7 h-2.5 rounded-full bg-slate-950/60 blur-[1px]" />
          <div ref={heroBobElRef} className="-mt-2 will-change-transform">
            <HeroSprite direction={direction} frame={walkFrame} />
          </div>
        </div>

        {/* Drifting cloud shadows across the island */}
        <div
          aria-hidden="true"
          className="absolute top-28 left-0 w-52 h-24 rounded-full bg-slate-950/15 blur-2xl pointer-events-none"
          style={{ zIndex: 45, animation: 'cloudDrift 34s linear 0s infinite' }}
        />
        <div
          aria-hidden="true"
          className="absolute top-[520px] left-0 w-64 h-28 rounded-full bg-slate-950/15 blur-2xl pointer-events-none"
          style={{ zIndex: 45, animation: 'cloudDrift 42s linear 14s infinite' }}
        />
      </div>

      {/* MEDITERRANEAN ATMOSPHERE: Warm Sunlight Vignette, Seabirds & Drifting Golden Dust Motes */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-20 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 86% 8%, rgba(251, 191, 36, 0.18), transparent 52%), radial-gradient(circle at 50% 50%, transparent 56%, rgba(4, 10, 22, 0.42) 100%)',
        }}
      />
      <div aria-hidden="true" className="absolute inset-0 z-20 pointer-events-none overflow-hidden">
        <svg
          viewBox="0 0 24 12"
          className="absolute top-[18%] left-0 w-5 h-2.5 text-slate-100/75 drop-shadow"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          style={{ animation: 'birdGlide 18s linear 1s infinite' }}
        >
          <path d="M1 8 Q6 2 12 7 Q18 2 23 8" strokeLinecap="round" />
        </svg>
        <svg
          viewBox="0 0 24 12"
          className="absolute top-[62%] left-0 w-4 h-2 text-slate-100/65 drop-shadow"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          style={{ animation: 'birdGlide 22s linear 9s infinite' }}
        >
          <path d="M1 8 Q6 2 12 7 Q18 2 23 8" strokeLinecap="round" />
        </svg>
      </div>
      <div aria-hidden="true" className="absolute inset-0 z-20 pointer-events-none overflow-hidden">
        {DUST_MOTES.map((mote, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-amber-200/75 shadow-[0_0_6px_rgba(251,191,36,0.75)]"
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

      {/* FLOATING TOP GLASSMORPHIC HUD */}
      <div className="absolute top-3 left-3 right-3 z-30 pointer-events-none flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-950/60 backdrop-blur-md border border-amber-300/20 shadow-lg">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/35 flex items-center justify-center shrink-0 text-amber-300">
            <Compass className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-widest text-amber-300/90 font-bold leading-tight">
              Act I • Shores of Greece
            </p>
            <p className="text-xs font-semibold text-slate-100 truncate">
              {adjacentEncounter ? adjacentEncounter.node.title : statusMsg}
            </p>
          </div>
        </div>

        <span className="shrink-0 text-[11px] px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-300/30 text-amber-200 font-bold tabular-nums">
          {completedIds.length}/{ACT_1_NODES.length}
        </span>
      </div>

      {/* FLOATING BOTTOM CONTROLS (D-Pad bottom-left, Glowing Interact bottom-right) */}
      <div className="absolute bottom-4 left-4 right-4 z-30 pointer-events-none flex items-end justify-between">
        {/* Compact Translucent Mobile D-Pad */}
        <div className="pointer-events-auto grid grid-cols-3 gap-1 p-1.5 rounded-2xl bg-slate-950/55 backdrop-blur-sm border border-white/15 shadow-xl touch-none">
          <div />
          <button
            type="button"
            aria-label="Move Up"
            onPointerDown={(e) => {
              e.preventDefault();
              startHoldMove(0, -1);
            }}
            onPointerUp={stopHoldMove}
            onPointerLeave={stopHoldMove}
            onPointerCancel={stopHoldMove}
            className="w-9 h-9 rounded-lg bg-slate-900/50 hover:bg-slate-800/70 active:bg-amber-400/90 active:text-slate-950 border border-white/10 flex items-center justify-center text-slate-100 transition touch-none"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <div />

          <button
            type="button"
            aria-label="Move Left"
            onPointerDown={(e) => {
              e.preventDefault();
              startHoldMove(-1, 0);
            }}
            onPointerUp={stopHoldMove}
            onPointerLeave={stopHoldMove}
            onPointerCancel={stopHoldMove}
            className="w-9 h-9 rounded-lg bg-slate-900/50 hover:bg-slate-800/70 active:bg-amber-400/90 active:text-slate-950 border border-white/10 flex items-center justify-center text-slate-100 transition touch-none"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="w-9 h-9 rounded-lg bg-slate-950/30 border border-white/5 flex items-center justify-center">
            <div className="w-2 h-2 rounded-full bg-amber-400/45" />
          </div>
          <button
            type="button"
            aria-label="Move Right"
            onPointerDown={(e) => {
              e.preventDefault();
              startHoldMove(1, 0);
            }}
            onPointerUp={stopHoldMove}
            onPointerLeave={stopHoldMove}
            onPointerCancel={stopHoldMove}
            className="w-9 h-9 rounded-lg bg-slate-900/50 hover:bg-slate-800/70 active:bg-amber-400/90 active:text-slate-950 border border-white/10 flex items-center justify-center text-slate-100 transition touch-none"
          >
            <ArrowRight className="w-4 h-4" />
          </button>

          <div />
          <button
            type="button"
            aria-label="Move Down"
            onPointerDown={(e) => {
              e.preventDefault();
              startHoldMove(0, 1);
            }}
            onPointerUp={stopHoldMove}
            onPointerLeave={stopHoldMove}
            onPointerCancel={stopHoldMove}
            className="w-9 h-9 rounded-lg bg-slate-900/50 hover:bg-slate-800/70 active:bg-amber-400/90 active:text-slate-950 border border-white/10 flex items-center justify-center text-slate-100 transition touch-none"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <div />
        </div>

        {/* Glowing Golden Interact Button */}
        <button
          type="button"
          disabled={!canInteract}
          onClick={() => {
            if (adjacentEncounter && isNodeUnlocked(adjacentEncounter.index)) {
              sfx.nodeEnter();
              onSelectNode(adjacentEncounter.node);
            }
          }}
          className={`pointer-events-auto h-14 px-5 rounded-2xl font-extrabold text-xs tracking-wide uppercase flex items-center gap-2 transition-all ${
            canInteract
              ? 'bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 text-slate-950 border border-amber-100/80 shadow-[0_0_24px_rgba(245,158,11,0.75)] active:scale-95 animate-pulse'
              : 'bg-slate-950/50 backdrop-blur-md text-slate-400 border border-white/15'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          {adjacentEncounter
            ? isNodeUnlocked(adjacentEncounter.index)
              ? 'Interact'
              : 'Locked'
            : 'Explore'}
        </button>
      </div>
    </div>
  );
}
