import {
  DOMEvent,
  DOMEventType,
  RenderResult,
  spheresTemplateData,
  StoreEventHandler,
  EventZone,
} from "./index.js"
import { dispatchMessage } from "../../store/message.js"
import { TokenRegistry } from "../../store/tokenRegistry.js"
import { getEventAttribute, wrapEvent } from "./eventHelpers.js"

export class DOMRoot implements EventZone, RenderResult {
  private activeDocumentEvents = new Set<string>()
  private eventController = new AbortController()
  private events: Map<string, DOMEvent> = new Map()

  constructor(
    readonly registry: TokenRegistry,
    readonly root: Element,
  ) {}

  addEvent(
    location: DOMEventType,
    elementId: string,
    eventType: string,
    handler: StoreEventHandler<any>,
  ) {
    this.setupEventHandler(eventType)
    this.events.set(`${eventType}-${elementId}`, { type: location, handler })
  }

  private setupEventHandler(eventType: string) {
    if (this.activeDocumentEvents.has(eventType)) return

    this.root.addEventListener(eventType, this.createEventListener(eventType), {
      signal: this.eventController.signal,
    })

    this.activeDocumentEvents.add(eventType)
  }

  private createEventListener(eventType: string) {
    return (evt: Event) => this.handleEvent(eventType, evt)
  }

  private handleEvent(eventType: string, evt: Event) {
    const wrappedEvent = wrapEvent(evt)
    const eventTargets = evt.composedPath()
    for (let i = 0; i < eventTargets.length; i++) {
      const target = eventTargets[i]
      if (target === this.root || wrappedEvent.propagationStopped) break

      const domEvent = this.findEvent(target, eventType)
      if (domEvent === undefined) continue

      wrappedEvent.setCurrentTarget(target)
      dispatchMessage(this.registryFor(domEvent, eventTargets, i), domEvent.handler(wrappedEvent))
    }
  }

  private findEvent(target: EventTarget, eventType: string): DOMEvent | undefined {
    if ((target as Node).nodeType !== Node.ELEMENT_NODE) return undefined

    const elementId = getEventAttribute(target as Element, eventType)
    if (elementId === null) return undefined

    return this.events.get(`${eventType}-${elementId}`)
  }

  private registryFor(
    domEvent: DOMEvent,
    eventTargets: Array<EventTarget>,
    index: number,
  ): TokenRegistry {
    return domEvent.type === DOMEventType.Template
      ? findTemplateRegistry(eventTargets, index)
      : this.registry
  }

  clear() {
    this.root.replaceChildren()
  }

  clean() {
    for (let i = 0; i < this.root.childNodes.length; i++) {
      const node = this.root.childNodes[i]
      if (node.nodeType === 3 && node.nodeValue?.trim() === "") {
        this.root.removeChild(node)
      } else {
        break
      }
    }
  }

  unmount() {
    this.eventController.abort()
    this.clear()
  }
}

function findTemplateRegistry(eventTargets: Array<EventTarget>, start: number): TokenRegistry {
  for (let j = start; j < eventTargets.length; j++) {
    // @ts-ignore
    const data = eventTargets[j][spheresTemplateData]
    if (data !== undefined) return data
  }

  // a template event is always registered inside a template, so this should not happen
  throw new Error("No template registry found for template event")
}
