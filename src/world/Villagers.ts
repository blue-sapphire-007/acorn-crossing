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

export type ArrivalWave = 'start' | 'florin_family' | 'sweetpea' | 'poppyseed_house' | 'thorne_house';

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

const LAKE_X = 0;
const LAKE_Y = 0;
const NORTH_MEADOW_X = CELL_W;
const NORTH_MEADOW_Y = 0;
const POST_X = CELL_W * 2;
const POST_Y = 0;
const EAST_MEADOW_X = CELL_W * 2;
const EAST_MEADOW_Y = CELL_H;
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
    arrivalWave: 'florin_family',
    x: LAKE_X + 1095,
    y: LAKE_Y + 738,
    displayHeight: 116,
    bioLines: [
      'Fisher from Pineknot River & husband',
      'of Chrysanthemum. Lives in a cozy',
      'lakeside cottage by Pinecone Lake.'
    ],
    dialogue: [
      'Florin: "Fine day for a cast! We built our family cottage right here on the shore of Pinecone Lake."',
      'Florin: "Thanks for setting up that Mailbox — it let us write ahead before we moved in!"',
      'Florin: "Now that our family lives by the lake, watch your Mailbox for a letter from Sweetpea!"'
    ]
  },
  {
    id: 'chrysanthemum',
    name: 'Chrysanthemum',
    role: 'Farmer',
    textureKey: 'npc_chrysanthemum',
    arrivalWave: 'florin_family',
    x: LAKE_X + 1228,
    y: LAKE_Y + 778,
    displayHeight: 114,
    bioLines: [
      "Farmer and Florin's wife, mother of",
      'Poppyseed and Cliff. Lives with her',
      'family by Pinecone Lake.'
    ],
    dialogue: [
      'Chrysanthemum: "Hello, little sprout! The soil by Pinecone Lake is wonderful for my herb boxes."',
      'Chrysanthemum: "I brought extra berries from our old farm — take a few whenever you visit our cottage!"',
      'Chrysanthemum: "Our daughter Poppyseed wants to build in the sunny clearing just right of our house!"'
    ]
  },
  {
    id: 'cliff',
    name: 'Cliff',
    role: 'Animal Tamer',
    textureKey: 'npc_cliff',
    arrivalWave: 'florin_family',
    x: LAKE_X + 1432,
    y: LAKE_Y + 754,
    displayHeight: 108,
    bioLines: [
      'Dreams of becoming the best animal',
      'tamer in the world. Lives at Florin’s',
      'lakeside cottage; trades tamed pets!'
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
    x: POST_X + 1215,
    y: POST_Y + 640,
    displayHeight: 116,
    bioLines: [
      'Traveling merchant who visits once',
      'every 5 days (mails the day before!).',
      'Buys & sells goods for gold coins.'
    ],
    dialogue: [
      'Sweetpea: "Welcome to Sweetpea’s Traveling Post! What a cozy little village you’re building!"',
      'Sweetpea: "I visit once every 5 days — always check your Mailbox the day before I roll into town!"'
    ]
  },
  {
    id: 'poppyseed',
    name: 'Poppyseed',
    role: 'Gardener',
    textureKey: 'npc_poppyseed',
    arrivalWave: 'poppyseed_house',
    x: NORTH_MEADOW_X + 755,
    y: NORTH_MEADOW_Y + 565,
    displayHeight: 112,
    bioLines: [
      'Gardener who loves everything flower-',
      'related. Lives with Chestnut in the',
      "clearing just right of Florin's house."
    ],
    dialogue: [
      'Poppyseed: "Oh, look at our flower cottage! It’s right in the sunny clearing east of Mom and Dad’s lakeside house!"',
      'Poppyseed: "Glad our letter reached your Mailbox in time! I’m planting daisies all around our porch."',
      'Poppyseed: "Drop by anytime — Chestnut hangs his lantern out front so you can spot us from the sky!"'
    ]
  },
  {
    id: 'chestnut',
    name: 'Chestnut',
    role: 'Adventurer',
    textureKey: 'npc_chestnut',
    arrivalWave: 'poppyseed_house',
    x: NORTH_MEADOW_X + 1005,
    y: NORTH_MEADOW_Y + 558,
    displayHeight: 114,
    bioLines: [
      "Adventurer and Poppyseed's boyfriend.",
      'Lives with Poppyseed in the meadow',
      "clearing to the right of Florin's house."
    ],
    dialogue: [
      'Chestnut: "A fellow explorer! Sweetpea told us an acorn flew out of Valley Oak Metropolis to start a village!"',
      'Chestnut: "Our cottage sits right between Pinecone Lake and Sweetpea’s Post — perfect basecamp for adventures!"',
      'Chestnut: "Fly Maple Leaf high to clear the fog around every meadow and spot all our cottages on your map!"'
    ]
  },
  {
    id: 'thorne',
    name: 'Mistress Thorne',
    role: 'Seamstress',
    textureKey: 'npc_thorne',
    arrivalWave: 'thorne_house',
    x: EAST_MEADOW_X + 755,
    y: EAST_MEADOW_Y + 568,
    displayHeight: 118,
    bioLines: [
      'Mother of Lady Cicada & Twig. Skilled',
      'seamstress living in the clearing',
      "just under Sweetpea's Traveling Post."
    ],
    dialogue: [
      'Mistress Thorne: "What a lovely clearing just south of Sweetpea’s Post — easy to pick up fresh cloth every 5 days!"',
      'Mistress Thorne: "Lady Cicada and I drafted a pattern for a Warm Crimson Cloak — craft it in [Tab] to block winter cold!"',
      'Mistress Thorne: "My son Twig already has our stone chimney smoking with a kettle of berry stew."'
    ]
  },
  {
    id: 'cicada',
    name: 'Lady Cicada',
    role: 'Clothing Designer',
    textureKey: 'npc_cicada',
    arrivalWave: 'thorne_house',
    x: EAST_MEADOW_X + 898,
    y: EAST_MEADOW_Y + 586,
    displayHeight: 116,
    bioLines: [
      "Thorne's older daughter & Twig's older",
      'sister. Designs fine woodland clothes',
      "at Thorne's cottage under Sweetpea's Post."
    ],
    dialogue: [
      'Lady Cicada: "Darling, that acorn cap is iconic — add a fur-trimmed crimson cloak and you’ll be unstoppable!"',
      'Lady Cicada: "Mother and I unlocked the Warm Crimson Cloak recipe in your Crafting Journal [Tab]!"',
      'Lady Cicada: "Do stop by our crimson-awning atelier whenever you stroll south from Sweetpea’s Post."'
    ]
  },
  {
    id: 'twig',
    name: 'Twig',
    role: 'Aspiring Chef',
    textureKey: 'npc_twig',
    arrivalWave: 'thorne_house',
    x: EAST_MEADOW_X + 1012,
    y: EAST_MEADOW_Y + 558,
    displayHeight: 110,
    bioLines: [
      "Cicada's younger brother & Thorne's son.",
      'Aspiring chef cooking up berry stew at',
      "Thorne's cottage under Sweetpea's Post."
    ],
    dialogue: [
      'Twig: "Ooh, fresh mushrooms and woodland berries! Welcome to Thorne’s Cottage — I’m Twig, future master chef!"',
      'Twig: "I taught you my Berry & Herb Stew recipe in [Tab]! Cook 2 Berries, 1 Mushroom & 1 Pine Needle by a Campfire!"',
      'Twig: "Next up I want to invent pinecone pancakes… once I figure out how to crack a pinecone."'
    ]
  }
];

export const VILLAGER_BY_ID: Record<VillagerId, VillagerDef> = Object.fromEntries(
  VILLAGERS.map((v) => [v.id, v])
) as Record<VillagerId, VillagerDef>;
