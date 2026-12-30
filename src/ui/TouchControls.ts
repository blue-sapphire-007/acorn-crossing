export interface TouchControlState {
  interior: 'none' | 'tent' | 'boot' | 'house';
  isMounted: boolean;
  isFlying: boolean;
  sparrowNear: boolean;
  primaryLabel: string;
  showMoveDelete: boolean;
}

export interface TouchActionCallbacks {
  onInteract: () => void;
  onMountOrFly: () => void;
  onDismount: () => void;
  onPickUp: () => void;
  onDestroy: () => void;
}

interface CircleBtn {
  x: number;
  y: number;
  r: number;
  label: string;
  sub?: string;
  fill: string;
  action: () => void;
}

/**
 * Multi-touch virtual joystick + storybook action buttons for phone & tablet play.
 * Activates automatically on touch input (or ?touch=1) and stays hidden on desktop.
 */
export class TouchControls {
  public enabled: boolean;
  public joyX: number = 0;
  public joyY: number = 0;

  private readonly restX = 116;
  private readonly restY = 616;
  private readonly maxRadius = 54;

  private joyPointerId: number | null = null;
  private joyOriginX: number = 116;
  private joyOriginY: number = 616;
  private knobX: number = 116;
  private knobY: number = 616;

  private lastButtons: CircleBtn[] = [];

  constructor(canvas: HTMLCanvasElement, onTouchDetected?: () => void) {
    const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    const hasTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    const forced = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('touch') === '1';
    this.enabled = Boolean(coarse || hasTouch || forced);

    const toLogical = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
      return {
        x: ((clientX - rect.left) / rect.width) * 1280,
        y: ((clientY - rect.top) / rect.height) * 720
      };
    };

    const updateStick = (lx: number, ly: number) => {
      const dx = lx - this.joyOriginX;
      const dy = ly - this.joyOriginY;
      const dist = Math.hypot(dx, dy);
      if (dist <= 4) {
        this.joyX = 0;
        this.joyY = 0;
        this.knobX = this.joyOriginX;
        this.knobY = this.joyOriginY;
        return;
      }
      const clamped = Math.min(this.maxRadius, dist);
      const nx = dx / dist;
      const ny = dy / dist;
      this.knobX = this.joyOriginX + nx * clamped;
      this.knobY = this.joyOriginY + ny * clamped;
      const mag = clamped / this.maxRadius;
      this.joyX = nx * mag;
      this.joyY = ny * mag;
    };

    canvas.addEventListener(
      'pointerdown',
      (e: PointerEvent) => {
        if (e.pointerType === 'touch' && !this.enabled) {
          this.enabled = true;
          onTouchDetected?.();
        }
        if (!this.enabled) return;

        const { x, y } = toLogical(e.clientX, e.clientY);

        // Left-thumb joystick zone
        if (this.joyPointerId === null && x <= 320 && y >= 450) {
          this.joyPointerId = e.pointerId;
          this.joyOriginX = Math.max(76, Math.min(220, x));
          this.joyOriginY = Math.max(510, Math.min(646, y));
          updateStick(x, y);
          e.stopImmediatePropagation();
          return;
        }

        // Right-thumb action buttons
        for (const btn of this.lastButtons) {
          if (Math.hypot(x - btn.x, y - btn.y) <= btn.r + 8) {
            btn.action();
            e.stopImmediatePropagation();
            return;
          }
        }
      },
      { capture: true }
    );

    window.addEventListener('pointermove', (e: PointerEvent) => {
      if (!this.enabled || e.pointerId !== this.joyPointerId) return;
      const { x, y } = toLogical(e.clientX, e.clientY);
      updateStick(x, y);
    });

    const releaseStick = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.joyOriginX = this.restX;
      this.joyOriginY = this.restY;
      this.knobX = this.restX;
      this.knobY = this.restY;
      this.joyX = 0;
      this.joyY = 0;
    };
    window.addEventListener('pointerup', releaseStick);
    window.addEventListener('pointercancel', releaseStick);
  }

  public clearButtons(): void {
    this.lastButtons = [];
    if (this.joyPointerId === null) {
      this.joyX = 0;
      this.joyY = 0;
    }
  }

  public render(ctx: CanvasRenderingContext2D, state: TouchControlState, cb: TouchActionCallbacks): void {
    if (!this.enabled) {
      this.lastButtons = [];
      return;
    }

    // 1. Virtual Joystick (bottom-left)
    const ox = this.joyPointerId !== null ? this.joyOriginX : this.restX;
    const oy = this.joyPointerId !== null ? this.joyOriginY : this.restY;
    const kx = this.joyPointerId !== null ? this.knobX : this.restX;
    const ky = this.joyPointerId !== null ? this.knobY : this.restY;

    ctx.save();
    ctx.fillStyle = 'rgba(242, 227, 198, 0.34)';
    ctx.strokeStyle = 'rgba(43, 27, 14, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(ox, oy, this.maxRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner directional crosshairs
    ctx.strokeStyle = 'rgba(43, 27, 14, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(ox - 16, oy);
    ctx.lineTo(ox + 16, oy);
    ctx.moveTo(ox, oy - 16);
    ctx.lineTo(ox, oy + 16);
    ctx.stroke();

    // Wooden thumb knob
    ctx.fillStyle = 'rgba(185, 130, 73, 0.9)';
    ctx.strokeStyle = '#2b1b0e';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(kx, ky, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 2. Right-thumb Action Buttons (bottom-right, clear of hotbar)
    const buttons: CircleBtn[] = [
      {
        x: 1202,
        y: 636,
        r: 40,
        label: state.primaryLabel,
        fill: '#f5e6c8',
        action: cb.onInteract
      }
    ];

    if (state.interior === 'none') {
      const flyLabel = state.isFlying ? 'LAND' : state.isMounted ? 'FLY' : state.sparrowNear ? 'MOUNT' : 'CALL';
      buttons.push({
        x: 1108,
        y: 650,
        r: 31,
        label: flyLabel,
        fill: '#e6d2ad',
        action: cb.onMountOrFly
      });
      if (state.isMounted && !state.isFlying) {
        buttons.push({
          x: 1208,
          y: 544,
          r: 25,
          label: 'OFF',
          fill: '#dcc397',
          action: cb.onDismount
        });
      }
    }

    if (state.showMoveDelete) {
      buttons.push(
        {
          x: 1108,
          y: 568,
          r: 23,
          label: 'MOVE',
          fill: '#e8d7b7',
          action: cb.onPickUp
        },
        {
          x: 1108,
          y: 508,
          r: 23,
          label: 'DEL',
          fill: '#d99a8b',
          action: cb.onDestroy
        }
      );
    }

    this.lastButtons = buttons;

    ctx.save();
    for (const b of buttons) {
      ctx.fillStyle = b.fill;
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#2b1b0e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.fillStyle = '#2b1a0e';
      ctx.font = `700 ${b.r >= 38 ? 13 : 11.5}px "Cormorant Garamond", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x, b.y + 1);
    }
    ctx.restore();
  }
}
