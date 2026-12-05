import { use, write } from "@store/index.js"
import { HTMLBuilder, HTMLView, UseItem } from "@view/index.js"
import { Counter, counters } from "./state"

export function view(root: HTMLBuilder) {
  root.main((el) => {
    el.children.ol((el) => {
      el.children.subview(counterList)
    })
  })
}

export function counterList(root: HTMLBuilder) {
  root.subviews((get) => get(counters), counterView)
}

function counterView(useItem: UseItem<Counter>): HTMLView {
  return (root) => {
    root.li((el) => {
      el.children
        .p((el) => {
          el.config.dataAttribute(
            "counter",
            useItem((item) => item.data.label),
          )
          el.children.textNode(
            useItem((item, get) => `${item.data.label}: ${get(item.data.count)}`),
          )
        })
        .button((el) => {
          el.config
            .dataAttribute(
              "increment",
              useItem((item) => item.data.label),
            )
            .on("click", () =>
              use(useItem((item, get) => write(item.data.count, get(item.data.count) + 1))),
            )
          el.children.textNode("Increment")
        })
    })
  }
}
