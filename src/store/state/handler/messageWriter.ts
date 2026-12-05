import { dispatchMessage, StoreMessage } from "../../message.js"
import { StateBatch, TokenRegistry } from "../../tokenRegistry.js"
import { Reconciler } from "../reconciler/reconciler.js"
import { Writable } from "./writable.js"
import { StateWithCells, stateWithCells } from "../cell.js"

export interface UpdateResult<T> {
  value: T
  message?: StoreMessage
}

export type UpdateFunction<T, M> = (this: StateWithCells, message: M, current: T) => UpdateResult<T>

export class MessageWriter<T, M> extends Writable<T, M> {
  constructor(
    private registry: TokenRegistry,
    initialValue: T,
    private update: UpdateFunction<T, M>,
    reconciler?: Reconciler<T>,
  ) {
    super(initialValue, reconciler)
  }

  protected apply(message: M, batch?: StateBatch): void {
    const result = this.update.call(stateWithCells, message, this.getValue())
    this.publish(result.value, batch)
    if (result.message !== undefined) {
      dispatchMessage(this.registry, result.message, batch)
    }
  }
}
