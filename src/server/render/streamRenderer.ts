import { meta, Store, useEffect } from "../../store/index.js"
import {
  SerializableState,
  serializedValue,
  serializedMessage,
  serializedMeta,
  SerializedState,
  StateManifest,
} from "../../store/serialize.js"
import { Container } from "../../store/state/container.js"
import {
  ContainerHooks,
  getTokenRegistry,
  ReactiveEffect,
  useContainerHooks,
  WriteHookActions,
} from "../../store/store.js"
import { GetState, getStateHandler, State, TokenRegistry } from "../../store/tokenRegistry.js"
import { HTMLView } from "../../view/index.js"
import { getActivationTemplate } from "./elementRenderers/activationElements.js"
import { serializeForScript } from "./htmlEscaping.js"
import { buildStringRenderer, createStringRenderer, HTMLStringRenderer } from "./stringRenderer.js"
import { getServerContext } from "./serverContext.js"
import { HTMLTemplate, stringForTemplate } from "./template.js"

export type HTMLStreamRenderer = (store: Store) => ReadableStream

export interface StreamOptions {
  stateManifest?: StateManifest
  activationScripts?: ReadonlyArray<string>
  zones?: ReadonlyArray<Zone>
}

export function createStreamRenderer(
  view: HTMLView,
  options: StreamOptions = {},
): HTMLStreamRenderer {
  const htmlRenderer = buildStringRenderer(view, { ...options, isStreaming: true })

  return (store) => {
    const initialHTML = htmlRenderer(store)
    const registry = getTokenRegistry(store)

    return new ReadableStream({
      start(controller) {
        controller.enqueue(initialHTML)

        if (options.stateManifest) {
          streamState(store, options.stateManifest, controller)
        }

        const zoneStreams = options.zones
          ? options.zones.map((zone) => zone.useStream(registry, controller))
          : []

        Promise.all([store.initialized, ...zoneStreams]).then(() => {
          controller.close()
        })
      },
    })
  }
}

function streamState(
  store: Store,
  manifest: StateManifest,
  controller: ReadableStreamDefaultController,
) {
  const stateStream = new SpheresStateStream(controller)
  for (const key in manifest) {
    streamUpdates(store, key, manifest[key], stateStream)
  }
}

export function zone(view: HTMLView, options: ZoneOptions): Zone {
  return new Zone(view, options)
}

export class Zone {
  private buildHTMLString: HTMLStringRenderer
  private activationTemplate: HTMLTemplate | undefined

  constructor(
    view: HTMLView,
    private options: ZoneOptions,
  ) {
    // leave out the state manifest and activation scripts so we only generate the html
    this.buildHTMLString = createStringRenderer(view)
  }

  useStream(registry: TokenRegistry, controller: ReadableStreamDefaultController): Promise<void> {
    const zoneStore: Store = this.options.store[getStateHandler](registry).getValue()
    const initialHtml = this.buildHTMLString(zoneStore)

    const mountScript = `<script>document.querySelector("${this.options.mountPoint}").setHTMLUnsafe('${initialHtml}');</script>`

    controller.enqueue(mountScript)

    this.activationTemplate ??= getActivationTemplate({
      ...this.options,
      serverContext: getServerContext(),
    })
    const activationString = stringForTemplate(getTokenRegistry(zoneStore), this.activationTemplate)
    controller.enqueue(activationString)

    const stateManifest = this.options.stateManifest
    if (stateManifest) {
      const stateStream = new SpheresStateStream(controller)
      for (const key in stateManifest) {
        streamUpdates(zoneStore, key, stateManifest![key], stateStream)
      }
    }

    return zoneStore.initialized
  }
}

export interface ZoneOptions {
  stateManifest?: StateManifest
  activationScripts?: ReadonlyArray<string>
  store: State<Store>
  mountPoint: string
}

function streamUpdates(
  store: Store,
  key: string,
  token: SerializableState,
  stream: SpheresStateStream,
) {
  const streamer = new StateStreamer(store, stream, key, token)
  useEffect(store, streamer)
  if (token instanceof Container) {
    useContainerHooks(store, token, streamer)
  }

  useEffect(store, new MetaStateStreamer(store, stream, key, token))
}

class SpheresStateStream {
  private chunkCount: number = 0

  constructor(private controller: ReadableStreamDefaultController) {}

  enqueueState(store: Store, state: SerializedState) {
    const chunkId = `${this.chunkCount++}`
    this.controller.enqueue(this.scriptTag(store.id, chunkId, state))
    this.controller.enqueue(this.markerTag(store.id, chunkId))
  }

  private scriptTag(storeId: string, chunkId: string, data: SerializedState): string {
    return `<script type="application/json" data-spheres-store="${storeId}" data-spheres-stream="${chunkId}">${serializeForScript(data)}</script>`
  }

  private markerTag(storeId: string, chunkId: string): string {
    return `<script>window._spheres_deserialize("${storeId}", "${chunkId}");</script>`
  }
}

class MetaStateStreamer implements ReactiveEffect {
  constructor(
    private store: Store,
    private stream: SpheresStateStream,
    private tokenKey: string,
    private token: SerializableState,
  ) {}

  init(get: GetState): void {
    get(meta(this.token))
  }

  run(get: GetState): void {
    const metaValue = get(meta(this.token))
    if (metaValue.type !== "ok") {
      this.stream.enqueueState(this.store, serializedMeta(this.tokenKey, metaValue))
    }
  }
}

class StateStreamer implements ReactiveEffect, ContainerHooks<any, any> {
  constructor(
    private store: Store,
    private stream: SpheresStateStream,
    private tokenKey: string,
    private token: SerializableState,
  ) {}

  init(get: GetState): void {
    get(this.token)
  }

  run(get: GetState): void {
    this.stream.enqueueState(this.store, serializedValue(this.tokenKey, get(this.token)))
  }

  onWrite(message: any, _: WriteHookActions<any, any, unknown>): void {
    this.stream.enqueueState(this.store, serializedMessage(this.tokenKey, message))
  }
}
