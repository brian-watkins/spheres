import { Reconciler, useNext } from "./reconciler.js"
import { ReuseTracker } from "./reuseTracker.js"

export type FieldReconcilers<T> = {
  [K in keyof T]?: Reconciler<T[K]>
}

export function reconcileObject<T extends object>(
  fields: NoInfer<FieldReconcilers<T>> = {},
): Reconciler<T> {
  return (current, next) => {
    if (Object.is(current, next)) {
      return current
    }

    const nextKeys = Object.keys(next) as Array<keyof T>
    const tracker = new ReuseTracker(nextKeys.length === Object.keys(current).length)
    const reconciled: Partial<T> = {}

    for (const key of nextKeys) {
      const reconcile = fields[key] ?? useNext
      const value = reconcile(current[key], next[key])
      reconciled[key] = value
      tracker.record(value, current[key], next[key])
    }

    return tracker.select(current, next, reconciled as T)
  }
}
