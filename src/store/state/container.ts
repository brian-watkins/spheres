import { getTokenOrigin } from "./tokenOrigin.js"
import {
  createStateHandler,
  GetState,
  getStateHandler,
  runQuery,
  State,
  StateBatch,
  StatePublisher,
  StateWriter,
  TokenOrigin,
  TokenRegistry,
  tokenOrigin,
  WritableState,
} from "../tokenRegistry.js"
import { getInitialValue, ResettableState } from "../message.js"
import { MessageWriter, UpdateFunction } from "./handler/messageWriter.js"
import { Writer } from "./handler/writer.js"
import { StateWithCells, stateWithCells } from "./cell.js"
import { StateReference, stateReference } from "./stateReference.js"
import { Reconciler } from "./reconciler/reconciler.js"

export type InitialValueFunction<T> = (this: StateWithCells, get: GetState) => T

export interface ContainerInitializer<T, M> {
  initialValue: T | InitialValueFunction<T>
  update?: UpdateFunction<T, M>
  reconciler?: Reconciler<T>
  name?: string
}

export function container<T, M = T, E = any>(
  initializer: ContainerInitializer<T, M>,
): Container<T, M, E> {
  return new Container<T, M, E>(
    initializer.name,
    initializer.initialValue,
    initializer.update,
    initializer.reconciler,
  )
}

export const clone = Symbol("clone-container")

export class Container<T, M = T, E = any> implements ResettableState<T>, WritableState<T, M> {
  [tokenOrigin]: TokenOrigin | undefined = getTokenOrigin()

  constructor(
    readonly name: string | undefined,
    private initialValue: T | InitialValueFunction<T>,
    private update: UpdateFunction<T, M> | undefined,
    private reconciler: Reconciler<T> | undefined,
  ) {}

  [getInitialValue](registry: TokenRegistry, batch?: StateBatch): T {
    const initialValue = this.initialValue
    return isInitialValueFunction(initialValue)
      ? runQuery(registry, (get) => initialValue.call(stateWithCells, get), batch)
      : initialValue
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

function isInitialValueFunction<T>(
  value: T | InitialValueFunction<T>,
): value is InitialValueFunction<T> {
  return typeof value === "function"
}
