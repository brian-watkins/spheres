import { createStreamRenderer } from "spheres/server"
import { createStore, pending, meta, error } from "spheres/store"
import { count } from "./counter"
import { page, stores } from "./page"
import { StreamingSSRParts } from "../../../helpers/ssrApp"

export default function (): StreamingSSRParts {
  const rootStream = createStreamRenderer(page, {
    zones: [
      {
        stateManifest: { count },
        store: stores.one,
        activationScripts: ["/behaviors/server/fixtures/ssrApp/streamingZones/activateOne.ts"],
      },
      {
        stateManifest: { count },
        store: stores.two,
        activationScripts: ["/behaviors/server/fixtures/ssrApp/streamingZones/activateTwo.ts"],
      },
      {
        stateManifest: { count },
        store: stores.three,
        activationScripts: ["/behaviors/server/fixtures/ssrApp/streamingZones/activateThree.ts"],
      },
    ],
  })

  const rootStore = createStore({
    async init(actions) {
      actions.supply(
        stores.one,
        createStore({
          id: "store-one",
          async init(actions) {
            actions.supply(meta(count), pending(0))

            return new Promise((resolve) => {
              setTimeout(() => {
                actions.supply(count, 17)
                resolve()
              }, 200)
            })
          },
        }),
      )

      actions.supply(
        stores.two,
        createStore({
          id: "store-two",
          async init(actions) {
            actions.supply(meta(count), pending(0))

            return new Promise((resolve) => {
              setTimeout(() => {
                actions.supply(count, 21)
                resolve()
              }, 150)
            })
          },
        }),
      )

      actions.supply(
        stores.three,
        createStore({
          id: "store-three",
          async init(actions) {
            actions.supply(meta(count), pending(0))

            return new Promise((resolve) => {
              setTimeout(() => {
                actions.supply(meta(count), error("failed", 0))
                resolve()
              }, 180)
            })
          },
        }),
      )
    },
  })

  return {
    stream: rootStream(rootStore),
  }
}
