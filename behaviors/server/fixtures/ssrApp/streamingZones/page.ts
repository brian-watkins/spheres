import { zone } from "spheres/server"
import { createStore, supplied } from "spheres/store"
import { HTMLBuilder } from "spheres/view"
import { counter } from "./counter"

export const stores = {
  one: supplied({ initialValue: createStore() }),
  two: supplied({ initialValue: createStore() }),
  three: supplied({ initialValue: createStore() }),
}

export function page(root: HTMLBuilder) {
  root.html((el) => {
    el.children
      .head((el) => {
        el.children.link((el) => {
          el.config.rel("icon").href("data:,")
        })
      })
      .body((el) => {
        el.children.subview(main)
      })
  })
}

function main(root: HTMLBuilder) {
  root.main((el) => {
    el.children
      .div((el) => {
        el.config.dataAttribute("zone", "one")
        el.children.subview(zone(stores.one, counter))
      })
      .hr()
      .div((el) => {
        el.config.dataAttribute("zone", "two")
        el.children.subview(zone(stores.two, counter))
      })
      .hr()
      .div((el) => {
        el.config.dataAttribute("zone", "three")
        el.children.subview(zone(stores.three, counter))
      })
  })
}
