import type { Manifest } from "vite"

interface ServeContext {
  command: "serve"
}

export interface BuildContext {
  command: "build"
  manifest: Manifest
  base?: string
}

export type ServerContext = ServeContext | BuildContext

let currentContext: ServerContext | undefined

export function setServerContext(context: ServerContext): void {
  currentContext = context
}

export function getServerContext(): ServerContext | undefined {
  return currentContext
}
