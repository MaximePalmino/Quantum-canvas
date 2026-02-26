/**
 * ObservablesReader — throttled async wrapper around TDSEStep.readObservables().
 *
 * Reads every `intervalFrames` render frames, stores the latest result, and
 * calls an optional onChange callback. Non-blocking: if the previous read is
 * still pending it skips the current frame to avoid queuing.
 */

import type { TDSEStep, Observables } from "./TDSEStep";

export class ObservablesReader {
  private step: TDSEStep;
  private intervalFrames: number;

  private frameCount = 0;
  private pending    = false;

  private _latest: Observables = { dipoleZ: 0, norm: 1, energy: -0.5 };
  private onChange?: (obs: Observables) => void;

  constructor(step: TDSEStep, intervalFrames = 6) {
    this.step = step;
    this.intervalFrames = intervalFrames;
  }

  setCallback(cb: (obs: Observables) => void): void {
    this.onChange = cb;
  }

  /** Call once per render frame */
  tick(): void {
    this.frameCount++;
    if (this.pending) return;
    if (this.frameCount % this.intervalFrames !== 0) return;

    this.pending = true;
    this.step.readObservables().then((obs) => {
      this._latest = obs;
      this.onChange?.(obs);
      this.pending = false;
    }).catch(() => {
      this.pending = false;
    });
  }

  get latest(): Observables {
    return this._latest;
  }

  reset(): void {
    this._latest = { dipoleZ: 0, norm: 1, energy: -0.5 };
    this.frameCount = 0;
    this.pending = false;
  }
}
