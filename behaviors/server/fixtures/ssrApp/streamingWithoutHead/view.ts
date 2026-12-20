import { HTMLBuilder } from "@view/index"
import { count } from "./state"

export default function view(root: HTMLBuilder) {
  root.h1((el) => {
    el.config.dataAttribute("count")
    el.children.textNode((get) => `The count is ${get(count)}`)
  })
}
