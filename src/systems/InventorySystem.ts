export type ItemId =
  | 'berry'
  | 'seed'
  | 'leaf'
  | 'stick'
  | 'grass'
  | 'stone'
  | 'pinecone'
  | 'mushroom'
  | 'pine_needle'
  | 'tent_kit'
  | 'storage_box'
  | 'rough_cloth'
  | 'rough_blanket'
  | 'sleeping_bag'
  | 'flimsy_axe'
  | 'flimsy_shovel'
  | 'flimsy_door'
  | 'big_box'
  | 'campfire'
  | 'grilled_mushroom'
  | 'warm_cloak'
  | 'berry_stew'
  | 'mailbox';

export interface ItemDef {
  id: ItemId;
  name: string;
  description: string;
  textureKey: string;
  maxStack: number;
  actionHint?: string;
}

export const ITEMS: Record<ItemId, ItemDef> = {
  berry: {
    id: 'berry',
    name: 'Woodland Berries',
    description: 'Plump crimson berries gathered from bushes. Restores Acorn hunger (+28).',
    textureKey: 'berry_bush',
    maxStack: 30,
    actionHint: 'Press [R] or click Use to eat (+28 Hunger)'
  },
  seed: {
    id: 'seed',
    name: 'Golden Grass Seeds',
    description: 'Sun-ripened wild grass seeds. Maple Leaf’s favorite meal (+35 Energy).',
    textureKey: 'seed_grass',
    maxStack: 30,
    actionHint: 'Press [F] near Maple Leaf to feed (+35 Energy)'
  },
  mushroom: {
    id: 'mushroom',
    name: 'Woodland Mushroom',
    description: 'Earthy forest mushrooms. Edible raw (+22 Hunger, +6 Health) or grill over a Campfire.',
    textureKey: 'mushroom_log',
    maxStack: 30,
    actionHint: 'Press [R] or click Use to eat (+22 Hunger)'
  },
  pine_needle: {
    id: 'pine_needle',
    name: 'Pine Needles',
    description: 'Fragrant evergreen needles — steep into warm pine-needle tea (+14 Hunger, +12 Health).',
    textureKey: 'pine_needles',
    maxStack: 30,
    actionHint: 'Press [R] or click Use to sip Pine Tea'
  },
  leaf: {
    id: 'leaf',
    name: 'Fallen Oak Leaf',
    description: 'Broad, sturdy golden-ochre oak leaf used to build tents and sleeping bags.',
    textureKey: 'oak_leaf',
    maxStack: 30
  },
  stick: {
    id: 'stick',
    name: 'Dry Oak Stick',
    description: 'Seasoned fallen branch segment used for tents, storage boxes, doors, and campfires.',
    textureKey: 'fallen_stick',
    maxStack: 30
  },
  grass: {
    id: 'grass',
    name: 'Tall Meadow Grass',
    description: 'Tough golden grass blades. Used for tents, storage boxes, doors, and rough cloth.',
    textureKey: 'grass_tuft',
    maxStack: 30
  },
  stone: {
    id: 'stone',
    name: 'Forest Stone',
    description: 'Smooth mossy pebbles and stones gathered for campfires and sturdy building projects.',
    textureKey: 'stone_cluster',
    maxStack: 30
  },
  pinecone: {
    id: 'pinecone',
    name: 'Pinecone',
    description: 'A sturdy woodland pinecone. Might come in handy later!',
    textureKey: 'pinecone',
    maxStack: 30
  },
  tent_kit: {
    id: 'tent_kit',
    name: 'Leaf-and-Stick Tent',
    description: 'A cozy shelter woven from 5 sticks, 8 leaves, and 2 grass. Enter it to rest!',
    textureKey: 'leaf_tent',
    maxStack: 5,
    actionHint: 'Press [E] in the open clearing to pitch your tent!'
  },
  storage_box: {
    id: 'storage_box',
    name: 'Woven Basket',
    description: 'Simple hand-woven grass and twig basket with 5 storage slots that work like your bag.',
    textureKey: 'storage_box',
    maxStack: 5,
    actionHint: 'Enter your tent or house and press [E] to place your Woven Basket!'
  },
  rough_cloth: {
    id: 'rough_cloth',
    name: 'Rough Cloth',
    description: 'Coarse cloth woven from 10 tufts of meadow grass. Used to make blankets.',
    textureKey: 'rough_cloth',
    maxStack: 30
  },
  rough_blanket: {
    id: 'rough_blanket',
    name: 'Rough Blanket',
    description: 'A thick, warm blanket stitched from 4 rough cloth. Used to make a sleeping bag.',
    textureKey: 'rough_blanket',
    maxStack: 10
  },
  sleeping_bag: {
    id: 'sleeping_bag',
    name: 'Sleeping Bag',
    description: 'Cozy leaf-lined sleeping bag. Place it inside your tent or house to sleep until morning.',
    textureKey: 'sleeping_bag',
    maxStack: 5,
    actionHint: 'Enter your tent or house and press [E] to place your Sleeping Bag!'
  },
  flimsy_axe: {
    id: 'flimsy_axe',
    name: 'Flimsy Axe',
    description: 'A gift from Claud! Carry it to chop +1 bonus stick whenever you gather sticks.',
    textureKey: 'flimsy_axe',
    maxStack: 1
  },
  flimsy_shovel: {
    id: 'flimsy_shovel',
    name: 'Flimsy Shovel',
    description: 'A gift from Claud! Use it [E] at the base of the giant oak tree to hollow out your Basic House.',
    textureKey: 'flimsy_shovel',
    maxStack: 1,
    actionHint: 'Walk up to the giant oak trunk in your clearing and press [E] to dig!'
  },
  flimsy_door: {
    id: 'flimsy_door',
    name: 'Flimsy Door',
    description: 'Lashed from 10 sticks and 5 grass. Fit it onto your hollowed-out oak tree base to finish your Basic House!',
    textureKey: 'flimsy_door',
    maxStack: 5,
    actionHint: 'Press [E] at the hollowed oak trunk base to build your Basic House!'
  },
  big_box: {
    id: 'big_box',
    name: 'Big Box',
    description: 'A sturdy hand-woven hamper with 10 storage slots. Place it inside your Tent or Basic House!',
    textureKey: 'big_box',
    maxStack: 5,
    actionHint: 'Enter your Basic House or Tent and press [E] to place your Big Box!'
  },
  campfire: {
    id: 'campfire',
    name: 'Campfire',
    description: 'A warm ring of 10 stones and 6 sticks. Keeps you warm in snowy winter and grills mushrooms!',
    textureKey: 'campfire',
    maxStack: 5,
    actionHint: 'Press [E] in the open clearing to light your Campfire!'
  },
  grilled_mushroom: {
    id: 'grilled_mushroom',
    name: 'Grilled Mushroom',
    description: 'Hearty woodland mushroom roasted over a campfire (+45 Hunger, +22 Health).',
    textureKey: 'grilled_mushroom',
    maxStack: 30,
    actionHint: 'Press [R] or click Use to eat (+45 Hunger, +22 Health)'
  },
  warm_cloak: {
    id: 'warm_cloak',
    name: 'Warm Crimson Cloak',
    description: 'Fur-trimmed winter cloak designed by Mistress Thorne & Lady Cicada. Keeps Acorn warm in snow!',
    textureKey: 'warm_cloak',
    maxStack: 1,
    actionHint: 'Carry in your satchel to stay completely warm during snowy winters!'
  },
  berry_stew: {
    id: 'berry_stew',
    name: "Twig's Berry Stew",
    description: "Steaming bowl of Chef Twig's herb & berry stew (+60 Hunger, +35 Health).",
    textureKey: 'berry_stew',
    maxStack: 30,
    actionHint: 'Press [R] or click Use to eat (+60 Hunger, +35 Health)'
  },
  mailbox: {
    id: 'mailbox',
    name: 'Village Mailbox',
    description: 'Birch-and-oak-leaf mailbox. Place outdoors so new neighbors & Sweetpea can mail you the day before they come!',
    textureKey: 'mailbox',
    maxStack: 5,
    actionHint: 'Press [E] outdoors in your clearing to place your Village Mailbox!'
  }
};

export interface BagSlot {
  id: ItemId;
  count: number;
}

export class InventorySystem {
  public readonly bagSize: number;
  public readonly hotbarSize: number = 5;
  public readonly slots: (BagSlot | null)[];
  public activeHotbarIndex: number = 0;

  constructor(bagSize: number = 10, starterItems: boolean = true) {
    this.bagSize = bagSize;
    this.slots = new Array(this.bagSize).fill(null);
    if (starterItems) {
      // Starter provisions from Valley Oak Metropolis before the storm
      this.add('berry', 3);
      this.add('seed', 3);
    }
  }

  /** Adds up to `amount` items and returns the actual count added. */
  public addUpTo(id: ItemId, amount: number = 1): number {
    const def = ITEMS[id];
    let remaining = amount;

    // Stack into existing matching slots first
    for (let i = 0; i < this.bagSize; i++) {
      const slot = this.slots[i];
      if (slot && slot.id === id && slot.count < def.maxStack) {
        const space = def.maxStack - slot.count;
        const delta = Math.min(space, remaining);
        slot.count += delta;
        remaining -= delta;
        if (remaining <= 0) return amount;
      }
    }

    // Fill empty slots
    for (let i = 0; i < this.bagSize; i++) {
      if (!this.slots[i]) {
        const delta = Math.min(def.maxStack, remaining);
        this.slots[i] = { id, count: delta };
        remaining -= delta;
        if (remaining <= 0) return amount;
      }
    }

    return amount - remaining;
  }

  public add(id: ItemId, amount: number = 1): boolean {
    return this.addUpTo(id, amount) === amount;
  }

  public remove(id: ItemId, amount: number = 1): boolean {
    if (this.count(id) < amount) return false;
    let remaining = amount;

    for (let i = this.bagSize - 1; i >= 0; i--) {
      const slot = this.slots[i];
      if (slot && slot.id === id) {
        if (slot.count > remaining) {
          slot.count -= remaining;
          return true;
        } else {
          remaining -= slot.count;
          this.slots[i] = null;
          if (remaining <= 0) return true;
        }
      }
    }
    return true;
  }

  public count(id: ItemId): number {
    let total = 0;
    for (const s of this.slots) {
      if (s && s.id === id) total += s.count;
    }
    return total;
  }

  public swap(indexA: number, indexB: number): void {
    if (indexA < 0 || indexA >= this.bagSize || indexB < 0 || indexB >= this.bagSize) return;
    const tmp = this.slots[indexA];
    this.slots[indexA] = this.slots[indexB];
    this.slots[indexB] = tmp;
  }

  public getActiveSlot(): BagSlot | null {
    return this.slots[this.activeHotbarIndex] || null;
  }
}
