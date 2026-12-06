import { StoreEventHandler } from "./index.js"
import { Stateful } from "../../store/index.js"
import { ElementConfigSupport } from "../elementSupport.js"
import { ElementIdentifier } from "../element.js"
import { ElementDefinition } from "./viewRenderer.js"
import { extendWithDefaultMethod } from "./missingMethods.js"

interface ViewConfig {
  elementIdentifier(id: ElementIdentifier): this
  attribute(name: string, value: string | Stateful<string>): this
  property<T extends string | boolean>(name: string, value: T | Stateful<T>): this
  on<E extends keyof HTMLElementEventMap | string>(event: E, handler: StoreEventHandler<any>): this
}

abstract class BaseViewConfig implements ViewConfig {
  shadowRootBuilder: ElementDefinition | undefined = undefined

  constructor(protected configSupport: ElementConfigSupport) {}

  shadowRoot(builder: ElementDefinition): this {
    this.shadowRootBuilder = builder
    return this
  }

  abstract elementIdentifier(id: ElementIdentifier): this
  abstract attribute(name: string, value: string | Stateful<string>): this
  abstract property<T extends string | boolean>(name: string, value: T | Stateful<T>): this
  abstract on<E extends keyof HTMLElementEventMap | string>(
    event: E,
    handler: StoreEventHandler<any>,
  ): this
}

export const AbstractViewConfig = extendWithDefaultMethod(
  BaseViewConfig,
  (target, prop, receiver) =>
    function (...args: Array<any>) {
      target.configSupport.configure(target, prop, args)
      return receiver
    },
)
