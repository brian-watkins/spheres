import { container, StateManifest } from "@store/index"

export const count = container({ initialValue: 0 })

export const serializedTokens: StateManifest = { count }
