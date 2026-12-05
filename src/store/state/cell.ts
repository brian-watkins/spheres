import { getStateHandler, State, StateWriter } from "../tokenRegistry.js"
import { Writer } from "./handler/writer.js"

export interface StateWithCells {
  cell<S>(initial: S): Cell<S>
}

export const stateWithCells: StateWithCells = {
  cell: (initial) => new Cell(initial),
}

export class Cell<T> extends Writer<T> implements State<T> {
  [getStateHandler](): StateWriter<T> {
    return this
  }
}
