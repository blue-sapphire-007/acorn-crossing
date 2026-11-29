/**
 * Morning-night & calendar system per "Stuff to change":
 * - Daytime: 4 minutes (240s)
 * - Nighttime: 2 minutes (120s)
 * - Full day: 6 minutes (360s)
 * - One month: 15 days
 */

export const DAY_DURATION = 240;
export const NIGHT_DURATION = 120;
export const FULL_DAY_DURATION = DAY_DURATION + NIGHT_DURATION;
export const DAYS_PER_MONTH = 15;

export type DayPhase = 'Morning' | 'Afternoon' | 'Evening' | 'Night';
export type Season = 'Fall' | 'Winter' | 'Spring' | 'Summer';

const SEASONS: readonly Season[] = ['Fall', 'Winter', 'Spring', 'Summer'];

export class TimeSystem {
  public day: number = 1;
  public month: number = 1; // 1 = Fall (Chapter 1), 2 = Winter (Chapter 2), 3+ = Spring/Summer (Chapter 3)
  /** Elapsed seconds within the current 360s day (0 = sunrise). */
  public timeOfDay: number = 18;

  public update(dt: number): boolean {
    this.timeOfDay += dt;
    if (this.timeOfDay >= FULL_DAY_DURATION) {
      this.timeOfDay -= FULL_DAY_DURATION;
      this.advanceDay();
      return true;
    }
    return false;
  }

  public sleepToNextMorning(): void {
    this.timeOfDay = 12;
    this.advanceDay();
  }

  private advanceDay(): void {
    this.day++;
    if (this.day > DAYS_PER_MONTH) {
      this.day = 1;
      this.month++;
    }
  }

  /** Monotonic 1-indexed day counter across all months/seasons (Fall Day 1 = 1, Winter Day 1 = 16, etc.). */
  public getTotalDay(): number {
    return (this.month - 1) * DAYS_PER_MONTH + this.day;
  }

  public getSeason(): Season {
    return SEASONS[(this.month - 1) % SEASONS.length];
  }

  public isWinter(): boolean {
    return this.getSeason() === 'Winter';
  }

  public getChapter(): number {
    if (this.month === 1) return 1;
    if (this.month === 2) return 2;
    return 3;
  }

  public getChapterRoman(): string {
    const ch = this.getChapter();
    return ch === 1 ? 'I' : ch === 2 ? 'II' : 'III';
  }

  public isNight(): boolean {
    return this.timeOfDay >= DAY_DURATION;
  }

  public getPhase(): DayPhase {
    if (this.timeOfDay < 85) return 'Morning';
    if (this.timeOfDay < 185) return 'Afternoon';
    if (this.timeOfDay < DAY_DURATION) return 'Evening';
    return 'Night';
  }

  /** Normalized 0..1 progress across the full 6-minute cycle. */
  public getCycleProgress(): number {
    return this.timeOfDay / FULL_DAY_DURATION;
  }

  /**
   * Returns an ambient overlay color + alpha for the current time of day & season.
   * Fall daytime is bright; evening warms to amber; Winter casts a crisp frosty light.
   */
  public getAmbientOverlay(): { r: number; g: number; b: number; alpha: number } {
    const t = this.timeOfDay;
    const winter = this.isWinter();

    if (t < 25) {
      const k = 1 - t / 25;
      return winter
        ? { r: 195, g: 218, b: 242, alpha: 0.14 + 0.08 * k }
        : { r: 245, g: 205, b: 145, alpha: 0.14 * k };
    }
    if (t < 195) {
      return winter ? { r: 198, g: 222, b: 246, alpha: 0.14 } : { r: 0, g: 0, b: 0, alpha: 0 };
    }
    if (t < DAY_DURATION) {
      // Sunset transition (195s -> 240s)
      const k = (t - 195) / (DAY_DURATION - 195);
      return winter
        ? { r: 118, g: 138, b: 185, alpha: 0.14 + 0.16 * k }
        : { r: 175, g: 82, b: 36, alpha: 0.24 * k };
    }
    if (t < DAY_DURATION + 20) {
      // Dusk into night (240s -> 260s)
      const k = (t - DAY_DURATION) / 20;
      if (winter) {
        return {
          r: Math.round(118 * (1 - k) + 16 * k),
          g: Math.round(138 * (1 - k) + 26 * k),
          b: Math.round(185 * (1 - k) + 68 * k),
          alpha: 0.30 * (1 - k) + 0.58 * k
        };
      }
      return {
        r: Math.round(175 * (1 - k) + 18 * k),
        g: Math.round(82 * (1 - k) + 24 * k),
        b: Math.round(36 * (1 - k) + 58 * k),
        alpha: 0.24 * (1 - k) + 0.56 * k
      };
    }
    if (t > FULL_DAY_DURATION - 18) {
      // Pre-dawn lightening (342s -> 360s)
      const k = (FULL_DAY_DURATION - t) / 18;
      return winter
        ? { r: 24, g: 38, b: 78, alpha: 0.58 * k + 0.22 * (1 - k) }
        : { r: 22, g: 28, b: 64, alpha: 0.56 * k + 0.14 * (1 - k) };
    }
    return winter ? { r: 16, g: 26, b: 68, alpha: 0.58 } : { r: 18, g: 24, b: 58, alpha: 0.56 };
  }
}
