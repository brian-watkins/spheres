export class ReuseTracker {
  private unchanged: boolean
  private nothingReused = true

  constructor(sameSize: boolean) {
    this.unchanged = sameSize
  }

  record(value: unknown, currentValue: unknown, nextValue: unknown) {
    this.unchanged &&= Object.is(value, currentValue)
    this.nothingReused &&= Object.is(value, nextValue)
  }

  select<T>(current: T, next: T, reconciled: T): T {
    if (this.unchanged) return current
    if (this.nothingReused) return next
    return reconciled
  }
}
