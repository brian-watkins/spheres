import { Cell } from "../../store/state/cell.js"
import { serializedCell } from "../../store/serialize.js"

export function serializeForScript(data: unknown): string {
  return JSON.stringify(data, serializeCells).replace(/</g, "\\u003c")
}

function serializeCells(_: string, value: unknown): unknown {
  return value instanceof Cell ? serializedCell(value.getValue()) : value
}

export function escapeText(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

export function escapeAttributeValue(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;")
}
