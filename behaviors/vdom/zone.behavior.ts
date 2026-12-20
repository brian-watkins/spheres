import { behavior, effect, example, fact } from "best-behavior"
import { expect, objectWithProperty, stringContaining, throws } from "great-expectations"
import { renderContext } from "./helpers/renderContext.js"
import { zone } from "@server/index"
import { container, Container, createStore, Store } from "@store/index.js"
import { HTMLBuilder } from "@view/index.js"

interface ZoneContext {
  zoneStore: Container<Store>
}

export default behavior("zone on the client", [
  example(renderContext<ZoneContext>())
    .description("a view with a zone is used on the client")
    .script({
      suppose: [
        fact("there is a store for the zone", (context) => {
          context.setState({
            zoneStore: container({ initialValue: createStore() }),
          })
        }),
      ],
      observe: [
        effect("mounting the view throws an error", (context) => {
          expect(
            () => context.mountView(pageWithZone(context.state.zoneStore)),
            throws(objectWithProperty("message", stringContaining("rendered on the server"))),
          )
        }),
        effect("activating the view throws an error", (context) => {
          expect(
            () => context.ssrAndActivate(pageWithZone(context.state.zoneStore)),
            throws(objectWithProperty("message", stringContaining("rendered on the server"))),
          )
        }),
      ],
    }),
])

function pageWithZone(zoneStore: Container<Store>) {
  return (root: HTMLBuilder) => {
    root.div((el) => {
      el.children.subview(zone(zoneStore, zoneView))
    })
  }
}

function zoneView(root: HTMLBuilder) {
  root.p((el) => el.children.textNode("In the zone!"))
}
