import { createStreamRenderer, zone } from "@server/index"
import { container, createStore } from "@store/index"
import { HTMLBuilder } from "@view/index"
import { StreamingSSRParts } from "../../../helpers/ssrApp"
import { message } from "./state"

const zoneStore = container({ initialValue: createStore({ id: "untrusted-zone-store" }) })

const streamRenderer = createStreamRenderer(page, {
  zones: [{ store: zoneStore }],
})

function page(root: HTMLBuilder) {
  root.html((el) => {
    el.children.body((el) => {
      el.children.div((el) => {
        el.config.dataAttribute("zone", "untrusted")
        el.children.subview(zone(zoneStore, zoneView))
      })
    })
  })
}

function zoneView(root: HTMLBuilder) {
  root.p((el) => {
    el.config.dataAttribute("message").title((get) => get(message))
    el.children.textNode((get) => get(message))
  })
}

export default function (): StreamingSSRParts {
  return {
    stream: streamRenderer(createStore()),
  }
}
