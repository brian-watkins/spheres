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

export interface StreamingAppWindow extends Window {
  _spheres_register_streaming_store: (
    storeId: string,
    deserializer: (data: SerializedState) => void,
  ) => void
  _spheres_deserialize: (storeId: string, chunkId: string) => void
}

declare let window: StreamingAppWindow

export function prepareForStreaming() {
  const spheres_deserializers = new Map<string, (data: SerializedState) => void>()
  const spheres_deserializer_queue = new Map<string, Array<string>>()

  window._spheres_register_streaming_store = (
    storeId: string,
    deserializer: (data: SerializedState) => void,
  ) => {
    spheres_deserializers.set(storeId, deserializer)
    const chunks = spheres_deserializer_queue.get(storeId) ?? []
    for (const chunk of chunks) {
      window._spheres_deserialize(storeId, chunk)
    }
  }

  window._spheres_deserialize = (storeId: string, chunkId: string) => {
    const dataTag = document.querySelector(
      `script[data-spheres-store="${storeId}"][data-spheres-stream="${chunkId}"]`,
    )
    if (dataTag === null) return

    const deserializer = spheres_deserializers.get(storeId)
    if (deserializer === undefined) {
      const queue = spheres_deserializer_queue.get(storeId) ?? []
      queue.push(chunkId)
      spheres_deserializer_queue.set(storeId, queue)
      return
    }

    deserializer(JSON.parse(dataTag.textContent))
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

      if (stateManifest !== undefined) {
        deserializeStreamedState(store, stateManifest, actions)
      }

      return waitForDocumentLoaded()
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
) {
  if (!window._spheres_register_streaming_store) return

  window._spheres_register_streaming_store(store.id, (state: SerializedState) => {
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
