import { getTokenOrigin } from "./tokenOrigin.js"
import {
  createStateHandler,
  getStateHandler,
  isStateful,
  runQuery,
  State,
  Stateful,
  StateBatch,
  StatePublisher,
  StateWriter,
  TokenOrigin,
  TokenRegistry,
  tokenOrigin,
  WritableState,
} from "../tokenRegistry.js"
import { getInitialValue, ResettableState } from "../message.js"
import { MessageWriter, UpdateResult } from "./handler/messageWriter.js"
import { Writer } from "./handler/writer.js"
import { value, Value } from "./value.js"
import { StateReference, stateReference } from "./stateReference.js"
import { Reconciler } from "./reconciler/reconciler.js"

export interface ContainerInitializer<T, M> {
  initialValue: T | Stateful<T>
  update?: (message: M, current: T) => UpdateResult<T>
  reconciler?: Reconciler<T>
  name?: string
}

export type ValueGenerator = <S>(value: S) => Value<S>

export function container<T, M = T, E = any>(
  initializer: ContainerInitializer<T, M> | ((value: ValueGenerator) => ContainerInitializer<T, M>),
): Container<T, M, E> {
  const config = typeof initializer === "function" ? initializer(value) : initializer

  return new Container<T, M, E>(config.name, config.initialValue, config.update, config.reconciler)
}

export const clone = Symbol("clone-container")

export class Container<T, M = T, E = any> implements ResettableState<T>, WritableState<T, M> {
  [tokenOrigin]: TokenOrigin | undefined = getTokenOrigin()

  constructor(
    readonly name: string | undefined,
    private initialValue: T | Stateful<T>,
    private update: ((message: M, current: T) => UpdateResult<T>) | undefined,
    private reconciler: Reconciler<T> | undefined,
  ) {}

  [getInitialValue](registry: TokenRegistry, batch?: StateBatch): T {
    return isStateful(this.initialValue)
      ? runQuery(registry, this.initialValue, batch)
      : this.initialValue
  }

  [getStateHandler](registry: TokenRegistry): StateWriter<T, M> {
    return registry.getState(this)
  }

  [createStateHandler](registry: TokenRegistry): StatePublisher<T> {
    const value = this[getInitialValue](registry)

    return this.update
      ? new MessageWriter(registry, value, this.update, this.reconciler)
      : new Writer(value, this.reconciler)
  }

  at<S extends State<any>>(locator: (value: T) => S): StateReference<S> {
    return stateReference(this, locator)
  }

  [clone](): Container<T, M, E> {
    const token = new Container<T, M, E>(this.name, this.initialValue, this.update, this.reconciler)
    token[tokenOrigin] = undefined
    return token
  }

  toString() {
    return this.name ?? "Container"
  }
}
