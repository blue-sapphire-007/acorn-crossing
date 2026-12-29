import { InventorySystem, ITEMS } from './InventorySystem.ts';
import type { ItemId } from './InventorySystem.ts';

export interface CraftingRecipe {
  id: string;
  name: string;
  outputId: ItemId;
  outputCount: number;
  description: string;
  ingredients: { id: ItemId; required: number }[];
  requiresCampfire?: boolean;
}

export const PHASE1_RECIPES: CraftingRecipe[] = [
  {
    id: 'leaf_and_stick_tent',
    name: 'Leaf-and-Stick Tent',
    outputId: 'tent_kit',
    outputCount: 1,
    description: 'Your Chapter 1 shelter. Pitch it in the clearing and step inside to stay out of the night.',
    ingredients: [
      { id: 'stick', required: 5 },
      { id: 'leaf', required: 8 },
      { id: 'grass', required: 2 }
    ]
  },
  {
    id: 'storage_box',
    name: 'Woven Basket',
    outputId: 'storage_box',
    outputCount: 1,
    description: 'Has 5 storage slots that work just like your bag. Place it inside your tent!',
    ingredients: [
      { id: 'stick', required: 10 },
      { id: 'grass', required: 5 }
    ]
  },
  {
    id: 'rough_cloth',
    name: 'Rough Cloth',
    outputId: 'rough_cloth',
    outputCount: 1,
    description: 'Sturdy woven cloth made from meadow grass. Useful for blankets and future gear.',
    ingredients: [
      { id: 'grass', required: 10 }
    ]
  },
  {
    id: 'rough_blanket',
    name: 'Rough Blanket',
    outputId: 'rough_blanket',
    outputCount: 1,
    description: 'A thick, warm blanket stitched from 4 rough cloths.',
    ingredients: [
      { id: 'rough_cloth', required: 4 }
    ]
  },
  {
    id: 'sleeping_bag',
    name: 'Sleeping Bag',
    outputId: 'sleeping_bag',
    outputCount: 1,
    description: 'You need a sleeping bag inside your tent or house in order to sleep through the night.',
    ingredients: [
      { id: 'rough_blanket', required: 1 },
      { id: 'leaf', required: 2 }
    ]
  },
  {
    id: 'village_mailbox',
    name: 'Village Mailbox',
    outputId: 'mailbox',
    outputCount: 1,
    description: 'Place outdoors in your clearing! Nobody can move in until you make a Mailbox — travelers mail you the day before they come.',
    ingredients: [
      { id: 'stick', required: 5 },
      { id: 'leaf', required: 4 },
      { id: 'grass', required: 2 }
    ]
  }
];

export const PHASE2_RECIPES: CraftingRecipe[] = [
  {
    id: 'flimsy_door',
    name: 'Flimsy Door',
    outputId: 'flimsy_door',
    outputCount: 1,
    description: 'For your Basic House! Hollow out the giant oak base with your Flimsy Shovel, then fit this door.',
    ingredients: [
      { id: 'stick', required: 10 },
      { id: 'grass', required: 5 }
    ]
  },
  {
    id: 'big_box',
    name: 'Big Box (10 Slots)',
    outputId: 'big_box',
    outputCount: 1,
    description: 'A large hand-woven hamper with 10 storage slots. Place it inside your Basic House or Tent!',
    ingredients: [
      { id: 'stick', required: 15 },
      { id: 'grass', required: 8 }
    ]
  },
  {
    id: 'campfire',
    name: 'Campfire',
    outputId: 'campfire',
    outputCount: 1,
    description: 'Place outdoors in your clearing. Keeps you warm in the winter snow and lets you grill mushrooms!',
    ingredients: [
      { id: 'stone', required: 10 },
      { id: 'stick', required: 6 }
    ]
  },
  {
    id: 'grilled_mushroom',
    name: 'Grilled Mushroom',
    outputId: 'grilled_mushroom',
    outputCount: 1,
    description: 'Stand next to your lit Campfire to roast a hearty mushroom (+45 Hunger, +22 Health).',
    ingredients: [
      { id: 'stick', required: 1 },
      { id: 'mushroom', required: 1 }
    ],
    requiresCampfire: true
  }
];

export const VILLAGER_RECIPES: CraftingRecipe[] = [
  {
    id: 'berry_stew',
    name: "Twig's Berry Stew",
    outputId: 'berry_stew',
    outputCount: 1,
    description: "Chef Twig's specialty! Simmer berries, mushroom & pine needles beside a Campfire (+60 Hunger, +35 Health).",
    ingredients: [
      { id: 'berry', required: 2 },
      { id: 'mushroom', required: 1 },
      { id: 'pine_needle', required: 1 }
    ],
    requiresCampfire: true
  },
  {
    id: 'warm_cloak',
    name: 'Warm Crimson Cloak',
    outputId: 'warm_cloak',
    outputCount: 1,
    description: 'Pattern by Mistress Thorne & Lady Cicada! Carrying it keeps Acorn completely warm in winter snow.',
    ingredients: [
      { id: 'rough_cloth', required: 2 },
      { id: 'leaf', required: 4 }
    ]
  }
];

export class CraftingSystem {
  private inventory: InventorySystem;

  constructor(inventory: InventorySystem) {
    this.inventory = inventory;
  }

  public canCraft(recipe: CraftingRecipe): boolean {
    return recipe.ingredients.every((ing) => this.inventory.count(ing.id) >= ing.required);
  }

  /**
   * Verifies that the crafted output will fit in the satchel once ingredients
   * are consumed, preventing items from vanishing when all 10 slots are full.
   */
  public hasSpaceForCraft(recipe: CraftingRecipe): boolean {
    const sim = this.inventory.slots.map((s) => (s ? { ...s } : null));

    for (const ing of recipe.ingredients) {
      let remaining = ing.required;
      for (let i = sim.length - 1; i >= 0; i--) {
        const slot = sim[i];
        if (slot && slot.id === ing.id) {
          if (slot.count > remaining) {
            slot.count -= remaining;
            remaining = 0;
            break;
          } else {
            remaining -= slot.count;
            sim[i] = null;
            if (remaining <= 0) break;
          }
        }
      }
      if (remaining > 0) return false;
    }

    const outDef = ITEMS[recipe.outputId];
    let outRemaining = recipe.outputCount;
    for (const slot of sim) {
      if (slot && slot.id === recipe.outputId && slot.count < outDef.maxStack) {
        outRemaining -= Math.min(outDef.maxStack - slot.count, outRemaining);
        if (outRemaining <= 0) return true;
      }
    }
    for (const slot of sim) {
      if (!slot) {
        outRemaining -= Math.min(outDef.maxStack, outRemaining);
        if (outRemaining <= 0) return true;
      }
    }
    return outRemaining <= 0;
  }

  public consumeIngredients(recipe: CraftingRecipe): boolean {
    if (!this.canCraft(recipe)) return false;
    for (const ing of recipe.ingredients) {
      this.inventory.remove(ing.id, ing.required);
    }
    return true;
  }

  public craft(recipe: CraftingRecipe): boolean {
    if (!this.canCraft(recipe) || !this.hasSpaceForCraft(recipe)) return false;

    for (const ing of recipe.ingredients) {
      this.inventory.remove(ing.id, ing.required);
    }
    this.inventory.add(recipe.outputId, recipe.outputCount);

    // Auto-select the hotbar slot holding the newly crafted item if visible
    for (let i = 0; i < this.inventory.hotbarSize; i++) {
      const s = this.inventory.slots[i];
      if (s && s.id === recipe.outputId) {
        this.inventory.activeHotbarIndex = i;
        break;
      }
    }
    return true;
  }
}
