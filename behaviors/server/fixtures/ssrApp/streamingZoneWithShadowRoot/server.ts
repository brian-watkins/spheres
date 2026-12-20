import { createStreamRenderer } from "@server/index.js"
import { createStore } from "@store/index.js"
import { page, zoneStore } from "./page"
import { clicks } from "./view"
import { StreamingSSRParts } from "../../../helpers/ssrApp"

export default function (): StreamingSSRParts {
  const rootStream = createStreamRenderer(page, {
    zones: [
      {
        stateManifest: { clicks },
        store: zoneStore,
        activationScripts: [
          "/behaviors/server/fixtures/ssrApp/streamingZoneWithShadowRoot/activate.ts",
        ],
      },
    ],
  })

  const rootStore = createStore({
    async init(actions) {
      actions.supply(zoneStore, createStore({ id: "shadow-zone-store" }))
    },
  })

  return {
    stream: rootStream(rootStore),
  }
}
