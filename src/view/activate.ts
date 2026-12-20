import { PublishableState, Store, WritableState, write, meta } from "../store/index.js"
import {
  SerializedState,
  handleSerializedState,
  isSerializedCell,
  serializedStateKey,
  serializedCellValue,
  StateManifest,
} from "../store/serialize.js"
import { Cell } from "../store/state/cell.js"
import { createStore, getTokenRegistry, StoreInitializerActions } from "../store/store.js"
import { HTMLBuilder, HTMLView } from "./htmlElements.js"
import { HTMLElementSupport } from "./htmlElementSupport.js"
import { ActivateDomRenderer } from "./render/activateDomRenderer.js"
import { DOMRoot } from "./render/domRoot.js"
import { EffectLocation } from "./render/effectLocation.js"
import { RenderResult } from "./render/index.js"

export function activateView(store: Store, element: Element, view: HTMLView): RenderResult {
  const registry = getTokenRegistry(store)
  const root = new DOMRoot(registry, element)
  root.clean()
  const renderer = new ActivateDomRenderer(
    new HTMLElementSupport(),
    root,
    registry,
    element.firstChild!,
    new EffectLocation((root) => root).firstChild(),
  )
  view(renderer as unknown as HTMLBuilder)

  return root
}

export interface ActivationOptions {
  storeId?: string
  stateManifest?: StateManifest
  configureStore?: (store: Store) => void
  setupView: (activate: (element: Element, view: HTMLView) => void) => void
}

export interface ActivatedZone {
  store: Store
}

// Streamed state arrives as a script tag with the data, followed by a marker. The browser may add the
// script tag to the page before all of its content has arrived, but once the marker has been added,
// the data must be complete.
function onStreamedState(storeId: string, handler: (data: SerializedState) => void): () => void {
  const markerSelector = `template[data-spheres-chunk="${storeId}"]`

  const handleMarker = (marker: Element) => {
    handler(JSON.parse(marker.previousElementSibling!.textContent))
  }

  const handleRecords = (records: Array<MutationRecord>) => {
    for (const node of records.flatMap((record) => Array.from(record.addedNodes))) {
      if (node instanceof Element && node.matches(markerSelector)) handleMarker(node)
    }
  }

  // handle any data that arrived before activation
  document.querySelectorAll(markerSelector).forEach(handleMarker)

  const observer = new MutationObserver(handleRecords)
  observer.observe(document.body, { childList: true })

  return () => {
    handleRecords(observer.takeRecords())
    observer.disconnect()
  }
}

export function activateZone(options: ActivationOptions): Promise<ActivatedZone> {
  const store = createStore({
    id: options.storeId,
    async init(actions, store) {
      options.configureStore?.(store)

      const stateManifest = options.stateManifest
      if (stateManifest !== undefined) {
        deserializeInitialState(store, stateManifest, actions)
      }

      options.setupView((el, view) => {
        activateView(store, el, view)
      })

      const stopStreaming =
        stateManifest !== undefined
          ? deserializeStreamedState(store, stateManifest, actions)
          : undefined

      await waitForDocumentLoaded()

      stopStreaming?.()
    },
  })

  return store.initialized.then(() => ({ store }))
}

function deserializeInitialState(
  store: Store,
  stateManifest: StateManifest,
  actions: StoreInitializerActions,
) {
  const tag = document.querySelector(
    `script[data-spheres-store="${store.id}"][data-spheres-stream="init"]`,
  )
  if (tag === null) return

  const data: Array<SerializedState> = JSON.parse(tag.textContent)
  for (const value of data) {
    deserializeState(store, stateManifest, actions, value)
  }
}

function deserializeStreamedState(
  store: Store,
  stateManifest: StateManifest,
  actions: StoreInitializerActions,
): () => void {
  return onStreamedState(store.id, (state) => {
    deserializeState(store, stateManifest, actions, state)
  })
}

function waitForDocumentLoaded(): Promise<void> {
  if (document.readyState !== "loading") {
    return Promise.resolve()
  }

  return new Promise((resolve) => {
    window.addEventListener("DOMContentLoaded", () => {
      resolve()
    })
  })
}

function deserializeState(
  store: Store,
  stateManifest: StateManifest,
  actions: StoreInitializerActions,
  state: SerializedState,
) {
  const token = stateManifest[serializedStateKey(state)]
  if (token === undefined) return

  handleSerializedState(state, {
    value: (value) => {
      actions.supply(token as PublishableState<any>, activateValue(value))
    },
    meta: (metaState) => {
      if (metaState.type !== "ok") {
        actions.supply(meta(token), metaState)
      }
    },
    message: (message) => {
      store.dispatch(write(token as WritableState<any>, message))
    },
  })
}

function activateValue(value: any): any {
  if (Array.isArray(value)) {
    return value.map(activateValue)
  }

  if (value !== null && typeof value === "object") {
    if (isSerializedCell(value)) {
      return new Cell(activateValue(serializedCellValue(value)))
    }

    const revived: Record<string, any> = {}
    for (const key in value) {
      revived[key] = activateValue(value[key])
    }
    return revived
  }

  return value
}
