import type { GameApp } from '../engine/GameApp.ts';
import type { CollageMap, CollageMapState } from './CollageMap.ts';

export type NotebookTab = 'map' | 'people' | 'pets' | 'money';

export interface NotebookState {
  coins: number;
  metClaud: boolean;
  visitedBoot: boolean;
  birdHealth: number;
  birdMaxHealth: number;
  birdEnergy: number;
  birdMaxEnergy: number;
  day: number;
  month: number;
  season: string;
  chapter: number;
  phase: string;
  mapState: CollageMapState;
}

const HAND_FONT = '"Segoe Print", "Bradley Hand", "Comic Sans MS", "Chalkboard SE", cursive';

/**
 * Explorer's Notebook ("Stuff to change"):
 * keeps track of who you've met, your pets, your money (30 starting gold coins),
 * and your paper-collage map.
 */
export class NotebookModal {
  public open = false;
  public activeTab: NotebookTab = 'people';
  private readonly app: GameApp;
  private readonly map: CollageMap;

  private readonly tabRects: { tab: NotebookTab; label: string; x: number; y: number; w: number; h: number }[] = [
    { tab: 'people', label: 'People', x: 245, y: 38, w: 155, h: 42 },
    { tab: 'pets', label: 'Pets', x: 412, y: 38, w: 155, h: 42 },
    { tab: 'money', label: 'Purse', x: 579, y: 38, w: 155, h: 42 },
    { tab: 'map', label: 'Map [M]', x: 746, y: 38, w: 155, h: 42 }
  ];
  private readonly closeRect = { x: 1005, y: 40, w: 36, h: 36 };

  constructor(app: GameApp, map: CollageMap) {
    this.app = app;
    this.map = map;
  }

  public toggleTab(tab?: NotebookTab): void {
    if (tab) {
      if (this.open && this.activeTab === tab) {
        this.open = false;
      } else {
        this.open = true;
        this.activeTab = tab;
      }
    } else {
      this.open = !this.open;
    }
    this.map.open = this.open && this.activeTab === 'map';
    if (this.map.open) this.map.markDirty();
  }

  public close(): void {
    this.open = false;
    this.map.open = false;
  }

  public handleClick(px: number, py: number): boolean {
    if (!this.open) return false;
    if (px >= this.closeRect.x && px <= this.closeRect.x + this.closeRect.w && py >= this.closeRect.y && py <= this.closeRect.y + this.closeRect.h) {
      this.close();
      return true;
    }
    for (const t of this.tabRects) {
      if (px >= t.x && px <= t.x + t.w && py >= t.y && py <= t.y + t.h) {
        this.activeTab = t.tab;
        this.map.open = t.tab === 'map';
        if (this.map.open) this.map.markDirty();
        return true;
      }
    }
    // Clicking outside the notebook closes it (except on Map tab where paper is wide)
    if (this.activeTab !== 'map' && (px < 190 || px > 1090 || py < 28 || py > 665)) {
      this.close();
    }
    return true;
  }

  public render(ctx: CanvasRenderingContext2D, s: NotebookState): void {
    if (!this.open) return;

    if (this.activeTab === 'map') {
      this.map.open = true;
      this.map.render(ctx, s.mapState);
      this.renderTabs(ctx);
      return;
    }

    const sw = this.app.width;
    const sh = this.app.height;
    ctx.save();
    ctx.fillStyle = 'rgba(18, 10, 4, 0.68)';
    ctx.fillRect(0, 0, sw, sh);

    // Leather notebook cover + cream pages
    const bx = 205;
    const by = 82;
    const bw = 870;
    const bh = 568;

    ctx.fillStyle = '#5a371c';
    ctx.strokeStyle = '#241408';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(bx - 12, by - 8, bw + 24, bh + 18, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f4e6ca';
    ctx.strokeStyle = '#3a2412';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 11);
    ctx.fill();
    ctx.stroke();

    // Notebook spine crease & ruled margin
    ctx.strokeStyle = 'rgba(130, 92, 48, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bx + bw / 2, by + 18);
    ctx.lineTo(bx + bw / 2, by + bh - 18);
    ctx.stroke();

    if (this.activeTab === 'people') this.renderPeople(ctx, bx, by, s);
    else if (this.activeTab === 'pets') this.renderPets(ctx, bx, by, s);
    else if (this.activeTab === 'money') this.renderMoney(ctx, bx, by, s);

    ctx.restore();
    this.renderTabs(ctx);

    ctx.save();
    ctx.font = `700 15px ${HAND_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(246, 234, 208, 0.92)';
    ctx.fillText(`Chapter ${s.chapter} • ${s.season} Day ${s.day}/15 (${s.phase})   •   [N] or [Esc] to close Notebook`, sw / 2, sh - 18);
    ctx.restore();
  }

  private renderTabs(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const t of this.tabRects) {
      const active = this.activeTab === t.tab;
      ctx.fillStyle = active ? '#f4e6ca' : '#c8ad82';
      ctx.strokeStyle = '#2b1b0e';
      ctx.lineWidth = active ? 2.8 : 2;
      ctx.beginPath();
      ctx.roundRect(t.x, active ? t.y - 4 : t.y + 3, t.w, active ? t.h + 4 : t.h - 3, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = active ? '#2b1a0e' : '#4a321b';
      ctx.font = `700 16px ${HAND_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.label, t.x + t.w / 2, (active ? t.y - 4 : t.y + 3) + (active ? t.h + 4 : t.h - 3) / 2);
    }

    const c = this.closeRect;
    ctx.fillStyle = '#dcc397';
    ctx.strokeStyle = '#2b1b0e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(c.x, c.y, c.w, c.h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b1a0e';
    ctx.font = '700 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✕', c.x + c.w / 2, c.y + c.h / 2 + 1);
    ctx.restore();
  }

  private renderPeople(ctx: CanvasRenderingContext2D, bx: number, by: number, s: NotebookState): void {
    // Left page: Our Hero
    ctx.fillStyle = '#2b1a0e';
    ctx.font = `700 24px ${HAND_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText("Who I've Met", bx + 34, by + 48);

    this.drawEntryCard(ctx, bx + 32, by + 76, 375, 195, 'acorn_idle', 'Acorn Explorer (You)', [
      'From Valley Oak Metropolis.',
      'Dreaming of becoming a great',
      'adventurer like Grandfather.'
    ]);

    // Right page: Claud
    if (s.metClaud) {
      this.drawEntryCard(ctx, bx + 462, by + 76, 375, 225, 'npc_claud', 'Claud — Old Craftsman', [
        'Lives in a cosy rubber boot in the',
        'south-west woods. Used to be an',
        'adventurer; knows many recipes.',
        s.visitedBoot ? '✓ Visited inside his rubber boot.' : '• Knock on his boot door to visit.'
      ]);
    } else {
      ctx.fillStyle = '#e7d5b0';
      ctx.strokeStyle = '#8b683c';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.roundRect(bx + 462, by + 76, 375, 195, 10);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#6b4d2b';
      ctx.font = `700 18px ${HAND_FONT}`;
      ctx.fillText('??? — Someone in the Woods', bx + 486, by + 132);
      ctx.font = `14px ${HAND_FONT}`;
      ctx.fillText('Explore the south-west woods to meet', bx + 486, by + 170);
      ctx.fillText('fellow acorn folk.', bx + 486, by + 194);
    }

    ctx.fillStyle = '#735330';
    ctx.font = `italic 14px ${HAND_FONT}`;
    ctx.fillText('More travellers & villagers will appear in later seasons…', bx + 462, by + 350);
  }

  private renderPets(ctx: CanvasRenderingContext2D, bx: number, by: number, s: NotebookState): void {
    ctx.fillStyle = '#2b1a0e';
    ctx.font = `700 24px ${HAND_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('Tamed Companions & Pets', bx + 34, by + 48);

    this.drawEntryCard(ctx, bx + 32, by + 78, 375, 220, 'sparrow_ground', 'Maple Leaf (Chipping Sparrow)', [
      'Your loyal flight partner.',
      `Health: ${Math.round(s.birdHealth)} / ${s.birdMaxHealth}`,
      `Energy: ${Math.round(s.birdEnergy)} / ${s.birdMaxEnergy}`,
      'Loves Golden Grass Seeds [F].'
    ]);

    ctx.fillStyle = '#e7d5b0';
    ctx.strokeStyle = '#8b683c';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.roundRect(bx + 462, by + 78, 375, 195, 10);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#6b4d2b';
    ctx.font = `700 17px ${HAND_FONT}`;
    ctx.fillText('Wild Mice (Spring & Summer)', bx + 486, by + 132);
    ctx.font = `14px ${HAND_FONT}`;
    ctx.fillText('Feed & pet woodland mice in warmer', bx + 486, by + 168);
    ctx.fillText('seasons so they stay year-round!', bx + 486, by + 192);
  }

  private renderMoney(ctx: CanvasRenderingContext2D, bx: number, by: number, s: NotebookState): void {
    ctx.fillStyle = '#2b1a0e';
    ctx.font = `700 24px ${HAND_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('Acorn Purse & Ledger', bx + 34, by + 48);

    // Big illustrated gold coin emblem
    const cx = bx + 215;
    const cy = by + 235;
    ctx.save();
    ctx.fillStyle = '#e4af38';
    ctx.strokeStyle = '#6e470c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#fbe08c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#5c3906';
    ctx.font = `700 44px ${HAND_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${s.coins}`, cx, cy);
    ctx.restore();

    ctx.fillStyle = '#2b1a0e';
    ctx.font = `700 20px ${HAND_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${s.coins} Gold Coins`, cx, cy + 104);

    // Right page ledger
    ctx.textAlign = 'left';
    ctx.font = `700 18px ${HAND_FONT}`;
    ctx.fillText('Coin Notes', bx + 462, by + 95);
    ctx.font = `15px ${HAND_FONT}`;
    ctx.fillStyle = '#4a3118';
    ctx.fillText('• Starting allowance from home: +30g', bx + 462, by + 140);
    ctx.fillText('• Save coins for travelling merchants', bx + 462, by + 175);
    ctx.fillText('  and village supplies in later chapters.', bx + 462, by + 200);
  }

  private drawEntryCard(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    texKey: string,
    title: string,
    lines: string[]
  ): void {
    ctx.fillStyle = '#ebd9b5';
    ctx.strokeStyle = '#3a2412';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();

    const tex = this.app.getTexture(texKey);
    if (tex) {
      const th = 94;
      const tw = (tex.width / tex.height) * th;
      ctx.drawImage(tex, x + 18, y + 18, tw, th);
    }

    ctx.fillStyle = '#2b1a0e';
    ctx.font = `700 17px ${HAND_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 115, y + 36);

    ctx.fillStyle = '#4a3118';
    ctx.font = `13.5px ${HAND_FONT}`;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], x + 115, y + 66 + i * 24);
    }
  }
}
