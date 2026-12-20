import { createStreamRenderer } from "@server/index"
import { createStore } from "@store/index"
import { HTMLBuilder } from "@view/index"
import { StreamingSSRParts } from "../../../helpers/ssrApp"
import { count, serializedTokens } from "./state"
import view from "./view"

const streamRenderer = createStreamRenderer(page, {
  stateManifest: serializedTokens,
  activationScripts: ["/behaviors/server/fixtures/ssrApp/streamingWithoutHead/activate.ts"],
})

function page(root: HTMLBuilder) {
  root.html((el) => {
    el.children.body((el) => {
      el.children.subview(view)
    })
  })
}

export default function (): StreamingSSRParts {
  const store = createStore({
    init: (actions) =>
      new Promise((resolve) => {
        setTimeout(() => {
          actions.supply(count, 27)
          resolve()
        }, 100)
      }),
  })

  return {
    stream: streamRenderer(store),
  }
}
