import { activateZone } from "@view/index"
import { serializedTokens } from "./state"
import view from "./view"

activateZone({
  stateManifest: serializedTokens,
  setupView(activate) {
    activate(document.body, view)
  },
})
