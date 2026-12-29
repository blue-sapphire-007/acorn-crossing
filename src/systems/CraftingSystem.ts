import { InventorySystem } from './InventorySystem.ts';
import type { ItemId } from './InventorySystem.ts';

export interface CraftingRecipe {
  id: string;
  name: string;
  outputId: ItemId;
  outputCount: number;
  description: string;
  ingredients: { id: ItemId; required: number }[];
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
    description: 'You need a sleeping bag inside your tent in order to sleep through the night.',
    ingredients: [
      { id: 'rough_blanket', required: 1 },
      { id: 'leaf', required: 2 }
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

  public craft(recipe: CraftingRecipe): boolean {
    if (!this.canCraft(recipe)) return false;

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
