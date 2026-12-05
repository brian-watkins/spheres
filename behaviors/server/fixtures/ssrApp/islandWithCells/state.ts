import { Cell, container } from "@store/index.js"

export interface Counter {
  label: string
  count: Cell<number>
}

export const counters = container<Array<Counter>, string>({
  initialValue() {
    return []
  },
  update(label, current) {
    return { value: [...current, { label, count: this.cell(0) }] }
  },
})

export const serializedTokens = {
  counters,
}
