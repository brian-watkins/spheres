export function setEventAttribute(element: Element, eventType: string, elementId: string) {
  element.setAttribute(`data-spheres-${eventType}`, elementId)
}

export function getEventAttribute(element: Element, eventType: string): string | null {
  return element.getAttribute(`data-spheres-${eventType}`)
}

interface WrappedEvent extends Event {
  propagationStopped: boolean
  setCurrentTarget(target: EventTarget): void
}

export function wrapEvent(event: Event): WrappedEvent {
  let hasStoppedPropagation: boolean = false
  let currentTarget: EventTarget | null = null

  return new Proxy(event, {
    get(target, property) {
      switch (property) {
        case "setCurrentTarget":
          return (target: EventTarget) => {
            currentTarget = target
          }
        case "propagationStopped":
          return hasStoppedPropagation
        case "stopPropagation":
          return () => {
            hasStoppedPropagation = true
            target.stopPropagation()
          }
        case "currentTarget":
          return currentTarget
        case "stopImmediatePropagation":
          return () => {
            hasStoppedPropagation = true
            target.stopImmediatePropagation()
          }
        default:
          const value = Reflect.get(target, property)
          return typeof value === "function" ? value.bind(target) : value
      }
    },
  }) as WrappedEvent
}
