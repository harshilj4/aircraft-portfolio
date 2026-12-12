/** Camera-only displacement. Collision bounds and saved poses stay on the floor. */
export class WalkingMotion {
  private phase = 0;
  private weight = 0;
  rise = 0;
  sway = 0;

  update(distance: number, dt: number, disabled: boolean) {
    if (disabled) {
      this.phase = this.weight = this.rise = this.sway = 0;
      return;
    }
    const speed = distance / Math.max(dt, .001);
    const target = Math.min(1, speed / 1.8);
    this.weight += (target - this.weight) * (1 - Math.exp(-13 * dt));
    // A pair of steps per cycle. Cap the cadence on guided walks.
    this.phase += Math.min(distance * 2.36, dt * 7.1);
    this.rise = .016 * this.weight * Math.sin(2 * this.phase);
    this.sway = .010 * this.weight * Math.sin(this.phase);
  }
}
