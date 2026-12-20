import { container, Store, write } from "../../store/index.js"
import { getTokenRegistry } from "../../store/store.js"
import { runQuery, Stateful, TokenRegistry } from "../../store/tokenRegistry.js"

type StatefulString = (registry: TokenRegistry) => string

export interface HTMLTemplate {
  strings: Array<string>
  statefuls: Array<StatefulString>
}

export function emptyTemplate(): HTMLTemplate {
  return {
    strings: [""],
    statefuls: [],
  }
}

export function templateFromString(value: string): HTMLTemplate {
  return {
    strings: [value],
    statefuls: [],
  }
}

export function toStatefulString(
  stateful: Stateful<string>,
  defaultValue: string = "",
): StatefulString {
  return (registry) => runQuery(registry, stateful) || defaultValue
}

export function templateFromStateful(stateful: StatefulString): HTMLTemplate {
  return {
    strings: ["", ""],
    statefuls: [stateful],
  }
}

export function addTemplate(current: HTMLTemplate, next: HTMLTemplate): HTMLTemplate {
  const added: HTMLTemplate = {
    strings: [...current.strings],
    statefuls: [...current.statefuls],
  }

  let currentString = added.strings[added.strings.length - 1]
  currentString = currentString + (next.strings[0] ?? "")
  if (next.strings.length > 1) {
    added.strings[added.strings.length - 1] = currentString
    added.strings = added.strings.concat(next.strings.slice(1))
  } else {
    added.strings[added.strings.length - 1] = currentString
  }

  added.statefuls = added.statefuls.concat(next.statefuls ?? [])

  return added
}

export const storeIdToken = container({ name: "store-id", initialValue: "" })

export function renderWithStore(store: Store, template: HTMLTemplate): string {
  // templates may refer to the id of the store they are rendered with
  store.dispatch(write(storeIdToken, store.id))
  return renderWithRegistry(getTokenRegistry(store), template)
}

export function renderWithRegistry(registry: TokenRegistry, template: HTMLTemplate): string {
  let html = ""
  for (let x = 0; x < template.strings.length; x++) {
    html += template.strings[x]
    if (x < template.statefuls.length) {
      html += template.statefuls[x](registry)
    }
  }
  return html
}
