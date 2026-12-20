import { Store } from "../../store/index.js"
import { runQuery, State } from "../../store/tokenRegistry.js"
import { HTMLView } from "../../view/index.js"
import { createStringRenderer, StringRenderer } from "./stringRenderer.js"
import { templateFromStateful } from "./template.js"

export function zone(store: State<Store>, view: HTMLView): HTMLView {
  // leave out the state manifest and activation scripts so we only generate the html
  const renderZone = createStringRenderer(view)

  return (root) => {
    const renderer = root as unknown as StringRenderer
    renderer.appendToTemplate(
      templateFromStateful((registry) => renderZone(runQuery(registry, (get) => get(store)))),
    )
  }
}
