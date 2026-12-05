import { activateZone } from "@view/index.js"
import { counterList } from "./view"
import { serializedTokens } from "./state"

activateZone({
  stateManifest: serializedTokens,
  setupView: (activate) => {
    activate(document.querySelector("OL")!, counterList)
  },
})
