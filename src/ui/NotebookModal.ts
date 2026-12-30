import type { GameApp } from '../engine/GameApp.ts';
import type { CollageMap, CollageMapState } from './CollageMap.ts';
import { VILLAGERS } from '../world/Villagers.ts';
import type { VillagerId } from '../world/Villagers.ts';

export type NotebookTab = 'map' | 'people' | 'pets' | 'money' | 'controls';

export interface NotebookState {
  coins: number;
  metClaud: boolean;
  visitedBoot: boolean;
  metVillagers: Set<VillagerId>;
  activeVillagers: Set<VillagerId>;
  hasPetMouse: boolean;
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
  public peoplePage: 0 | 1 = 0;
  private readonly app: GameApp;
  private readonly map: CollageMap;

  private readonly tabRects: { tab: NotebookTab; label: string; x: number; y: number; w: number; h: number }[] = [
    { tab: 'people', label: 'People', x: 215, y: 24, w: 142, h: 40 },
    { tab: 'pets', label: 'Pets', x: 367, y: 24, w: 142, h: 40 },
    { tab: 'money', label: 'Purse', x: 519, y: 24, w: 142, h: 40 },
    { tab: 'map', label: 'Map [M]', x: 671, y: 24, w: 142, h: 40 },
    { tab: 'controls', label: 'Controls', x: 823, y: 24, w: 142, h: 40 }
  ];
  private readonly closeRect = { x: 1005, y: 24, w: 36, h: 36 };
  private readonly prevPageRect = { x: 240, y: 598, w: 130, h: 34 };
  private readonly nextPageRect = { x: 910, y: 598, w: 130, h: 34 };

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

  private inRect(px: number, py: number, r: { x: number; y: number; w: number; h: number }): boolean {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  public handleClick(px: number, py: number): boolean {
    if (!this.open) return false;
    if (this.inRect(px, py, this.closeRect)) {
      this.close();
      return true;
    }
    for (const t of this.tabRects) {
      if (this.inRect(px, py, t)) {
        this.activeTab = t.tab;
        this.map.open = t.tab === 'map';
        if (this.map.open) this.map.markDirty();
        return true;
      }
    }
    if (this.activeTab === 'people') {
      if (this.peoplePage === 1 && this.inRect(px, py, this.prevPageRect)) {
        this.peoplePage = 0;
        return true;
      }
      if (this.peoplePage === 0 && this.inRect(px, py, this.nextPageRect)) {
        this.peoplePage = 1;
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
    else if (this.activeTab === 'controls') this.renderControls(ctx, bx, by);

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
    const metCount = s.metVillagers.size;
    ctx.fillStyle = '#2b1a0e';
    ctx.font = `700 22px ${HAND_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`Village Directory (${metCount}/${VILLAGERS.length} Met)`, bx + 28, by + 40);

    ctx.fillStyle = '#6b4d2b';
    ctx.font = `700 14px ${HAND_FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`Page ${this.peoplePage + 1} of 2`, bx + 840, by + 38);

    type PeopleCard = {
      unlocked: boolean;
      texKey: string;
      title: string;
      lines: string[];
      mysteryTitle: string;
      mysteryHint: string[];
    };

    const allCards: PeopleCard[] = [
      {
        unlocked: true,
        texKey: 'acorn_idle',
        title: 'Acorn Explorer (You)',
        lines: [
          'From Valley Oak Metropolis.',
          'Dreaming of adventure and building',
          'a cozy woodland village!'
        ],
        mysteryTitle: '',
        mysteryHint: []
      },
      ...VILLAGERS.map((v): PeopleCard => {
        const isMet = v.id === 'claud' ? s.metClaud || s.metVillagers.has('claud') : s.metVillagers.has(v.id);
        const isHere = s.activeVillagers.has(v.id);
        const hint =
          v.id === 'claud'
            ? ['Explore the south-west woods', 'to meet Claud at his rubber boot.']
            : v.arrivalWave === 'florin_family'
              ? isHere
                ? ['Moved into their lakeside cottage', 'by Pinecone Lake (north-west)!']
                : ['Craft & place a Mailbox [Tab] —', 'they will mail you the day before!']
              : v.arrivalWave === 'sweetpea'
                ? isHere
                  ? ["Visiting Sweetpea's Post today!", 'Head north-east to buy & sell.']
                  : ['Visits once every 5 days after', 'mailing your Mailbox the day before.']
                : v.arrivalWave === 'poppyseed_house'
                  ? isHere
                    ? ['Living in the sunny clearing', "to the right of Florin's house!"]
                    : ["Mails your Mailbox after Sweetpea's", 'first visit to the village.']
                  : isHere
                    ? ['Living in Thorne’s Cottage in the', "clearing under Sweetpea's Post!"]
                    : ['Mails your Mailbox once Chestnut', '& Poppyseed settle in.'];
        return {
          unlocked: isMet,
          texKey: v.textureKey,
          title: `${v.name} — ${v.role}`,
          lines:
            v.id === 'claud'
              ? [
                  ...v.bioLines.slice(0, 2),
                  s.visitedBoot ? '✓ Visited inside his rubber boot.' : '• Knock on his boot door to visit.'
                ]
              : v.bioLines,
          mysteryTitle: isHere ? `??? — ${v.role} (In Village!)` : `??? — Future Villager`,
          mysteryHint: hint
        };
      })
    ];

    // Page 0: cards 0..5 (3 left, 3 right); Page 1: cards 6..10 (3 left, 2 right)
    const startIdx = this.peoplePage === 0 ? 0 : 6;
    const pageCards = allCards.slice(startIdx, startIdx + 6);
    const cardW = 392;
    const cardH = 134;
    const gapY = 14;
    const topY = by + 62;

    pageCards.forEach((card, i) => {
      const col = i < 3 ? 0 : 1;
      const row = i % 3;
      const cx = col === 0 ? bx + 24 : bx + 454;
      const cy = topY + row * (cardH + gapY);
      if (card.unlocked) {
        this.drawCompactEntryCard(ctx, cx, cy, cardW, cardH, card.texKey, card.title, card.lines);
      } else {
        this.drawMysteryCard(ctx, cx, cy, cardW, cardH, card.mysteryTitle, card.mysteryHint);
      }
    });

    // Pagination buttons
    if (this.peoplePage === 1) {
      this.drawPageButton(ctx, this.prevPageRect, '◀ Page 1');
    }
    if (this.peoplePage === 0) {
      this.drawPageButton(ctx, this.nextPageRect, 'Page 2 ▶');
    }
  }

  private drawPageButton(ctx: CanvasRenderingContext2D, r: { x: number; y: number; w: number; h: number }, label: string): void {
    ctx.save();
    ctx.fillStyle = '#dec498';
    ctx.strokeStyle = '#3a2412';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b1a0e';
    ctx.font = `700 14px ${HAND_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 1);
    ctx.restore();
  }

  private drawMysteryCard(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    title: string,
    lines: string[]
  ): void {
    ctx.save();
    ctx.fillStyle = '#e7d5b0';
    ctx.strokeStyle = '#8b683c';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#6b4d2b';
    ctx.font = `700 15.5px ${HAND_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 20, y + 36);
    ctx.font = `13px ${HAND_FONT}`;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], x + 20, y + 66 + i * 22);
    }
    ctx.restore();
  }

  private drawCompactEntryCard(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    texKey: string,
    title: string,
    lines: string[]
  ): void {
    ctx.save();
    ctx.fillStyle = '#ebd9b5';
    ctx.strokeStyle = '#3a2412';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();

    const tex = this.app.getTexture(texKey);
    if (tex && tex.height > 0) {
      const maxH = h - 22;
      const maxW = 74;
      const scale = Math.min(maxW / tex.width, maxH / tex.height);
      const tw = tex.width * scale;
      const th = tex.height * scale;
      ctx.drawImage(tex, x + 12 + (maxW - tw) / 2, y + (h - th) / 2, tw, th);
    }

    ctx.fillStyle = '#2b1a0e';
    ctx.font = `700 15px ${HAND_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 96, y + 28);

    ctx.fillStyle = '#4a3118';
    ctx.font = `12.5px ${HAND_FONT}`;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], x + 96, y + 54 + i * 22);
    }
    ctx.restore();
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

    if (s.hasPetMouse) {
      this.drawEntryCard(ctx, bx + 462, by + 78, 375, 220, 'pet_mouse', 'Pip (Tamed Woodland Mouse)', [
        'Adopted from animal tamer Cliff!',
        'Follows you across the clearing',
        'wearing a tiny red knit scarf.',
        '✓ Stays with you year-round!'
      ]);
    } else {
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
      ctx.fillText('Tamed Mouse (Trade with Cliff)', bx + 486, by + 130);
      ctx.font = `14px ${HAND_FONT}`;
      ctx.fillText('Meet Cliff the animal tamer in', bx + 486, by + 166);
      ctx.fillText('Chapter 2 and trade 5 Berries +', bx + 486, by + 190);
      ctx.fillText('5 Seeds to adopt Pip the Mouse!', bx + 486, by + 214);
    }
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
    ctx.fillText("• Trade with Sweetpea's Traveling Post", bx + 462, by + 175);
    ctx.fillText('  east of your clearing to buy & sell!', bx + 462, by + 200);
    ctx.fillText('• Cliff also trades pets for snacks!', bx + 462, by + 235);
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
    if (tex && tex.height > 0) {
      const maxH = 92;
      const maxW = 86;
      const sc = Math.min(maxW / tex.width, maxH / tex.height);
      const tw = tex.width * sc;
      const th = tex.height * sc;
      ctx.drawImage(tex, x + 16 + (maxW - tw) / 2, y + 20 + (maxH - th) / 2, tw, th);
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

  private renderControls(ctx: CanvasRenderingContext2D, bx: number, by: number): void {
    const drawKeyList = (
      x: number,
      title: string,
      entries: { key: string; desc: string }[]
    ) => {
      ctx.fillStyle = '#2b1a0e';
      ctx.font = `700 22px ${HAND_FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(title, x, by + 48);

      let y = by + 84;
      for (const item of entries) {
        // Key badge
        ctx.font = '700 12.5px "Lora", Georgia, serif';
        const kw = Math.max(54, ctx.measureText(item.key).width + 18);
        ctx.fillStyle = '#e4cfa7';
        ctx.strokeStyle = '#3a2412';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(x, y - 16, kw, 25, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#2b1a0e';
        ctx.textAlign = 'center';
        ctx.fillText(item.key, x + kw / 2, y + 1);

        ctx.font = `14px ${HAND_FONT}`;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#3a2412';
        ctx.fillText(item.desc, x + kw + 12, y + 1);
        y += 40;
      }
    };

    drawKeyList(bx + 32, 'Controls: Moving & Items', [
      { key: 'WASD', desc: 'Walk or fly (Arrows also work)' },
      { key: 'E', desc: 'Gather, talk, enter, sleep, place kit' },
      { key: '1 – 5', desc: 'Select hotbar slot (press again to use)' },
      { key: 'R', desc: 'Eat food or sip Pine Tea' },
      { key: 'F', desc: 'Feed Maple Leaf (Golden Seeds)' },
      { key: 'Tab / I', desc: 'Open Satchel & Crafting' },
      { key: 'Shift+Click', desc: 'Swap satchel / hotbar slots' }
    ]);

    drawKeyList(bx + 462, 'Companion & Shelter', [
      { key: 'Space', desc: 'Summon, mount, fly, or land Maple Leaf' },
      { key: 'C', desc: 'Summon or dismount Maple Leaf' },
      { key: 'Q', desc: 'Pick up placed Tent, Box, or Campfire' },
      { key: 'X', desc: 'Destroy placed item (press 2x)' },
      { key: 'M', desc: 'Open Collage Map' },
      { key: 'N', desc: "Open Explorer's Notebook" },
      { key: 'Esc', desc: 'Close menu or step outside' }
    ]);

    ctx.fillStyle = '#6e471b';
    ctx.font = `italic 13px ${HAND_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(
      'Touchscreen: use the left thumbstick to move and right-side buttons to act.',
      bx + 435,
      by + 530
    );
  }
}
