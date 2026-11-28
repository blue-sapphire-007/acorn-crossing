import { CELL_W, CELL_H } from './WorldLayout.ts';

export type VillagerId =
  | 'claud'
  | 'florin'
  | 'chrysanthemum'
  | 'cliff'
  | 'sweetpea'
  | 'poppyseed'
  | 'chestnut'
  | 'thorne'
  | 'cicada'
  | 'twig';

export type ArrivalWave = 'start' | 'chapter2' | 'sweetpea' | 'post_sweetpea';

export interface VillagerDef {
  id: VillagerId;
  name: string;
  role: string;
  textureKey: string;
  arrivalWave: ArrivalWave;
  x: number;
  y: number;
  displayHeight: number;
  bioLines: string[];
  dialogue: string[];
}

const HOME_X = CELL_W;
const HOME_Y = CELL_H;
const POST_X = CELL_W * 2;
const POST_Y = CELL_H;
const BOOT_X = 0;
const BOOT_Y = CELL_H * 2;

export const VILLAGERS: VillagerDef[] = [
  {
    id: 'claud',
    name: 'Claud',
    role: 'Old Craftsman',
    textureKey: 'npc_claud',
    arrivalWave: 'start',
    x: BOOT_X + 1235,
    y: BOOT_Y + 610,
    displayHeight: 118,
    bioLines: [
      'Wise craftsman living in a rubber boot',
      'in the south-west woods. Teaches',
      'house-building & village crafting.'
    ],
    dialogue: []
  },
  {
    id: 'florin',
    name: 'Florin',
    role: 'Fisher',
    textureKey: 'npc_florin',
    arrivalWave: 'chapter2',
    x: HOME_X + 492,
    y: HOME_Y + 525,
    displayHeight: 116,
    bioLines: [
      'Fisher from Pineknot River & husband',
      'of Chrysanthemum. Father of Poppyseed',
      'and Cliff. Moves in during Chapter 2.'
    ],
    dialogue: [
      'Florin: "Fine day for a cast! Back on Pineknot River I used to catch minnows big as pinecones."',
      'Florin: "Chrysanthemum, Cliff, and I love your clearing — it’s already feeling like a real village!"',
      'Florin: "Once a few more folks settle in, I bet Sweetpea the traveling merchant will start stopping by."'
    ]
  },
  {
    id: 'chrysanthemum',
    name: 'Chrysanthemum',
    role: 'Farmer',
    textureKey: 'npc_chrysanthemum',
    arrivalWave: 'chapter2',
    x: HOME_X + 612,
    y: HOME_Y + 538,
    displayHeight: 114,
    bioLines: [
      "Farmer and Florin's wife, mother of",
      'Poppyseed and Cliff. Moves to your',
      'clearing with family in Chapter 2.'
    ],
    dialogue: [
      'Chrysanthemum: "Hello, little sprout! Even in the frost, good soil remembers the warmth of spring."',
      'Chrysanthemum: "I brought extra berries and seeds from our old farm — take a few whenever you visit!"',
      'Chrysanthemum: "Our daughter Poppyseed will adore this meadow once she and Chestnut move in."'
    ]
  },
  {
    id: 'cliff',
    name: 'Cliff',
    role: 'Animal Tamer',
    textureKey: 'npc_cliff',
    arrivalWave: 'chapter2',
    x: HOME_X + 548,
    y: HOME_Y + 592,
    displayHeight: 108,
    bioLines: [
      'Dreams of becoming the best animal',
      'tamer in the world. Lives with Florin',
      '& Chrysanthemum. Trade with him for pets!'
    ],
    dialogue: [
      'Cliff: "Hey! I’m Cliff — future world’s greatest animal tamer! Maple Leaf has amazing wing form!"',
      'Cliff: "I’ve been gently taming a shy woodland mouse named Pip. Bring 5 Berries & 5 Seeds to adopt him!"',
      'Cliff: "Pip stays right by your side year-round — even through winter snow!"'
    ]
  },
  {
    id: 'sweetpea',
    name: 'Sweetpea',
    role: 'Traveling Merchant',
    textureKey: 'npc_sweetpea',
    arrivalWave: 'sweetpea',
    x: POST_X + 865,
    y: POST_Y + 515,
    displayHeight: 116,
    bioLines: [
      'Traveling merchant who visits weekly',
      'once 3–5 villagers live here. Buys &',
      'sells goods for gold coins!'
    ],
    dialogue: [
      'Sweetpea: "Welcome to Sweetpea’s Traveling Post! What a cozy little village you’re building!"',
      'Sweetpea: "I travel through every week to buy your extras and stock you up for the seasons ahead."'
    ]
  },
  {
    id: 'poppyseed',
    name: 'Poppyseed',
    role: 'Gardener',
    textureKey: 'npc_poppyseed',
    arrivalWave: 'post_sweetpea',
    x: HOME_X + 868,
    y: HOME_Y + 756,
    displayHeight: 112,
    bioLines: [
      'Gardener who loves everything flower-',
      'related. Daughter of Florin & Chrysanthemum;',
      'moves in with Chestnut after Sweetpea visits.'
    ],
    dialogue: [
      'Poppyseed: "Oh, look at these wildflowers! Chestnut and I hurried over as soon as Sweetpea told us about you!"',
      'Poppyseed: "Mom and Dad are right across the clearing — having the whole family together is a dream!"',
      'Poppyseed: "I’m planting daisies all along the south path so travelers can smell our village from afar."'
    ]
  },
  {
    id: 'chestnut',
    name: 'Chestnut',
    role: 'Adventurer',
    textureKey: 'npc_chestnut',
    arrivalWave: 'post_sweetpea',
    x: HOME_X + 948,
    y: HOME_Y + 742,
    displayHeight: 114,
    bioLines: [
      "Adventurer and Poppyseed's boyfriend.",
      'Decided to move to your village right',
      "after Sweetpea's first visit."
    ],
    dialogue: [
      'Chestnut: "A fellow explorer! Sweetpea said an acorn flew out of Valley Oak Metropolis to start a settlement!"',
      'Chestnut: "Poppyseed and I couldn’t resist joining. Fly Maple Leaf high to clear the fog around every meadow!"',
      'Chestnut: "Watch out when spring warms up — big squirrels roam the woods early in the morning."'
    ]
  },
  {
    id: 'thorne',
    name: 'Mistress Thorne',
    role: 'Seamstress',
    textureKey: 'npc_thorne',
    arrivalWave: 'post_sweetpea',
    x: HOME_X + 1225,
    y: HOME_Y + 725,
    displayHeight: 118,
    bioLines: [
      'Mother of Lady Cicada & Twig. Skilled',
      'seamstress from the bustling city who',
      'moved here after Sweetpea visited.'
    ],
    dialogue: [
      'Mistress Thorne: "What peaceful woodland air — a welcome change from the bustling city."',
      'Mistress Thorne: "Lady Cicada and I drafted a pattern for a Warm Crimson Cloak — craft it in [Tab] to block winter cold!"',
      'Mistress Thorne: "My son Twig is already foraging for herbs and berries to cook up a storm."'
    ]
  },
  {
    id: 'cicada',
    name: 'Lady Cicada',
    role: 'Clothing Designer',
    textureKey: 'npc_cicada',
    arrivalWave: 'post_sweetpea',
    x: HOME_X + 1312,
    y: HOME_Y + 708,
    displayHeight: 116,
    bioLines: [
      "Thorne's older daughter & Twig's older",
      'sister. Designs beautiful clothes with',
      'her mom; moved in after Sweetpea visited.'
    ],
    dialogue: [
      'Lady Cicada: "Darling, that acorn cap is simply iconic — add a fur-trimmed crimson cloak and you’ll be unstoppable!"',
      'Lady Cicada: "Mother and I unlocked the Warm Crimson Cloak recipe in your Crafting Journal [Tab]!"',
      'Lady Cicada: "Every villager here has such charming style — I’m sketching outfits for the whole clearing."'
    ]
  },
  {
    id: 'twig',
    name: 'Twig',
    role: 'Aspiring Chef',
    textureKey: 'npc_twig',
    arrivalWave: 'post_sweetpea',
    x: HOME_X + 1272,
    y: HOME_Y + 788,
    displayHeight: 110,
    bioLines: [
      "Cicada's younger brother & Thorne's son.",
      'Dreams of becoming a chef; collects herbs',
      '& berries and teaches cooking recipes.'
    ],
    dialogue: [
      'Twig: "Ooh, fresh mushrooms and woodland berries! I’m Twig — I’m going to be the best chef in Acornacopia!"',
      'Twig: "I taught you my Berry & Herb Stew recipe in [Tab]! Cook 2 Berries, 1 Mushroom & 1 Pine Needle by a Campfire!"',
      'Twig: "Next up I want to invent pinecone pancakes… once I figure out how to crack a pinecone."'
    ]
  }
];

export const VILLAGER_BY_ID: Record<VillagerId, VillagerDef> = Object.fromEntries(
  VILLAGERS.map((v) => [v.id, v])
) as Record<VillagerId, VillagerDef>;
