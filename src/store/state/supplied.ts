import {
  createStateHandler,
  getStateHandler,
  PublishableState,
  State,
  StatePublisher,
  TokenOrigin,
  TokenRegistry,
  tokenOrigin,
} from "../tokenRegistry.js"
import { Publisher } from "./handler/publisher.js"
import { Reconciler } from "./reconciler/reconciler.js"
import { getTokenOrigin } from "./tokenOrigin.js"
import { StateReference, stateReference } from "./stateReference.js"

export interface SuppliedStateInitializer<T> {
  name?: string
  initialValue: T
  reconciler?: Reconciler<T>
}

export function supplied<T, E = any>(
  initializer: SuppliedStateInitializer<T>,
): SuppliedState<T, E> {
  return new SuppliedState(initializer.name, initializer.initialValue, initializer.reconciler)
}

declare const errorType: unique symbol

export class SuppliedState<T, E = any> implements PublishableState<T> {
  declare readonly [errorType]?: E;
  [tokenOrigin]: TokenOrigin | undefined = getTokenOrigin()

  constructor(
    readonly name: string | undefined,
    private initialValue: T,
    private reconciler: Reconciler<T> | undefined,
  ) {}

  [createStateHandler](): StatePublisher<T> {
    return new Publisher(this.initialValue, this.reconciler)
  }

  [getStateHandler](registry: TokenRegistry): StatePublisher<T> {
    return registry.getState(this)
  }

  at<S extends State<any>>(locator: (value: T) => S): StateReference<S> {
    return stateReference(this, locator)
  }

  toString() {
    return this.name ?? "SuppliedState"
  }
}
