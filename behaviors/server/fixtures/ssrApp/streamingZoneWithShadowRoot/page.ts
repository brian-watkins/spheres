import { zone } from "@server/index.js"
import { createStore, supplied } from "@store/index.js"
import { HTMLBuilder } from "@view/index.js"
import { zoneView } from "./view"

export const zoneStore = supplied({ initialValue: createStore() })

export function page(root: HTMLBuilder) {
  root.html((el) => {
    el.children
      .head((el) => {
        el.children.link((el) => {
          el.config.rel("icon").href("data:,")
        })
      })
      .body((el) => {
        el.children.main((el) => {
          el.children.div((el) => {
            el.config.dataAttribute("zone", "shadow")
            el.children.subview(zone(zoneStore, zoneView))
          })
        })
      })
  })
}
