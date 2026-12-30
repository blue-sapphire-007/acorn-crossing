import { GameApp } from '../engine/GameApp.ts';
import { InventorySystem, ITEMS } from '../systems/InventorySystem.ts';
import type { ItemId } from '../systems/InventorySystem.ts';
import { CraftingSystem, PHASE1_RECIPES, PHASE2_RECIPES, VILLAGER_RECIPES } from '../systems/CraftingSystem.ts';
import type { CraftingRecipe } from '../systems/CraftingSystem.ts';

export type PlaceableItemId =
  | 'tent_kit'
  | 'storage_box'
  | 'sleeping_bag'
  | 'big_box'
  | 'campfire'
  | 'flimsy_door'
  | 'flimsy_shovel'
  | 'mailbox';

export interface MailboxLetterView {
  id: string;
  sender: string;
  subject: string;
  body: string;
  arrivesTomorrow: boolean;
  read: boolean;
}

export interface ShopOffer {
  id: ItemId;
  count: number;
  price: number;
  label: string;
}

export const SWEETPEA_OFFERS: ShopOffer[] = [
  { id: 'berry', count: 3, price: 6, label: 'Woodland Berries (×3)' },
  { id: 'seed', count: 3, price: 6, label: 'Golden Grass Seeds (×3)' },
  { id: 'mushroom', count: 2, price: 7, label: 'Woodland Mushroom (×2)' },
  { id: 'stick', count: 5, price: 6, label: 'Dry Oak Sticks (×5)' },
  { id: 'stone', count: 5, price: 9, label: 'Forest Stones (×5)' },
  { id: 'rough_cloth', count: 1, price: 12, label: 'Rough Cloth (×1)' }
];

export function getSellPrice(id: ItemId): number {
  switch (id) {
    case 'grilled_mushroom': return 10;
    case 'berry_stew': return 15;
    case 'rough_cloth': return 6;
    case 'rough_blanket': return 18;
    case 'pinecone': return 4;
    case 'stone':
    case 'mushroom':
    case 'berry':
    case 'seed':
    case 'pine_needle': return 3;
    case 'stick':
    case 'leaf':
    case 'grass': return 2;
    default: return 0; // Don't accidentally sell tools/structures/cloaks
  }
}

export interface HudState {
  acornHealth: number;
  acornMaxHealth: number;
  acornHunger: number;
  acornMaxHunger: number;
  birdHealth: number;
  birdMaxHealth: number;
  birdEnergy: number;
  birdMaxEnergy: number;
  isMounted: boolean;
  isFlying: boolean;
  tentBuilt: boolean;
  sleepingBagPlaced: boolean;
  coins: number;
  day: number;
  month: number;
  season: string;
  chapter: number;
  chapterRoman: string;
  phase: string;
  isNight: boolean;
  interior: 'none' | 'tent' | 'boot' | 'house';
  notebookOpen: boolean;
  touchMode?: boolean;
  chapter2RecipesUnlocked: boolean;
  twigRecipeUnlocked: boolean;
  thorneRecipeUnlocked: boolean;
  villageCount: number;
  nearCampfire: boolean;
  isCold: boolean;
  isWarm: boolean;
  claudVisitingClearing: boolean;
  claudChapter2Gifted: boolean;
  treeHollowed: boolean;
  basicHouseBuilt: boolean;
  campfireBuilt: boolean;
  mailboxPlaced: boolean;
  unreadMailCount: number;
  mailLetters: MailboxLetterView[];
  sweetpeaVisitingToday: boolean;
  daysUntilSweetpea: number | null;
  contextPrompt: string;
  toastMessage: string;
}

export class StorybookHUD {
  private app: GameApp;
  private inventory: InventorySystem;
  private crafting: CraftingSystem;

  public bagOpen: boolean = false;
  public shopOpen: boolean = false;
  public mailboxOpen: boolean = false;
  public selectedBagSlot: number = 0;
  public confirmDestroySlot: number | null = null;
  public selectedRecipeIndex: number = 0;
  public craftingTab: 1 | 2 = 1;
  public activeStorage: InventorySystem | null = null;
  private chapter2Unlocked: boolean = false;
  private twigRecipeUnlocked: boolean = false;
  private thorneRecipeUnlocked: boolean = false;
  private nearCampfire: boolean = false;

  // Hitboxes for mouse interactions in 1280x720 canvas coords
  private hotbarSlotRects: { x: number; y: number; w: number; h: number }[] = [];
  private bagBtnRect = { x: 964, y: 644, w: 102, h: 58 };
  private notebookBtnRect = { x: 1074, y: 644, w: 102, h: 58 };
  private craftBtnRect = { x: 742, y: 492, w: 232, h: 38 };
  private useItemBtnRect = { x: 310, y: 486, w: 196, h: 40 };
  private destroyItemBtnRect = { x: 516, y: 486, w: 170, h: 40 };
  private closeBagBtnRect = { x: 960, y: 122, w: 32, h: 32 };
  private ch1TabRect = { x: 740, y: 126, w: 100, h: 28 };
  private ch2TabRect = { x: 846, y: 126, w: 104, h: 28 };
  private recipeRowRects: { x: number; y: number; w: number; h: number }[] = [];
  private closeStorageBtnRect = { x: 868, y: 118, w: 32, h: 32 };

  constructor(app: GameApp, inventory: InventorySystem, crafting: CraftingSystem) {
    this.app = app;
    this.inventory = inventory;
    this.crafting = crafting;
  }

  private getActiveRecipes(): CraftingRecipe[] {
    if (!this.chapter2Unlocked || this.craftingTab === 1) return PHASE1_RECIPES;
    const list: CraftingRecipe[] = [...PHASE2_RECIPES];
    if (this.twigRecipeUnlocked) list.push(VILLAGER_RECIPES[0]);
    if (this.thorneRecipeUnlocked) list.push(VILLAGER_RECIPES[1]);
    return list;
  }

  public handlePointerClick(
    px: number,
    py: number,
    callbacks: {
      onEatFood: (id?: ItemId) => void;
      onFeedSparrow: () => void;
      onCraftRecipe: (recipe: CraftingRecipe) => void;
      onPlaceItem: (id: PlaceableItemId) => void;
      onOpenNotebook: () => void;
      onShopBuy?: (offer: ShopOffer) => void;
      onShopSell?: (slotIndex: number) => void;
      onDestroySlot?: (slotIndex: number) => void;
    }
  ): boolean {
    if (this.mailboxOpen) {
      const closeBtn = { x: 938, y: 112, w: 32, h: 32 };
      if (this.inRect(px, py, closeBtn) || px < 300 || px > 980 || py < 100 || py > 565) {
        this.mailboxOpen = false;
      }
      return true;
    }
    if (this.shopOpen) {
      return this.handleShopClick(px, py, callbacks.onShopBuy, callbacks.onShopSell);
    }
    if (this.activeStorage) {
      return this.handleStorageClick(px, py);
    }

    // Check Bag & Notebook toggle buttons next to hotbar
    if (this.inRect(px, py, this.bagBtnRect)) {
      this.bagOpen = !this.bagOpen;
      this.confirmDestroySlot = null;
      return true;
    }
    if (this.inRect(px, py, this.notebookBtnRect)) {
      this.bagOpen = false;
      this.confirmDestroySlot = null;
      callbacks.onOpenNotebook();
      return true;
    }

    // Check hotbar slots
    for (let i = 0; i < this.hotbarSlotRects.length; i++) {
      if (this.inRect(px, py, this.hotbarSlotRects[i])) {
        this.inventory.activeHotbarIndex = i;
        this.selectedBagSlot = i;
        this.confirmDestroySlot = null;
        return true;
      }
    }

    if (!this.bagOpen) return false;

    // Close button inside Bag modal
    if (this.inRect(px, py, this.closeBagBtnRect)) {
      this.bagOpen = false;
      this.confirmDestroySlot = null;
      return true;
    }

    // Chapter 1 / Chapter 2 Crafting tabs (once Claud gifts Chapter 2 recipes)
    if (this.chapter2Unlocked) {
      if (this.inRect(px, py, this.ch1TabRect)) {
        this.craftingTab = 1;
        this.selectedRecipeIndex = 0;
        return true;
      }
      if (this.inRect(px, py, this.ch2TabRect)) {
        this.craftingTab = 2;
        this.selectedRecipeIndex = 0;
        return true;
      }
    }

    // 10-slot bag grid clicks (2 rows x 5 cols)
    const gx0 = 310;
    const gy0 = 205;
    const cell = 66;
    const gap = 12;
    for (let i = 0; i < this.inventory.bagSize; i++) {
      const col = i % 5;
      const row = Math.floor(i / 5);
      const rx = gx0 + col * (cell + gap);
      const ry = gy0 + row * (cell + gap);
      if (px >= rx && px <= rx + cell && py >= ry && py <= ry + cell) {
        if (this.selectedBagSlot !== i) {
          if (this.app.input.isDown('ShiftLeft') || this.app.input.isDown('ShiftRight')) {
            this.inventory.swap(this.selectedBagSlot, i);
          }
          this.selectedBagSlot = i;
          this.confirmDestroySlot = null;
          if (i < 5) this.inventory.activeHotbarIndex = i;
        }
        return true;
      }
    }

    // Destroy selected satchel item button (two-click confirm so players never lose items by mistake)
    if (this.inRect(px, py, this.destroyItemBtnRect)) {
      const slot = this.inventory.slots[this.selectedBagSlot];
      if (slot) {
        if (this.confirmDestroySlot === this.selectedBagSlot) {
          this.confirmDestroySlot = null;
          if (callbacks.onDestroySlot) callbacks.onDestroySlot(this.selectedBagSlot);
        } else {
          this.confirmDestroySlot = this.selectedBagSlot;
        }
      }
      return true;
    }

    // Use selected item button
    if (this.inRect(px, py, this.useItemBtnRect)) {
      this.confirmDestroySlot = null;
      const slot = this.inventory.slots[this.selectedBagSlot];
      if (slot) {
        if (
          slot.id === 'berry' ||
          slot.id === 'mushroom' ||
          slot.id === 'pine_needle' ||
          slot.id === 'grilled_mushroom' ||
          slot.id === 'berry_stew'
        ) {
          callbacks.onEatFood(slot.id);
        } else if (slot.id === 'seed') {
          callbacks.onFeedSparrow();
        } else if (
          slot.id === 'tent_kit' ||
          slot.id === 'storage_box' ||
          slot.id === 'sleeping_bag' ||
          slot.id === 'big_box' ||
          slot.id === 'campfire' ||
          slot.id === 'flimsy_door' ||
          slot.id === 'flimsy_shovel' ||
          slot.id === 'mailbox'
        ) {
          this.bagOpen = false;
          callbacks.onPlaceItem(slot.id);
        }
      }
      return true;
    }

    // Selectable recipe list on right page
    for (let i = 0; i < this.recipeRowRects.length; i++) {
      if (this.inRect(px, py, this.recipeRowRects[i])) {
        this.selectedRecipeIndex = i;
        return true;
      }
    }

    // Craft selected recipe button
    if (this.inRect(px, py, this.craftBtnRect)) {
      const recipes = this.getActiveRecipes();
      const recipe = recipes[this.selectedRecipeIndex];
      if (recipe) callbacks.onCraftRecipe(recipe);
      return true;
    }

    // Absorb clicks inside modal bounds
    if (px >= 275 && px <= 1005 && py >= 110 && py <= 555) {
      return true;
    }

    this.bagOpen = false;
    return true;
  }

  private handleStorageClick(px: number, py: number): boolean {
    const box = this.activeStorage!;
    const isBig = box.bagSize > 5;
    const my = isBig ? 96 : 135;
    const mh = isBig ? 476 : 400;
    const closeBtn = { x: 868, y: my + 12, w: 32, h: 32 };
    if (this.inRect(px, py, closeBtn)) {
      this.activeStorage = null;
      return true;
    }

    // Top grid: Storage Box (5 slots) or Big Box (10 slots)
    const sx0 = 468;
    const sy0 = my + 68;
    const cell = 64;
    const gap = 10;
    for (let i = 0; i < box.bagSize; i++) {
      const col = i % 5;
      const row = Math.floor(i / 5);
      const rx = sx0 + col * (cell + gap);
      const ry = sy0 + row * (cell + gap);
      if (px >= rx && px <= rx + cell && py >= ry && py <= ry + cell) {
        const slot = box.slots[i];
        if (slot) {
          const moved = this.inventory.addUpTo(slot.id, slot.count);
          if (moved > 0) {
            slot.count -= moved;
            if (slot.count <= 0) box.slots[i] = null;
            this.app.audio.playLeafStep();
          }
        }
        return true;
      }
    }

    // Bottom grid: Explorer Satchel (10 slots)
    const bx0 = 468;
    const by0 = isBig ? sy0 + 2 * (cell + gap) + 46 : sy0 + cell + 66;
    for (let i = 0; i < this.inventory.bagSize; i++) {
      const col = i % 5;
      const row = Math.floor(i / 5);
      const rx = bx0 + col * (cell + gap);
      const ry = by0 + row * (cell + gap);
      if (px >= rx && px <= rx + cell && py >= ry && py <= ry + cell) {
        const slot = this.inventory.slots[i];
        if (slot) {
          const moved = box.addUpTo(slot.id, slot.count);
          if (moved > 0) {
            slot.count -= moved;
            if (slot.count <= 0) this.inventory.slots[i] = null;
            this.app.audio.playLeafStep();
          }
        }
        return true;
      }
    }

    if (px < 370 || px > 915 || py < my || py > my + mh) {
      this.activeStorage = null;
    }
    return true;
  }

  private handleShopClick(
    px: number,
    py: number,
    onShopBuy?: (offer: ShopOffer) => void,
    onShopSell?: (slotIndex: number) => void
  ): boolean {
    const mx = 240;
    const my = 96;
    const mw = 800;
    const mh = 492;
    const closeBtn = { x: mx + mw - 46, y: my + 14, w: 32, h: 32 };
    if (this.inRect(px, py, closeBtn)) {
      this.shopOpen = false;
      return true;
    }

    // Left column: Sweetpea's Buy rows
    for (let i = 0; i < SWEETPEA_OFFERS.length; i++) {
      const rx = mx + 28;
      const ry = my + 96 + i * 60;
      if (px >= rx && px <= rx + 356 && py >= ry && py <= ry + 50) {
        if (onShopBuy) onShopBuy(SWEETPEA_OFFERS[i]);
        return true;
      }
    }

    // Right column: Your Satchel (click item to sell 1 for gold coins)
    const sx0 = mx + 422;
    const sy0 = my + 120;
    const cell = 64;
    const gap = 10;
    for (let i = 0; i < this.inventory.bagSize; i++) {
      const col = i % 5;
      const row = Math.floor(i / 5);
      const rx = sx0 + col * (cell + gap);
      const ry = sy0 + row * (cell + gap);
      if (px >= rx && px <= rx + cell && py >= ry && py <= ry + cell) {
        if (onShopSell) onShopSell(i);
        return true;
      }
    }

    if (px < mx || px > mx + mw || py < my || py > my + mh) {
      this.shopOpen = false;
    }
    return true;
  }

  private inRect(px: number, py: number, r: { x: number; y: number; w: number; h: number }): boolean {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  public render(ctx: CanvasRenderingContext2D, state: HudState): void {
    this.chapter2Unlocked = state.chapter2RecipesUnlocked;
    this.twigRecipeUnlocked = state.twigRecipeUnlocked;
    this.thorneRecipeUnlocked = state.thorneRecipeUnlocked;
    this.nearCampfire = state.nearCampfire;

    const modalOpen = this.bagOpen || !!this.activeStorage || this.shopOpen || this.mailboxOpen || state.notebookOpen;

    if (!modalOpen) {
      // 1. Top-Left: Acorn Status Card + Gold Coins pill (+ Winter warmth badge)
      this.renderParchmentStatusCard(ctx, {
        x: 22,
        y: 18,
        w: 274,
        h: 82,
        portraitKey: 'acorn_idle',
        title: 'Acorn Explorer',
        bar1Label: 'Health',
        bar1Ratio: state.acornHealth / state.acornMaxHealth,
        bar1Fill: '#b83b2b',
        bar2Label: 'Hunger',
        bar2Ratio: state.acornHunger / state.acornMaxHunger,
        bar2Fill: '#d98829'
      });
      this.renderCoinBadge(ctx, 22, 108, state.coins);
      if (state.season === 'Winter') {
        this.renderWarmthBadge(ctx, 144, 108, state.isCold, state.isWarm);
      }

      // 2. Top-Right: Maple Leaf Companion Status Card
      this.renderParchmentStatusCard(ctx, {
        x: 1280 - 296,
        y: 18,
        w: 274,
        h: 82,
        portraitKey: 'sparrow_ground',
        title: state.isFlying ? 'Maple Leaf (Flying)' : state.isMounted ? 'Maple Leaf (Mounted)' : 'Maple Leaf',
        bar1Label: 'Health',
        bar1Ratio: state.birdHealth / state.birdMaxHealth,
        bar1Fill: '#b83b2b',
        bar2Label: 'Energy',
        bar2Ratio: state.birdEnergy / state.birdMaxEnergy,
        bar2Fill: '#e09f3e'
      });

      // 3. Top-Center: Day / Night & Chapter Objective Banner
      this.renderSeasonBanner(ctx, state);

      // 4. Bottom 5-Slot Parchment Hotbar + Bag & Map Buttons
      this.renderHotbar(ctx);

      // 5. Contextual Interaction / Toast Prompt above hotbar
      const activeMsg = state.toastMessage || state.contextPrompt;
      if (activeMsg) {
        this.renderPromptBanner(ctx, activeMsg, !!state.toastMessage);
      }

      // 6. Controls whisper strip bottom-left (hidden on touch devices where virtual joystick sits)
      if (!state.touchMode) {
        this.renderControlsLegend(ctx, state.interior);
      }
    }

    // 7. Full 10-Slot Bag & Crafting Journal Modal
    if (this.bagOpen) {
      this.renderBagModal(ctx);
    }

    // 8. Woven Basket (5-slot) or Big Box (10-slot) Modal
    if (this.activeStorage) {
      this.renderStorageModal(ctx);
    }

    // 9. Sweetpea's Traveling Post Buy & Sell Modal
    if (this.shopOpen) {
      this.renderShopModal(ctx, state.coins);
    }

    // 10. Village Mailbox Letters Modal
    if (this.mailboxOpen) {
      this.renderMailboxModal(ctx, state);
    }

    // 11. Toast notification (always visible above modal scrim, below modal box)
    if (state.toastMessage) {
      this.renderPromptBanner(ctx, state.toastMessage, true);
    }
  }

  private renderWarmthBadge(ctx: CanvasRenderingContext2D, x: number, y: number, isCold: boolean, isWarm: boolean): void {
    ctx.save();
    ctx.fillStyle = isCold ? 'rgba(218, 236, 252, 0.96)' : isWarm ? 'rgba(255, 232, 198, 0.96)' : 'rgba(242, 227, 198, 0.94)';
    ctx.strokeStyle = isCold ? '#2c537a' : isWarm ? '#a64d17' : '#2b1b0e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, 126, 28, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isCold ? '#1c466e' : isWarm ? '#8c350a' : '#2b1a0e';
    ctx.font = '700 12px "Lora", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(isCold ? '❄ Chilly (-HP)' : isWarm ? '🔥 Cozy & Warm' : '✓ Sheltered', x + 63, y + 18);
    ctx.restore();
  }

  private renderCoinBadge(ctx: CanvasRenderingContext2D, x: number, y: number, coins: number): void {
    ctx.save();
    ctx.fillStyle = 'rgba(242, 227, 198, 0.94)';
    ctx.strokeStyle = '#2b1b0e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, 114, 28, 8);
    ctx.fill();
    ctx.stroke();

    // Gold coin icon
    ctx.fillStyle = '#e4af38';
    ctx.strokeStyle = '#6e470c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x + 17, y + 14, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2b1a0e';
    ctx.font = '700 12.5px "Lora", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${coins} Coins`, x + 31, y + 18);
    ctx.restore();
  }

  private renderParchmentStatusCard(
    ctx: CanvasRenderingContext2D,
    opts: {
      x: number;
      y: number;
      w: number;
      h: number;
      portraitKey: string;
      title: string;
      bar1Label: string;
      bar1Ratio: number;
      bar1Fill: string;
      bar2Label: string;
      bar2Ratio: number;
      bar2Fill: string;
    }
  ): void {
    ctx.save();
    ctx.fillStyle = 'rgba(20, 12, 5, 0.42)';
    ctx.beginPath();
    ctx.roundRect(opts.x + 3, opts.y + 4, opts.w, opts.h, 10);
    ctx.fill();

    ctx.fillStyle = '#f2e3c6';
    ctx.strokeStyle = '#2b1b0e';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(opts.x, opts.y, opts.w, opts.h, 10);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(120, 82, 42, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(opts.x + 5, opts.y + 5, opts.w - 10, opts.h - 10, 7);
    ctx.stroke();

    const px = opts.x + 36;
    const py = opts.y + opts.h / 2;
    ctx.fillStyle = '#e4cfa6';
    ctx.strokeStyle = '#3a2412';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const tex = this.app.getTexture(opts.portraitKey);
    if (tex) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, 24, 0, Math.PI * 2);
      ctx.clip();
      const s = Math.min(46 / tex.width, 46 / tex.height) * 1.15;
      ctx.drawImage(tex, px - (tex.width * s) / 2, py - (tex.height * s) / 2 + 2, tex.width * s, tex.height * s);
      ctx.restore();
    }

    ctx.fillStyle = '#2b1a0e';
    ctx.font = '700 14.5px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(opts.title, opts.x + 72, opts.y + 23);

    this.drawInkBar(ctx, opts.x + 72, opts.y + 31, opts.w - 86, 15, opts.bar1Ratio, opts.bar1Fill, opts.bar1Label);
    this.drawInkBar(ctx, opts.x + 72, opts.y + 53, opts.w - 86, 15, opts.bar2Ratio, opts.bar2Fill, opts.bar2Label);

    ctx.restore();
  }

  private drawInkBar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    ratio: number,
    fill: string,
    label: string
  ): void {
    const clamped = Math.max(0, Math.min(1, ratio));
    ctx.fillStyle = '#cbb38c';
    ctx.strokeStyle = '#2d1c0e';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();

    if (clamped > 0.01) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(x + 1.5, y + 1.5, (w - 3) * clamped, h - 3, 3);
      ctx.fill();
    }
    ctx.stroke();

    ctx.fillStyle = '#fff9ee';
    ctx.font = '700 10px "Lora", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + 11);
  }

  private renderSeasonBanner(ctx: CanvasRenderingContext2D, state: HudState): void {
    const cx = 640;
    const y = 18;
    const w = 432;
    const h = 56;
    const winter = state.season === 'Winter';

    ctx.save();
    ctx.fillStyle = winter ? 'rgba(236, 242, 248, 0.95)' : 'rgba(242, 227, 198, 0.94)';
    ctx.strokeStyle = winter ? '#2c3c4f' : '#2b1b0e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, y, w, h, 10);
    ctx.fill();
    ctx.stroke();

    // Hand-drawn Sun / Crescent Moon / Winter Snowflake icon
    const ix = cx - w / 2 + 22;
    const iy = y + 20;
    ctx.save();
    if (state.isNight) {
      ctx.fillStyle = '#40508c';
      ctx.strokeStyle = '#2b1b0e';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ix, iy, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = winter ? 'rgba(236, 242, 248, 0.96)' : 'rgba(242, 227, 198, 0.96)';
      ctx.beginPath();
      ctx.arc(ix + 3.5, iy - 2.5, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (winter) {
      ctx.strokeStyle = '#5389b8';
      ctx.lineWidth = 1.6;
      for (let a = 0; a < 3; a++) {
        const ang = (a * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(ix - Math.cos(ang) * 7.5, iy - Math.sin(ang) * 7.5);
        ctx.lineTo(ix + Math.cos(ang) * 7.5, iy + Math.sin(ang) * 7.5);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = '#b36b18';
      ctx.lineWidth = 1.5;
      for (let a = 0; a < 8; a++) {
        const ang = (a * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(ix + Math.cos(ang) * 7.5, iy + Math.sin(ang) * 7.5);
        ctx.lineTo(ix + Math.cos(ang) * 10.5, iy + Math.sin(ang) * 10.5);
        ctx.stroke();
      }
      ctx.fillStyle = '#e6a02c';
      ctx.strokeStyle = '#2b1b0e';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ix, iy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#2b1a0e';
    ctx.font = '700 14.5px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `CH ${state.chapterRoman}: ${state.season.toUpperCase()}  •  DAY ${state.day}/15  •  ${state.phase.toUpperCase()}`,
      cx + 8,
      y + 22
    );

    const sticks = this.inventory.count('stick');
    const leaves = this.inventory.count('leaf');
    const grass = this.inventory.count('grass');
    const hasTentKit = this.inventory.count('tent_kit') > 0;
    const hasBagKit = this.inventory.count('sleeping_bag') > 0;

    let goalText = `Tent: ${Math.min(5, sticks)}/5 Sticks • ${Math.min(8, leaves)}/8 Leaves • ${Math.min(2, grass)}/2 Grass`;
    if (state.unreadMailCount > 0) {
      goalText = `📬 ${state.unreadMailCount} new letter${state.unreadMailCount > 1 ? 's' : ''}! Check Mailbox [E]`;
    } else if (state.sweetpeaVisitingToday) {
      goalText = "🛒 Sweetpea's Post open today (north-east)!";
    } else if (state.chapter === 2) {
      if (state.claudVisitingClearing && !state.claudChapter2Gifted) {
        goalText = '❄ Claud is in your clearing! Talk to him [E]';
      } else if (!state.treeHollowed) {
        goalText = '❄ Dig out the oak base [E] with Flimsy Shovel';
      } else if (!state.basicHouseBuilt) {
        goalText = this.inventory.count('flimsy_door') > 0
          ? 'Fit Flimsy Door [E] on the hollowed oak base!'
          : 'Craft Flimsy Door (10 Sticks, 5 Grass) [Tab]';
      } else if (!state.campfireBuilt) {
        goalText = '✓ Basic House built! Craft Campfire (10 Stone, 6 Sticks)';
      } else if (!state.mailboxPlaced) {
        goalText = 'Craft & place Village Mailbox [Tab] for neighbors!';
      } else {
        goalText = '✓ Oak House & Mailbox ready! Check mail for neighbors.';
      }
    } else if (state.chapter >= 3) {
      goalText = state.mailboxPlaced
        ? state.daysUntilSweetpea !== null
          ? `✓ Mailbox ready! Sweetpea returns in ${state.daysUntilSweetpea}d.`
          : '✓ Mailbox ready! Check letters [E] as neighbors arrive.'
        : 'Craft & place Village Mailbox [Tab] for neighbors!';
    } else if (state.tentBuilt && state.sleepingBagPlaced) {
      if (!state.mailboxPlaced) {
        goalText = this.inventory.count('mailbox') > 0
          ? 'Place Village Mailbox [E] outdoors for letters!'
          : '✓ Camp ready! Craft Mailbox [Tab] or explore.';
      } else {
        goalText = state.day >= 13
          ? '✓ Camp & Mailbox ready! Winter arrives after Day 15.'
          : '✓ Camp & Mailbox ready! Explore & gather supplies.';
      }
    } else if (state.tentBuilt && hasBagKit) {
      goalText = 'Enter Tent [E] & place Sleeping Bag';
    } else if (state.tentBuilt) {
      goalText = 'Tent pitched! Craft a Sleeping Bag [Tab] to sleep.';
    } else if (hasTentKit) {
      goalText = 'Tent Ready! Select in Hotbar & press [E] to pitch.';
    } else if (sticks >= 5 && leaves >= 8 && grass >= 2) {
      goalText = 'Materials Ready! Open Bag [Tab / I] to craft Tent!';
    }

    ctx.fillStyle = winter ? '#2c4a6b' : state.tentBuilt && state.sleepingBagPlaced ? '#2f6627' : '#6e471b';
    ctx.font = '600 12px "Lora", Georgia, serif';
    ctx.fillText(goalText, cx, y + 44);
    ctx.restore();
  }

  private renderHotbar(ctx: CanvasRenderingContext2D): void {
    const slotSize = 58;
    const gap = 10;
    const count = this.inventory.hotbarSize;
    const totalW = count * slotSize + (count - 1) * gap;
    const startX = (1280 - totalW) / 2 - 92;
    const y = 644;

    this.hotbarSlotRects = [];

    ctx.save();
    ctx.fillStyle = 'rgba(43, 27, 14, 0.88)';
    ctx.strokeStyle = '#241509';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(startX - 12, y - 8, totalW + 24, slotSize + 16, 12);
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < count; i++) {
      const sx = startX + i * (slotSize + gap);
      this.hotbarSlotRects.push({ x: sx, y, w: slotSize, h: slotSize });

      const active = this.inventory.activeHotbarIndex === i;
      ctx.fillStyle = active ? '#f8ebd0' : '#e6d2ad';
      ctx.strokeStyle = active ? '#b86f1b' : '#2b1b0e';
      ctx.lineWidth = active ? 3.2 : 2;
      ctx.beginPath();
      ctx.roundRect(sx, y, slotSize, slotSize, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#5c3c1e';
      ctx.font = '700 11px "Lora", Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(i + 1), sx + 6, y + 14);

      const slot = this.inventory.slots[i];
      if (slot) {
        this.drawItemSpriteInBox(ctx, slot.id, sx + 7, y + 8, slotSize - 14, slotSize - 14);
        ctx.fillStyle = '#2b1a0e';
        ctx.font = '700 12px "Lora", Georgia, serif';
        ctx.textAlign = 'right';
        ctx.fillText(String(slot.count), sx + slotSize - 5, y + slotSize - 5);
      }
    }

    // Bag + Craft button
    this.bagBtnRect = { x: startX + totalW + 20, y, w: 96, h: slotSize };
    this.drawTrayBtn(ctx, this.bagBtnRect, 'BAG [Tab]', 'bag', this.bagOpen);

    // Map & Notes button
    this.notebookBtnRect = { x: startX + totalW + 124, y, w: 96, h: slotSize };
    this.drawTrayBtn(ctx, this.notebookBtnRect, 'MAP [M]', 'map', false);
    ctx.restore();
  }

  private drawTrayBtn(
    ctx: CanvasRenderingContext2D,
    r: { x: number; y: number; w: number; h: number },
    label: string,
    icon: 'bag' | 'map',
    active: boolean
  ): void {
    ctx.fillStyle = active ? '#f8ebd0' : '#e6d2ad';
    ctx.strokeStyle = '#2b1b0e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.stroke();

    const cx = r.x + r.w / 2;
    const iy = r.y + 20;
    ctx.save();
    if (icon === 'bag') {
      // Hand-drawn leather explorer satchel
      ctx.strokeStyle = '#2b1b0e';
      ctx.lineWidth = 1.6;
      // Top handle / strap arc
      ctx.beginPath();
      ctx.arc(cx, iy - 6, 5.5, Math.PI, 0);
      ctx.stroke();
      // Bag body
      ctx.fillStyle = '#9c6838';
      ctx.beginPath();
      ctx.roundRect(cx - 10, iy - 5, 20, 15, 3);
      ctx.fill();
      ctx.stroke();
      // Flap
      ctx.fillStyle = '#b98249';
      ctx.beginPath();
      ctx.roundRect(cx - 10.5, iy - 5.5, 21, 8, [3, 3, 5, 5]);
      ctx.fill();
      ctx.stroke();
      // Brass buckle
      ctx.fillStyle = '#eab949';
      ctx.beginPath();
      ctx.arc(cx, iy + 2, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Hand-drawn 3-fold parchment map
      ctx.strokeStyle = '#2b1b0e';
      ctx.lineWidth = 1.5;
      // Left panel
      ctx.fillStyle = '#f6e7c6';
      ctx.beginPath();
      ctx.moveTo(cx - 12, iy - 6);
      ctx.lineTo(cx - 4, iy - 9);
      ctx.lineTo(cx - 4, iy + 8);
      ctx.lineTo(cx - 12, iy + 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Middle panel (shaded fold)
      ctx.fillStyle = '#dec496';
      ctx.beginPath();
      ctx.moveTo(cx - 4, iy - 9);
      ctx.lineTo(cx + 4, iy - 6);
      ctx.lineTo(cx + 4, iy + 11);
      ctx.lineTo(cx - 4, iy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Right panel
      ctx.fillStyle = '#f6e7c6';
      ctx.beginPath();
      ctx.moveTo(cx + 4, iy - 6);
      ctx.lineTo(cx + 12, iy - 9);
      ctx.lineTo(cx + 12, iy + 8);
      ctx.lineTo(cx + 4, iy + 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Tiny trail & X mark
      ctx.strokeStyle = '#9d3e20';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(cx - 9, iy + 4);
      ctx.quadraticCurveTo(cx, iy - 3, cx + 8, iy + 1);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    ctx.fillStyle = '#2b1a0e';
    ctx.font = '700 11.5px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, r.y + 47);
  }

  private drawItemSpriteInBox(
    ctx: CanvasRenderingContext2D,
    id: ItemId,
    x: number,
    y: number,
    w: number,
    h: number
  ): void {
    const def = ITEMS[id];
    const tex = this.app.getTexture(def.textureKey);
    if (!tex) return;
    const scale = Math.min(w / tex.width, h / tex.height);
    const dw = tex.width * scale;
    const dh = tex.height * scale;
    ctx.drawImage(tex, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  private renderPromptBanner(ctx: CanvasRenderingContext2D, message: string, isToast: boolean): void {
    ctx.save();
    ctx.font = '600 15px "Lora", Georgia, serif';
    const textW = ctx.measureText(message).width;
    const bw = Math.max(260, textW + 44);
    const bh = 36;
    const bx = (1280 - bw) / 2;
    const by = 592;

    ctx.fillStyle = isToast ? '#3b2615' : 'rgba(244, 230, 202, 0.95)';
    ctx.strokeStyle = '#241509';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isToast ? '#f8ebd0' : '#2b1a0e';
    ctx.textAlign = 'center';
    ctx.fillText(message, 640, by + 23);
    ctx.restore();
  }

  private renderControlsLegend(ctx: CanvasRenderingContext2D, interior: 'none' | 'tent' | 'boot' | 'house'): void {
    ctx.save();
    const x = 22;
    const y = 654;
    const w = 304;
    const h = 50;

    ctx.fillStyle = 'rgba(34, 22, 13, 0.84)';
    ctx.strokeStyle = '#8b6534';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f2e3c6';
    ctx.font = '600 11px "Lora", Georgia, serif';
    ctx.textAlign = 'left';
    if (interior !== 'none') {
      ctx.fillText('[WASD] Move  •  [E] Use / Place / Exit', x + 12, y + 20);
      ctx.fillText('[Q/X] Move / Remove  •  [Esc] Step Out', x + 12, y + 38);
    } else {
      ctx.fillText('[WASD] Move  •  [E] Interact / Use  •  [Q] Pick Up', x + 12, y + 20);
      ctx.fillText('[Space] Mount / Fly  •  [C] Dismount', x + 12, y + 38);
    }
    ctx.restore();
  }

  private renderBagModal(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = 'rgba(18, 11, 5, 0.62)';
    ctx.fillRect(0, 0, 1280, 720);

    const mx = 275;
    const my = 110;
    const mw = 730;
    const mh = 445;

    ctx.fillStyle = '#f3e4c6';
    ctx.strokeStyle = '#2b1b0e';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 14);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#9c7338';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(mx + 8, my + 8, mw - 16, mh - 16, 10);
    ctx.moveTo(718, my + 24);
    ctx.lineTo(718, my + mh - 24);
    ctx.stroke();

    const cb = this.closeBagBtnRect;
    ctx.fillStyle = '#dcc397';
    ctx.strokeStyle = '#2b1b0e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cb.x, cb.y, cb.w, cb.h, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b1b0e';
    ctx.font = '700 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✕', cb.x + cb.w / 2, cb.y + 24);

    // LEFT PAGE: 10-Slot Bag
    ctx.fillStyle = '#2b1a0e';
    ctx.font = '700 22px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('EXPLORER SATCHEL (10 SLOTS)', 310, 154);
    ctx.fillStyle = '#6e471b';
    ctx.font = 'italic 12px "Lora", Georgia, serif';
    ctx.fillText('Slots 1–5 appear on your hotbar. Shift + Click swaps slots.', 310, 178);

    const gx0 = 310;
    const gy0 = 205;
    const cell = 66;
    const gap = 12;

    for (let i = 0; i < this.inventory.bagSize; i++) {
      const col = i % 5;
      const row = Math.floor(i / 5);
      const rx = gx0 + col * (cell + gap);
      const ry = gy0 + row * (cell + gap);
      const selected = this.selectedBagSlot === i;

      ctx.fillStyle = selected ? '#fbf1dc' : '#e6d1aa';
      ctx.strokeStyle = selected ? '#b86f1b' : '#3a2412';
      ctx.lineWidth = selected ? 3 : 1.8;
      ctx.beginPath();
      ctx.roundRect(rx, ry, cell, cell, 8);
      ctx.fill();
      ctx.stroke();

      if (i < 5) {
        ctx.fillStyle = '#8a5216';
        ctx.font = '700 10px "Lora", Georgia, serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${i + 1}`, rx + 6, ry + 14);
      }

      const slot = this.inventory.slots[i];
      if (slot) {
        this.drawItemSpriteInBox(ctx, slot.id, rx + 8, ry + 9, cell - 16, cell - 16);
        ctx.fillStyle = '#2b1a0e';
        ctx.font = '700 12px "Lora", Georgia, serif';
        ctx.textAlign = 'right';
        ctx.fillText(`${slot.count}/${ITEMS[slot.id].maxStack}`, rx + cell - 5, ry + cell - 5);
      }
    }

    const sel = this.inventory.slots[this.selectedBagSlot];
    if (sel) {
      const def = ITEMS[sel.id];
      ctx.fillStyle = '#2b1a0e';
      ctx.font = '700 16px "Cormorant Garamond", Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${def.name}  (×${sel.count})`, 310, 385);

      ctx.fillStyle = '#4f3319';
      ctx.font = '12.5px "Lora", Georgia, serif';
      this.drawSimpleWrap(ctx, def.description, 310, 408, 380, 17);

      const usable =
        sel.id === 'berry' ||
        sel.id === 'mushroom' ||
        sel.id === 'pine_needle' ||
        sel.id === 'grilled_mushroom' ||
        sel.id === 'berry_stew' ||
        sel.id === 'seed' ||
        sel.id === 'tent_kit' ||
        sel.id === 'storage_box' ||
        sel.id === 'sleeping_bag' ||
        sel.id === 'big_box' ||
        sel.id === 'campfire' ||
        sel.id === 'flimsy_door' ||
        sel.id === 'flimsy_shovel' ||
        sel.id === 'mailbox';
      if (usable) {
        const ub = this.useItemBtnRect;
        ctx.fillStyle = '#3b2615';
        ctx.strokeStyle = '#1b1008';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(ub.x, ub.y, ub.w, ub.h, 7);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8ebd0';
        ctx.font = '600 13px "Lora", Georgia, serif';
        ctx.textAlign = 'center';
        const btnTxt =
          sel.id === 'berry' ? 'Eat Berry (+28)'
            : sel.id === 'mushroom' ? 'Eat Mushroom (+22)'
              : sel.id === 'pine_needle' ? 'Sip Pine Tea (+14)'
                : sel.id === 'grilled_mushroom' ? 'Eat Grilled Shroom (+45)'
                  : sel.id === 'berry_stew' ? 'Eat Berry Stew (+60)'
                    : sel.id === 'seed' ? 'Feed Maple Leaf'
                      : sel.id === 'tent_kit' ? 'Pitch Tent [E]'
                        : sel.id === 'storage_box' ? 'Place Basket Here'
                          : sel.id === 'big_box' ? 'Place Big Box Here'
                            : sel.id === 'campfire' ? 'Light Campfire [E]'
                              : sel.id === 'flimsy_door' ? 'Fit Door on Oak Base'
                                : sel.id === 'flimsy_shovel' ? 'Dig Oak Trunk [E]'
                                  : sel.id === 'mailbox' ? 'Place Mailbox [E]'
                                    : 'Place Bag Here';
        ctx.fillText(btnTxt, ub.x + ub.w / 2, ub.y + 25);
      }

      // Destroy button (available for any non-empty satchel slot)
      const db = this.destroyItemBtnRect;
      const confirming = this.confirmDestroySlot === this.selectedBagSlot;
      ctx.fillStyle = confirming ? '#b5281c' : '#7d2a22';
      ctx.strokeStyle = '#2b0e0b';
      ctx.lineWidth = confirming ? 2.6 : 1.8;
      ctx.beginPath();
      ctx.roundRect(db.x, db.y, db.w, db.h, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fdf3e7';
      ctx.font = '700 13px "Lora", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(confirming ? 'Confirm Destroy?' : 'Destroy Item', db.x + db.w / 2, db.y + 25);
    } else {
      ctx.fillStyle = '#7a5c3c';
      ctx.font = 'italic 13px "Lora", Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillText('Empty satchel pocket — gather materials & food in the woods.', 310, 405);
    }

    // RIGHT PAGE: Crafting (Chapter 1, plus Chapter 2 tab once Claud visits!)
    const rx = 740;
    if (this.chapter2Unlocked) {
      const drawTab = (rect: { x: number; y: number; w: number; h: number }, label: string, active: boolean) => {
        ctx.fillStyle = active ? '#fbf1dc' : '#dcc397';
        ctx.strokeStyle = active ? '#b86f1b' : '#5e4020';
        ctx.lineWidth = active ? 2.4 : 1.5;
        ctx.beginPath();
        ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#2b1a0e';
        ctx.font = `${active ? '700' : '600'} 12px "Cormorant Garamond", Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.fillText(label, rect.x + rect.w / 2, rect.y + 18);
      };
      drawTab(this.ch1TabRect, 'CHAPTER 1', this.craftingTab === 1);
      drawTab(this.ch2TabRect, 'CHAPTER 2 ❄', this.craftingTab === 2);
    } else {
      ctx.fillStyle = '#2b1a0e';
      ctx.font = '700 18.5px "Cormorant Garamond", Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillText('CHAPTER 1 CRAFTING', rx, 152);
    }

    const activeRecipes = this.getActiveRecipes();
    if (this.selectedRecipeIndex >= activeRecipes.length) {
      this.selectedRecipeIndex = 0;
    }

    const compact = activeRecipes.length > 5;
    const rowStep = compact ? 32 : 38;
    const rowH = compact ? 28 : 33;
    this.recipeRowRects = [];
    for (let i = 0; i < activeRecipes.length; i++) {
      const r = activeRecipes[i];
      const ry = (compact ? 166 : 170) + i * rowStep;
      const rect = { x: rx, y: ry, w: 235, h: rowH };
      this.recipeRowRects.push(rect);
      const active = i === this.selectedRecipeIndex;
      const ready = this.crafting.canCraft(r) && (!r.requiresCampfire || this.nearCampfire);

      ctx.fillStyle = active ? '#fbf1dc' : '#e6d1aa';
      ctx.strokeStyle = active ? '#b86f1b' : '#5e4020';
      ctx.lineWidth = active ? 2.4 : 1.3;
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 7);
      ctx.fill();
      ctx.stroke();

      const iconS = compact ? 21 : 25;
      this.drawItemSpriteInBox(ctx, r.outputId, rect.x + 6, rect.y + Math.floor((rowH - iconS) / 2), iconS, iconS);
      ctx.fillStyle = '#2b1a0e';
      ctx.font = `${active ? '700' : '600'} ${compact ? 12 : 12.5}px "Lora", Georgia, serif`;
      ctx.textAlign = 'left';
      ctx.fillText(r.name, rect.x + 34, rect.y + (compact ? 18 : 21));

      if (ready) {
        ctx.fillStyle = '#2b6b24';
        ctx.font = '700 12px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('✓', rect.x + rect.w - 8, rect.y + (compact ? 18 : 21));
      }
    }

    const recipe = activeRecipes[this.selectedRecipeIndex] || activeRecipes[0];
    ctx.fillStyle = '#4f3319';
    ctx.font = '11.5px "Lora", Georgia, serif';
    ctx.textAlign = 'left';
    this.drawSimpleWrap(ctx, recipe.description, rx, 372, 236, 15);

    // Ingredients list
    let iy = 426;
    ctx.font = '700 12px "Lora", Georgia, serif';
    for (const ing of recipe.ingredients) {
      const have = this.inventory.count(ing.id);
      const ok = have >= ing.required;
      ctx.fillStyle = ok ? '#296322' : '#9c2d23';
      ctx.fillText(`${ok ? '✓' : '○'} ${ITEMS[ing.id].name}: ${have} / ${ing.required}`, rx, iy);
      iy += 18;
    }
    if (recipe.requiresCampfire) {
      ctx.fillStyle = this.nearCampfire ? '#296322' : '#9c2d23';
      ctx.fillText(`${this.nearCampfire ? '✓' : '○'} Next to lit Campfire`, rx, iy);
    }

    const canCraft = this.crafting.canCraft(recipe) && (!recipe.requiresCampfire || this.nearCampfire);
    const cbRect = this.craftBtnRect;
    ctx.fillStyle = canCraft ? '#3b5e2b' : '#b8a382';
    ctx.strokeStyle = '#241509';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cbRect.x, cbRect.y, cbRect.w, cbRect.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = canCraft ? '#fdf6e7' : '#594834';
    ctx.font = '700 13.5px "Lora", Georgia, serif';
    ctx.textAlign = 'center';
    const craftLabel = canCraft
      ? `Craft ${recipe.name}`
      : recipe.requiresCampfire && !this.nearCampfire
        ? 'Stand Next to Campfire'
        : 'Gather Missing Materials';
    ctx.fillText(craftLabel, cbRect.x + cbRect.w / 2, cbRect.y + 24);

    ctx.restore();
  }

  private renderStorageModal(ctx: CanvasRenderingContext2D): void {
    const box = this.activeStorage!;
    const isBig = box.bagSize > 5;
    ctx.save();
    ctx.fillStyle = 'rgba(18, 11, 5, 0.62)';
    ctx.fillRect(0, 0, 1280, 720);

    const mx = 370;
    const my = isBig ? 96 : 135;
    const mw = 545;
    const mh = isBig ? 476 : 400;

    ctx.fillStyle = '#f3e4c6';
    ctx.strokeStyle = '#2b1b0e';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 14);
    ctx.fill();
    ctx.stroke();

    const cb = { x: 868, y: my + 12, w: 32, h: 32 };
    ctx.fillStyle = '#dcc397';
    ctx.strokeStyle = '#2b1b0e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cb.x, cb.y, cb.w, cb.h, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b1b0e';
    ctx.font = '700 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✕', cb.x + cb.w / 2, cb.y + 23);

    ctx.fillStyle = '#2b1a0e';
    ctx.font = '700 20px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      isBig ? 'BIG BOX (10 SLOTS) — Click item to take' : 'WOVEN BASKET (5 SLOTS) — Click item to take',
      404,
      my + 42
    );

    const cell = 64;
    const gap = 10;
    const sx0 = 468;
    const sy0 = my + 68;
    for (let i = 0; i < box.bagSize; i++) {
      const col = i % 5;
      const row = Math.floor(i / 5);
      const rx = sx0 + col * (cell + gap);
      const ry = sy0 + row * (cell + gap);
      ctx.fillStyle = '#e6d1aa';
      ctx.strokeStyle = '#3a2412';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(rx, ry, cell, cell, 8);
      ctx.fill();
      ctx.stroke();
      const slot = box.slots[i];
      if (slot) {
        this.drawItemSpriteInBox(ctx, slot.id, rx + 8, ry + 8, cell - 16, cell - 16);
        ctx.fillStyle = '#2b1a0e';
        ctx.font = '700 12px "Lora", Georgia, serif';
        ctx.textAlign = 'right';
        ctx.fillText(`${slot.count}`, rx + cell - 5, ry + cell - 5);
      }
    }

    const by0 = isBig ? sy0 + 2 * (cell + gap) + 46 : sy0 + cell + 66;
    ctx.fillStyle = '#2b1a0e';
    ctx.font = '700 18px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('YOUR SATCHEL — Click item to store', 404, by0 - 20);

    for (let i = 0; i < this.inventory.bagSize; i++) {
      const col = i % 5;
      const row = Math.floor(i / 5);
      const rx = sx0 + col * (cell + gap);
      const ry = by0 + row * (cell + gap);
      ctx.fillStyle = '#e6d1aa';
      ctx.strokeStyle = '#3a2412';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(rx, ry, cell, cell, 8);
      ctx.fill();
      ctx.stroke();
      const slot = this.inventory.slots[i];
      if (slot) {
        this.drawItemSpriteInBox(ctx, slot.id, rx + 8, ry + 8, cell - 16, cell - 16);
        ctx.fillStyle = '#2b1a0e';
        ctx.font = '700 12px "Lora", Georgia, serif';
        ctx.textAlign = 'right';
        ctx.fillText(`${slot.count}`, rx + cell - 5, ry + cell - 5);
      }
    }

    ctx.restore();
  }

  private renderShopModal(ctx: CanvasRenderingContext2D, coins: number): void {
    ctx.save();
    ctx.fillStyle = 'rgba(18, 11, 5, 0.64)';
    ctx.fillRect(0, 0, 1280, 720);

    const mx = 240;
    const my = 96;
    const mw = 800;
    const mh = 492;

    ctx.fillStyle = '#f3e4c6';
    ctx.strokeStyle = '#2b1b0e';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 14);
    ctx.fill();
    ctx.stroke();

    // Vertical divider
    ctx.strokeStyle = 'rgba(102, 70, 36, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(mx + 400, my + 66);
    ctx.lineTo(mx + 400, my + mh - 24);
    ctx.stroke();

    // Header + Sweetpea portrait + Gold Coins badge
    const spTex = this.app.getTexture('npc_sweetpea');
    if (spTex && spTex.height > 0) {
      const sh = 56;
      const sw = (spTex.width / spTex.height) * sh;
      ctx.drawImage(spTex, mx + 24, my + 12, sw, sh);
    }
    ctx.fillStyle = '#2b1a0e';
    ctx.font = '700 22px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText("SWEETPEA'S TRAVELING POST", mx + 64, my + 40);

    ctx.fillStyle = '#7a4d12';
    ctx.font = '700 13.5px "Lora", Georgia, serif';
    ctx.fillText(`Purse: ${coins} Gold Coins`, mx + 64, my + 62);

    // Close button
    const cb = { x: mx + mw - 46, y: my + 14, w: 32, h: 32 };
    ctx.fillStyle = '#dcc397';
    ctx.strokeStyle = '#2b1b0e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cb.x, cb.y, cb.w, cb.h, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b1a0e';
    ctx.font = '700 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✕', cb.x + cb.w / 2, cb.y + 23);

    // Left Column: BUY GOODS
    ctx.fillStyle = '#2b1a0e';
    ctx.font = '700 14px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('BUY SUPPLIES — Click to purchase', mx + 28, my + 86);

    for (let i = 0; i < SWEETPEA_OFFERS.length; i++) {
      const o = SWEETPEA_OFFERS[i];
      const rx = mx + 28;
      const ry = my + 96 + i * 60;
      const afford = coins >= o.price;

      ctx.fillStyle = afford ? '#fbf1dc' : '#e1d0b0';
      ctx.strokeStyle = afford ? '#7c5323' : '#9c8666';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(rx, ry, 356, 50, 8);
      ctx.fill();
      ctx.stroke();

      this.drawItemSpriteInBox(ctx, o.id, rx + 8, ry + 7, 36, 36);
      ctx.fillStyle = '#2b1a0e';
      ctx.font = '700 13.5px "Lora", Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillText(o.label, rx + 54, ry + 30);

      // Price pill
      ctx.fillStyle = afford ? '#e2aa32' : '#bda988';
      ctx.strokeStyle = '#5e3d0a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(rx + 284, ry + 11, 60, 28, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2b1a0e';
      ctx.font = '700 13px "Lora", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${o.price}g`, rx + 314, ry + 30);
    }

    // Right Column: SELL FROM SATCHEL
    ctx.fillStyle = '#2b1a0e';
    ctx.font = '700 14px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('SELL FROM SATCHEL — Click item to sell 1', mx + 422, my + 106);

    const sx0 = mx + 422;
    const sy0 = my + 120;
    const cell = 64;
    const gap = 10;
    for (let i = 0; i < this.inventory.bagSize; i++) {
      const col = i % 5;
      const row = Math.floor(i / 5);
      const rx = sx0 + col * (cell + gap);
      const ry = sy0 + row * (cell + gap);
      const slot = this.inventory.slots[i];
      const sellVal = slot ? getSellPrice(slot.id) : 0;

      ctx.fillStyle = sellVal > 0 ? '#efe0bf' : '#dfd0b0';
      ctx.strokeStyle = sellVal > 0 ? '#3a2412' : '#8a7558';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(rx, ry, cell, cell, 8);
      ctx.fill();
      ctx.stroke();

      if (slot) {
        this.drawItemSpriteInBox(ctx, slot.id, rx + 8, ry + 6, cell - 16, cell - 20);
        ctx.fillStyle = '#2b1a0e';
        ctx.font = '700 11px "Lora", Georgia, serif';
        ctx.textAlign = 'left';
        ctx.fillText(`×${slot.count}`, rx + 5, ry + cell - 5);
        if (sellVal > 0) {
          ctx.fillStyle = '#8b5508';
          ctx.textAlign = 'right';
          ctx.fillText(`+${sellVal}g`, rx + cell - 4, ry + cell - 5);
        }
      }
    }

    ctx.fillStyle = '#5c3f21';
    ctx.font = 'italic 13px "Lora", Georgia, serif';
    ctx.textAlign = 'left';
    this.drawSimpleWrap(
      ctx,
      "Sweetpea: \"I visit once every 5 days (check your Mailbox the day before!) to buy your extra woodland treasures and bring fresh supplies!\"",
      mx + 422,
      my + 300,
      350,
      20
    );

    ctx.restore();
  }

  private renderMailboxModal(ctx: CanvasRenderingContext2D, state: HudState): void {
    ctx.save();
    ctx.fillStyle = 'rgba(18, 11, 5, 0.65)';
    ctx.fillRect(0, 0, 1280, 720);

    const mx = 300;
    const my = 100;
    const mw = 680;
    const mh = 465;

    ctx.fillStyle = '#f4e6c9';
    ctx.strokeStyle = '#2b1b0e';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 14);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#9c7338';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(mx + 8, my + 8, mw - 16, mh - 16, 10);
    ctx.stroke();

    // Close button
    const cb = { x: 938, y: 112, w: 32, h: 32 };
    ctx.fillStyle = '#dcc397';
    ctx.strokeStyle = '#2b1b0e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cb.x, cb.y, cb.w, cb.h, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b1b0e';
    ctx.font = '700 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✕', cb.x + cb.w / 2, cb.y + 23);

    // Header + mailbox icon
    const mbTex = this.app.getTexture('mailbox');
    if (mbTex) {
      const dh = 54;
      const dw = (mbTex.width / mbTex.height) * dh;
      ctx.drawImage(mbTex, mx + 26, my + 18, dw, dh);
    }

    ctx.fillStyle = '#2b1a0e';
    ctx.font = '700 25px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('VILLAGE MAILBOX', mx + 82, my + 46);
    ctx.fillStyle = '#6e471b';
    ctx.font = 'italic 12.5px "Lora", Georgia, serif';
    ctx.fillText('Neighbors & Sweetpea always send a letter here the day before they arrive.', mx + 82, my + 67);

    const letters = state.mailLetters.slice(0, 3);
    if (letters.length === 0) {
      ctx.fillStyle = '#5c3f21';
      ctx.font = 'italic 15px "Lora", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('No letters yet — check back soon as word of your clearing spreads!', mx + mw / 2, my + 245);
    } else {
      let cy = my + 86;
      for (const letter of letters) {
        const cardH = 100;
        ctx.fillStyle = letter.arrivesTomorrow ? '#fcf4e1' : '#ead8b6';
        ctx.strokeStyle = letter.arrivesTomorrow ? '#b53928' : '#7a5a32';
        ctx.lineWidth = letter.arrivesTomorrow ? 2.4 : 1.5;
        ctx.beginPath();
        ctx.roundRect(mx + 26, cy, mw - 52, cardH, 10);
        ctx.fill();
        ctx.stroke();

        // Wax seal dot
        ctx.fillStyle = letter.arrivesTomorrow ? '#b52e20' : '#8b6a42';
        ctx.beginPath();
        ctx.arc(mx + 46, cy + 23, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#3b150e';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.fillStyle = '#2b1a0e';
        ctx.font = '700 15px "Cormorant Garamond", Georgia, serif';
        ctx.textAlign = 'left';
        ctx.fillText(`From: ${letter.sender}`, mx + 64, cy + 27);

        if (letter.arrivesTomorrow) {
          ctx.fillStyle = '#a82a1e';
          ctx.beginPath();
          ctx.roundRect(mx + mw - 188, cy + 10, 148, 22, 6);
          ctx.fill();
          ctx.fillStyle = '#fff5e6';
          ctx.font = '700 11px "Lora", Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText('ARRIVING TOMORROW!', mx + mw - 114, cy + 25);
        }

        ctx.fillStyle = '#7d4d19';
        ctx.font = 'italic 700 12px "Lora", Georgia, serif';
        ctx.textAlign = 'left';
        ctx.fillText(letter.subject, mx + 44, cy + 46);

        ctx.fillStyle = '#4a2f16';
        ctx.font = '12px "Lora", Georgia, serif';
        this.drawSimpleWrap(ctx, letter.body, mx + 44, cy + 64, mw - 92, 16);

        cy += cardH + 9;
      }
    }

    // Footer: Sweetpea's 5-day schedule + close hint
    const footerY = my + mh - 20;
    ctx.fillStyle = '#5c3f21';
    ctx.font = '600 12px "Lora", Georgia, serif';
    ctx.textAlign = 'center';
    const spStatus = state.sweetpeaVisitingToday
      ? "🛒 Sweetpea is visiting her north-east Post TODAY!"
      : state.daysUntilSweetpea !== null
        ? `🛒 Sweetpea visits once every 5 days — next visit in ${state.daysUntilSweetpea} day${state.daysUntilSweetpea === 1 ? '' : 's'} (mails the day before).`
        : 'Press [E], [Esc], or click ✕ to close Mailbox';
    ctx.fillText(spStatus, mx + mw / 2, footerY);

    ctx.restore();
  }

  private drawSimpleWrap(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxW: number,
    lh: number
  ): void {
    const words = text.split(' ');
    let line = '';
    let cy = y;
    for (let i = 0; i < words.length; i++) {
      const t = line + words[i] + ' ';
      if (ctx.measureText(t).width > maxW && i > 0) {
        ctx.fillText(line, x, cy);
        line = words[i] + ' ';
        cy += lh;
      } else {
        line = t;
      }
    }
    ctx.fillText(line, x, cy);
  }
}
