export interface DialogueLine {
  speaker: string;
  text: string;
}

export interface StoryNode {
  id: string;
  title: string;
  subtitle: string;
  kind: 'duel' | 'story' | 'boss';
  enemyName?: string;
  dialogue: DialogueLine[];
}

export const ACT_1_NODES: StoryNode[] = [
  {
    id: 'corinth-shore',
    title: 'Shores of Corinth',
    subtitle: 'Node 1 • First Skirmish',
    kind: 'duel',
    enemyName: 'Corinthian Raider',
    dialogue: [
      {
        speaker: 'Narrator',
        text: 'Salt spray stings your face as your trireme scrapes onto the rocky beach. Your thread of fate hangs severed—invisible even to Olympus.',
      },
      {
        speaker: 'Corinthian Raider',
        text: 'A ship with no god’s banner? Then the gods won’t care if we take your cargo. Draw your cards, stranger!',
      },
    ],
  },
  {
    id: 'athena-shrine',
    title: 'Shrine of the Owl',
    subtitle: 'Node 2 • Divine Encounter',
    kind: 'story',
    dialogue: [
      {
        speaker: 'Athena',
        text: 'Curious. The Fates cannot see your future, mortal—and yet here you stand.',
      },
      {
        speaker: 'Athena',
        text: 'The Nemean Lion terrorizes the pass ahead. Take my blessing, and remember: reckless Hubris invites Nemesis.',
      },
    ],
  },
  {
    id: 'nemean-cave',
    title: 'The Nemean Cave',
    subtitle: 'Node 3 • Act I Boss',
    kind: 'boss',
    enemyName: 'The Nemean Lion',
    dialogue: [
      {
        speaker: 'Narrator',
        text: 'Bones litter the cavern mouth. A low roar vibrates through the stone as golden eyes ignite in the dark.',
      },
      {
        speaker: 'The Nemean Lion',
        text: 'ROAAAAR! (Defeat the beast to clear Act I.)',
      },
    ],
  },
];