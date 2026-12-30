import { GameApp } from '../engine/GameApp.ts';
import type { Scene } from '../engine/GameApp.ts';
import { InventorySystem, ITEMS } from '../systems/InventorySystem.ts';
import type { BagSlot, ItemId } from '../systems/InventorySystem.ts';
import { CraftingSystem, PHASE1_RECIPES, PHASE2_RECIPES } from '../systems/CraftingSystem.ts';
import type { CraftingRecipe } from '../systems/CraftingSystem.ts';
import { StorybookHUD, getSellPrice } from '../ui/StorybookHUD.ts';
import type { MailboxLetterView, PlaceableItemId, ShopOffer } from '../ui/StorybookHUD.ts';
import { FogOfWar } from '../systems/FogOfWar.ts';
import { CollageMap } from '../ui/CollageMap.ts';
import { NotebookModal } from '../ui/NotebookModal.ts';
import { TouchControls } from '../ui/TouchControls.ts';
import { TimeSystem } from '../systems/TimeSystem.ts';
import type { Season } from '../systems/TimeSystem.ts';
import { WORLD_W, WORLD_H, CELL_W, CELL_H, LANDMARKS, POINTS, VILLAGER_HOUSES, WorldBackground, isWalkable, pointInBlocker, generateZoneSpawns, seededRandom } from '../world/WorldLayout.ts';
import type { Blocker, VillagerHouseId } from '../world/WorldLayout.ts';
import { VILLAGERS, VILLAGER_BY_ID } from '../world/Villagers.ts';
import type { VillagerId } from '../world/Villagers.ts';

const SWEETPEA_VISIT_INTERVAL = 5;

type MailKind = 'florin_family' | 'sweetpea' | 'poppyseed_house' | 'thorne_house';

interface MailLetter {
  id: string;
  kind: MailKind;
  sender: string;
  subject: string;
  body: string;
  daySent: number;
  arrivalDay: number;
  read: boolean;
}

interface WorldProp {
  id: string;
  kind: 'forage' | 'scenery' | 'tent' | 'npc' | 'campfire' | 'mailbox';
  itemType?: ItemId;
  textureKey: string;
  x: number;
  y: number;
  displayHeight: number;
  flipX?: boolean;
  charges: number;
  maxCharges: number;
  respawnTimer: number;
  winterDormant?: boolean;
  label?: string;
}

type InteriorFurnitureKind = 'sleeping_bag' | 'storage_box' | 'big_box';

interface PlacedFurniture {
  id: string;
  kind: InteriorFurnitureKind;
  room: 'tent' | 'house';
  x: number;
  y: number;
}

interface Hotspot {
  id: string;
  x: number;
  y: number;
  radius: number;
  badge: string;
  prompt: string;
  onInteract: () => void;
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface FloatingLeaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  scale: number;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface Snowflake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  swayPhase: number;
  swaySpeed: number;
  alpha: number;
}

const CLAUD_LINES = [
  "Claud: \"Well I'll be — a young sprout out this far! Name's Claud. I've lived in these woods for… well, who knows how long.\"",
  "Claud: \"Used to be a craftsman and an adventurer myself, once upon a season. My old rubber boot keeps the damp right off my shell.\"",
  "Claud: \"Pinecone Lake's up north-west. Good water, though don't tumble in — acorns float, just not with much dignity.\"",
  "Claud: \"Fog rolls thick past the meadows. Fly Maple Leaf up high and you'll spot landmarks from much further off.\"",
  "Claud: \"Come back when you're ready to build proper shelter — I still remember a trick or two for making useful things.\""
];

const CLAUD_CHAPTER2_TIPS = [
  "Claud: \"Take that Flimsy Shovel up to the base of the giant oak tree here and press [E] to hollow out your Basic House!\"",
  "Claud: \"Once the oak base is hollowed out, open [Tab] → Chapter 2 to craft a Flimsy Door (10 Sticks, 5 Grass) and fit it on!\"",
  "Claud: \"A Campfire (10 Stone, 6 Sticks) keeps the winter chill off your shell — and lets you roast Grilled Mushrooms right beside it!\"",
  "Claud: \"That Flimsy Axe helps you chop an extra stick whenever you gather sticks, and a Big Box holds 10 full stacks!\""
];

const TENT_BOUNDS = { minX: 430, maxX: 850, minY: 350, maxY: 540 } as const;

const TENT_SLEEPING_BAG = {
  x: 525,
  y: 425,
  // Covers the full visual sleeping bag footprint up to the back/left tent walls so Acorn cannot walk through or under it
  blocker: { kind: 'rect' as const, x: 420, y: 320, w: 196, h: 124 }
};

const TENT_STORAGE_BOX = {
  x: 755,
  y: 420,
  // Covers the full storage basket footprint up to the back/right tent walls so Acorn cannot walk through or under it
  blocker: { kind: 'rect' as const, x: 678, y: 320, w: 182, h: 118 }
};

const TENT_BIG_BOX = {
  x: 642,
  y: 382,
  blocker: { kind: 'rect' as const, x: 582, y: 320, w: 120, h: 78 }
};

const HOUSE_BOUNDS = { minX: 375, maxX: 905, minY: 380, maxY: 595 } as const;

const HOUSE_SLEEPING_BAG = {
  x: 465,
  y: 478,
  blocker: { kind: 'rect' as const, x: 360, y: 382, w: 192, h: 112 }
};

const HOUSE_STORAGE_BOX = {
  x: 615,
  y: 422,
  blocker: { kind: 'rect' as const, x: 545, y: 345, w: 135, h: 92 }
};

const HOUSE_BIG_BOX = {
  x: 825,
  y: 486,
  blocker: { kind: 'rect' as const, x: 745, y: 392, w: 175, h: 110 }
};

/** Normalized (u, v) polygon tracing the braided front rim and exterior front wall of storage_box.png. */
const STORAGE_BOX_FRONT_RIM: readonly [number, number][] = [
  [0.000, 0.247],
  [0.045, 0.275],
  [0.102, 0.328],
  [0.170, 0.376],
  [0.249, 0.410],
  [0.351, 0.441],
  [0.501, 0.456],
  [0.651, 0.441],
  [0.753, 0.410],
  [0.832, 0.376],
  [0.900, 0.328],
  [0.957, 0.268],
  [1.000, 0.240],
  [1.000, 1.000],
  [0.000, 1.000]
];

/** Normalized (u, v) polygon tracing the front braided rim & exterior walls of big_box.png (520x430). */
const BIG_BOX_FRONT_RIM: readonly [number, number][] = [
  [0.000, 0.330],
  [0.035, 0.350],
  [0.180, 0.435],
  [0.330, 0.520],
  [0.435, 0.562],
  [0.560, 0.495],
  [0.740, 0.390],
  [0.920, 0.285],
  [1.000, 0.235],
  [1.000, 1.000],
  [0.000, 1.000]
];

/** Per-count normalized positions (u, v, sizeFractionOfHeight, rotationRad) for 1–5 stored stacks inside the basket. */
const STORAGE_BOX_ITEM_LAYOUTS: Record<number, readonly [number, number, number, number][]> = {
  1: [[0.50, 0.30, 0.50, -0.05]],
  2: [
    [0.36, 0.31, 0.47, -0.12],
    [0.64, 0.31, 0.47, 0.12]
  ],
  3: [
    [0.50, 0.24, 0.45, 0.02],
    [0.34, 0.33, 0.46, -0.12],
    [0.66, 0.33, 0.46, 0.12]
  ],
  4: [
    [0.37, 0.23, 0.43, -0.10],
    [0.63, 0.23, 0.43, 0.10],
    [0.33, 0.35, 0.45, -0.06],
    [0.67, 0.35, 0.45, 0.08]
  ],
  5: [
    [0.30, 0.25, 0.41, -0.14],
    [0.50, 0.21, 0.43, 0.02],
    [0.70, 0.25, 0.41, 0.14],
    [0.38, 0.35, 0.44, -0.08],
    [0.62, 0.35, 0.44, 0.09]
  ]
};

/** Normalized interior positions for up to 10 stored stacks inside big_box.png. */
const BIG_BOX_ITEM_SLOTS: readonly [number, number, number, number][] = [
  [0.54, 0.23, 0.34, 0.04],
  [0.36, 0.29, 0.34, -0.10],
  [0.70, 0.27, 0.33, 0.12],
  [0.24, 0.36, 0.33, -0.14],
  [0.48, 0.35, 0.35, -0.03],
  [0.64, 0.37, 0.34, 0.08],
  [0.79, 0.31, 0.31, 0.14],
  [0.34, 0.43, 0.34, -0.08],
  [0.54, 0.44, 0.34, 0.05],
  [0.44, 0.48, 0.33, -0.04]
];

export class ClearingScene implements Scene {
  public readonly key = 'ClearingScene';
  private app!: GameApp;
  private inventory!: InventorySystem;
  private crafting!: CraftingSystem;
  private hud!: StorybookHUD;
  private background!: WorldBackground;
  private fog!: FogOfWar;
  private map!: CollageMap;
  private notebook!: NotebookModal;
  private timeSystem!: TimeSystem;

  // Expanded 3x3 playable world (home clearing in the centre)
  private readonly worldWidth: number = WORLD_W;
  private readonly worldHeight: number = WORLD_H;

  // Camera state
  private camX: number = POINTS.playerStart.x;
  private camY: number = POINTS.playerStart.y;
  private camZoom: number = 1.0;

  // Acorn protagonist state
  private player = {
    x: POINTS.playerStart.x,
    y: POINTS.playerStart.y,
    facingLeft: false,
    walkPhase: 0,
    isMoving: false,
    stepSoundTimer: 0,
    dustTimer: 0,
    health: 100,
    maxHealth: 100,
    hunger: 92,
    maxHunger: 100
  };

  // Maple Leaf (Chipping Sparrow companion) state
  private sparrow = {
    x: POINTS.sparrowStart.x,
    y: POINTS.sparrowStart.y,
    facingLeft: true,
    health: 100,
    maxHealth: 100,
    energy: 88,
    maxEnergy: 100,
    summoning: false,
    summonFromX: 0,
    summonFromY: 0,
    summonTargetX: 0,
    summonTargetY: 0,
    summonProgress: 0,
    isMounted: false,
    isFlying: false,
    altitude: 0,
    targetAltitude: 0,
    flapPhase: 0
  };

  private props: WorldProp[] = [];
  private dust: DustParticle[] = [];
  private fallingLeaves: FloatingLeaf[] = [];
  private popups: FloatingPopup[] = [];
  private snowflakes: Snowflake[] = [];
  private snowPatches: { x: number; y: number; rx: number; ry: number; alpha: number }[] = [];
  private tentBuilt: boolean = false;
  private tentPos: { x: number; y: number } | null = null;
  private sleepingBagPlaced: boolean = false;
  private storageBoxPlaced: boolean = false;
  private bigBoxPlaced: boolean = false;
  private placedFurniture: PlacedFurniture[] = [];
  private pendingDestroy: { key: string; expiresAt: number } | null = null;
  private storageInventory!: InventorySystem;
  private bigStorageInventory!: InventorySystem;
  private coins: number = 30;
  private metClaud: boolean = false;
  private visitedBoot: boolean = false;
  private interior: 'none' | 'tent' | 'boot' | 'house' = 'none';
  private savedOutdoorPos: { x: number; y: number } = { x: POINTS.playerStart.x, y: POINTS.playerStart.y };
  private toastMessage: string = '';
  private toastTimer: number = 0;
  private sceneTime: number = 0;
  private touchControls!: TouchControls;
  private sleepCooldown: number = 0;
  private sleepAnim: {
    timer: number;
    duration: number;
    didAdvance: boolean;
    startX: number;
    startY: number;
    bagX: number;
    bagY: number;
    newDay: number;
    newSeason: string;
  } | null = null;
  private discovered: Set<string> = new Set(['home']);
  private claudLineIndex: number = 0;
  private claudChapter2TipIndex: number = 0;
  private hotspots: Hotspot[] = [];

  // Storyline progression state (Chapters 1 → 2 → 3 per slideshow)
  private chapter2RecipesUnlocked: boolean = false;
  private claudVisitingClearing: boolean = false;
  private claudChapter2Gifted: boolean = false;
  private treeHollowed: boolean = false;
  private basicHouseBuilt: boolean = false;
  private campfirePos: { x: number; y: number } | null = null;
  private coldWarned: boolean = false;
  private claudSpringTalked: boolean = false;
  private mailboxPlaced: boolean = false;
  private mailboxPos: { x: number; y: number } | null = null;
  private mailLetters: MailLetter[] = [];
  private builtHouses: Set<VillagerHouseId> = new Set();

  // Village NPCs & Companion Pet state (from character design sheets)
  private activeVillagers: Set<VillagerId> = new Set(['claud']);
  private metVillagers: Set<VillagerId> = new Set();
  private villagerDialogueIdx: Map<VillagerId, number> = new Map();
  private villagerGiftedToday: Set<VillagerId> = new Set();
  private chapter2FamilyArrived: boolean = false;
  private metSweetpea: boolean = false;
  private poppyseedHouseArrived: boolean = false;
  private thorneHouseArrived: boolean = false;
  private sweetpeaVisitingToday: boolean = false;
  private sweetpeaEverVisited: boolean = false;
  private sweetpeaNextVisitDay: number | null = null;
  private twigRecipeUnlocked: boolean = false;
  private thorneRecipeUnlocked: boolean = false;
  private hasPetMouse: boolean = false;
  private petMouse = { x: POINTS.playerStart.x - 42, y: POINTS.playerStart.y + 18, facing: 1 as 1 | -1, hopPhase: 0 };

  /** Story progression flags. Sweetpea visits once every 5 days after mailing your Mailbox the day before. */
  private storyFlags = {
    sweetpeaArrived: false
  };

  public init(app: GameApp): void {
    this.app = app;
  }

  public enter(): void {
    this.inventory = new InventorySystem(10, true);
    this.storageInventory = new InventorySystem(5, false);
    this.bigStorageInventory = new InventorySystem(10, false);
    this.crafting = new CraftingSystem(this.inventory);
    this.hud = new StorybookHUD(this.app, this.inventory, this.crafting);
    this.background = new WorldBackground(this.app);
    this.fog = new FogOfWar();
    this.map = new CollageMap(this.app);
    this.notebook = new NotebookModal(this.app, this.map);
    this.touchControls = new TouchControls(this.app.canvas);
    this.timeSystem = new TimeSystem();

    this.tentBuilt = false;
    this.tentPos = null;
    this.sleepingBagPlaced = false;
    this.storageBoxPlaced = false;
    this.bigBoxPlaced = false;
    this.placedFurniture = [];
    this.pendingDestroy = null;
    this.coins = 30;
    this.metClaud = false;
    this.visitedBoot = false;
    this.interior = 'none';
    this.props = [];
    this.dust = [];
    this.popups = [];
    this.fallingLeaves = [];
    this.snowflakes = [];
    this.snowPatches = [];
    this.discovered = new Set(['home']);
    this.claudLineIndex = 0;
    this.claudChapter2TipIndex = 0;
    this.chapter2RecipesUnlocked = false;
    this.claudVisitingClearing = false;
    this.claudChapter2Gifted = false;
    this.treeHollowed = false;
    this.basicHouseBuilt = false;
    this.campfirePos = null;
    this.coldWarned = false;
    this.claudSpringTalked = false;
    this.mailboxPlaced = false;
    this.mailboxPos = null;
    this.mailLetters = [];
    this.builtHouses = new Set();

    this.activeVillagers = new Set(['claud']);
    this.metVillagers = new Set();
    this.villagerDialogueIdx = new Map();
    this.villagerGiftedToday = new Set();
    this.chapter2FamilyArrived = false;
    this.metSweetpea = false;
    this.poppyseedHouseArrived = false;
    this.thorneHouseArrived = false;
    this.sweetpeaVisitingToday = false;
    this.sweetpeaEverVisited = false;
    this.sweetpeaNextVisitDay = null;
    this.twigRecipeUnlocked = false;
    this.thorneRecipeUnlocked = false;
    this.hasPetMouse = false;
    this.petMouse = { x: POINTS.playerStart.x - 42, y: POINTS.playerStart.y + 18, facing: 1, hopPhase: 0 };

    // Debug / later-chapter hooks: ?sweetpea=1, ?winter=1, ?spring=1, ?village=1, ?day=15
    const params = new URLSearchParams(window.location.search);
    this.storyFlags.sweetpeaArrived = params.get('sweetpea') === '1';
    if (params.get('sweetpea') === '1') {
      this.sweetpeaVisitingToday = true;
      this.sweetpeaEverVisited = true;
      this.sweetpeaNextVisitDay = this.timeSystem.getTotalDay();
    }
    if (params.get('village') === '1') {
      this.timeSystem.month = 3;
      this.timeSystem.day = 3;
      this.chapter2RecipesUnlocked = true;
      this.basicHouseBuilt = true;
      this.treeHollowed = true;
      this.mailboxPlaced = true;
      this.mailboxPos = { x: POINTS.mailboxSpot.x, y: POINTS.mailboxSpot.y };
      this.storyFlags.sweetpeaArrived = true;
      this.sweetpeaVisitingToday = true;
      this.sweetpeaEverVisited = true;
      this.sweetpeaNextVisitDay = this.timeSystem.getTotalDay();
      this.metSweetpea = true;
      this.chapter2FamilyArrived = true;
      this.poppyseedHouseArrived = true;
      this.thorneHouseArrived = true;
      this.builtHouses.add('florin');
      this.builtHouses.add('poppyseed');
      this.builtHouses.add('thorne');
      for (const v of VILLAGERS) this.activeVillagers.add(v.id);
      this.mailLetters.push({
        id: 'welcome_village',
        kind: 'thorne_house',
        sender: 'Your Village Neighbors',
        subject: 'Settled Into Our Cottages!',
        body: "Florin's family is cozy by Pinecone Lake, Poppyseed & Chestnut are right of Florin's, and Thorne's Cottage is under Sweetpea's Post!",
        daySent: this.timeSystem.getTotalDay() - 1,
        arrivalDay: this.timeSystem.getTotalDay(),
        read: true
      });
    } else if (params.get('spring') === '1') {
      this.timeSystem.month = 3;
      this.timeSystem.day = 1;
      this.chapter2RecipesUnlocked = true;
    } else if (params.get('winter') === '1') {
      this.timeSystem.month = 2;
      this.timeSystem.day = 1;
      this.claudVisitingClearing = true;
    } else if (params.has('day')) {
      const parsedDay = Number(params.get('day'));
      if (Number.isFinite(parsedDay) && parsedDay >= 1 && parsedDay <= 15) {
        this.timeSystem.day = Math.floor(parsedDay);
      }
    }

    this.populateClearing();
    this.populateWorld();
    if (this.mailboxPlaced && this.mailboxPos) {
      this.props.push({
        id: 'clearing_mailbox',
        kind: 'mailbox',
        textureKey: 'mailbox',
        x: this.mailboxPos.x,
        y: this.mailboxPos.y,
        displayHeight: 112,
        charges: 1,
        maxCharges: 1,
        respawnTimer: 0,
        label: 'Village Mailbox'
      });
    }
    if (this.sweetpeaVisitingToday) {
      this.activeVillagers.add('sweetpea');
    }
    this.syncVillagerProps();
    this.markWinterDormancy();
    this.applySeasonToWorld();
    this.buildHotspots();

    // The home clearing is already known; the rest of the woods start under fog
    this.fog.reveal(POINTS.playerStart.x + 100, POINTS.playerStart.y - 60, 760);

    // Gentle drifting autumn leaves across the canopy (wrapped around the camera)
    for (let i = 0; i < 18; i++) {
      this.fallingLeaves.push({
        x: this.camX + (Math.random() - 0.5) * 1800,
        y: this.camY + (Math.random() - 0.5) * 1100,
        vx: 18 + Math.random() * 22,
        vy: 24 + Math.random() * 20,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 1.8,
        scale: 0.08 + Math.random() * 0.06
      });
    }

    // Layered winter snowflakes (wrapped around the camera view when snowing)
    for (let i = 0; i < 120; i++) {
      const depth = 0.45 + Math.random() * 0.95;
      this.snowflakes.push({
        x: this.camX + (Math.random() - 0.5) * 1800,
        y: this.camY + (Math.random() - 0.5) * 1100,
        vx: -14 - Math.random() * 22 * depth,
        vy: (32 + Math.random() * 44) * depth,
        radius: 1.6 + depth * 2.4,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 1.1 + Math.random() * 1.6,
        alpha: 0.45 + Math.random() * 0.48
      });
    }

    // Soft painterly snowdrifts scattered across the 3x3 world for Winter ground atmosphere
    const snowRnd = seededRandom(20261201);
    for (let i = 0; i < 150; i++) {
      this.snowPatches.push({
        x: 120 + snowRnd() * (WORLD_W - 240),
        y: 160 + snowRnd() * (WORLD_H - 260),
        rx: 48 + snowRnd() * 115,
        ry: 18 + snowRnd() * 44,
        alpha: 0.14 + snowRnd() * 0.18
      });
    }

    if (params.get('village') === '1') {
      this.showToast('🏡 Welcome to your bustling Acorn Crossing Village! Meet all your neighbors [E] and check your Notebook [N]!', 6.0);
    } else if (this.timeSystem.isWinter()) {
      this.showToast('❄ Chapter 2: Winter — Day 1! Snow is falling, and Claud has come to visit your clearing [E]!', 6.5);
    } else if (this.timeSystem.getChapter() >= 3) {
      this.showToast('🌸 Chapter 3: Spring — Day 1! Visit Claud to talk about starting a village!', 6.0);
    } else {
      this.showToast('Welcome to Chapter 1: Fall! Gather Sticks, Leaves & Grass to build a Tent. Press [N] for Notebook or [M] for Map.', 5.5);
    }
  }

  public exit(): void {}

  /**
   * Deterministically marks a majority of forageable food & material spots as
   * dormant during Winter (~65% of food and ~55% of supplies buried/barren),
   * while guaranteeing a small handful remain in the clearing & woods.
   */
  private markWinterDormancy(): void {
    const foodTypes = new Set<ItemId>(['berry', 'seed', 'mushroom']);
    const seenByType = new Map<string, number>();

    for (const prop of this.props) {
      if (prop.kind !== 'forage' || !prop.itemType) continue;
      const isHome = !prop.id.startsWith('wild_');
      const key = `${isHome ? 'home' : 'wild'}_${prop.itemType}`;
      const idx = seenByType.get(key) ?? 0;
      seenByType.set(key, idx + 1);

      if (foodTypes.has(prop.itemType)) {
        // Keep ~1/3 of food sources (always keeping index 0 in the home clearing)
        prop.winterDormant = idx % 3 !== 0;
      } else {
        // Keep ~45% of building/craft supplies (always keeping index 0 in each group)
        prop.winterDormant = idx % 2 === 1 && !(isHome && idx === 1 && (prop.itemType === 'stick' || prop.itemType === 'leaf'));
      }
    }
  }

  /** Applies the current season's resource abundance/scarcity to world forageables. */
  private applySeasonToWorld(): void {
    const winter = this.timeSystem.isWinter();
    for (const prop of this.props) {
      if (prop.kind !== 'forage') continue;
      if (winter) {
        if (prop.winterDormant) {
          prop.respawnTimer = 0;
        } else {
          const winterMax = Math.max(1, Math.ceil(prop.maxCharges * 0.5));
          prop.charges = Math.min(prop.charges, winterMax);
        }
      } else {
        prop.charges = prop.maxCharges;
        prop.respawnTimer = 0;
      }
    }
  }

  private getActiveHouseBlockers(): Blocker[] {
    const out: Blocker[] = [];
    for (const hid of this.builtHouses) {
      out.push(VILLAGER_HOUSES[hid].blocker);
    }
    return out;
  }

  private getUnreadMailCount(): number {
    let n = 0;
    for (const l of this.mailLetters) if (!l.read) n++;
    return n;
  }

  private getDaysUntilSweetpea(): number | null {
    if (this.sweetpeaVisitingToday || this.sweetpeaNextVisitDay === null) return null;
    return Math.max(1, this.sweetpeaNextVisitDay - this.timeSystem.getTotalDay());
  }

  private getMailLetterViews(): MailboxLetterView[] {
    const today = this.timeSystem.getTotalDay();
    return this.mailLetters.map((l) => ({
      id: l.id,
      sender: l.sender,
      subject: l.subject,
      body: l.body,
      arrivesTomorrow: l.arrivalDay > today,
      read: l.read
    }));
  }

  private openMailbox(): void {
    this.hud.bagOpen = false;
    this.hud.activeStorage = null;
    this.hud.shopOpen = false;
    for (const l of this.mailLetters) l.read = true;
    this.hud.mailboxOpen = true;
    this.app.audio.playLeafStep();
  }

  /**
   * Nobody can move in or visit until you craft & place a Village Mailbox,
   * because every newcomer and Sweetpea must mail you a letter the day BEFORE they arrive.
   */
  private schedulePendingMailForToday(announceToast: boolean = true): string[] {
    if (!this.mailboxPlaced) return [];
    const today = this.timeSystem.getTotalDay();
    const sentSubjects: string[] = [];

    const hasPending = (kind: MailKind) => this.mailLetters.some((l) => l.kind === kind && l.arrivalDay > today);
    const pushLetter = (kind: MailKind, sender: string, subject: string, body: string, arrivalDay: number) => {
      this.mailLetters.unshift({
        id: `${kind}_${today}_${this.mailLetters.length}`,
        kind,
        sender,
        subject,
        body,
        daySent: today,
        arrivalDay,
        read: false
      });
      sentSubjects.push(sender);
    };

    // Wave 1: Florin, Chrysanthemum & Cliff mail the day before building their lakeside cottage
    if (!this.chapter2FamilyArrived && !hasPending('florin_family')) {
      pushLetter(
        'florin_family',
        'Florin, Chrysanthemum & Cliff',
        'Moving By Pinecone Lake Tomorrow!',
        'Dear Acorn — We spotted your new Mailbox in the woods! Tomorrow we are building our family cottage by Pinecone Lake (north-west). Come visit!',
        today + 1
      );
    }

    // Sweetpea: visits ONLY once every 5 days, and mails the day BEFORE every visit!
    if (this.chapter2FamilyArrived && !this.sweetpeaVisitingToday) {
      if (this.sweetpeaNextVisitDay === null || today >= this.sweetpeaNextVisitDay) {
        // First visit (or rescheduled if Mailbox was missing): mail today, arrive tomorrow
        this.sweetpeaNextVisitDay = today + 1;
      }
      if (today === this.sweetpeaNextVisitDay - 1 && !hasPending('sweetpea')) {
        pushLetter(
          'sweetpea',
          'Sweetpea (Traveling Merchant)',
          'Visiting Tomorrow!',
          "Dear Acorn — Packing my patchwork wagon with berries, seeds & cloth! I'll park at Sweetpea's Traveling Post (north-east) TOMORROW. I visit once every 5 days!",
          today + 1
        );
      }
    }

    // Wave 2: Chestnut & Poppyseed mail after Sweetpea's first visit, then build right of Florin's house
    if (this.sweetpeaEverVisited && !this.poppyseedHouseArrived && !hasPending('poppyseed_house')) {
      pushLetter(
        'poppyseed_house',
        'Poppyseed & Chestnut',
        "Building Right of Florin's Tomorrow!",
        "Dear Acorn — Sweetpea told us all about your village! Tomorrow we're building our flower cottage in the sunny clearing to the right of Florin's lakeside house!",
        today + 1
      );
    }

    // Wave 3: Mistress Thorne, Lady Cicada & Twig mail after Chestnut & Poppyseed arrive, then build under Sweetpea's outpost
    if (this.poppyseedHouseArrived && !this.thorneHouseArrived && !hasPending('thorne_house')) {
      pushLetter(
        'thorne_house',
        'Mistress Thorne, Cicada & Twig',
        "Moving Under Sweetpea's Post Tomorrow!",
        "Dear Acorn — Sweetpea raved about your peaceful woods! Tomorrow we're settling into Thorne's Cottage in the clearing just under Sweetpea's Traveling Post!",
        today + 1
      );
    }

    if (sentSubjects.length > 0 && announceToast) {
      this.app.audio.playSparrowChirp();
      this.showToast(
        `📬 New letter in your Mailbox from ${sentSubjects.join(' & ')}! Press [E] at your Mailbox to read who's coming tomorrow!`,
        6.5
      );
    }
    return sentSubjects;
  }

  private handleDayAdvance(prevSeason: Season, slept: boolean): void {
    const newSeason = this.timeSystem.getSeason();
    const day = this.timeSystem.day;
    const today = this.timeSystem.getTotalDay();
    this.villagerGiftedToday.clear();

    // On Winter Day 2+, once Claud has already gifted his Chapter 2 tools & recipes, he heads back to his boot
    if (newSeason === 'Winter' && day > 1 && this.claudVisitingClearing && this.claudChapter2Gifted) {
      this.claudVisitingClearing = false;
      this.buildHotspots();
    }

    // Sweetpea visits for 1 day every 5 days — pack up her wagon the next morning!
    if (this.sweetpeaVisitingToday) {
      this.departSweetpea();
    }

    // Process scheduled arrivals ONLY if the player has a Mailbox AND received a letter the day before!
    const arrivedToday: string[] = [];
    if (this.mailboxPlaced) {
      const dueLetters = this.mailLetters.filter((l) => l.arrivalDay === today);
      for (const letter of dueLetters) {
        if (letter.kind === 'florin_family' && !this.chapter2FamilyArrived) {
          this.arriveChapter2Family(true);
          arrivedToday.push("Florin's family built their cottage by Pinecone Lake");
        } else if (letter.kind === 'sweetpea' && !this.sweetpeaVisitingToday) {
          this.arriveSweetpea();
          arrivedToday.push("Sweetpea's Traveling Post is open today (north-east)");
        } else if (letter.kind === 'poppyseed_house' && !this.poppyseedHouseArrived) {
          this.arrivePoppyseedHouse();
          arrivedToday.push("Chestnut & Poppyseed built their cottage right of Florin's");
        } else if (letter.kind === 'thorne_house' && !this.thorneHouseArrived) {
          this.arriveThorneHouse();
          arrivedToday.push("Mistress Thorne's family built their cottage under Sweetpea's Post");
        }
      }
    }

    // Deliver any new day-before letters for tomorrow
    const newMailFrom = this.schedulePendingMailForToday(false);

    if (prevSeason !== newSeason) {
      this.applySeasonToWorld();
      if (newSeason === 'Winter') {
        this.claudVisitingClearing = true;
        this.coldWarned = false;
        this.buildHotspots();
        this.app.audio.playCraftSuccess();
        this.showToast(
          '❄ Chapter 2: Winter — Day 1! Snow is falling, supplies grow scarce, and Claud is visiting your clearing!',
          6.8
        );
      } else if (newSeason === 'Spring') {
        this.claudVisitingClearing = false;
        this.buildHotspots();
        this.app.audio.playCraftSuccess();
        this.showToast(
          this.mailboxPlaced
            ? '🌸 Chapter 3: Spring — Day 1! Snow melts and food returns. Check your Mailbox for letters!'
            : '🌸 Chapter 3: Spring — Day 1! Snow melts! Craft & place a Mailbox [Tab] so neighbors can mail you before moving in!',
          6.5
        );
      } else {
        this.showToast(`Chapter ${this.timeSystem.getChapter()}: ${newSeason} — Day ${day} begins!`, 5.0);
      }
      return;
    }

    if (arrivedToday.length > 0) {
      this.app.audio.playCraftSuccess();
      const mailTail = newMailFrom.length > 0 ? ' • 📬 New mail arrived in your Mailbox!' : '';
      this.showToast(`🏡 ${arrivedToday.join(' • ')}!${mailTail}`, 7.5);
      return;
    }

    if (newMailFrom.length > 0) {
      this.app.audio.playSparrowChirp();
      this.showToast(
        `Day ${day} of ${newSeason} — 📬 New letter in your Mailbox from ${newMailFrom.join(' & ')}! Press [E] at Mailbox to read.`,
        6.5
      );
      return;
    }

    if (slept) {
      this.showToast(`Slept soundly in your Sleeping Bag! Welcome to Day ${day} of ${newSeason}.`, 4.5);
    } else {
      this.showToast(`Day ${day} of ${newSeason} begins!`, 3.5);
    }
  }

  private syncVillagerProps(): void {
    for (const v of VILLAGERS) {
      if (v.id === 'claud' || v.id === 'sweetpea') continue;
      if (!this.activeVillagers.has(v.id)) continue;
      const propId = `npc_${v.id}`;
      if (this.props.some((p) => p.id === propId)) continue;
      this.props.push({
        id: propId,
        kind: 'npc',
        textureKey: v.textureKey,
        x: v.x,
        y: v.y,
        displayHeight: v.displayHeight,
        flipX: v.id === 'cliff' || v.id === 'chestnut' || v.id === 'twig',
        charges: 0,
        maxCharges: 0,
        respawnTimer: 0,
        label: v.name
      });
    }
  }

  /** Brings Florin (fisher), Chrysanthemum (farmer), and Cliff (animal tamer) to their lakeside cottage. */
  public arriveChapter2Family(silentToast: boolean = false): void {
    if (this.chapter2FamilyArrived) return;
    this.chapter2FamilyArrived = true;
    this.builtHouses.add('florin');
    this.activeVillagers.add('florin');
    this.activeVillagers.add('chrysanthemum');
    this.activeVillagers.add('cliff');
    this.syncVillagerProps();
    this.map.markDirty();
    this.buildHotspots();
    if (!silentToast) {
      this.app.audio.playCraftSuccess();
      this.showToast(
        '🏡 Florin, Chrysanthemum & Cliff moved into their lakeside cottage by Pinecone Lake!',
        7.0
      );
    }
  }

  /** Brings Chestnut & Poppyseed to their flower cottage in the clearing right of Florin's house. */
  public arrivePoppyseedHouse(): void {
    if (this.poppyseedHouseArrived) return;
    this.poppyseedHouseArrived = true;
    this.builtHouses.add('poppyseed');
    this.activeVillagers.add('poppyseed');
    this.activeVillagers.add('chestnut');
    this.syncVillagerProps();
    this.map.markDirty();
    this.buildHotspots();
  }

  /** Brings Mistress Thorne, Lady Cicada & Twig to Thorne's Cottage in the clearing under Sweetpea's outpost. */
  public arriveThorneHouse(): void {
    if (this.thorneHouseArrived) return;
    this.thorneHouseArrived = true;
    this.builtHouses.add('thorne');
    this.activeVillagers.add('thorne');
    this.activeVillagers.add('cicada');
    this.activeVillagers.add('twig');
    this.syncVillagerProps();
    this.map.markDirty();
    this.buildHotspots();
  }

  /** Brings Sweetpea's wagon to her Traveling Post for today (once every 5 days, after mailing the day before). */
  public arriveSweetpea(): void {
    this.sweetpeaVisitingToday = true;
    this.sweetpeaEverVisited = true;
    this.storyFlags.sweetpeaArrived = true;
    this.sweetpeaNextVisitDay = this.timeSystem.getTotalDay();
    this.activeVillagers.add('sweetpea');
    this.addSweetpeaProps();
    this.map.markDirty();
    this.buildHotspots();
  }

  /** Packs up Sweetpea's wagon the day after her visit and schedules her return 5 days from her visit day. */
  private departSweetpea(): void {
    this.sweetpeaVisitingToday = false;
    this.storyFlags.sweetpeaArrived = false;
    this.activeVillagers.delete('sweetpea');
    this.hud.shopOpen = false;
    this.props = this.props.filter((p) => p.id !== 'sweetpea_wagon' && p.id !== 'npc_sweetpea');
    // Yesterday was her visit day (today - 1), so her next visit is (today - 1) + 5 = today + 4!
    this.sweetpeaNextVisitDay = this.timeSystem.getTotalDay() + (SWEETPEA_VISIT_INTERVAL - 1);
    this.map.markDirty();
    this.buildHotspots();
  }

  private populateWorld(): void {
    let n = 0;
    const def: Record<string, { tex: string; h: number; charges: number; label: string }> = {
      berry: { tex: 'berry_bush', h: 140, charges: 3, label: 'Woodland Berries' },
      seed: { tex: 'seed_grass', h: 136, charges: 3, label: 'Golden Grass Seeds' },
      leaf: { tex: 'oak_leaf', h: 62, charges: 1, label: 'Fallen Oak Leaf' },
      stick: { tex: 'fallen_stick', h: 65, charges: 1, label: 'Dry Oak Stick' },
      grass: { tex: 'grass_tuft', h: 96, charges: 3, label: 'Tall Meadow Grass' },
      stone: { tex: 'stone_cluster', h: 64, charges: 2, label: 'Forest Stone' },
      pinecone: { tex: 'pinecone', h: 66, charges: 1, label: 'Pinecone' },
      mushroom: { tex: 'mushroom_log', h: 122, charges: 2, label: 'Woodland Mushroom' },
      pine_needle: { tex: 'pine_needles', h: 74, charges: 2, label: 'Pine Needles' }
    };

    for (const s of generateZoneSpawns()) {
      n++;
      if (s.itemType) {
        const d = def[s.itemType];
        this.props.push({
          id: `wild_${s.itemType}_${n}`,
          kind: 'forage',
          itemType: s.itemType,
          textureKey: d.tex,
          x: s.x,
          y: s.y,
          displayHeight: d.h * s.scale,
          flipX: s.flipX,
          charges: d.charges,
          maxCharges: d.charges,
          respawnTimer: 0,
          label: d.label
        });
      } else if (s.scenery) {
        this.props.push({
          id: `wild_scenery_${n}`,
          kind: 'scenery',
          textureKey: s.scenery,
          x: s.x,
          y: s.y,
          displayHeight: 142 * s.scale,
          flipX: s.flipX,
          charges: 0,
          maxCharges: 0,
          respawnTimer: 0
        });
      }
    }

    // Claud lives in his rubber boot (lower-left woods); sprite faces left natively
    this.props.push({ id: 'npc_claud', kind: 'npc', textureKey: 'npc_claud', x: POINTS.claud.x, y: POINTS.claud.y, displayHeight: 124, flipX: false, charges: 0, maxCharges: 0, respawnTimer: 0, label: 'Claud' });

    if (this.storyFlags.sweetpeaArrived) this.addSweetpeaProps();
  }

  private isClaudInside(): boolean {
    if (this.claudVisitingClearing) return false;
    const ph = this.timeSystem.getPhase();
    return ph === 'Evening' || ph === 'Night';
  }

  private addSweetpeaProps(): void {
    if (!this.props.some((p) => p.id === 'sweetpea_wagon')) {
      this.props.push({ id: 'sweetpea_wagon', kind: 'npc', textureKey: 'sweetpea_wagon', x: POINTS.wagon.x, y: POINTS.wagon.y, displayHeight: 230, charges: 0, maxCharges: 0, respawnTimer: 0, label: "Sweetpea's Wagon" });
    }
    if (!this.props.some((p) => p.id === 'npc_sweetpea')) {
      this.props.push({ id: 'npc_sweetpea', kind: 'npc', textureKey: 'npc_sweetpea', x: POINTS.sweetpea.x, y: POINTS.sweetpea.y, displayHeight: 116, flipX: true, charges: 0, maxCharges: 0, respawnTimer: 0, label: 'Sweetpea' });
    }
  }

  private talkToClaud(): void {
    this.metClaud = true;
    this.metVillagers.add('claud');
    this.app.audio.playSparrowChirp();

    // Chapter 2 Storyline Beat: Claud visits your clearing and gives Flimsy Axe, Flimsy Shovel & Basic House recipes
    if (this.claudVisitingClearing && !this.claudChapter2Gifted) {
      this.chapter2RecipesUnlocked = true;
      this.hud.craftingTab = 2;

      const emptySlots = this.inventory.slots.filter((s) => s === null).length;
      const needAxe = this.inventory.count('flimsy_axe') === 0 ? 1 : 0;
      const needShovel = this.inventory.count('flimsy_shovel') === 0 ? 1 : 0;
      if (emptySlots < needAxe + needShovel) {
        this.showToast(
          'Claud: "Winter\'s here! I unlocked my house recipes [Tab] — free up 2 satchel slots and talk to me again for your Flimsy Axe & Shovel!"',
          6.5
        );
        return;
      }

      if (needAxe) this.inventory.add('flimsy_axe', 1);
      if (needShovel) this.inventory.add('flimsy_shovel', 1);
      this.claudChapter2Gifted = true;
      this.app.audio.playCraftSuccess();
      this.showToast(
        'Claud: "Winter\'s here — you need a real house! Take this Flimsy Axe, Flimsy Shovel & Chapter 2 recipes [Tab]. Dig out the giant oak base!"',
        7.5
      );
      return;
    }

    if (this.claudVisitingClearing && this.claudChapter2Gifted) {
      this.showToast(CLAUD_CHAPTER2_TIPS[this.claudChapter2TipIndex % CLAUD_CHAPTER2_TIPS.length], 6.0);
      this.claudChapter2TipIndex++;
      return;
    }

    // Chapter 3 Storyline Beat: Visit Claud in Spring to talk about starting a village
    if (this.timeSystem.getChapter() >= 3 && !this.claudSpringTalked) {
      this.claudSpringTalked = true;
      this.app.audio.playCraftSuccess();
      this.showToast(
        this.mailboxPlaced
          ? 'Claud: "A cozy village is growing! Keep checking your Mailbox — neighbors & Sweetpea always write the day before they come!"'
          : 'Claud: "Starting a village? Open [Tab] to craft a Village Mailbox (5 Sticks, 4 Leaves, 2 Grass) — nobody can come until they can mail you first!"',
        7.2
      );
      return;
    }

    this.showToast(CLAUD_LINES[this.claudLineIndex % CLAUD_LINES.length], 5.5);
    this.claudLineIndex++;
  }

  private openSweetpeaShop(): void {
    this.metVillagers.add('sweetpea');
    const firstMeeting = !this.metSweetpea;
    this.metSweetpea = true;
    this.hud.bagOpen = false;
    this.hud.activeStorage = null;
    this.hud.mailboxOpen = false;
    this.hud.shopOpen = true;
    this.app.audio.playCraftSuccess();
    if (firstMeeting) {
      this.showToast(
        'Sweetpea: "Lovely to meet you! I visit once every 5 days — and I\'ll tell Poppyseed, Chestnut & Thorne to mail your Mailbox soon!"',
        6.5
      );
    } else {
      this.showToast('Sweetpea: "Welcome back! I\'m here today only (every 5 days) — buy supplies or sell extras from your satchel!"', 4.8);
    }
  }

  private handleShopBuy(offer: ShopOffer): void {
    if (this.coins < offer.price) {
      this.showToast(`Not enough Gold Coins! You need ${offer.price}g (sell items on the right to earn coins).`, 3.5);
      return;
    }
    if (!this.inventory.add(offer.id, offer.count)) {
      this.showToast('Your 10-slot satchel is full! Make room before buying.', 3.5);
      return;
    }
    this.coins -= offer.price;
    this.app.audio.playCraftSuccess();
    this.showToast(`Bought ${offer.label} for ${offer.price} Gold Coins!`, 3.0);
  }

  private handleShopSell(slotIndex: number): void {
    const slot = this.inventory.slots[slotIndex];
    if (!slot) return;
    const val = getSellPrice(slot.id);
    if (val <= 0) {
      this.showToast(`Sweetpea: "Hold onto your ${ITEMS[slot.id].name} — you'll need that!"`, 3.2);
      return;
    }
    slot.count--;
    if (slot.count <= 0) this.inventory.slots[slotIndex] = null;
    this.coins += val;
    this.app.audio.playGather();
    this.showToast(`Sold 1 ${ITEMS[slot.id].name} to Sweetpea for +${val} Gold Coins!`, 3.0);
  }

  private talkToVillager(id: VillagerId): void {
    const v = VILLAGER_BY_ID[id];
    const firstMeet = !this.metVillagers.has(id);
    this.metVillagers.add(id);
    this.app.audio.playSparrowChirp();

    // Special interactive character roles from the design sheets!
    if (id === 'cliff') {
      if (!this.hasPetMouse) {
        if (!firstMeet && this.inventory.count('berry') >= 5 && this.inventory.count('seed') >= 5) {
          this.inventory.remove('berry', 5);
          this.inventory.remove('seed', 5);
          this.hasPetMouse = true;
          this.petMouse.x = this.player.x - 38;
          this.petMouse.y = this.player.y + 18;
          this.spawnLeafDust(this.petMouse.x, this.petMouse.y);
          this.app.audio.playCraftSuccess();
          this.showToast(
            '🐭 Cliff: "Pip loves you already! Meet Pip the Tamed Woodland Mouse — he\'ll follow you year-round! Check [N] → Pets!"',
            7.0
          );
          return;
        }
        if (!firstMeet && this.coins >= 15) {
          this.coins -= 15;
          this.hasPetMouse = true;
          this.petMouse.x = this.player.x - 38;
          this.petMouse.y = this.player.y + 18;
          this.spawnLeafDust(this.petMouse.x, this.petMouse.y);
          this.app.audio.playCraftSuccess();
          this.showToast(
            '🐭 Traded 15 Gold Coins with Cliff to adopt Pip the Tamed Woodland Mouse! Check your Notebook [N] → Pets!',
            7.0
          );
          return;
        }
        if (!firstMeet) {
          this.showToast(
            'Cliff: "Bring me 5 Berries + 5 Seeds (or 15 Gold Coins) and you can adopt Pip, my tamed woodland mouse!"',
            5.8
          );
          return;
        }
      }
    }

    if (id === 'twig' && !this.twigRecipeUnlocked) {
      this.twigRecipeUnlocked = true;
      this.chapter2RecipesUnlocked = true;
      this.hud.craftingTab = 2;
      this.app.audio.playCraftSuccess();
      this.showToast(
        '🍲 Twig: "Hi! I\'m Twig, aspiring chef! I taught you my Berry & Herb Stew recipe in [Tab] → Chapter 2 (+60 Hunger, +35 Health)!"',
        6.8
      );
      return;
    }

    if ((id === 'thorne' || id === 'cicada') && !this.thorneRecipeUnlocked) {
      this.thorneRecipeUnlocked = true;
      this.chapter2RecipesUnlocked = true;
      this.hud.craftingTab = 2;
      this.app.audio.playCraftSuccess();
      const speaker = id === 'thorne' ? 'Mistress Thorne' : 'Lady Cicada';
      this.showToast(
        `🧥 ${speaker}: "We drafted a Warm Crimson Cloak pattern for you in [Tab] → Chapter 2! Carry it to stay completely warm in winter snow!"`,
        7.0
      );
      return;
    }

    if (id === 'chrysanthemum' && !this.villagerGiftedToday.has('chrysanthemum')) {
      this.villagerGiftedToday.add('chrysanthemum');
      if (this.inventory.add('berry', 2)) {
        this.app.audio.playGather();
        this.showToast('Chrysanthemum: "Hello, dear! Take +2 fresh Woodland Berries from my farm basket!"', 5.2);
        return;
      }
    }

    if (id === 'florin' && !this.villagerGiftedToday.has('florin')) {
      this.villagerGiftedToday.add('florin');
      if (this.inventory.add('stone', 2)) {
        this.app.audio.playGather();
        this.showToast('Florin: "Found +2 smooth river Stones down by the lake — take \'em for your campfires!"', 5.2);
        return;
      }
    }

    if (id === 'poppyseed') {
      this.spawnLeafDust(v.x, v.y - 24);
    }

    const idx = this.villagerDialogueIdx.get(id) ?? 0;
    const line = v.dialogue[idx % v.dialogue.length] || `${v.name}: "What a cozy village!"`;
    this.villagerDialogueIdx.set(id, idx + 1);
    this.showToast(line, 5.8);
  }

  private isNearCampfire(): boolean {
    if (this.interior !== 'none' || !this.campfirePos) return false;
    return Math.hypot(this.player.x - this.campfirePos.x, this.player.y - this.campfirePos.y) <= 220;
  }

  private hasWarmCloak(): boolean {
    return this.inventory.count('warm_cloak') > 0;
  }

  private interactWithOakTreeBase(): void {
    if (this.basicHouseBuilt) {
      this.enterInterior('house');
      return;
    }
    if (!this.treeHollowed) {
      if (this.inventory.count('flimsy_shovel') > 0) {
        this.treeHollowed = true;
        this.spawnLeafDust(POINTS.oakTreeBase.x, POINTS.oakTreeBase.y - 18);
        this.app.audio.playCraftSuccess();
        this.showToast(
          'Hollowed out the giant oak trunk with your Flimsy Shovel! Craft a Flimsy Door (10 Sticks, 5 Grass) & press [E] here to finish your Basic House!',
          6.0
        );
      } else {
        this.showToast('This sturdy oak trunk could be hollowed into a warm Basic House once Claud gives you a Flimsy Shovel!', 4.8);
      }
      return;
    }
    if (this.inventory.remove('flimsy_door', 1)) {
      this.basicHouseBuilt = true;
      this.spawnLeafDust(POINTS.oakTreeBase.x, POINTS.oakTreeBase.y - 18);
      this.app.audio.playCraftSuccess();
      if (!this.mailboxPlaced) {
        this.showToast(
          'Fitted your Flimsy Door! Your cozy Basic House is complete — craft a Mailbox [Tab] so neighbors can mail you before moving in!',
          6.5
        );
      } else {
        this.showToast('Fitted your Flimsy Door! Your cozy Basic House is complete — press [E] to step inside!', 5.5);
      }
    } else {
      this.showToast('The oak base is hollowed out! Open [Tab] → Chapter 2 to craft a Flimsy Door (10 Sticks, 5 Grass).', 5.0);
    }
  }

  private buildHotspots(): void {
    this.hotspots = [
      {
        id: 'oak_tree_base',
        x: POINTS.oakTreeBase.x,
        y: POINTS.oakTreeBase.y,
        radius: 145,
        badge: '[E] Oak Base',
        prompt: 'Press [E] at the giant oak trunk base',
        onInteract: () => this.interactWithOakTreeBase()
      },
      {
        id: 'boot_door', x: POINTS.bootDoor.x, y: POINTS.bootDoor.y, radius: 105, badge: '[E] Boot Door',
        prompt: "Press [E] at Claud's boot door",
        onInteract: () => {
          if (this.claudVisitingClearing) {
            this.showToast('Claud is over visiting your Home Clearing right now!');
          } else if (this.isClaudInside()) {
            this.enterInterior('boot');
          } else {
            this.showToast("Claud is outside by his steps right now — he goes inside in the evening & night.");
          }
        }
      },
      {
        id: 'lake_shore', x: POINTS.lakeShore.x, y: POINTS.lakeShore.y, radius: 130, badge: '[E] Look',
        prompt: 'Press [E] to gaze across Pinecone Lake',
        onInteract: () => {
          this.player.health = Math.min(this.player.maxHealth, this.player.health + 5);
          this.showToast('Pinecone Lake: cool, still water ripples around giant floating pinecones. You take a refreshing sip (+5 Health).', 4.5);
        }
      }
    ];

    if (this.claudVisitingClearing) {
      this.hotspots.push({
        id: 'claud_clearing',
        x: POINTS.claudClearingVisit.x,
        y: POINTS.claudClearingVisit.y,
        radius: 135,
        badge: '[E] Talk to Claud',
        prompt: 'Press [E] to talk to Claud (Chapter 2)',
        onInteract: () => this.talkToClaud()
      });
    } else {
      this.hotspots.push({
        id: 'claud', x: POINTS.claud.x, y: POINTS.claud.y, radius: 130, badge: '[E] Talk',
        prompt: 'Press [E] to chat with Claud',
        onInteract: () => {
          if (this.isClaudInside()) return;
          this.talkToClaud();
        }
      });
    }

    // Active village neighbors outside their houses
    for (const v of VILLAGERS) {
      if (v.id === 'claud' || v.id === 'sweetpea') continue;
      if (!this.activeVillagers.has(v.id)) continue;
      this.hotspots.push({
        id: `villager_${v.id}`,
        x: v.x,
        y: v.y,
        radius: 112,
        badge: `[E] ${v.name}`,
        prompt: `Press [E] to chat with ${v.name} (${v.role})`,
        onInteract: () => this.talkToVillager(v.id)
      });
    }

    // Built villager cottage doors
    for (const hid of this.builtHouses) {
      const h = VILLAGER_HOUSES[hid];
      this.hotspots.push({
        id: `house_${hid}`,
        x: h.doorX,
        y: h.doorY,
        radius: 105,
        badge: `[E] ${h.name}`,
        prompt: `Press [E] to knock at ${h.name}`,
        onInteract: () => {
          this.app.audio.playLeafStep();
          this.showToast(`🏡 ${h.knockToast}`, 5.5);
        }
      });
    }

    if (this.mailboxPlaced && this.mailboxPos) {
      this.hotspots.push({
        id: 'mailbox',
        x: this.mailboxPos.x,
        y: this.mailboxPos.y,
        radius: 120,
        badge: '[E] Check Mail • [Q] Move • [X] Destroy',
        prompt: 'Press [E] to check your Village Mailbox  •  [Q] Pick Up  •  [X] Destroy',
        onInteract: () => this.openMailbox()
      });
    }

    if (this.sweetpeaVisitingToday) {
      this.hotspots.push({
        id: 'sweetpea', x: POINTS.sweetpea.x, y: POINTS.sweetpea.y, radius: 145, badge: '[E] Shop w/ Sweetpea',
        prompt: "Press [E] to buy & sell at Sweetpea's Traveling Post (here today!)",
        onInteract: () => this.openSweetpeaShop()
      });
    } else {
      this.hotspots.push({
        id: 'post_sign', x: POINTS.postSign.x, y: POINTS.postSign.y, radius: 130, badge: '[E] Read',
        prompt: 'Press [E] to read the weathered signpost',
        onInteract: () => {
          const daysLeft = this.getDaysUntilSweetpea();
          if (!this.mailboxPlaced) {
            this.showToast(
              '"Sweetpea\'s Traveling Post — Craft & place a Mailbox [Tab] first! Sweetpea visits once every 5 days and mails you the day before."',
              6.0
            );
          } else if (daysLeft !== null) {
            this.showToast(
              `"Sweetpea's Traveling Post — Visits once every 5 days! Next visit in ${daysLeft} day${daysLeft === 1 ? '' : 's'} (watch your Mailbox the day before!)."`,
              6.0
            );
          } else {
            this.showToast(
              '"Sweetpea\'s Traveling Post — Visits once every 5 days after neighbors settle in! Watch your Mailbox the day before."',
              5.8
            );
          }
        }
      });
    }
  }

  private findNearestHotspot(): Hotspot | null {
    let best: Hotspot | null = null;
    let bestD = Infinity;
    for (const h of this.hotspots) {
      if (h.id === 'claud' && this.isClaudInside()) continue;
      if (
        h.id === 'oak_tree_base' &&
        !this.basicHouseBuilt &&
        !this.treeHollowed &&
        !this.chapter2RecipesUnlocked &&
        this.inventory.count('flimsy_shovel') === 0
      ) {
        continue;
      }
      const d = Math.hypot(h.x - this.player.x, h.y - this.player.y);
      if (d < h.radius && d < bestD) {
        best = h;
        bestD = d;
      }
    }
    return best;
  }

  private populateClearing(): void {
    const initialProps: Omit<WorldProp, 'respawnTimer'>[] = [
      // Berry bushes (for Acorn hunger)
      { id: 'berry_1', kind: 'forage', itemType: 'berry', textureKey: 'berry_bush', x: 560, y: 410, displayHeight: 138, charges: 3, maxCharges: 3, label: 'Woodland Berries' },
      { id: 'berry_2', kind: 'forage', itemType: 'berry', textureKey: 'berry_bush', x: 1390, y: 760, displayHeight: 152, flipX: true, charges: 3, maxCharges: 3, label: 'Woodland Berries' },
      { id: 'berry_3', kind: 'forage', itemType: 'berry', textureKey: 'berry_bush', x: 375, y: 530, displayHeight: 132, charges: 3, maxCharges: 3, label: 'Woodland Berries' },

      // Golden wild grass seed heads (for Maple Leaf energy)
      { id: 'seed_1', kind: 'forage', itemType: 'seed', textureKey: 'seed_grass', x: 705, y: 435, displayHeight: 135, charges: 3, maxCharges: 3, label: 'Golden Grass Seeds' },
      { id: 'seed_2', kind: 'forage', itemType: 'seed', textureKey: 'seed_grass', x: 1185, y: 695, displayHeight: 140, flipX: true, charges: 3, maxCharges: 3, label: 'Golden Grass Seeds' },
      { id: 'seed_3', kind: 'forage', itemType: 'seed', textureKey: 'seed_grass', x: 470, y: 690, displayHeight: 130, charges: 3, maxCharges: 3, label: 'Golden Grass Seeds' },

      // Fallen Oak Leaves (need 8 for Tent, +2 for Sleeping Bag — 6 in clearing, explore for 2+ more)
      { id: 'leaf_1', kind: 'forage', itemType: 'leaf', textureKey: 'oak_leaf', x: 635, y: 565, displayHeight: 62, charges: 2, maxCharges: 2, label: 'Fallen Oak Leaf' },
      { id: 'leaf_2', kind: 'forage', itemType: 'leaf', textureKey: 'oak_leaf', x: 985, y: 680, displayHeight: 66, flipX: true, charges: 2, maxCharges: 2, label: 'Fallen Oak Leaf' },
      { id: 'leaf_3', kind: 'forage', itemType: 'leaf', textureKey: 'oak_leaf', x: 830, y: 470, displayHeight: 58, charges: 2, maxCharges: 2, label: 'Fallen Oak Leaf' },

      // Dry Oak Sticks (need 5 for Tent, +10 for Woven Basket)
      { id: 'stick_1', kind: 'forage', itemType: 'stick', textureKey: 'fallen_stick', x: 895, y: 735, displayHeight: 68, charges: 2, maxCharges: 2, label: 'Dry Oak Stick' },
      { id: 'stick_2', kind: 'forage', itemType: 'stick', textureKey: 'fallen_stick', x: 655, y: 685, displayHeight: 64, flipX: true, charges: 2, maxCharges: 2, label: 'Dry Oak Stick' },
      { id: 'stick_3', kind: 'forage', itemType: 'stick', textureKey: 'fallen_stick', x: 1090, y: 585, displayHeight: 66, charges: 2, maxCharges: 2, label: 'Dry Oak Stick' },

      // Tall Meadow Grass (3 charges x +2 grass = 6 per tuft)
      { id: 'grass_1', kind: 'forage', itemType: 'grass', textureKey: 'grass_tuft', x: 590, y: 485, displayHeight: 96, charges: 3, maxCharges: 3, label: 'Tall Meadow Grass' },

      // Forest Stones
      { id: 'stone_1', kind: 'forage', itemType: 'stone', textureKey: 'stone_cluster', x: 425, y: 620, displayHeight: 64, charges: 2, maxCharges: 2, label: 'Forest Stone' },

      // Edible Mushroom Logs & 2.5D Ferns
      { id: 'mush_1', kind: 'forage', itemType: 'mushroom', textureKey: 'mushroom_log', x: 740, y: 785, displayHeight: 132, charges: 2, maxCharges: 2, label: 'Woodland Mushroom' },
      { id: 'mush_2', kind: 'forage', itemType: 'mushroom', textureKey: 'mushroom_log', x: 1035, y: 485, displayHeight: 118, flipX: true, charges: 2, maxCharges: 2, label: 'Woodland Mushroom' },
      { id: 'scenery_fern_1', kind: 'scenery', textureKey: 'forest_fern', x: 585, y: 830, displayHeight: 145, charges: 0, maxCharges: 0 },
      { id: 'scenery_fern_2', kind: 'scenery', textureKey: 'forest_fern', x: 1245, y: 605, displayHeight: 140, flipX: true, charges: 0, maxCharges: 0 }
    ];

    // Hand-placed coordinates are relative to the home clearing (centre cell of the 3x3 world)
    this.props = initialProps.map((p) => ({ ...p, x: p.x + CELL_W, y: p.y + CELL_H, respawnTimer: 0 }));
  }

  private showToast(msg: string, duration: number = 3.2): void {
    this.toastMessage = msg;
    this.toastTimer = duration;
  }

  public update(_time: number, dt: number): void {
    this.sceneTime += dt;
    if (this.sleepCooldown > 0) this.sleepCooldown = Math.max(0, this.sleepCooldown - dt);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = '';
    }

    if (this.sleepAnim) {
      this.app.input.consumeClick();
      const s = this.sleepAnim;
      s.timer += dt;

      // Tuck Acorn Explorer smoothly onto the Sleeping Bag before drifting off
      if (!s.didAdvance) {
        const moveT = Math.min(1, s.timer / 0.55);
        const ease = 1 - Math.pow(1 - moveT, 2);
        this.player.x = s.startX + (s.bagX - s.startX) * ease;
        this.player.y = s.startY + (s.bagY - s.startY) * ease;
      }

      if (s.timer >= 1.35 && !s.didAdvance) {
        s.didAdvance = true;
        const prevSeason = this.timeSystem.getSeason();
        this.timeSystem.sleepToNextMorning();
        this.player.health = this.player.maxHealth;
        this.player.hunger = Math.max(this.player.hunger, 65);
        this.sparrow.energy = this.sparrow.maxEnergy;
        this.app.audio.playCraftSuccess();
        this.handleDayAdvance(prevSeason, true);
        s.newDay = this.timeSystem.day;
        s.newSeason = this.timeSystem.getSeason();
      }

      if (s.timer >= s.duration) {
        this.sleepAnim = null;
        this.sleepCooldown = 0.6;
      }
      return;
    }

    // [M] Map tab / [N] Notebook (pauses gameplay while open)
    if (this.app.input.wasPressed('KeyM')) {
      this.notebook.toggleTab('map');
      if (this.notebook.open) {
        this.hud.bagOpen = false;
        this.hud.activeStorage = null;
        this.hud.shopOpen = false;
        this.hud.mailboxOpen = false;
      }
      this.app.audio.playLeafStep();
    }
    if (this.app.input.wasPressed('KeyN')) {
      this.notebook.toggleTab();
      if (this.notebook.open) {
        this.hud.bagOpen = false;
        this.hud.activeStorage = null;
        this.hud.shopOpen = false;
        this.hud.mailboxOpen = false;
      }
      this.app.audio.playLeafStep();
    }
    if (this.notebook.open) {
      if (this.app.input.wasPressed('Escape')) this.notebook.close();
      if (this.app.input.consumeClick()) {
        this.notebook.handleClick(this.app.input.pointer.x, this.app.input.pointer.y);
      }
      return;
    }

    // Global UI hotkeys
    if (this.app.input.wasPressed('Tab') || this.app.input.wasPressed('KeyI')) {
      if (this.hud.mailboxOpen) this.hud.mailboxOpen = false;
      else if (this.hud.shopOpen) this.hud.shopOpen = false;
      else if (this.hud.activeStorage) this.hud.activeStorage = null;
      else this.hud.bagOpen = !this.hud.bagOpen;
    }
    if (this.app.input.wasPressed('Escape')) {
      if (this.hud.mailboxOpen) {
        this.hud.mailboxOpen = false;
        return;
      }
      if (this.hud.shopOpen) {
        this.hud.shopOpen = false;
        return;
      }
      if (this.hud.activeStorage) {
        this.hud.activeStorage = null;
        return;
      }
      if (this.hud.bagOpen) {
        this.hud.bagOpen = false;
        return;
      }
      if (this.interior !== 'none') {
        this.exitInterior();
        return;
      }
    }

    // Close Mailbox modal quickly with [E]
    if (this.hud.mailboxOpen && this.app.input.wasPressed('KeyE')) {
      this.hud.mailboxOpen = false;
      return;
    }

    // Hotbar 1-5 selection (press once to select, press again while active to use/place)
    for (let i = 1; i <= 5; i++) {
      if (this.app.input.wasPressed(`Digit${i}`)) {
        const idx = i - 1;
        const alreadyActive = this.inventory.activeHotbarIndex === idx;
        this.inventory.activeHotbarIndex = idx;
        this.hud.selectedBagSlot = idx;
        const slot = this.inventory.slots[idx];
        const modalOpen = this.hud.bagOpen || !!this.hud.activeStorage || this.hud.shopOpen || this.hud.mailboxOpen;
        if (slot && !modalOpen) {
          if (alreadyActive) {
            if (
              slot.id === 'berry' ||
              slot.id === 'mushroom' ||
              slot.id === 'pine_needle' ||
              slot.id === 'grilled_mushroom' ||
              slot.id === 'berry_stew'
            ) {
              this.eatFood(slot.id);
            } else if (slot.id === 'seed') {
              this.feedSparrow();
            } else if (
              slot.id === 'tent_kit' ||
              slot.id === 'campfire' ||
              slot.id === 'mailbox' ||
              slot.id === 'sleeping_bag' ||
              slot.id === 'storage_box' ||
              slot.id === 'big_box'
            ) {
              this.tryPlaceItem(slot.id);
            }
          } else {
            this.showToast(`Selected ${ITEMS[slot.id].name} — press [${i}] again to use`, 1.8);
          }
        }
      }
    }

    // Pointer clicks (HUD, Hotbar, Storage Box, Sweetpea Shop, Mailbox, or Bag/Craft modal)
    if (this.app.input.consumeClick()) {
      const px = this.app.input.pointer.x;
      const py = this.app.input.pointer.y;
      this.hud.handlePointerClick(px, py, {
        onEatFood: (id) => this.eatFood(id),
        onFeedSparrow: () => this.feedSparrow(),
        onCraftRecipe: (recipe) => this.craftRecipe(recipe),
        onPlaceItem: (id) => this.tryPlaceItem(id),
        onOpenNotebook: () => this.notebook.toggleTab(),
        onShopBuy: (offer) => this.handleShopBuy(offer),
        onShopSell: (slotIdx) => this.handleShopSell(slotIdx),
        onDestroySlot: (slotIdx) => this.destroySatchelSlot(slotIdx)
      });
    }

    if (this.hud.bagOpen) {
      let delta = 0;
      if (this.app.input.wasPressed('ArrowLeft')) delta = -1;
      else if (this.app.input.wasPressed('ArrowRight')) delta = 1;
      else if (this.app.input.wasPressed('ArrowUp')) delta = -5;
      else if (this.app.input.wasPressed('ArrowDown')) delta = 5;
      if (delta !== 0) {
        const next = Math.max(0, Math.min(this.inventory.bagSize - 1, this.hud.selectedBagSlot + delta));
        if (this.app.input.isDown('ShiftLeft') || this.app.input.isDown('ShiftRight')) {
          this.inventory.swap(this.hud.selectedBagSlot, next);
        }
        this.hud.selectedBagSlot = next;
        if (next < 5) this.inventory.activeHotbarIndex = next;
      }
      return;
    }

    if (this.hud.activeStorage || this.hud.shopOpen || this.hud.mailboxOpen) {
      return;
    }

    // Advance morning-night cycle (4 min day, 2 min night, 15-day month)
    const prevNight = this.timeSystem.isNight();
    const prevSeason = this.timeSystem.getSeason();
    const newDay = this.timeSystem.update(dt);
    if (!prevNight && this.timeSystem.isNight()) {
      this.showToast('Night falls over the woods… head to your Tent & Sleeping Bag to rest until morning.', 4.5);
    } else if (newDay) {
      this.handleDayAdvance(prevSeason, false);
    }

    // Quick-consume / companion keys
    if (this.app.input.wasPressed('KeyR')) {
      this.eatFood();
    }
    if (this.app.input.wasPressed('KeyF')) {
      this.feedSparrow();
    }

    if (this.interior === 'none') {
      if (this.app.input.wasPressed('KeyC')) {
        this.summonMapleLeaf();
      }
      if (this.app.input.wasPressed('Space')) {
        this.handleSpacebarMountOrFly();
      }
    }

    if (this.app.input.wasPressed('KeyE')) {
      this.handleInteract();
    }
    if (this.app.input.wasPressed('KeyQ')) {
      this.handlePickUpPlaced();
    }
    if (this.app.input.wasPressed('KeyX')) {
      this.handleDestroyPlaced();
    }

    // 8-directional WASD movement
    this.updateMovement(dt);

    // Keep winter snowfall drifting smoothly even while inside the tent
    const isWinter = this.timeSystem.isWinter();
    if (isWinter) {
      for (const sf of this.snowflakes) {
        sf.swayPhase += sf.swaySpeed * dt;
        sf.x += (sf.vx + Math.sin(sf.swayPhase) * 18) * dt;
        sf.y += sf.vy * dt;
        if (sf.x > this.camX + 900) sf.x -= 1800;
        if (sf.x < this.camX - 900) sf.x += 1800;
        if (sf.y > this.camY + 560) {
          sf.y -= 1120;
          sf.x = this.camX + (Math.random() - 0.5) * 1800;
        }
        if (sf.y < this.camY - 560) sf.y += 1120;
      }
    }

    if (this.interior !== 'none') {
      return;
    }

    // Update Maple Leaf companion state (summon arc, flight altitude, following)
    this.updateSparrow(dt);

    // Update Pip the Tamed Woodland Mouse follower (adopted from Cliff)
    if (this.hasPetMouse) {
      const tx = this.player.x + (this.player.facingLeft ? 48 : -48);
      const ty = this.player.y + 18;
      const dx = tx - this.petMouse.x;
      const dy = ty - this.petMouse.y;
      const d = Math.hypot(dx, dy);
      if (d > 14) {
        const speed = Math.min(200, d * 3.4);
        this.petMouse.x += (dx / d) * speed * dt;
        this.petMouse.y += (dy / d) * speed * dt;
        this.petMouse.facing = dx < -2 ? -1 : 1;
        this.petMouse.hopPhase += dt * 11;
      }
    }

    // Gentle hunger & energy drain
    this.player.hunger = Math.max(0, this.player.hunger - dt * 0.42);
    if (this.player.hunger <= 0) {
      this.player.health = Math.max(10, this.player.health - dt * 1.5);
    }

    // Chapter 2: Winter snow cold drain outdoors, relieved by Campfire, Warm Crimson Cloak, or sheltering indoors
    if (isWinter) {
      if (this.isNearCampfire()) {
        this.player.health = Math.min(this.player.maxHealth, this.player.health + dt * 1.6);
      } else if (this.hasWarmCloak()) {
        // Mistress Thorne & Lady Cicada's Warm Crimson Cloak blocks all winter chill!
      } else {
        this.player.health = Math.max(8, this.player.health - dt * 0.75);
        if (!this.coldWarned && this.player.health < 78) {
          this.coldWarned = true;
          this.showToast('❄ Brrr! The winter snow is chilling your health — warm up by a Campfire, wear a Warm Cloak, or step inside!', 5.5);
        }
      }
    }

    if (this.sparrow.isFlying) {
      this.sparrow.energy = Math.max(0, this.sparrow.energy - dt * 1.4);
      if (this.sparrow.energy <= 0) {
        this.sparrow.isFlying = false;
        this.sparrow.targetAltitude = 0;
        this.showToast('Maple Leaf grew tired and glided gently back down. Feed her seeds [F]!');
      }
    }

    // Respawn depleted forageables over time (much slower and scarcer in Winter)
    const respawnSeconds = isWinter ? 65 : 22;
    for (const prop of this.props) {
      if (prop.kind === 'forage' && prop.charges <= 0) {
        if (isWinter && prop.winterDormant) continue;
        prop.respawnTimer += dt;
        if (prop.respawnTimer >= respawnSeconds) {
          prop.charges = isWinter ? Math.max(1, Math.ceil(prop.maxCharges * 0.5)) : prop.maxCharges;
          prop.respawnTimer = 0;
        }
      }
    }

    // Update leaf/snow dust particles
    for (let i = this.dust.length - 1; i >= 0; i--) {
      const p = this.dust[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.dust.splice(i, 1);
    }

    // Update floating feedback popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const f = this.popups[i];
      f.y -= 28 * dt;
      f.life -= dt;
      if (f.life <= 0) this.popups.splice(i, 1);
    }

    // Update drifting canopy autumn leaves when not snowing
    if (!isWinter) {
      for (const lf of this.fallingLeaves) {
        lf.x += lf.vx * dt;
        lf.y += lf.vy * dt;
        lf.rot += lf.vRot * dt;
        if (lf.x > this.camX + 900) lf.x -= 1800;
        if (lf.x < this.camX - 900) lf.x += 1800;
        if (lf.y > this.camY + 560) {
          lf.y -= 1120;
          lf.x = this.camX + (Math.random() - 0.5) * 1800;
        }
        if (lf.y < this.camY - 560) lf.y += 1120;
      }
    }

    // Lift the fog around the acorn — Maple Leaf sees much further from the sky
    this.fog.reveal(this.player.x, this.player.y, this.sparrow.isFlying ? 640 : 410);
    for (const lm of LANDMARKS) {
      if (this.discovered.has(lm.id)) continue;
      const near = Math.hypot(lm.x - this.player.x, (lm.y - this.player.y) * 1.15) < (this.sparrow.isFlying ? 760 : 620);
      if (near || this.fog.isRevealed(lm.x, lm.y)) {
        this.discovered.add(lm.id);
        // Seeing a landmark reveals the whole of it, not just the edge you walked up to
        this.fog.reveal(lm.x, lm.y, 450);
        this.app.audio.playCraftSuccess();
        const msg = lm.id === 'post' && this.storyFlags.sweetpeaArrived
          ? "Discovered Sweetpea's Traveling Post! A patchwork wagon is parked in the clearing."
          : lm.discoverToast;
        this.showToast(msg + '  (Added to your map [M])', 5.5);
      }
    }

    // Smooth camera follow + flight altitude zoom-out
    const targetZoom = this.sparrow.isFlying ? 0.92 : 1.04;
    this.camZoom += (targetZoom - this.camZoom) * Math.min(1, dt * 3.5);

    const focusY = this.player.y - this.sparrow.altitude * 0.45;
    this.camX += (this.player.x - this.camX) * Math.min(1, dt * 6);
    this.camY += (focusY - this.camY) * Math.min(1, dt * 6);

    const halfViewW = (this.app.width / 2) / this.camZoom;
    const halfViewH = (this.app.height / 2) / this.camZoom;
    this.camX = Math.max(halfViewW, Math.min(this.worldWidth - halfViewW, this.camX));
    this.camY = Math.max(halfViewH, Math.min(this.worldHeight - halfViewH, this.camY));
  }

  private updateMovement(dt: number): void {
    let dx = 0;
    let dy = 0;
    if (this.app.input.isDown('KeyW') || this.app.input.isDown('ArrowUp')) dy -= 1;
    if (this.app.input.isDown('KeyS') || this.app.input.isDown('ArrowDown')) dy += 1;
    if (this.app.input.isDown('KeyA') || this.app.input.isDown('ArrowLeft')) dx -= 1;
    if (this.app.input.isDown('KeyD') || this.app.input.isDown('ArrowRight')) dx += 1;

    dx += this.touchControls.joyX;
    dy += this.touchControls.joyY;

    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }

    const baseSpeed = this.sparrow.isFlying ? 310 : this.sparrow.isMounted ? 215 : 175;
    this.player.isMoving = dx !== 0 || dy !== 0;

    if (this.player.isMoving) {
      if (dx < -0.05) this.player.facingLeft = true;
      else if (dx > 0.05) this.player.facingLeft = false;

      const nextX = this.player.x + dx * baseSpeed * dt;
      const nextY = this.player.y + dy * baseSpeed * dt;

      if (this.interior === 'tent' || this.interior === 'house') {
        const bounds = this.interior === 'house' ? HOUSE_BOUNDS : TENT_BOUNDS;
        const clampedX = Math.max(bounds.minX, Math.min(bounds.maxX, nextX));
        const clampedY = Math.max(bounds.minY, Math.min(bounds.maxY, nextY));
        if (this.isTentWalkable(clampedX, clampedY)) {
          this.player.x = clampedX;
          this.player.y = clampedY;
        } else if (this.isTentWalkable(clampedX, this.player.y)) {
          this.player.x = clampedX;
        } else if (this.isTentWalkable(this.player.x, clampedY)) {
          this.player.y = clampedY;
        } else if (!this.isTentWalkable(this.player.x, this.player.y)) {
          this.nudgeOutOfTentBlockers();
        }
      } else if (this.interior === 'boot') {
        this.player.x = Math.max(310, Math.min(970, nextX));
        this.player.y = Math.max(330, Math.min(590, nextY));
      } else {
        // Solid scenery (oak trunk, lake water, Claud's boot) blocks walking, but
        // Maple Leaf can soar right over it. Slide along obstacles axis by axis.
        const flying = this.sparrow.isFlying;
        const houseBlockers = flying ? undefined : this.getActiveHouseBlockers();
        if (isWalkable(nextX, nextY, flying, houseBlockers)) {
          this.player.x = nextX;
          this.player.y = nextY;
        } else if (isWalkable(nextX, this.player.y, flying, houseBlockers)) {
          this.player.x = nextX;
        } else if (isWalkable(this.player.x, nextY, flying, houseBlockers)) {
          this.player.y = nextY;
        }
      }
      this.player.walkPhase += dt * 11;

      // Walking leaf-dust particles & soft step rustle when on foot
      if (!this.sparrow.isFlying) {
        this.player.dustTimer -= dt;
        if (this.player.dustTimer <= 0) {
          this.player.dustTimer = 0.11;
          this.spawnLeafDust(this.player.x, this.player.y + 4);
        }
        this.player.stepSoundTimer -= dt;
        if (this.player.stepSoundTimer <= 0) {
          this.player.stepSoundTimer = 0.28;
          this.app.audio.playLeafStep();
        }
      }
    }
  }

  private syncFurnitureFlags(): void {
    this.sleepingBagPlaced = this.placedFurniture.some((f) => f.kind === 'sleeping_bag');
    this.storageBoxPlaced = this.placedFurniture.some((f) => f.kind === 'storage_box');
    this.bigBoxPlaced = this.placedFurniture.some((f) => f.kind === 'big_box');
  }

  private getFurnitureBlocker(f: PlacedFurniture): Blocker {
    if (f.kind === 'sleeping_bag') {
      return { kind: 'rect', x: f.x - 58, y: f.y - 52, w: 116, h: 62 };
    }
    if (f.kind === 'big_box') {
      return { kind: 'rect', x: f.x - 54, y: f.y - 48, w: 108, h: 58 };
    }
    return { kind: 'rect', x: f.x - 44, y: f.y - 44, w: 88, h: 52 };
  }

  private getRoomFurniture(room: 'tent' | 'house'): PlacedFurniture[] {
    return this.placedFurniture.filter((f) => f.room === room);
  }

  private findNearestPlacedFurniture(maxDist: number = 122): PlacedFurniture | null {
    if (this.interior !== 'tent' && this.interior !== 'house') return null;
    let best: PlacedFurniture | null = null;
    let bestD = maxDist;
    for (const f of this.getRoomFurniture(this.interior)) {
      const d = Math.hypot(this.player.x - f.x, this.player.y - f.y);
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    return best;
  }

  private placeInteriorFurnitureAtPlayer(kind: InteriorFurnitureKind): PlacedFurniture | null {
    if (this.interior !== 'tent' && this.interior !== 'house') return null;
    const room = this.interior;
    const bounds = room === 'house' ? HOUSE_BOUNDS : TENT_BOUNDS;
    const exitPos = room === 'house' ? { x: 755, y: 595 } : { x: 640, y: 540 };

    // Clamp to the shelter floor right where Acorn is standing, keeping clear of walls & the doorway
    let fx = Math.max(bounds.minX + 44, Math.min(bounds.maxX - 44, this.player.x));
    let fy = Math.max(bounds.minY + 26, Math.min(bounds.maxY - 36, this.player.y));
    if (Math.hypot(fx - exitPos.x, fy - exitPos.y) < 76) {
      fy = Math.max(bounds.minY + 26, exitPos.y - 82);
    }

    // Avoid overlapping an already-placed piece of furniture in this room
    const existing = this.getRoomFurniture(room);
    for (const other of existing) {
      if (Math.hypot(fx - other.x, fy - other.y) < 92) {
        this.showToast(`Too close to your ${ITEMS[other.kind].name}! Step to an open spot to place it.`, 3.8);
        return null;
      }
    }

    const item: PlacedFurniture = {
      id: `${kind}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      kind,
      room,
      x: Math.round(fx),
      y: Math.round(fy)
    };
    this.placedFurniture.push(item);
    this.syncFurnitureFlags();
    this.nudgeOutOfTentBlockers();
    this.spawnLeafDust(item.x, item.y);
    return item;
  }

  private getTentBlockers(): Blocker[] {
    if (this.interior !== 'tent' && this.interior !== 'house') return [];
    return this.getRoomFurniture(this.interior).map((f) => this.getFurnitureBlocker(f));
  }

  private isTentWalkable(x: number, y: number): boolean {
    const bounds = this.interior === 'house' ? HOUSE_BOUNDS : TENT_BOUNDS;
    if (x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY) {
      return false;
    }
    for (const b of this.getTentBlockers()) {
      if (pointInBlocker(x, y, b)) return false;
    }
    return true;
  }

  /** Moves Acorn cleanly beside any newly placed furniture so Acorn is never stuck inside its solid footprint. */
  private nudgeOutOfTentBlockers(): void {
    if (this.interior !== 'tent' && this.interior !== 'house') return;
    if (this.isTentWalkable(this.player.x, this.player.y)) return;

    const isHouse = this.interior === 'house';
    const bounds = isHouse ? HOUSE_BOUNDS : TENT_BOUNDS;
    const fallback = isHouse ? { x: 660, y: 540 } : { x: 640, y: 505 };

    const candidates: { x: number; y: number }[] = [];
    for (const b of this.getTentBlockers()) {
      if (b.kind !== 'rect') continue;
      candidates.push(
        { x: this.player.x, y: b.y + b.h + 8 },
        { x: this.player.x, y: b.y - 8 },
        { x: b.x + b.w + 8, y: this.player.y },
        { x: b.x - 8, y: this.player.y }
      );
    }
    // Also check a radial ring around Acorn in case furniture sits near a corner
    for (let r = 42; r <= 120; r += 26) {
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
        candidates.push({ x: this.player.x + Math.cos(a) * r, y: this.player.y + Math.sin(a) * r });
      }
    }
    candidates.push(fallback);

    let best = fallback;
    let bestDist = Infinity;
    for (const c of candidates) {
      const cx = Math.max(bounds.minX, Math.min(bounds.maxX, c.x));
      const cy = Math.max(bounds.minY, Math.min(bounds.maxY, c.y));
      if (!this.isTentWalkable(cx, cy)) continue;
      const d = Math.hypot(cx - this.player.x, cy - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        best = { x: cx, y: cy };
      }
    }
    this.player.x = best.x;
    this.player.y = best.y;
  }

  private spawnLeafDust(x: number, y: number): void {
    const palette = this.timeSystem.isWinter()
      ? ['#eef6ff', '#d6e7f7', '#bfd6ec', '#ffffff']
      : ['#d89b44', '#b87932', '#e4bc74', '#8f632e'];
    for (let i = 0; i < 2; i++) {
      this.dust.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 28,
        vy: -12 - Math.random() * 18,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        size: 3 + Math.random() * 3.5,
        color: palette[Math.floor(Math.random() * palette.length)]
      });
    }
  }

  private updateSparrow(dt: number): void {
    this.sparrow.flapPhase += dt * (this.sparrow.isFlying || this.sparrow.summoning ? 15 : 3);

    if (this.sparrow.summoning) {
      this.sparrow.summonProgress = Math.min(1, this.sparrow.summonProgress + dt * 1.25);
      const t = this.sparrow.summonProgress;
      const ease = 1 - Math.pow(1 - t, 3);

      this.sparrow.x = this.sparrow.summonFromX + (this.sparrow.summonTargetX - this.sparrow.summonFromX) * ease;
      this.sparrow.y = this.sparrow.summonFromY + (this.sparrow.summonTargetY - this.sparrow.summonFromY) * ease;
      this.sparrow.altitude = Math.sin(t * Math.PI) * 130;
      this.sparrow.facingLeft = this.sparrow.summonTargetX < this.sparrow.summonFromX;

      if (t >= 1) {
        this.sparrow.summoning = false;
        this.sparrow.altitude = 0;
        this.spawnLeafDust(this.sparrow.x, this.sparrow.y);
        this.app.audio.playSparrowChirp();
      }
      return;
    }

    if (this.sparrow.isMounted) {
      this.sparrow.x = this.player.x;
      this.sparrow.y = this.player.y;
      this.sparrow.facingLeft = this.player.facingLeft;

      // Smoothly lift into the air or descend to land
      const speed = this.sparrow.targetAltitude > this.sparrow.altitude ? 160 : 140;
      if (Math.abs(this.sparrow.targetAltitude - this.sparrow.altitude) > 1) {
        this.sparrow.altitude += Math.sign(this.sparrow.targetAltitude - this.sparrow.altitude) * speed * dt;
      } else {
        this.sparrow.altitude = this.sparrow.targetAltitude;
      }
    } else {
      this.sparrow.altitude = Math.max(0, this.sparrow.altitude - dt * 140);
    }
  }

  private summonMapleLeaf(): void {
    if (this.sparrow.isMounted) {
      // Dismount if currently grounded and mounted
      if (!this.sparrow.isFlying) {
        this.sparrow.isMounted = false;
        this.sparrow.x = this.player.x + 75;
        this.showToast('Hopped off Maple Leaf.');
      } else {
        this.showToast('Press [Space] to land first before dismounting!');
      }
      return;
    }

    const dist = Math.hypot(this.sparrow.x - this.player.x, this.sparrow.y - this.player.y);
    // Start dramatic swoop across clearing to land right beside the player
    this.sparrow.summoning = true;
    this.sparrow.summonProgress = 0;
    this.sparrow.summonFromX = dist < 160 ? this.player.x - 460 : this.sparrow.x;
    this.sparrow.summonFromY = dist < 160 ? this.player.y - 240 : this.sparrow.y;
    this.sparrow.summonTargetX = this.player.x + (this.player.facingLeft ? -82 : 82);
    this.sparrow.summonTargetY = this.player.y + 6;
    this.app.audio.playSparrowChirp();
    this.app.audio.playWingFlap();
    this.showToast('Summoned Maple Leaf! Press [Space] beside her to mount & fly.');
  }

  private handleSpacebarMountOrFly(): void {
    if (this.sparrow.summoning) return;

    if (!this.sparrow.isMounted) {
      const dist = Math.hypot(this.sparrow.x - this.player.x, this.sparrow.y - this.player.y);
      if (dist <= 145) {
        this.sparrow.isMounted = true;
        this.sparrow.isFlying = false;
        this.sparrow.targetAltitude = 0;
        this.player.x = this.sparrow.x;
        this.player.y = this.sparrow.y;
        this.app.audio.playSparrowChirp();
        this.showToast('Mounted Maple Leaf — [Space] to fly, [C] to hop off.');
      } else {
        this.summonMapleLeaf();
      }
      return;
    }

    // Already mounted: toggle flight takeoff / landing!
    if (!this.sparrow.isFlying) {
      if (this.sparrow.energy < 8) {
        this.showToast('Maple Leaf needs energy! Feed her Golden Grass Seeds.');
        return;
      }
      this.sparrow.isFlying = true;
      this.sparrow.targetAltitude = 145;
      this.app.audio.playWingFlap();
      this.showToast('Soaring! Press [Space] to land.');
    } else {
      if (!isWalkable(this.player.x, this.player.y, false, this.getActiveHouseBlockers())) {
        this.showToast("Can't land here — find solid ground!");
        return;
      }
      this.sparrow.isFlying = false;
      this.sparrow.targetAltitude = 0;
      this.app.audio.playWingFlap();
      this.showToast('Landed. Press [Space] to fly or [C] to hop off.');
    }
  }

  private handleInteract(): void {
    if (this.interior === 'tent' || this.interior === 'house') {
      this.handleTentInteriorInteract();
      return;
    }
    if (this.interior === 'boot') {
      this.handleBootInteriorInteract();
      return;
    }

    if (this.sparrow.isFlying) {
      this.showToast('Press [Space] to land before gathering!');
      return;
    }

    // 1. If holding Leaf-and-Stick Tent kit, Campfire, or Village Mailbox in active hotbar slot, place it!
    const activeSlot = this.inventory.getActiveSlot();
    if (activeSlot && (activeSlot.id === 'tent_kit' || activeSlot.id === 'campfire' || activeSlot.id === 'mailbox')) {
      this.tryPlaceItem(activeSlot.id);
      return;
    }

    // Priority check: Claud visiting the clearing, village neighbors, cottages, Sweetpea, oak tree base, or mailbox
    const spot = this.findNearestHotspot();
    if (
      spot &&
      (spot.id === 'claud_clearing' ||
        spot.id === 'oak_tree_base' ||
        spot.id === 'mailbox' ||
        spot.id === 'sweetpea' ||
        spot.id.startsWith('villager_') ||
        spot.id.startsWith('house_'))
    ) {
      spot.onInteract();
      return;
    }

    // 2. Check nearest interactable tent, campfire, or forageable prop
    const nearest = this.findNearestInteractable();
    if (nearest) {
      if (nearest.kind === 'tent') {
        this.enterInterior('tent');
        return;
      }

      if (nearest.kind === 'campfire') {
        this.interactWithCampfire();
        return;
      }

      if (nearest.kind === 'forage' && nearest.itemType && nearest.charges > 0) {
        const yieldAmount = nearest.itemType === 'grass' ? 2 : 1;
        if (this.inventory.add(nearest.itemType, yieldAmount)) {
          nearest.charges--;
          this.app.audio.playGather();
          this.spawnLeafDust(nearest.x, nearest.y);
          const def = ITEMS[nearest.itemType];

          // Flimsy Axe bonus: +1 extra stick whenever gathering Dry Oak Sticks!
          let axeBonus = false;
          if (nearest.itemType === 'stick' && this.inventory.count('flimsy_axe') > 0) {
            axeBonus = this.inventory.add('stick', 1);
          }

          const totalAdded = yieldAmount + (axeBonus ? 1 : 0);
          this.popups.push({ x: nearest.x, y: nearest.y - 38, text: `+${totalAdded} ${def.name}`, color: '#f8e6b8', life: 1.15, maxLife: 1.15 });

          const leaves = this.inventory.count('leaf');
          const sticks = this.inventory.count('stick');
          const grass = this.inventory.count('grass');
          if (!this.tentBuilt && sticks >= 5 && leaves >= 8 && grass >= 2) {
            this.showToast('Tent materials ready! Press [Tab] to craft.');
          } else if (axeBonus) {
            this.showToast(`Gathered +${totalAdded} ${def.name} (Flimsy Axe!)`);
          } else {
            this.showToast(`Gathered +${yieldAmount} ${def.name}`);
          }
        } else {
          this.showToast('Satchel is full!');
        }
        return;
      }
    }

    // 3. Talk / inspect other nearby points of interest
    if (spot) {
      spot.onInteract();
      return;
    }
  }

  private handleTentInteriorInteract(): void {
    const activeSlot = this.inventory.getActiveSlot();
    if (
      activeSlot &&
      (activeSlot.id === 'storage_box' ||
        activeSlot.id === 'sleeping_bag' ||
        activeSlot.id === 'big_box' ||
        activeSlot.id === 'flimsy_door' ||
        activeSlot.id === 'flimsy_shovel')
    ) {
      this.tryPlaceItem(activeSlot.id);
    }
  }

  private interactWithCampfire(): void {
    const grillRecipe = PHASE2_RECIPES.find((r) => r.id === 'grilled_mushroom');
    if (grillRecipe && this.crafting.canCraft(grillRecipe)) {
      if (!this.crafting.hasSpaceForCraft(grillRecipe)) {
        this.showToast('Your 10-slot satchel is full! Free a slot before grilling a mushroom.', 4.0);
        return;
      }
      if (this.crafting.craft(grillRecipe)) {
        this.app.audio.playCraftSuccess();
        this.showToast('Grilled a hearty Mushroom over the Campfire! Press [R] to eat (+45 Hunger, +22 Health).', 4.5);
      }
      return;
    }
    this.showToast('Cozy Campfire keeps you warm in Winter! Bring 1 Stick + 1 Mushroom to grill a Mushroom here.', 4.5);
  }

  private handleTentInteriorInteract(): void {
    const room = this.interior as 'tent' | 'house';
    const isHouse = room === 'house';
    const exitPos = isHouse ? { x: 755, y: 595, r: 78 } : { x: 640, y: 540, r: 70 };
    const roomItems = this.getRoomFurniture(room);
    const hasKindInRoom = (k: InteriorFurnitureKind) => roomItems.some((f) => f.kind === k);

    const activeSlot = this.inventory.getActiveSlot();
    if (activeSlot && (activeSlot.id === 'sleeping_bag' || activeSlot.id === 'storage_box' || activeSlot.id === 'big_box')) {
      if (!hasKindInRoom(activeSlot.id)) {
        this.tryPlaceItem(activeSlot.id);
        return;
      }
    }

    // Near exit doorway / flap
    if (Math.hypot(this.player.x - exitPos.x, this.player.y - exitPos.y) < exitPos.r) {
      this.exitInterior();
      return;
    }

    // Interact with nearest placed Sleeping Bag, Storage Box, or Big Box
    const nearFurniture = this.findNearestPlacedFurniture(122);
    if (nearFurniture) {
      if (nearFurniture.kind === 'sleeping_bag') {
        this.sleepInBag();
      } else if (nearFurniture.kind === 'storage_box') {
        this.hud.activeStorage = this.storageInventory;
      } else if (nearFurniture.kind === 'big_box') {
        this.hud.activeStorage = this.bigStorageInventory;
      }
      return;
    }

    // Place unplaced interior items even when they are in satchel slots 6–10 (off the 5-slot hotbar)
    if (!hasKindInRoom('big_box') && this.inventory.count('big_box') > 0) {
      this.tryPlaceItem('big_box');
      return;
    }
    if (!hasKindInRoom('storage_box') && this.inventory.count('storage_box') > 0) {
      this.tryPlaceItem('storage_box');
      return;
    }
    if (!hasKindInRoom('sleeping_bag') && this.inventory.count('sleeping_bag') > 0) {
      this.tryPlaceItem('sleeping_bag');
      return;
    }

    if (activeSlot && (activeSlot.id === 'sleeping_bag' || activeSlot.id === 'storage_box' || activeSlot.id === 'big_box')) {
      this.tryPlaceItem(activeSlot.id);
      return;
    }

    if (!hasKindInRoom('sleeping_bag')) {
      this.showToast('Craft a Sleeping Bag (1 Rough Blanket + 2 Leaves), walk to your chosen spot, and press [E] to place it!', 4.2);
    }
  }

  /** Picks up a nearby placed item (Sleeping Bag, Storage Box, Big Box indoors; Tent or Campfire outdoors) back into your satchel. */
  private handlePickUpPlaced(): void {
    this.pendingDestroy = null;
    if (this.interior === 'tent' || this.interior === 'house') {
      const f = this.findNearestPlacedFurniture(128);
      if (!f) {
        this.showToast('Walk next to a placed Sleeping Bag or Box and press [Q] to pick it up!', 3.2);
        return;
      }
      if (!this.inventory.add(f.kind, 1)) {
        this.showToast('Your 10-slot satchel is full! Free a slot before picking this up.', 3.8);
        return;
      }
      this.placedFurniture = this.placedFurniture.filter((item) => item.id !== f.id);
      this.syncFurnitureFlags();
      this.spawnLeafDust(f.x, f.y);
      this.app.audio.playGather();
      const boxNote = f.kind === 'storage_box' || f.kind === 'big_box' ? ' (stored items stay safely inside!)' : '';
      this.showToast(`Picked up your ${ITEMS[f.kind].name}${boxNote}! Walk to a new spot & press [E] to place it.`, 4.5);
      return;
    }

    if (this.interior !== 'none' || this.sparrow.isFlying) return;

    const near = this.findNearestPlacedOutdoorProp(135);
    if (!near) {
      this.showToast('Stand near your placed Tent, Campfire, or Mailbox and press [Q] to pick it up!', 3.2);
      return;
    }
    const itemId: ItemId = near.kind === 'tent' ? 'tent_kit' : near.kind === 'campfire' ? 'campfire' : 'mailbox';
    if (!this.inventory.add(itemId, 1)) {
      this.showToast('Your 10-slot satchel is full! Free a slot before picking this up.', 3.8);
      return;
    }
    this.props = this.props.filter((p) => p.id !== near.id);
    if (near.kind === 'tent') {
      this.tentBuilt = this.props.some((p) => p.kind === 'tent');
      const remainingTent = this.props.find((p) => p.kind === 'tent');
      this.tentPos = remainingTent ? { x: remainingTent.x, y: remainingTent.y } : null;
    } else if (near.kind === 'campfire') {
      this.campfirePos = null;
    } else if (near.kind === 'mailbox') {
      this.mailboxPlaced = false;
      this.mailboxPos = null;
      this.hud.mailboxOpen = false;
      this.buildHotspots();
    }
    this.spawnLeafDust(near.x, near.y);
    this.app.audio.playGather();
    this.showToast(`Picked up your ${ITEMS[itemId].name}! Walk anywhere in the clearing & press [E] to place it again.`, 4.2);
  }

  /** Permanently destroys a nearby placed item (two-press confirmation on [X] to prevent accidents). */
  private handleDestroyPlaced(): void {
    if (this.interior === 'tent' || this.interior === 'house') {
      const f = this.findNearestPlacedFurniture(128);
      if (!f) {
        this.showToast('Stand near a placed Sleeping Bag or Box and press [X] to destroy it.', 3.2);
        return;
      }
      const key = `furniture:${f.id}`;
      if (this.pendingDestroy && this.pendingDestroy.key === key && this.sceneTime <= this.pendingDestroy.expiresAt) {
        this.pendingDestroy = null;
        this.placedFurniture = this.placedFurniture.filter((item) => item.id !== f.id);
        this.syncFurnitureFlags();
        // If no Storage Box / Big Box remains placed, clear its contents on destroy
        if (f.kind === 'storage_box' && !this.storageBoxPlaced) {
          this.storageInventory.slots.fill(null);
        } else if (f.kind === 'big_box' && !this.bigBoxPlaced) {
          this.bigStorageInventory.slots.fill(null);
        }
        this.spawnLeafDust(f.x, f.y);
        this.app.audio.playLeafStep();
        this.showToast(`Permanently destroyed your ${ITEMS[f.kind].name}.`, 3.8);
      } else {
        this.pendingDestroy = { key, expiresAt: this.sceneTime + 4.5 };
        const hasItems =
          (f.kind === 'storage_box' && this.storageInventory.slots.some((s) => s !== null)) ||
          (f.kind === 'big_box' && this.bigStorageInventory.slots.some((s) => s !== null));
        const warn = hasItems ? ' (WARNING: items stored inside will also be lost!)' : '';
        this.showToast(`Press [X] again within 4s to permanently destroy your ${ITEMS[f.kind].name}${warn}`, 4.5);
      }
      return;
    }

    if (this.interior !== 'none' || this.sparrow.isFlying) return;

    const near = this.findNearestPlacedOutdoorProp(135);
    if (!near) {
      this.showToast('Stand near your placed Tent, Campfire, or Mailbox and press [X] to destroy it (or use Destroy in [Tab] Bag).', 3.6);
      return;
    }
    const key = `prop:${near.id}`;
    const label = near.kind === 'tent' ? 'Leaf-and-Stick Tent' : near.kind === 'campfire' ? 'Campfire' : 'Village Mailbox';
    if (this.pendingDestroy && this.pendingDestroy.key === key && this.sceneTime <= this.pendingDestroy.expiresAt) {
      this.pendingDestroy = null;
      this.props = this.props.filter((p) => p.id !== near.id);
      if (near.kind === 'tent') {
        this.tentBuilt = this.props.some((p) => p.kind === 'tent');
        const remainingTent = this.props.find((p) => p.kind === 'tent');
        this.tentPos = remainingTent ? { x: remainingTent.x, y: remainingTent.y } : null;
      } else if (near.kind === 'campfire') {
        this.campfirePos = null;
      } else if (near.kind === 'mailbox') {
        this.mailboxPlaced = false;
        this.mailboxPos = null;
        this.hud.mailboxOpen = false;
        this.buildHotspots();
      }
      this.spawnLeafDust(near.x, near.y);
      this.app.audio.playLeafStep();
      this.showToast(`Permanently destroyed your ${label}.`, 3.8);
    } else {
      this.pendingDestroy = { key, expiresAt: this.sceneTime + 4.5 };
      this.showToast(`Press [X] again within 4s to permanently destroy your ${label}!`, 4.5);
    }
  }

  private findNearestPlacedOutdoorProp(maxDist: number = 135): WorldProp | null {
    let best: WorldProp | null = null;
    let bestD = maxDist;
    for (const p of this.props) {
      if (p.kind !== 'tent' && p.kind !== 'campfire' && p.kind !== 'mailbox') continue;
      const d = Math.hypot(p.x - this.player.x, p.y - this.player.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private destroySatchelSlot(slotIndex: number): void {
    const slot = this.inventory.slots[slotIndex];
    if (!slot) return;
    const def = ITEMS[slot.id];
    const qty = slot.count;
    this.inventory.slots[slotIndex] = null;
    this.app.audio.playLeafStep();
    this.showToast(`Destroyed ${def.name} (×${qty}) from your satchel.`, 3.5);
  }

  private handleBootInteriorInteract(): void {
    // Exit door at bottom center (640, 595)
    if (Math.hypot(this.player.x - 640, this.player.y - 595) < 75) {
      this.exitInterior();
      return;
    }
    // Chat with Claud inside (540, 440)
    if (Math.hypot(this.player.x - 540, this.player.y - 440) < 155) {
      this.talkToClaud();
    }
  }

  private sleepInBag(): void {
    if (this.sleepAnim || this.sleepCooldown > 0) return;
    const bag = this.getRoomFurniture(this.interior).find((f) => f.kind === 'sleeping_bag');
    this.sleepAnim = {
      timer: 0,
      duration: 2.7,
      didAdvance: false,
      startX: this.player.x,
      startY: this.player.y,
      bagX: bag ? bag.x : this.player.x,
      bagY: bag ? bag.y - 18 : this.player.y,
      newDay: this.timeSystem.day,
      newSeason: this.timeSystem.getSeason()
    };
    this.app.audio.playLeafStep();
  }

  private enterInterior(which: 'tent' | 'boot' | 'house'): void {
    this.savedOutdoorPos = { x: this.player.x, y: this.player.y };
    this.interior = which;
    this.pendingDestroy = null;
    if (which === 'boot') {
      this.visitedBoot = true;
      this.metClaud = true;
    }
    if (which === 'house') {
      this.player.x = 660;
      this.player.y = 530;
    } else {
      this.player.x = 640;
      this.player.y = which === 'tent' ? 455 : 485;
    }
    if (which === 'tent' || which === 'house') {
      this.nudgeOutOfTentBlockers();
    }
    this.player.facingLeft = false;
    this.app.audio.playLeafStep();
    this.showToast(
      which === 'house'
        ? 'Stepped inside your warm Oak Basic House! [E] place furniture, [Q] pick up.'
        : which === 'tent'
          ? 'Stepped inside your Leaf-and-Stick Tent. [E] place Bag or Woven Basket, [Q] pick up.'
          : "Stepped inside Claud's cosy Rubber Boot! Warm embers glow in the thimble stove.",
      4.5
    );
  }

  private exitInterior(): void {
    this.interior = 'none';
    this.pendingDestroy = null;
    this.player.x = this.savedOutdoorPos.x;
    this.player.y = this.savedOutdoorPos.y;
    this.app.audio.playLeafStep();
    this.showToast('Stepped back out into the woods.');
  }

  private eatFood(preferred?: ItemId): void {
    const order: ItemId[] = preferred ? [preferred] : ['berry_stew', 'grilled_mushroom', 'berry', 'mushroom', 'pine_needle'];
    for (const id of order) {
      if (this.inventory.remove(id, 1)) {
        if (id === 'berry_stew') {
          this.player.hunger = Math.min(this.player.maxHunger, this.player.hunger + 60);
          this.player.health = Math.min(this.player.maxHealth, this.player.health + 35);
          this.app.audio.playCraftSuccess();
          this.showToast("Ate steaming Twig's Berry Stew (+60 Hunger, +35 Health)!");
        } else if (id === 'grilled_mushroom') {
          this.player.hunger = Math.min(this.player.maxHunger, this.player.hunger + 45);
          this.player.health = Math.min(this.player.maxHealth, this.player.health + 22);
          this.app.audio.playCraftSuccess();
          this.showToast('Ate hot Grilled Mushroom (+45 Hunger, +22 Health)');
        } else if (id === 'berry') {
          this.player.hunger = Math.min(this.player.maxHunger, this.player.hunger + 28);
          this.player.health = Math.min(this.player.maxHealth, this.player.health + 10);
          this.app.audio.playGather();
          this.popups.push({ x: this.player.x, y: this.player.y - 75, text: '+28 Hunger', color: '#ffd28a', life: 1.2, maxLife: 1.2 });
          this.showToast('Ate sweet Woodland Berries (+28 Hunger, +10 Health)');
        } else if (id === 'mushroom') {
          this.player.hunger = Math.min(this.player.maxHunger, this.player.hunger + 22);
          this.player.health = Math.min(this.player.maxHealth, this.player.health + 6);
          this.app.audio.playGather();
          this.popups.push({ x: this.player.x, y: this.player.y - 75, text: '+22 Hunger', color: '#ffd28a', life: 1.2, maxLife: 1.2 });
          this.showToast('Ate earthy Woodland Mushroom (+22 Hunger, +6 Health)');
        } else if (id === 'pine_needle') {
          this.player.hunger = Math.min(this.player.maxHunger, this.player.hunger + 14);
          this.player.health = Math.min(this.player.maxHealth, this.player.health + 12);
          this.app.audio.playCraftSuccess();
          this.popups.push({ x: this.player.x, y: this.player.y - 75, text: '+12 Health • Pine Tea', color: '#b7ebb2', life: 1.2, maxLife: 1.2 });
          this.showToast('Sipped warm Pine-Needle Tea (+14 Hunger, +12 Health)');
        }
        return;
      }
    }
    this.showToast('No food or pine needles in satchel! Gather berries, mushrooms, or pine needles [E].');
  }

  private feedSparrow(): void {
    if (this.inventory.remove('seed', 1)) {
      this.sparrow.energy = Math.min(this.sparrow.maxEnergy, this.sparrow.energy + 35);
      this.app.audio.playSparrowChirp();
      this.popups.push({ x: this.sparrow.x, y: this.sparrow.y - 75, text: '+35 Energy', color: '#ffe599', life: 1.2, maxLife: 1.2 });
      this.showToast('Maple Leaf happily pecked Golden Grass Seeds (+35 Flight Energy)!');
    } else {
      this.showToast('No grass seeds in satchel! Gather tall golden seed stalks [E].');
    }
  }

  private craftRecipe(recipe: CraftingRecipe): void {
    if (recipe.requiresCampfire && !this.isNearCampfire()) {
      this.showToast('Stand next to your lit Campfire to cook this recipe!', 4.0);
      return;
    }

    if (!this.crafting.canCraft(recipe)) {
      this.showToast(`Missing materials for ${recipe.name}!`);
      return;
    }

    if (!this.crafting.hasSpaceForCraft(recipe)) {
      const inShelter = this.interior === 'tent' || this.interior === 'house';
      // If crafting a Storage Box, Big Box, or Sleeping Bag inside a shelter with a full 10-slot bag,
      // place it right where Acorn is standing so the player is never soft-locked out of storage.
      if (
        inShelter &&
        (recipe.outputId === 'storage_box' || recipe.outputId === 'big_box' || recipe.outputId === 'sleeping_bag') &&
        !this.getRoomFurniture(this.interior as 'tent' | 'house').some((f) => f.kind === recipe.outputId)
      ) {
        const placed = this.placeInteriorFurnitureAtPlayer(recipe.outputId);
        if (placed && this.crafting.consumeIngredients(recipe)) {
          this.hud.bagOpen = false;
          this.app.audio.playCraftSuccess();
          this.showToast(`Crafted & placed your ${recipe.name} right where you stood! [Q] to pick up or move.`, 5.0);
        } else if (placed) {
          this.placedFurniture = this.placedFurniture.filter((f) => f.id !== placed.id);
          this.syncFurnitureFlags();
        }
        return;
      }

      const hint = recipe.outputId === 'storage_box' || recipe.outputId === 'big_box' || recipe.outputId === 'sleeping_bag'
        ? 'Your 10-slot satchel is full! Step inside your Tent or House to craft & place it, or free/destroy a slot first.'
        : 'Your 10-slot satchel is full! Eat food, store items, or Destroy an unwanted slot in [Tab].';
      this.showToast(hint, 4.5);
      return;
    }

    if (this.crafting.craft(recipe)) {
      this.app.audio.playCraftSuccess();
      if (recipe.outputId === 'tent_kit') {
        this.hud.bagOpen = false;
        this.showToast('Crafted Leaf-and-Stick Tent! Stand in the clearing & press [E] to pitch it.', 4.5);
      } else if (recipe.outputId === 'campfire') {
        this.hud.bagOpen = false;
        this.showToast('Crafted Campfire! Stand outdoors in your clearing & press [E] to light it.', 4.5);
      } else if (recipe.outputId === 'mailbox') {
        this.hud.bagOpen = false;
        this.showToast('Crafted Village Mailbox! Stand outdoors where you want it & press [E] to set it up!', 5.0);
      } else if (recipe.outputId === 'flimsy_door') {
        this.hud.bagOpen = false;
        this.showToast('Crafted Flimsy Door! Walk to the hollowed giant oak trunk base & press [E] to finish your Basic House!', 5.0);
      } else if (recipe.outputId === 'sleeping_bag' || recipe.outputId === 'storage_box' || recipe.outputId === 'big_box') {
        this.hud.bagOpen = false;
        const inShelter = this.interior === 'tent' || this.interior === 'house';
        this.showToast(
          inShelter
            ? `Crafted ${recipe.name}! Walk to where you want it & press [E] to set it down.`
            : `Crafted ${recipe.name}! Enter your Tent or Basic House [E], stand where you want it & press [E].`,
          4.8
        );
      } else {
        this.showToast(`Crafted ${recipe.name}!`, 3.2);
      }
    }
  }

  private tryPlaceItem(id: PlaceableItemId): void {
    if (id === 'flimsy_shovel' || id === 'flimsy_door') {
      if (this.interior !== 'none') {
        this.showToast('Step outside to the base of the giant oak trunk in your clearing!');
        return;
      }
      if (Math.hypot(this.player.x - POINTS.oakTreeBase.x, this.player.y - POINTS.oakTreeBase.y) <= 170) {
        this.interactWithOakTreeBase();
      } else {
        this.showToast(
          id === 'flimsy_shovel'
            ? 'Walk up to the base of the giant oak trunk in your clearing and press [E] to dig!'
            : 'Walk up to the hollowed giant oak trunk base in your clearing and press [E] to fit your Flimsy Door!',
          4.8
        );
      }
      return;
    }

    if (id === 'mailbox') {
      if (this.interior !== 'none') {
        this.showToast('Step outside into the clearing to set up your Village Mailbox!');
        return;
      }
      if (this.mailboxPlaced) {
        this.showToast('You already placed a Village Mailbox! Stand near it & press [Q] to move it or [X] to destroy it.', 4.5);
        return;
      }
      if (!this.inventory.remove('mailbox', 1)) return;
      let mbX = this.player.x;
      let mbY = this.player.y + 4;
      if (!isWalkable(mbX, mbY, false, this.getActiveHouseBlockers())) {
        mbX = this.player.x;
        mbY = this.player.y;
      }
      this.props.push({
        id: 'clearing_mailbox',
        kind: 'mailbox',
        textureKey: 'mailbox',
        x: mbX,
        y: mbY,
        displayHeight: 112,
        charges: 1,
        maxCharges: 1,
        respawnTimer: 0,
        label: 'Village Mailbox'
      });
      this.mailboxPlaced = true;
      this.mailboxPos = { x: mbX, y: mbY };
      this.spawnLeafDust(mbX, mbY);
      this.app.audio.playCraftSuccess();
      this.buildHotspots();
      // Immediately check if any future neighbor is ready to mail you a letter for tomorrow!
      const newMail = this.schedulePendingMailForToday(false);
      if (newMail.length > 0) {
        this.showToast(
          `📬 Set up your Village Mailbox! A letter from ${newMail.join(' & ')} already fluttered inside — press [E] to read!`,
          6.8
        );
      } else {
        this.showToast('📬 Set up your Village Mailbox! [E] Check Mail • [Q] Pick up • [X] Destroy.', 5.0);
      }
      return;
    }

    if (id === 'campfire') {
      if (this.interior !== 'none') {
        this.showToast('Step outside into the clearing to light your Campfire!');
        return;
      }
      if (this.campfirePos) {
        this.showToast('You already have a Campfire lit! Stand near it & press [Q] to pick it up or [X] to destroy it.', 4.5);
        return;
      }
      if (!this.inventory.remove('campfire', 1)) return;
      let fireX = this.player.x;
      let fireY = this.player.y + 6;
      if (!isWalkable(fireX, fireY, false, this.getActiveHouseBlockers())) {
        fireX = this.player.x;
        fireY = this.player.y;
      }
      this.props.push({
        id: `campfire_${Date.now()}`,
        kind: 'campfire',
        textureKey: 'campfire',
        x: fireX,
        y: fireY,
        displayHeight: 96,
        charges: 1,
        maxCharges: 1,
        respawnTimer: 0,
        label: 'Campfire'
      });
      this.campfirePos = { x: fireX, y: fireY };
      this.spawnLeafDust(fireX, fireY);
      this.app.audio.playCraftSuccess();
      this.showToast('Lit your Campfire here! [E] Grill mushrooms • [Q] Pick up • [X] Destroy.', 5.5);
      return;
    }

    if (id === 'tent_kit') {
      if (this.interior !== 'none') {
        this.showToast('Step outside into the clearing to pitch your Tent!');
        return;
      }
      if (!this.inventory.remove('tent_kit', 1)) {
        this.showToast('Select your crafted Leaf-and-Stick Tent first!');
        return;
      }
      let tentX = this.player.x;
      let tentY = this.player.y - 6;
      if (!isWalkable(tentX, tentY, false, this.getActiveHouseBlockers())) {
        tentX = this.player.x;
        tentY = this.player.y;
      }
      this.props.push({
        id: `tent_${Date.now()}`,
        kind: 'tent',
        textureKey: 'leaf_tent',
        x: tentX,
        y: tentY,
        displayHeight: 175,
        charges: 1,
        maxCharges: 1,
        respawnTimer: 0,
        label: 'Leaf-and-Stick Tent'
      });
      this.tentBuilt = true;
      this.tentPos = { x: tentX, y: tentY };
      this.spawnLeafDust(tentX, tentY);
      this.app.audio.playCraftSuccess();
      this.showToast('Leaf-and-Stick Tent pitched here! [E] Enter • [Q] Pick up • [X] Destroy.', 5.0);
      return;
    }

    if (this.interior !== 'tent' && this.interior !== 'house') {
      this.showToast('Enter your Tent or Basic House first to place this inside!');
      return;
    }

    const room = this.interior;
    if (this.getRoomFurniture(room).some((f) => f.kind === id)) {
      this.showToast(`You already placed a ${ITEMS[id].name} in here! Press [Q] next to it to pick it up & move it.`, 4.5);
      return;
    }

    if (this.inventory.count(id) <= 0) return;
    const placed = this.placeInteriorFurnitureAtPlayer(id);
    if (!placed) return;

    this.inventory.remove(id, 1);
    this.app.audio.playCraftSuccess();
    const action = id === 'sleeping_bag' ? 'sleep' : 'open storage';
    this.showToast(`Placed your ${ITEMS[id].name} right where you stood! [E] ${action} • [Q] Pick up • [X] Destroy.`, 4.8);
  }

  private findNearestInteractable(): WorldProp | null {
    let best: WorldProp | null = null;
    let bestDist = 104;
    const isWinter = this.timeSystem.isWinter();

    for (const p of this.props) {
      if (p.kind !== 'forage' && p.kind !== 'tent' && p.kind !== 'campfire') continue;
      if (p.kind === 'forage' && (p.charges <= 0 || (isWinter && p.winterDormant))) continue;
      const d = Math.hypot(p.x - this.player.x, p.y - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  private computeContextPrompt(): string {
    if (this.interior === 'tent' || this.interior === 'house') {
      const room = this.interior;
      const isHouse = room === 'house';
      const label = isHouse ? 'Basic Oak House' : 'Leaf-and-Stick Tent';
      const exitPos = isHouse ? { x: 755, y: 595, r: 78 } : { x: 640, y: 540, r: 70 };
      const roomItems = this.getRoomFurniture(room);
      const hasKind = (k: InteriorFurnitureKind) => roomItems.some((f) => f.kind === k);

      const activeSlot = this.inventory.getActiveSlot();
      if (activeSlot && activeSlot.id === 'sleeping_bag' && !hasKind('sleeping_bag')) return 'Press [E] to place Sleeping Bag right where you are standing';
      if (activeSlot && activeSlot.id === 'storage_box' && !hasKind('storage_box')) return 'Press [E] to place Woven Basket right where you are standing';
      if (activeSlot && activeSlot.id === 'big_box' && !hasKind('big_box')) return 'Press [E] to place Big Box (10 slots) right where you are standing';
      if (Math.hypot(this.player.x - exitPos.x, this.player.y - exitPos.y) < exitPos.r) return 'Press [E] or [Esc] to step outside';

      const nearF = this.findNearestPlacedFurniture(122);
      if (nearF) {
        const useTxt =
          nearF.kind === 'sleeping_bag'
            ? '[E] Sleep'
            : nearF.kind === 'storage_box'
              ? '[E] Open Woven Basket'
              : '[E] Open Big Box (10 slots)';
        return `${useTxt}   •   [Q] Pick Up   •   [X] Destroy`;
      }

      if (!hasKind('big_box') && this.inventory.count('big_box') > 0) return 'Walk to your chosen spot & press [E] to place Big Box here';
      if (!hasKind('storage_box') && this.inventory.count('storage_box') > 0) return 'Walk to your chosen spot & press [E] to place Woven Basket here';
      if (!hasKind('sleeping_bag') && this.inventory.count('sleeping_bag') > 0) return 'Walk to your chosen spot & press [E] to place Sleeping Bag here';
      return `Inside ${label}  •  [Q] Pick Up Placed  •  [X] Destroy  •  Doorway [E] to exit`;
    }
    if (this.interior === 'boot') {
      if (Math.hypot(this.player.x - 640, this.player.y - 595) < 75) return 'Press [E] or [Esc] to step outside';
      if (Math.hypot(this.player.x - 540, this.player.y - 440) < 155) return 'Press [E] to chat with Claud';
      return "Inside Claud's Rubber Boot  •  Walk to the door [E] to exit";
    }

    if (this.sparrow.isFlying) {
      return 'Soaring on Maple Leaf  •  [WASD] Fly Over Canopy  •  [Space] Land  •  [N] Notebook';
    }

    const activeSlot = this.inventory.getActiveSlot();
    if (activeSlot && activeSlot.id === 'tent_kit') {
      return 'Press [E] to pitch your Leaf-and-Stick Tent here!';
    }
    if (activeSlot && activeSlot.id === 'campfire' && !this.campfirePos) {
      return 'Press [E] to light your Campfire here!';
    }
    if (activeSlot && activeSlot.id === 'mailbox' && !this.mailboxPlaced) {
      return 'Press [E] to set up your Village Mailbox here!';
    }

    const spot = this.findNearestHotspot();
    if (spot && spot.id === 'claud_clearing') {
      return this.claudChapter2Gifted
        ? 'Press [E] to ask Claud for winter building tips'
        : 'Press [E] to talk to Claud (Chapter 2: Winter)';
    }
    if (spot && spot.id === 'oak_tree_base') {
      if (this.basicHouseBuilt) return 'Press [E] to enter your Basic Oak House';
      if (this.treeHollowed) {
        return this.inventory.count('flimsy_door') > 0
          ? 'Press [E] to fit your Flimsy Door & complete your Basic House!'
          : 'Oak base hollowed! Craft a Flimsy Door (10 Sticks, 5 Grass) [Tab]';
      }
      return this.inventory.count('flimsy_shovel') > 0
        ? 'Press [E] to hollow out the giant oak base with your Flimsy Shovel!'
        : spot.prompt;
    }

    const near = this.findNearestInteractable();
    if (near) {
      if (near.kind === 'tent') {
        return 'Press [E] to enter your Leaf-and-Stick Tent';
      }
      if (near.kind === 'campfire') {
        const canGrill = this.inventory.count('stick') >= 1 && this.inventory.count('mushroom') >= 1;
        return canGrill
          ? 'Press [E] to grill a Mushroom over the Campfire (1 Stick + 1 Mushroom)'
          : 'Warm Campfire  •  Bring 1 Stick + 1 Mushroom [E] to grill';
      }
      return `Press [E] to gather ${near.label}`;
    }

    if (!this.sparrow.isMounted) {
      const birdDist = Math.hypot(this.sparrow.x - this.player.x, this.sparrow.y - this.player.y);
      if (birdDist <= 115) {
        return 'Press [Space] to mount Maple Leaf  •  [F] Feed Grass Seeds';
      }
    } else {
      return 'Mounted on Maple Leaf  •  Press [Space] to Take Off  •  [C] Dismount';
    }

    if (spot) {
      if (spot.id === 'boot_door' && this.isClaudInside()) {
        return "Press [E] to enter Claud's Rubber Boot";
      }
      return spot.prompt;
    }

    return '';
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const w = this.app.width;
    const h = this.app.height;

    if (this.interior !== 'none') {
      this.renderInterior(ctx, w, h);
    } else {
      ctx.fillStyle = '#1b120a';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(this.camZoom, this.camZoom);
      ctx.translate(-this.camX, -this.camY);

      // 1. Hand-drawn watercolour zones (feathered together, only visible ones drawn)
      const halfW = w / 2 / this.camZoom;
      const halfH = h / 2 / this.camZoom;
      const isWinter = this.timeSystem.isWinter();
      this.background.render(ctx, this.camX - halfW, this.camY - halfH, this.camX + halfW, this.camY + halfH);

      // Animated water shimmer ripples across Pinecone Lake
      if (this.camX - halfW < CELL_W && this.camY - halfH < CELL_H) {
        this.renderLakeRipples(ctx);
      }

      // Soft wintry frost glaze & snowdrifts dusting the forest floor in Winter
      if (isWinter) {
        this.renderWinterGroundSnow(ctx, this.camX - halfW, this.camY - halfH, this.camX + halfW, this.camY + halfH);
      }

      // 2. Ground shadows (always stay on the ground even during high flight!)
      this.renderGroundShadows(ctx);

      // 3. Leaf / snow dust particles on forest floor
      for (const p of this.dust) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.75;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = isWinter ? '#6c859e' : '#3a2412';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size, p.size * 0.65, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 4. Native 2.5D Y-Depth Sorted Drawables
      const drawList: { ySort: number; draw: () => void }[] = [];

      // Hollowed oak tree doorway / fitted Flimsy Door on the giant oak trunk in the Home Clearing
      if (this.treeHollowed || this.basicHouseBuilt) {
        drawList.push({
          ySort: POINTS.oakTreeBase.y - 18,
          draw: () => this.renderOakTreeDoorway(ctx)
        });
      }

      // Built villager cottages (Florin by Lake, Chestnut & Poppyseed right of Florin, Thorne under Sweetpea's Post)
      for (const hid of this.builtHouses) {
        const house = VILLAGER_HOUSES[hid];
        if (
          Math.abs(house.x - this.camX) > halfW + 340 ||
          house.y < this.camY - halfH - 80 ||
          house.y - house.displayHeight > this.camY + halfH + 80
        ) {
          continue;
        }
        drawList.push({
          ySort: house.y,
          draw: () => {
            const hTex = this.app.getTexture(house.textureKey);
            if (!hTex) return;
            const dh = house.displayHeight;
            const dw = (hTex.width / hTex.height) * dh;
            ctx.drawImage(hTex, house.x - dw / 2, house.y - dh + 16, dw, dh);

            // Gentle rising hearth woodsmoke from the cottage chimney
            ctx.save();
            for (let p = 0; p < 3; p++) {
              const phase = (this.sceneTime * 0.42 + p * 0.33 + (hid === 'poppyseed' ? 0.2 : hid === 'thorne' ? 0.5 : 0)) % 1;
              const sx = house.x + house.chimneyOffsetX + Math.sin(phase * 4.5 + p) * 10 + phase * 14;
              const sy = house.y + house.chimneyOffsetY - phase * 58;
              const sr = 6 + phase * 13;
              ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.34;
              ctx.fillStyle = '#f3ebdc';
              ctx.beginPath();
              ctx.arc(sx, sy, sr, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        });
      }

      // Claud visiting the Home Clearing during Chapter 2: Winter
      if (this.claudVisitingClearing) {
        const claudTex = this.app.getTexture('npc_claud');
        if (claudTex) {
          drawList.push({
            ySort: POINTS.claudClearingVisit.y,
            draw: () => {
              const dh = 124;
              const dw = (claudTex.width / claudTex.height) * dh;
              ctx.fillStyle = 'rgba(28, 17, 8, 0.32)';
              ctx.beginPath();
              ctx.ellipse(POINTS.claudClearingVisit.x, POINTS.claudClearingVisit.y + 2, 32, 11, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.drawImage(claudTex, POINTS.claudClearingVisit.x - dw / 2, POINTS.claudClearingVisit.y - dh + 8, dw, dh);
            }
          });
        }
      }

      for (const prop of this.props) {
        if (prop.kind === 'forage' && (prop.charges <= 0 || (isWinter && prop.winterDormant))) continue;
        if (prop.id === 'npc_claud' && (this.isClaudInside() || this.claudVisitingClearing)) continue;
        if (Math.abs(prop.x - this.camX) > halfW + 260 || prop.y < this.camY - halfH - 60 || prop.y - prop.displayHeight > this.camY + halfH + 60) continue;
        drawList.push({
          ySort: prop.y,
          draw: () => {
            if (prop.kind === 'campfire') {
              this.renderCampfireGlow(ctx, prop.x, prop.y - 26);
            }
            this.renderProp(ctx, prop);
            if (prop.kind === 'mailbox' && this.getUnreadMailCount() > 0) {
              const bob = Math.sin(this.sceneTime * 4.5) * 4;
              ctx.save();
              ctx.font = '700 12px "Lora", Georgia, serif';
              const badgeTxt = '📬 NEW MAIL!';
              const bw = ctx.measureText(badgeTxt).width + 18;
              const bx = prop.x - bw / 2;
              const by = prop.y - prop.displayHeight - 30 + bob;
              ctx.fillStyle = '#b52e20';
              ctx.strokeStyle = '#fff5df';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.roundRect(bx, by, bw, 23, 7);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#fff8ea';
              ctx.textAlign = 'center';
              ctx.fillText(badgeTxt, prop.x, by + 15.5);
              ctx.restore();
            }
          }
        });
      }

      if (this.sparrow.isMounted) {
        const sortY = this.sparrow.isFlying ? 9999 : this.player.y;
        drawList.push({
          ySort: sortY,
          draw: () => this.renderMountedPair(ctx)
        });
      } else {
        drawList.push({
          ySort: this.player.y,
          draw: () => this.renderAcorn(ctx)
        });
        drawList.push({
          ySort: this.sparrow.summoning ? 9998 : this.sparrow.y,
          draw: () => this.renderGroundedSparrow(ctx)
        });
      }

      if (this.hasPetMouse) {
        drawList.push({
          ySort: this.petMouse.y,
          draw: () => {
            const mTex = this.app.getTexture('pet_mouse');
            if (!mTex) return;
            const dh = 46;
            const dw = (mTex.width / mTex.height) * dh;
            const hop = Math.abs(Math.sin(this.petMouse.hopPhase)) * 5;
            ctx.save();
            ctx.fillStyle = 'rgba(28, 17, 8, 0.28)';
            ctx.beginPath();
            ctx.ellipse(this.petMouse.x, this.petMouse.y + 1, 18, 6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.translate(this.petMouse.x, this.petMouse.y - hop);
            if (this.petMouse.facing === 1) ctx.scale(-1, 1);
            ctx.drawImage(mTex, -dw / 2, -dh + 4, dw, dh);
            ctx.restore();
          }
        });
      }

      drawList.sort((a, b) => a.ySort - b.ySort);
      for (const item of drawList) {
        item.draw();
      }

      // 5. Highlight indicator ring on nearest interactable prop / point of interest
      const spot = this.findNearestHotspot();
      const near = this.findNearestInteractable();
      if (
        !this.sparrow.isFlying &&
        spot &&
        (spot.id === 'claud_clearing' ||
          spot.id === 'oak_tree_base' ||
          spot.id === 'mailbox' ||
          spot.id === 'sweetpea' ||
          spot.id.startsWith('villager_') ||
          spot.id.startsWith('house_'))
      ) {
        let label = spot.badge;
        if (spot.id === 'oak_tree_base') {
          label = this.basicHouseBuilt
            ? '[E] Enter House'
            : this.treeHollowed
              ? this.inventory.count('flimsy_door') > 0 ? '[E] Fit Door' : 'Needs Flimsy Door'
              : '[E] Dig Oak Base';
        } else if (spot.id === 'mailbox' && this.getUnreadMailCount() > 0) {
          label = '[E] Read New Mail • [Q] Move • [X] Destroy';
        }
        const yOff = spot.id.startsWith('house_') ? 170 : spot.id === 'mailbox' ? 148 : 135;
        this.renderInteractBadge(ctx, spot.x, spot.y - yOff, label);
      } else if (near && !this.sparrow.isFlying) {
        const nearLabel =
          near.kind === 'tent'
            ? '[E] Enter Tent • [Q] Move • [X] Destroy'
            : near.kind === 'campfire'
              ? '[E] Campfire • [Q] Move • [X] Destroy'
              : '[E] Gather';
        this.renderInteractBadge(ctx, near.x, near.y - near.displayHeight - 10, nearLabel);
      } else if (!this.sparrow.isFlying && spot) {
        const label = spot.id === 'boot_door' && this.isClaudInside() ? '[E] Enter Boot' : spot.badge;
        this.renderInteractBadge(ctx, spot.x, spot.y - 130, label);
      }

      // Floating gather/eat/feed popups
      for (const f of this.popups) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.4);
        ctx.font = '700 14px "Lora", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(34, 20, 9, 0.9)';
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      // 6. Drifting golden oak leaves (Fall) or falling snowflakes (Winter)
      this.renderCanopyAtmosphere(ctx);

      ctx.restore();

      // 7. Fog over the undiscovered woods
      this.fog.renderWorldFog(ctx, this.camX, this.camY, this.camZoom, w, h, this.sceneTime);

      // Morning-night ambient lighting & warm lantern glow at night
      this.renderDayNightOverlay(ctx, w, h);
    }

    const nearFire = this.isNearCampfire();
    const wearingCloak = this.hasWarmCloak();
    const isCold = this.timeSystem.isWinter() && this.interior === 'none' && !nearFire && !wearingCloak;
    const isWarm = nearFire || wearingCloak || this.interior === 'house' || this.interior === 'boot';

    // 8. Dual Storybook Parchment HUD & Bag/Crafting/Storage/Shop/Mailbox Interface
    this.hud.render(ctx, {
      acornHealth: this.player.health,
      acornMaxHealth: this.player.maxHealth,
      acornHunger: this.player.hunger,
      acornMaxHunger: this.player.maxHunger,
      birdHealth: this.sparrow.health,
      birdMaxHealth: this.sparrow.maxHealth,
      birdEnergy: this.sparrow.energy,
      birdMaxEnergy: this.sparrow.maxEnergy,
      isMounted: this.sparrow.isMounted,
      isFlying: this.sparrow.isFlying,
      tentBuilt: this.tentBuilt,
      sleepingBagPlaced: this.sleepingBagPlaced,
      coins: this.coins,
      day: this.timeSystem.day,
      month: this.timeSystem.month,
      season: this.timeSystem.getSeason(),
      chapter: this.timeSystem.getChapter(),
      chapterRoman: this.timeSystem.getChapterRoman(),
      phase: this.timeSystem.getPhase(),
      isNight: this.timeSystem.isNight(),
      interior: this.interior,
      notebookOpen: this.notebook.open,
      touchMode: this.touchControls.enabled,
      chapter2RecipesUnlocked: this.chapter2RecipesUnlocked,
      twigRecipeUnlocked: this.twigRecipeUnlocked,
      thorneRecipeUnlocked: this.thorneRecipeUnlocked,
      villageCount: this.activeVillagers.size,
      nearCampfire: nearFire,
      isCold,
      isWarm,
      claudVisitingClearing: this.claudVisitingClearing,
      claudChapter2Gifted: this.claudChapter2Gifted,
      treeHollowed: this.treeHollowed,
      basicHouseBuilt: this.basicHouseBuilt,
      campfireBuilt: !!this.campfirePos,
      mailboxPlaced: this.mailboxPlaced,
      unreadMailCount: this.getUnreadMailCount(),
      mailLetters: this.getMailLetterViews(),
      sweetpeaVisitingToday: this.sweetpeaVisitingToday,
      daysUntilSweetpea: this.getDaysUntilSweetpea(),
      contextPrompt: this.computeContextPrompt(),
      toastMessage: this.toastMessage
    });

    // 9. Explorer's Notebook (People, Pets, Coins, and Paper-Collage Map)
    this.notebook.render(ctx, {
      coins: this.coins,
      metClaud: this.metClaud,
      visitedBoot: this.visitedBoot,
      metVillagers: this.metVillagers,
      activeVillagers: this.activeVillagers,
      hasPetMouse: this.hasPetMouse,
      birdHealth: this.sparrow.health,
      birdMaxHealth: this.sparrow.maxHealth,
      birdEnergy: this.sparrow.energy,
      birdMaxEnergy: this.sparrow.maxEnergy,
      day: this.timeSystem.day,
      month: this.timeSystem.month,
      season: this.timeSystem.getSeason(),
      chapter: this.timeSystem.getChapter(),
      phase: this.timeSystem.getPhase(),
      mapState: {
        fog: this.fog,
        playerX: this.interior === 'none' ? this.player.x : this.savedOutdoorPos.x,
        playerY: this.interior === 'none' ? this.player.y : this.savedOutdoorPos.y,
        tent: this.tentPos,
        discovered: this.discovered,
        sweetpeaArrived: this.sweetpeaVisitingToday,
        sweetpeaEverVisited: this.sweetpeaEverVisited,
        builtHouses: Array.from(this.builtHouses),
        time: this.sceneTime
      }
    });

    const modalOpen =
      this.hud.bagOpen ||
      !!this.hud.activeStorage ||
      this.hud.shopOpen ||
      this.hud.mailboxOpen ||
      this.notebook.open ||
      !!this.sleepAnim;

    if (!modalOpen && this.touchControls.enabled) {
      const near = this.interior === 'none' ? this.findNearestInteractable() : null;
      const spot = this.interior === 'none' ? this.findNearestHotspot() : null;
      const nearF = (this.interior === 'tent' || this.interior === 'house') ? this.findNearestPlacedFurniture(122) : null;
      const activeSlot = this.inventory.getActiveSlot();
      let primaryLabel = 'ACT';
      if (this.interior !== 'none') {
        const exitX = this.interior === 'house' ? 755 : 640;
        const exitY = this.interior === 'tent' ? 540 : 595;
        const exitR = this.interior === 'tent' ? 70 : this.interior === 'house' ? 78 : 75;
        if (Math.hypot(this.player.x - exitX, this.player.y - exitY) < exitR) primaryLabel = 'EXIT';
        else if (nearF?.kind === 'sleeping_bag') primaryLabel = 'SLEEP';
        else if (nearF) primaryLabel = 'OPEN';
        else if (activeSlot && (activeSlot.id === 'sleeping_bag' || activeSlot.id === 'storage_box' || activeSlot.id === 'big_box')) primaryLabel = 'PLACE';
        else if (this.interior === 'boot') primaryLabel = 'TALK';
      } else {
        if (activeSlot && (activeSlot.id === 'tent_kit' || activeSlot.id === 'campfire' || activeSlot.id === 'mailbox')) primaryLabel = 'PLACE';
        else if (near?.kind === 'tent') primaryLabel = 'ENTER';
        else if (near?.kind === 'forage') primaryLabel = 'GATHER';
        else if (near?.kind === 'campfire') primaryLabel = 'COOK';
        else if (spot?.id === 'boot_door' || spot?.id === 'oak_tree_base') primaryLabel = 'ENTER';
        else if (spot?.id === 'mailbox') primaryLabel = 'MAIL';
        else if (spot) primaryLabel = 'TALK';
        else if (activeSlot && (activeSlot.id === 'berry' || activeSlot.id === 'mushroom' || activeSlot.id === 'pine_needle' || activeSlot.id === 'grilled_mushroom' || activeSlot.id === 'berry_stew')) primaryLabel = 'EAT';
        else if (activeSlot?.id === 'seed') primaryLabel = 'FEED';
      }

      const showMoveDelete =
        this.interior === 'tent' || this.interior === 'house'
          ? !!nearF
          : near?.kind === 'tent' || near?.kind === 'campfire' || spot?.id === 'mailbox';

      const sparrowDist = Math.hypot(this.sparrow.x - this.player.x, this.sparrow.y - this.player.y);
      this.touchControls.render(
        ctx,
        {
          interior: this.interior,
          isMounted: this.sparrow.isMounted,
          isFlying: this.sparrow.isFlying,
          sparrowNear: sparrowDist <= 145,
          primaryLabel,
          showMoveDelete
        },
        {
          onInteract: () => this.handleInteract(),
          onMountOrFly: () => this.handleSpacebarMountOrFly(),
          onDismount: () => this.summonMapleLeaf(),
          onPickUp: () => this.handlePickUpPlaced(),
          onDestroy: () => this.handleDestroyPlaced()
        }
      );
    } else {
      this.touchControls.clearButtons();
    }

    if (this.sleepAnim) {
      this.renderSleepOverlay(ctx, w, h);
    }
  }

  private renderSleepOverlay(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const s = this.sleepAnim;
    if (!s) return;
    const t = s.timer;

    ctx.save();

    // Floating "z Z z" drifting up from Acorn Explorer while tucking in
    if (t < 1.2) {
      const zAlpha = Math.min(1, t / 0.25) * (1 - Math.max(0, (t - 0.85) / 0.35));
      ctx.save();
      ctx.fillStyle = `rgba(248, 236, 206, ${zAlpha})`;
      ctx.strokeStyle = `rgba(34, 20, 9, ${zAlpha * 0.85})`;
      ctx.lineWidth = 3;
      ctx.textAlign = 'center';
      const glyphs = [
        { ch: 'z', delay: 0.05, dx: 18, size: 18 },
        { ch: 'Z', delay: 0.32, dx: 30, size: 23 },
        { ch: 'z', delay: 0.58, dx: 20, size: 17 }
      ];
      for (const g of glyphs) {
        const gt = Math.max(0, t - g.delay);
        if (gt <= 0) continue;
        const gx = s.bagX + g.dx + Math.sin(gt * 4.5) * 6;
        const gy = s.bagY - 62 - gt * 42;
        ctx.font = `700 ${g.size}px "Cormorant Garamond", Georgia, serif`;
        ctx.strokeText(g.ch, gx, gy);
        ctx.fillText(g.ch, gx, gy);
      }
      ctx.restore();
    }

    // Smooth night-to-morning curtain
    let nightAlpha = 0;
    let goldAlpha = 0;
    if (t < 1.35) {
      nightAlpha = Math.min(0.94, Math.pow(t / 1.1, 1.3) * 0.94);
    } else {
      const wakeT = (t - 1.35) / (s.duration - 1.35); // 0 -> 1
      nightAlpha = Math.max(0, (1 - wakeT * 1.45) * 0.94);
      goldAlpha = Math.sin(Math.min(1, wakeT * 1.15) * Math.PI) * 0.28;
    }

    if (nightAlpha > 0.01) {
      ctx.fillStyle = `rgba(14, 13, 28, ${nightAlpha})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (goldAlpha > 0.01) {
      ctx.fillStyle = `rgba(255, 214, 132, ${goldAlpha})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Storybook sleep / wake caption
    if (t >= 0.45 && t < 1.42) {
      const msgAlpha = Math.min(1, (t - 0.45) / 0.3) * (t > 1.25 ? Math.max(0, (1.42 - t) / 0.17) : 1);
      ctx.globalAlpha = msgAlpha;
      // Crescent moon
      ctx.fillStyle = '#f2d98d';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2 - 42, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(14, 13, 28, 0.95)';
      ctx.beginPath();
      ctx.arc(w / 2 + 7, h / 2 - 46, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f7e9cb';
      ctx.font = '700 26px "Cormorant Garamond", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('Resting until morning…', w / 2, h / 2 + 4);
    } else if (t >= 1.42) {
      const wakeAlpha = Math.min(1, (t - 1.42) / 0.25) * (t > 2.25 ? Math.max(0, (s.duration - t) / 0.45) : 1);
      ctx.globalAlpha = wakeAlpha;
      // Warm rising sun
      ctx.fillStyle = '#f2b84b';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2 - 44, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff3d6';
      ctx.strokeStyle = 'rgba(43, 27, 14, 0.85)';
      ctx.lineWidth = 4;
      ctx.font = '700 28px "Cormorant Garamond", Georgia, serif';
      ctx.textAlign = 'center';
      const title = `${s.newSeason} • Day ${s.newDay} • Morning`;
      ctx.strokeText(title, w / 2, h / 2 + 2);
      ctx.fillText(title, w / 2, h / 2 + 2);

      ctx.font = '600 16px "Lora", Georgia, serif';
      const sub = 'Rested & Refreshed!';
      ctx.strokeText(sub, w / 2, h / 2 + 30);
      ctx.fillText(sub, w / 2, h / 2 + 30);
    }

    ctx.restore();
  }

  private renderOakTreeDoorway(ctx: CanvasRenderingContext2D): void {
    // Centered squarely at the solid base of the giant oak trunk (above the sprawling lower roots)
    const x = POINTS.oakTreeBase.x;
    const y = POINTS.oakTreeBase.y - 6;

    if (this.basicHouseBuilt) {
      const doorTex = this.app.getTexture('flimsy_door');
      if (doorTex) {
        const dh = 146;
        const dw = (doorTex.width / doorTex.height) * dh;
        ctx.save();
        ctx.drawImage(doorTex, x - dw / 2, y - dh + 18, dw, dh);
        ctx.restore();
        return;
      }
    }

    // Hollowed-out dark oak archway before Flimsy Door is fitted
    ctx.save();
    ctx.fillStyle = '#1b1109';
    ctx.strokeStyle = '#3b2412';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 42, y + 10);
    ctx.lineTo(x - 42, y - 55);
    ctx.quadraticCurveTo(x - 42, y - 108, x, y - 108);
    ctx.quadraticCurveTo(x + 42, y - 108, x + 42, y - 55);
    ctx.lineTo(x + 42, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner bark rim highlight
    ctx.strokeStyle = '#8b5c2c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 46, y + 10);
    ctx.lineTo(x - 46, y - 56);
    ctx.quadraticCurveTo(x - 46, y - 113, x, y - 113);
    ctx.quadraticCurveTo(x + 46, y - 113, x + 46, y - 56);
    ctx.lineTo(x + 46, y + 10);
    ctx.stroke();
    ctx.restore();
  }

  private renderCampfireGlow(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const flicker = 0.92 + Math.sin(this.sceneTime * 10) * 0.08;
    const r = 165 * flicker;
    ctx.save();
    const grad = ctx.createRadialGradient(x, y, 12, x, y, r);
    grad.addColorStop(0, 'rgba(255, 196, 92, 0.34)');
    grad.addColorStop(0.55, 'rgba(245, 132, 42, 0.14)');
    grad.addColorStop(1, 'rgba(245, 132, 42, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderWinterGroundSnow(
    ctx: CanvasRenderingContext2D,
    viewX0: number,
    viewY0: number,
    viewX1: number,
    viewY1: number
  ): void {
    ctx.save();
    // Light wintry frost veil so the hand-drawn ground looks dusted with snow
    ctx.fillStyle = 'rgba(224, 238, 252, 0.24)';
    ctx.fillRect(viewX0, viewY0, viewX1 - viewX0, viewY1 - viewY0);

    for (const patch of this.snowPatches) {
      if (
        patch.x + patch.rx < viewX0 ||
        patch.x - patch.rx > viewX1 ||
        patch.y + patch.ry < viewY0 ||
        patch.y - patch.ry > viewY1
      ) {
        continue;
      }
      ctx.fillStyle = `rgba(244, 250, 255, ${patch.alpha})`;
      ctx.beginPath();
      ctx.ellipse(patch.x, patch.y, patch.rx, patch.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderDayNightOverlay(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const isWinter = this.timeSystem.isWinter();

    if (!this.timeSystem.isNight()) {
      const sunGrad = ctx.createLinearGradient(0, 0, 820, 560);
      if (isWinter) {
        sunGrad.addColorStop(0, 'rgba(210, 232, 252, 0.22)');
        sunGrad.addColorStop(0.55, 'rgba(188, 214, 240, 0.08)');
        sunGrad.addColorStop(1, 'rgba(188, 214, 240, 0)');
      } else {
        sunGrad.addColorStop(0, 'rgba(255, 224, 150, 0.22)');
        sunGrad.addColorStop(0.55, 'rgba(255, 205, 120, 0.06)');
        sunGrad.addColorStop(1, 'rgba(255, 205, 120, 0)');
      }
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, w, h);
    }

    const ov = this.timeSystem.getAmbientOverlay();
    if (ov.alpha > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(${ov.r}, ${ov.g}, ${ov.b}, ${ov.alpha})`;
      ctx.fillRect(0, 0, w, h);

      // Cozy warm lantern halo around Acorn, Claud's boot, and Campfire at night
      if (this.timeSystem.isNight()) {
        const drawGlow = (wx: number, wy: number, r: number, alpha: number) => {
          const sx = w / 2 + (wx - this.camX) * this.camZoom;
          const sy = h / 2 + (wy - this.camY) * this.camZoom;
          if (sx < -r || sx > w + r || sy < -r || sy > h + r) return;
          const halo = ctx.createRadialGradient(sx, sy, 14, sx, sy, r);
          halo.addColorStop(0, `rgba(255, 210, 120, ${alpha})`);
          halo.addColorStop(1, 'rgba(255, 210, 120, 0)');
          ctx.fillStyle = halo;
          ctx.fillRect(0, 0, w, h);
        };
        drawGlow(this.player.x, this.player.y - 45, 230, 0.24);
        drawGlow(1095, 2245, 210, 0.3);
        drawGlow(1110, 2460, 180, 0.24);
        if (this.campfirePos) {
          drawGlow(this.campfirePos.x, this.campfirePos.y - 25, 260, 0.34);
        }
      }
      ctx.restore();
    }

    // Gentle frosted screen-edge rim during Winter
    if (isWinter) {
      ctx.save();
      const frostVig = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, w * 0.64);
      frostVig.addColorStop(0, 'rgba(220, 238, 255, 0)');
      frostVig.addColorStop(1, 'rgba(206, 228, 248, 0.22)');
      ctx.fillStyle = frostVig;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  private renderInterior(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const bgKey =
      this.interior === 'tent'
        ? 'tent_interior_bg'
        : this.interior === 'house'
          ? 'house_interior_bg'
          : 'boot_interior_bg';
    const bg = this.app.getTexture(bgKey);
    if (bg) {
      ctx.drawImage(bg, 0, 0, w, h);
    } else {
      ctx.fillStyle = '#2d1c0e';
      ctx.fillRect(0, 0, w, h);
    }

    const drawList: { ySort: number; draw: () => void }[] = [];

    if (this.interior === 'tent' || this.interior === 'house') {
      const isHouse = this.interior === 'house';
      for (const f of this.getRoomFurniture(this.interior)) {
        if (f.kind === 'sleeping_bag') {
          const bagTex = this.app.getTexture('sleeping_bag');
          if (bagTex) {
            drawList.push({
              ySort: f.y,
              draw: () => {
                const dh = 108;
                const dw = (bagTex.width / bagTex.height) * dh;
                ctx.fillStyle = 'rgba(28, 17, 8, 0.28)';
                ctx.beginPath();
                ctx.ellipse(f.x, f.y - 3, 62, 19, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.drawImage(bagTex, f.x - dw / 2, f.y - dh + 12, dw, dh);
              }
            });
          }
        } else if (f.kind === 'storage_box') {
          const boxTex = this.app.getTexture('storage_box');
          drawList.push({
            ySort: f.y,
            draw: () => this.renderStorageBoxInTent(ctx, boxTex, f.x, f.y)
          });
        } else if (f.kind === 'big_box') {
          const bigTex = this.app.getTexture('big_box');
          drawList.push({
            ySort: f.y,
            draw: () => this.renderBigBoxInShelter(ctx, bigTex, f.x, f.y, isHouse ? 104 : 84)
          });
        }
      }
    } else if (this.interior === 'boot') {
      const claudTex = this.app.getTexture('npc_claud');
      if (claudTex) {
        drawList.push({
          ySort: 440,
          draw: () => {
            const dh = 152;
            const dw = (claudTex.width / claudTex.height) * dh;
            ctx.fillStyle = 'rgba(28, 17, 8, 0.34)';
            ctx.beginPath();
            ctx.ellipse(540, 442, 34, 12, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.drawImage(claudTex, 540 - dw / 2, 440 - dh + 8, dw, dh);
          }
        });
      }
    }

    // Player inside
    drawList.push({
      ySort: this.player.y,
      draw: () => {
        ctx.fillStyle = 'rgba(28, 17, 8, 0.32)';
        ctx.beginPath();
        ctx.ellipse(this.player.x, this.player.y + 2, 24, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        this.renderAcorn(ctx);
      }
    });

    drawList.sort((a, b) => a.ySort - b.ySort);
    for (const item of drawList) item.draw();

    // Gentle snow falling in the woods surrounding your tent or oak house during Winter
    if ((this.interior === 'tent' || this.interior === 'house') && this.timeSystem.isWinter()) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      if (this.interior === 'house') {
        ctx.ellipse(640, 392, 418, 328, 0, 0, Math.PI * 2, true);
      } else {
        // Exclude the sheltered tent interior oval so snow falls outside the leaf walls
        ctx.ellipse(640, 415, 295, 215, 0, 0, Math.PI * 2, true);
      }
      ctx.clip('evenodd');
      for (const sf of this.snowflakes) {
        const sx = ((sf.x - (this.camX - w / 2)) % w + w) % w;
        const sy = ((sf.y - (this.camY - h / 2)) % h + h) % h;
        ctx.fillStyle = `rgba(242, 249, 255, ${sf.alpha * 0.85})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sf.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Context badge inside interior
    const exitX = this.interior === 'house' ? 755 : 640;
    const exitY = this.interior === 'tent' ? 540 : 595;
    const exitR = this.interior === 'tent' ? 70 : this.interior === 'house' ? 78 : 75;
    if (Math.hypot(this.player.x - exitX, this.player.y - exitY) < exitR) {
      this.renderInteractBadge(ctx, exitX, exitY - 22, '[E] Exit');
    } else if (this.interior === 'tent' || this.interior === 'house') {
      const nearF = this.findNearestPlacedFurniture(122);
      if (nearF) {
        const badge =
          nearF.kind === 'sleeping_bag'
            ? '[E] Sleep • [Q] Move • [X] Destroy'
            : nearF.kind === 'storage_box'
              ? '[E] Open • [Q] Move • [X] Destroy'
              : '[E] Big Box • [Q] Move • [X] Destroy';
        this.renderInteractBadge(ctx, nearF.x, nearF.y - 102, badge);
      }
    } else if (this.interior === 'boot' && Math.hypot(this.player.x - 540, this.player.y - 440) < 155) {
      this.renderInteractBadge(ctx, 540, 290, '[E] Talk');
    }
  }

  private renderLakeRipples(ctx: CanvasRenderingContext2D): void {
    const ripples = [
      { x: 540, y: 380, rx: 46, phase: 0.0 },
      { x: 740, y: 455, rx: 58, phase: 1.4 },
      { x: 890, y: 345, rx: 38, phase: 2.7 },
      { x: 430, y: 490, rx: 52, phase: 3.9 },
      { x: 645, y: 315, rx: 42, phase: 5.1 },
      { x: 810, y: 520, rx: 34, phase: 0.8 }
    ];
    ctx.save();
    for (const rp of ripples) {
      const cycle = ((this.sceneTime * 0.45 + rp.phase) % 3) / 3;
      const alpha = Math.sin(cycle * Math.PI) * 0.34;
      const spread = 0.7 + cycle * 0.55;
      ctx.strokeStyle = `rgba(232, 244, 250, ${alpha})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.rx * spread, rp.rx * 0.24 * spread, -0.08, 0.2, Math.PI - 0.2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(42, 72, 92, ${alpha * 0.65})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(rp.x + 2, rp.y + 3, rp.rx * spread * 0.85, rp.rx * 0.2 * spread, -0.08, 0.35, Math.PI - 0.35);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Renders the woven Storage Box with any stored items peeking out from inside,
   * layered behind the basket's braided front rim so items sit naturally inside the opening.
   */
  private renderStorageBoxInTent(
    ctx: CanvasRenderingContext2D,
    boxTex: HTMLImageElement | undefined,
    cx: number = TENT_STORAGE_BOX.x,
    cy: number = TENT_STORAGE_BOX.y
  ): void {
    const dh = 92;
    const dw = boxTex && boxTex.height > 0 ? (boxTex.width / boxTex.height) * dh : 114;
    const bx = cx - dw / 2;
    const by = cy - dh + 8;

    // Ground shadow
    ctx.fillStyle = 'rgba(28, 17, 8, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 3, 50, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // 1. Back rim, hollow interior wall, and base of basket
    if (boxTex) {
      ctx.drawImage(boxTex, bx, by, dw, dh);
    } else {
      ctx.save();
      ctx.fillStyle = '#6f4b23';
      ctx.strokeStyle = '#2b1a0e';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, by + dh * 0.28, dw * 0.45, dh * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 2. Stored items tucked inside the basket opening
    const stored = this.storageInventory.slots.filter((s): s is BagSlot => s !== null);
    if (stored.length > 0) {
      const layout = STORAGE_BOX_ITEM_LAYOUTS[Math.min(5, stored.length)] || STORAGE_BOX_ITEM_LAYOUTS[5];

      ctx.save();
      // Keep items within the inner basket width while letting tall items peek slightly over the back rim
      ctx.beginPath();
      ctx.rect(bx + dw * 0.08, by - dh * 0.25, dw * 0.84, dh * 0.81);
      ctx.clip();

      ctx.shadowColor = 'rgba(22, 12, 4, 0.45)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 2;

      for (let i = 0; i < Math.min(stored.length, layout.length); i++) {
        const slot = stored[i];
        const itemTex = this.app.getTexture(ITEMS[slot.id].textureKey);
        if (!itemTex) continue;

        const [u, v, sizeFrac, rot] = layout[i];
        const maxDim = dh * sizeFrac;
        const scale = Math.min(maxDim / itemTex.width, maxDim / itemTex.height);
        const iw = itemTex.width * scale;
        const ih = itemTex.height * scale;

        ctx.save();
        ctx.translate(bx + dw * u, by + dh * v);
        ctx.rotate(rot);
        ctx.drawImage(itemTex, -iw / 2, -ih / 2, iw, ih);
        ctx.restore();
      }
      ctx.restore();
    }

    // 3. Re-draw the braided front rim and exterior front wall over the lower portion of the items
    if (boxTex && stored.length > 0) {
      ctx.save();
      ctx.beginPath();
      STORAGE_BOX_FRONT_RIM.forEach(([u, v], idx) => {
        const px = bx + dw * u;
        const py = by + dh * v;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(boxTex, bx, by, dw, dh);
      ctx.restore();
    } else if (!boxTex) {
      ctx.save();
      ctx.fillStyle = '#b98b4a';
      ctx.strokeStyle = '#2b1a0e';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, by + dh * 0.62, dw * 0.44, dh * 0.34, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * Renders the 10-slot Big Box hamper inside the Tent or Basic House, layering stored items
   * behind the woven front rim so everything stored is visibly tucked inside.
   */
  private renderBigBoxInShelter(
    ctx: CanvasRenderingContext2D,
    boxTex: HTMLImageElement | undefined,
    cx: number,
    cy: number,
    dh: number
  ): void {
    const dw = boxTex && boxTex.height > 0 ? (boxTex.width / boxTex.height) * dh : dh * 1.2;
    const bx = cx - dw / 2;
    const by = cy - dh + 10;

    // Ground shadow
    ctx.fillStyle = 'rgba(28, 17, 8, 0.30)';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 2, dw * 0.48, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // 1. Back rim, hollow interior, and base
    if (boxTex) {
      ctx.drawImage(boxTex, bx, by, dw, dh);
    } else {
      ctx.save();
      ctx.fillStyle = '#5c3c1d';
      ctx.strokeStyle = '#2b1a0e';
      ctx.lineWidth = 2.5;
      ctx.fillRect(bx + 6, by + 12, dw - 12, dh - 18);
      ctx.strokeRect(bx + 6, by + 12, dw - 12, dh - 18);
      ctx.restore();
    }

    // 2. Stored items tucked inside the open hamper (up to 10 slots)
    const stored = this.bigStorageInventory.slots.filter((s): s is BagSlot => s !== null);
    if (stored.length > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx + dw * 0.06, by - dh * 0.18, dw * 0.88, dh * 0.78);
      ctx.clip();

      ctx.shadowColor = 'rgba(22, 12, 4, 0.45)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 2;

      for (let i = 0; i < Math.min(stored.length, BIG_BOX_ITEM_SLOTS.length); i++) {
        const slot = stored[i];
        const itemTex = this.app.getTexture(ITEMS[slot.id].textureKey);
        if (!itemTex) continue;

        const [u, v, sizeFrac, rot] = BIG_BOX_ITEM_SLOTS[i];
        const maxDim = dh * sizeFrac;
        const scale = Math.min(maxDim / itemTex.width, maxDim / itemTex.height);
        const iw = itemTex.width * scale;
        const ih = itemTex.height * scale;

        ctx.save();
        ctx.translate(bx + dw * u, by + dh * v);
        ctx.rotate(rot);
        ctx.drawImage(itemTex, -iw / 2, -ih / 2, iw, ih);
        ctx.restore();
      }
      ctx.restore();
    }

    // 3. Re-draw the front rim & exterior walls over the lower portion of stored items
    if (boxTex && stored.length > 0) {
      ctx.save();
      ctx.beginPath();
      BIG_BOX_FRONT_RIM.forEach(([u, v], idx) => {
        const px = bx + dw * u;
        const py = by + dh * v;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(boxTex, bx, by, dw, dh);
      ctx.restore();
    }
  }

  private renderGroundShadows(ctx: CanvasRenderingContext2D): void {
    const isWinter = this.timeSystem.isWinter();

    // Soft ground shadows underneath built villager cottages
    for (const hid of this.builtHouses) {
      const h = VILLAGER_HOUSES[hid];
      ctx.fillStyle = 'rgba(28, 17, 8, 0.30)';
      ctx.beginPath();
      ctx.ellipse(h.x, h.y + 4, 162, 46, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Props soft ink-wash shadows (skip flat ground scatter like leaves, sticks, pine needles)
    for (const prop of this.props) {
      if (prop.kind === 'forage' && (prop.charges <= 0 || (isWinter && prop.winterDormant))) continue;
      if (prop.id === 'npc_claud' && (this.isClaudInside() || this.claudVisitingClearing)) continue;
      if (prop.itemType === 'leaf' || prop.itemType === 'stick' || prop.itemType === 'pine_needle') continue;
      const small = prop.itemType === 'pinecone' || prop.itemType === 'stone';
      ctx.fillStyle = small ? 'rgba(34, 21, 10, 0.22)' : 'rgba(34, 21, 10, 0.28)';
      ctx.beginPath();
      const rx = prop.kind === 'tent' ? 76 : small ? 22 : prop.kind === 'mailbox' ? 24 : prop.kind === 'campfire' ? 40 : prop.kind === 'npc' ? 32 : 44;
      ctx.ellipse(prop.x, prop.y - 2, rx, rx * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.sparrow.isMounted) {
      // Shadow remains anchored on the ground at (player.x, player.y) while sprite lifts into the air!
      const altFactor = Math.max(0.45, 1 - this.sparrow.altitude / 240);
      ctx.fillStyle = `rgba(28, 17, 8, ${0.34 * altFactor})`;
      ctx.beginPath();
      ctx.ellipse(this.player.x, this.player.y + 4, 54 * altFactor, 19 * altFactor, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Acorn shadow
      ctx.fillStyle = 'rgba(28, 17, 8, 0.34)';
      ctx.beginPath();
      ctx.ellipse(this.player.x, this.player.y + 2, 24, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sparrow shadow
      const sAltFactor = Math.max(0.4, 1 - this.sparrow.altitude / 240);
      ctx.fillStyle = `rgba(28, 17, 8, ${0.32 * sAltFactor})`;
      ctx.beginPath();
      ctx.ellipse(this.sparrow.x, this.sparrow.y + 3, 46 * sAltFactor, 16 * sAltFactor, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderProp(ctx: CanvasRenderingContext2D, prop: WorldProp): void {
    const tex = this.app.getTexture(prop.textureKey);
    if (!tex) return;

    const scale = prop.displayHeight / tex.height;
    const dw = tex.width * scale;
    const dh = prop.displayHeight;

    ctx.save();
    ctx.translate(prop.x, prop.y);
    if (prop.flipX) ctx.scale(-1, 1);
    ctx.drawImage(tex, -dw / 2, -dh + 8, dw, dh);
    ctx.restore();
  }

  private renderAcorn(ctx: CanvasRenderingContext2D): void {
    const tex = this.app.getTexture('acorn_idle');
    if (!tex) return;

    // Two-nut acorn-craft hero (~116px including twig antlers) vs ~132px sparrow body
    const targetH = 116;
    const scale = targetH / tex.height;
    const dw = tex.width * scale;
    const dh = targetH;

    const bob = this.player.isMoving ? Math.abs(Math.sin(this.player.walkPhase)) * 6 : 0;
    const tilt = this.player.isMoving ? Math.sin(this.player.walkPhase) * 0.07 : 0;

    ctx.save();
    ctx.translate(this.player.x, this.player.y - bob);
    ctx.rotate(tilt);
    // Sprite faces slightly right by default; flip when walking left
    if (this.player.facingLeft) ctx.scale(-1, 1);
    ctx.drawImage(tex, -dw / 2, -dh + 6, dw, dh);
    ctx.restore();
  }

  private renderGroundedSparrow(ctx: CanvasRenderingContext2D): void {
    const key = this.sparrow.summoning ? 'mounted_flight' : 'sparrow_ground';
    const tex = this.app.getTexture(key);
    if (!tex) return;

    const targetH = this.sparrow.summoning ? 155 : 132;
    const scale = targetH / tex.height;
    const dw = tex.width * scale;
    const dh = targetH;

    const breathe = Math.sin(this.sparrow.flapPhase) * (this.sparrow.summoning ? 7 : 1.8);

    ctx.save();
    ctx.translate(this.sparrow.x, this.sparrow.y - this.sparrow.altitude - breathe);

    // sparrow_ground.png faces LEFT natively; mounted_flight.png faces RIGHT natively
    if (key === 'sparrow_ground') {
      if (!this.sparrow.facingLeft) ctx.scale(-1, 1);
    } else {
      if (this.sparrow.facingLeft) ctx.scale(-1, 1);
    }

    ctx.drawImage(tex, -dw / 2, -dh + 8, dw, dh);
    ctx.restore();
  }

  private renderMountedPair(ctx: CanvasRenderingContext2D): void {
    const flyingSprite = this.sparrow.isFlying || this.sparrow.altitude > 12;
    if (flyingSprite) {
      const tex = this.app.getTexture('mounted_flight');
      if (!tex) return;

      const altitudeScale = 1 + (this.sparrow.altitude / 115) * 0.16;
      const targetH = 168 * altitudeScale;
      const scale = targetH / tex.height;
      const dw = tex.width * scale;
      const dh = targetH;
      const hoverBob = Math.sin(this.sparrow.flapPhase) * 6;
      const wingPulse = 1 + Math.sin(this.sparrow.flapPhase) * 0.04;

      ctx.save();
      ctx.translate(this.player.x, this.player.y - this.sparrow.altitude + hoverBob);
      // mounted_flight.png faces RIGHT natively
      if (this.player.facingLeft) ctx.scale(-1, wingPulse);
      else ctx.scale(1, wingPulse);

      ctx.drawImage(tex, -dw / 2, -dh + 16, dw, dh);
      ctx.restore();
    } else {
      // Mounted on ground waiting for Spacebar takeoff: draw grounded sparrow + acorn perched on back
      const birdTex = this.app.getTexture('sparrow_ground');
      const acornTex = this.app.getTexture('acorn_idle');
      if (!birdTex || !acornTex) return;

      ctx.save();
      ctx.translate(this.player.x, this.player.y);

      const bH = 132;
      const bScale = bH / birdTex.height;
      const bW = birdTex.width * bScale;

      const aH = 88;
      const aScale = aH / acornTex.height;
      const aW = acornTex.width * aScale;

      // Acorn perched snugly on Maple Leaf's back
      ctx.save();
      ctx.translate(this.player.facingLeft ? 8 : -8, -58);
      if (this.player.facingLeft) ctx.scale(-1, 1);
      ctx.drawImage(acornTex, -aW / 2, -aH + 10, aW, aH);
      ctx.restore();

      ctx.save();
      if (!this.player.facingLeft) ctx.scale(-1, 1);
      ctx.drawImage(birdTex, -bW / 2, -bH + 8, bW, bH);
      ctx.restore();

      ctx.restore();
    }
  }

  private renderInteractBadge(ctx: CanvasRenderingContext2D, x: number, y: number, text: string): void {
    ctx.save();
    ctx.font = '700 13px "Lora", Georgia, serif';
    const tw = ctx.measureText(text).width + 22;
    ctx.fillStyle = 'rgba(246, 234, 208, 0.94)';
    ctx.strokeStyle = '#2b1b0e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - tw / 2, y - 24, tw, 26, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2b1a0e';
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y - 6);
    ctx.restore();
  }

  private renderCanopyAtmosphere(ctx: CanvasRenderingContext2D): void {
    if (this.timeSystem.isWinter()) {
      ctx.save();
      for (const sf of this.snowflakes) {
        ctx.fillStyle = `rgba(245, 251, 255, ${sf.alpha})`;
        ctx.beginPath();
        ctx.arc(sf.x, sf.y, sf.radius, 0, Math.PI * 2);
        ctx.fill();

        if (sf.radius > 2.8) {
          ctx.strokeStyle = `rgba(170, 200, 226, ${sf.alpha * 0.45})`;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
      ctx.restore();
      return;
    }

    const leafTex = this.app.getTexture('oak_leaf');
    if (leafTex) {
      for (const lf of this.fallingLeaves) {
        ctx.save();
        ctx.translate(lf.x, lf.y);
        ctx.rotate(lf.rot);
        ctx.globalAlpha = 0.82;
        const lw = leafTex.width * lf.scale;
        const lh = leafTex.height * lf.scale;
        ctx.drawImage(leafTex, -lw / 2, -lh / 2, lw, lh);
        ctx.restore();
      }
    }
  }
}
