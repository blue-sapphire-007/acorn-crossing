import { GameApp } from '../engine/GameApp.ts';
import { InventorySystem, ITEMS } from '../systems/InventorySystem.ts';
import type { ItemId } from '../systems/InventorySystem.ts';
import { CraftingSystem, PHASE1_RECIPES } from '../systems/CraftingSystem.ts';
import type { CraftingRecipe } from '../systems/CraftingSystem.ts';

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
  phase: string;
  isNight: boolean;
  interior: 'none' | 'tent' | 'boot';
  notebookOpen: boolean;
  contextPrompt: string;
  toastMessage: string;
}

export class StorybookHUD {
  private app: GameApp;
  private inventory: InventorySystem;
  private crafting: CraftingSystem;

  public bagOpen: boolean = false;
  public selectedBagSlot: number = 0;
  public selectedRecipeIndex: number = 0;
  public activeStorage: InventorySystem | null = null;

  // Hitboxes for mouse interactions in 1280x720 canvas coords
  private hotbarSlotRects: { x: number; y: number; w: number; h: number }[] = [];
  private bagBtnRect = { x: 964, y: 644, w: 102, h: 58 };
  private notebookBtnRect = { x: 1074, y: 644, w: 102, h: 58 };
  private craftBtnRect = { x: 742, y: 492, w: 232, h: 38 };
  private useItemBtnRect = { x: 310, y: 486, w: 185, h: 40 };
  private closeBagBtnRect = { x: 960, y: 122, w: 32, h: 32 };
  private recipeRowRects: { x: number; y: number; w: number; h: number }[] = [];
  private closeStorageBtnRect = { x: 868, y: 146, w: 32, h: 32 };

  constructor(app: GameApp, inventory: InventorySystem, crafting: CraftingSystem) {
    this.app = app;
    this.inventory = inventory;
    this.crafting = crafting;
  }

  public handlePointerClick(
    px: number,
    py: number,
    callbacks: {
      onEatFood: (id?: ItemId) => void;
      onFeedSparrow: () => void;
      onCraftRecipe: (recipe: CraftingRecipe) => void;
      onPlaceItem: (id: 'tent_kit' | 'storage_box' | 'sleeping_bag') => void;
      onOpenNotebook: () => void;
    }
  ): boolean {
    if (this.activeStorage) {
      return this.handleStorageClick(px, py);
    }

    // Check Bag & Notebook toggle buttons next to hotbar
    if (this.inRect(px, py, this.bagBtnRect)) {
      this.bagOpen = !this.bagOpen;
      return true;
    }
    if (this.inRect(px, py, this.notebookBtnRect)) {
      this.bagOpen = false;
      callbacks.onOpenNotebook();
      return true;
    }

    // Check hotbar slots
    for (let i = 0; i < this.hotbarSlotRects.length; i++) {
      if (this.inRect(px, py, this.hotbarSlotRects[i])) {
        this.inventory.activeHotbarIndex = i;
        this.selectedBagSlot = i;
        return true;
      }
    }

    if (!this.bagOpen) return false;

    // Close button inside Bag modal
    if (this.inRect(px, py, this.closeBagBtnRect)) {
      this.bagOpen = false;
      return true;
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
          if (i < 5) this.inventory.activeHotbarIndex = i;
        }
        return true;
      }
    }

    // Use selected item button
    if (this.inRect(px, py, this.useItemBtnRect)) {
      const slot = this.inventory.slots[this.selectedBagSlot];
      if (slot) {
        if (slot.id === 'berry' || slot.id === 'mushroom' || slot.id === 'pine_needle') {
          callbacks.onEatFood(slot.id);
        } else if (slot.id === 'seed') {
          callbacks.onFeedSparrow();
        } else if (slot.id === 'tent_kit' || slot.id === 'storage_box' || slot.id === 'sleeping_bag') {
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
      const recipe = PHASE1_RECIPES[this.selectedRecipeIndex];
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
    if (this.inRect(px, py, this.closeStorageBtnRect)) {
      this.activeStorage = null;
      return true;
    }

    // Top grid: Storage Box (5 slots)
    const sx0 = 468;
    const sy0 = 205;
    const cell = 64;
    const gap = 10;
    for (let i = 0; i < box.bagSize; i++) {
      const rx = sx0 + i * (cell + gap);
      if (px >= rx && px <= rx + cell && py >= sy0 && py <= sy0 + cell) {
        const slot = box.slots[i];
        if (slot && this.inventory.add(slot.id, slot.count)) {
          box.slots[i] = null;
        }
        return true;
      }
    }

    // Bottom grid: Explorer Satchel (10 slots)
    const bx0 = 468;
    const by0 = 335;
    for (let i = 0; i < this.inventory.bagSize; i++) {
      const col = i % 5;
      const row = Math.floor(i / 5);
      const rx = bx0 + col * (cell + gap);
      const ry = by0 + row * (cell + gap);
      if (px >= rx && px <= rx + cell && py >= ry && py <= ry + cell) {
        const slot = this.inventory.slots[i];
        if (slot && box.add(slot.id, slot.count)) {
          this.inventory.slots[i] = null;
        }
        return true;
      }
    }

    if (px < 370 || px > 915 || py < 135 || py > 535) {
      this.activeStorage = null;
    }
    return true;
  }

  private inRect(px: number, py: number, r: { x: number; y: number; w: number; h: number }): boolean {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  public render(ctx: CanvasRenderingContext2D, state: HudState): void {
    const modalOpen = this.bagOpen || !!this.activeStorage || state.notebookOpen;

    if (!modalOpen) {
      // 1. Top-Left: Acorn Status Card + Gold Coins pill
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

      // 3. Top-Center: Day / Night & Chapter 1 Objective Banner
      this.renderSeasonBanner(ctx, state);

      // 4. Bottom 5-Slot Parchment Hotbar + Bag & Notebook Buttons
      this.renderHotbar(ctx);

      // 5. Contextual Interaction / Toast Prompt above hotbar
      const activeMsg = state.toastMessage || state.contextPrompt;
      if (activeMsg) {
        this.renderPromptBanner(ctx, activeMsg, !!state.toastMessage);
      }

      // 6. Controls whisper strip bottom-left
      this.renderControlsLegend(ctx, state.interior);
    }

    // 7. Full 10-Slot Bag & Crafting Journal Modal
    if (this.bagOpen) {
      this.renderBagModal(ctx);
    }

    // 8. 5-Slot Woven Basket Modal
    if (this.activeStorage) {
      this.renderStorageModal(ctx);
    }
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
    const w = 376;
    const h = 54;

    ctx.save();
    ctx.fillStyle = 'rgba(242, 227, 198, 0.94)';
    ctx.strokeStyle = '#2b1b0e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, y, w, h, 10);
    ctx.fill();
    ctx.stroke();

    // Hand-drawn Sun / Crescent Moon icon
    const ix = cx - w / 2 + 22;
    const iy = y + 19;
    ctx.save();
    if (state.isNight) {
      ctx.fillStyle = '#40508c';
      ctx.strokeStyle = '#2b1b0e';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ix, iy, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(242, 227, 198, 0.96)';
      ctx.beginPath();
      ctx.arc(ix + 3.5, iy - 2.5, 5.5, 0, Math.PI * 2);
      ctx.fill();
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
    ctx.fillText(`FALL  •  DAY ${state.day}/15  •  ${state.phase.toUpperCase()}`, cx + 6, y + 22);

    const sticks = this.inventory.count('stick');
    const leaves = this.inventory.count('leaf');
    const grass = this.inventory.count('grass');
    const hasTentKit = this.inventory.count('tent_kit') > 0;
    const hasBagKit = this.inventory.count('sleeping_bag') > 0;

    let goalText = `Tent: ${Math.min(5, sticks)}/5 Sticks • ${Math.min(8, leaves)}/8 Leaves • ${Math.min(2, grass)}/2 Grass`;
    if (state.tentBuilt && state.sleepingBagPlaced) {
      goalText = '✓ Camp ready! Explore & gather supplies.';
    } else if (state.tentBuilt && hasBagKit) {
      goalText = 'Enter Tent [E] & place Sleeping Bag';
    } else if (state.tentBuilt) {
      goalText = 'Tent pitched! Craft a Sleeping Bag [Tab] to sleep.';
    } else if (hasTentKit) {
      goalText = 'Tent Ready! Select in Hotbar & press [E] to pitch.';
    } else if (sticks >= 5 && leaves >= 8 && grass >= 2) {
      goalText = 'Materials Ready! Open Bag [Tab / I] to craft Tent!';
    }

    ctx.fillStyle = state.tentBuilt && state.sleepingBagPlaced ? '#2f6627' : '#6e471b';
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

  private renderControlsLegend(ctx: CanvasRenderingContext2D, interior: 'none' | 'tent' | 'boot'): void {
    ctx.save();
    const x = 22;
    const y = 654;
    const w = 314;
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
      ctx.fillText('[Tab] Bag & Craft  •  [M] Map  •  [Esc] Out', x + 12, y + 38);
    } else {
      ctx.fillText('[WASD] Move  •  [E] Interact / Use  •  [Space] Fly', x + 12, y + 20);
      ctx.fillText('[Tab] Bag & Craft  •  [M] Map & Notes', x + 12, y + 38);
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
        ctx.fillText(`${slot.count}/30`, rx + cell - 5, ry + cell - 5);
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

      const usable = sel.id === 'berry' || sel.id === 'mushroom' || sel.id === 'pine_needle' || sel.id === 'seed' || sel.id === 'tent_kit' || sel.id === 'storage_box' || sel.id === 'sleeping_bag';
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
                : sel.id === 'seed' ? 'Feed Maple Leaf'
                  : sel.id === 'tent_kit' ? 'Pitch Tent [E]'
                    : sel.id === 'storage_box' ? 'Place Basket (in Tent)'
                      : 'Place Bag (in Tent)';
        ctx.fillText(btnTxt, ub.x + ub.w / 2, ub.y + 25);
      }
    } else {
      ctx.fillStyle = '#7a5c3c';
      ctx.font = 'italic 13px "Lora", Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillText('Empty satchel pocket — gather materials & food in the woods.', 310, 405);
    }

    // RIGHT PAGE: Chapter 1 Crafting (5 Recipes)
    const rx = 740;
    ctx.fillStyle = '#2b1a0e';
    ctx.font = '700 18.5px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('CHAPTER 1 CRAFTING', rx, 152);

    this.recipeRowRects = [];
    for (let i = 0; i < PHASE1_RECIPES.length; i++) {
      const r = PHASE1_RECIPES[i];
      const ry = 170 + i * 38;
      const rect = { x: rx, y: ry, w: 235, h: 33 };
      this.recipeRowRects.push(rect);
      const active = i === this.selectedRecipeIndex;
      const ready = this.crafting.canCraft(r);

      ctx.fillStyle = active ? '#fbf1dc' : '#e6d1aa';
      ctx.strokeStyle = active ? '#b86f1b' : '#5e4020';
      ctx.lineWidth = active ? 2.4 : 1.3;
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 7);
      ctx.fill();
      ctx.stroke();

      this.drawItemSpriteInBox(ctx, r.outputId, rect.x + 6, rect.y + 4, 25, 25);
      ctx.fillStyle = '#2b1a0e';
      ctx.font = `${active ? '700' : '600'} 12.5px "Lora", Georgia, serif`;
      ctx.textAlign = 'left';
      ctx.fillText(r.name, rect.x + 38, rect.y + 21);

      if (ready) {
        ctx.fillStyle = '#2b6b24';
        ctx.font = '700 12px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('✓', rect.x + rect.w - 8, rect.y + 21);
      }
    }

    const recipe = PHASE1_RECIPES[this.selectedRecipeIndex] || PHASE1_RECIPES[0];
    ctx.fillStyle = '#4f3319';
    ctx.font = '11.5px "Lora", Georgia, serif';
    ctx.textAlign = 'left';
    this.drawSimpleWrap(ctx, recipe.description, rx, 376, 236, 15);

    // Ingredients list
    let iy = 428;
    ctx.font = '700 12px "Lora", Georgia, serif';
    for (const ing of recipe.ingredients) {
      const have = this.inventory.count(ing.id);
      const ok = have >= ing.required;
      ctx.fillStyle = ok ? '#296322' : '#9c2d23';
      ctx.fillText(`${ok ? '✓' : '○'} ${ITEMS[ing.id].name}: ${have} / ${ing.required}`, rx, iy);
      iy += 18;
    }

    const canCraft = this.crafting.canCraft(recipe);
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
    ctx.fillText(canCraft ? `Craft ${recipe.name}` : 'Gather Missing Materials', cbRect.x + cbRect.w / 2, cbRect.y + 24);

    ctx.restore();
  }

  private renderStorageModal(ctx: CanvasRenderingContext2D): void {
    const box = this.activeStorage!;
    ctx.save();
    ctx.fillStyle = 'rgba(18, 11, 5, 0.62)';
    ctx.fillRect(0, 0, 1280, 720);

    const mx = 370;
    const my = 135;
    const mw = 545;
    const mh = 362;

    ctx.fillStyle = '#f3e4c6';
    ctx.strokeStyle = '#2b1b0e';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 14);
    ctx.fill();
    ctx.stroke();

    const cb = this.closeStorageBtnRect;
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
    ctx.fillText('WOVEN BASKET (5 SLOTS) — Click item to take', 404, 178);

    const cell = 64;
    const gap = 10;
    const sx0 = 468;
    const sy0 = 205;
    for (let i = 0; i < box.bagSize; i++) {
      const rx = sx0 + i * (cell + gap);
      ctx.fillStyle = '#e6d1aa';
      ctx.strokeStyle = '#3a2412';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(rx, sy0, cell, cell, 8);
      ctx.fill();
      ctx.stroke();
      const slot = box.slots[i];
      if (slot) {
        this.drawItemSpriteInBox(ctx, slot.id, rx + 8, sy0 + 8, cell - 16, cell - 16);
        ctx.fillStyle = '#2b1a0e';
        ctx.font = '700 12px "Lora", Georgia, serif';
        ctx.textAlign = 'right';
        ctx.fillText(`${slot.count}`, rx + cell - 5, sy0 + cell - 5);
      }
    }

    ctx.fillStyle = '#2b1a0e';
    ctx.font = '700 18px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('YOUR SATCHEL — Click item to store', 404, 314);

    const by0 = 335;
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
