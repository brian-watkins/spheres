import { Container } from "./state/container.js"
import { Meta } from "./state/meta.js"
import { SuppliedState } from "./state/supplied.js"

export type SerializableState = Container<any> | SuppliedState<any>

export type StateManifest = Record<string, SerializableState>

export enum SerializedStateType {
  Value = "$value",
  Meta = "$meta",
  Message = "$message",
  Cell = "$cell",
}

export interface SerializedValue {
  k: SerializedStateType.Value
  t: string
  v: any
}

export interface SerializedMeta {
  k: SerializedStateType.Meta
  t: string
  v: Meta<any, any>
}

export interface SerializedMessage {
  k: SerializedStateType.Message
  t: string
  v: any
}

export type SerializedState = SerializedValue | SerializedMeta | SerializedMessage

export function serializedValue(key: string, value: any): SerializedValue {
  return {
    k: SerializedStateType.Value,
    t: key,
    v: value,
  }
}

export function serializedMessage(key: string, message: any): SerializedMessage {
  return {
    k: SerializedStateType.Message,
    t: key,
    v: message,
  }
}

export function serializedMeta(key: string, value: any): SerializedMeta {
  return {
    k: SerializedStateType.Meta,
    t: key,
    v: value,
  }
}

export interface SerializedCell {
  _spheres_state: SerializedStateType.Cell
  v: any
}

export function serializedCell(value: any): SerializedCell {
  return {
    _spheres_state: SerializedStateType.Cell,
    v: value,
  }
}

export function isSerializedCell(value: any): value is SerializedCell {
  return value._spheres_state === SerializedStateType.Cell
}

export function serializedStateKey(state: SerializedState): string {
  return state.t
}

export function serializedCellValue(cell: SerializedCell): any {
  return cell.v
}

export interface SerializedStateHandlers {
  value(value: any): void
  meta(meta: Meta<any, any>): void
  message(message: any): void
}

export function handleSerializedState(
  state: SerializedState,
  handlers: SerializedStateHandlers,
): void {
  switch (state.k) {
    case SerializedStateType.Value:
      handlers.value(state.v)
      break
    case SerializedStateType.Meta:
      handlers.meta(state.v)
      break
    case SerializedStateType.Message:
      handlers.message(state.v)
      break
  }
}
