import { createStringRenderer } from "@server/index.js"
import { createStore, write } from "@store/index.js"
import { view } from "./view"
import { counters, serializedTokens } from "./state"
import { SSRParts } from "../../../helpers/ssrApp"

const store = createStore()
store.dispatch(write(counters, "apples"))
store.dispatch(write(counters, "pears"))
store.dispatch(
  write(
    counters.at(($) => $[0].count),
    2,
  ),
)

const stringRenderer = createStringRenderer(view, {
  stateManifest: serializedTokens,
  activationScripts: ["/behaviors/server/fixtures/ssrApp/islandWithCells/activate.ts"],
})

export default function (): SSRParts {
  return {
    html: stringRenderer(store),
  }
}
