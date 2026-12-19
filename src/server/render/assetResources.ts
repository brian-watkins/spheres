import type { ManifestChunk } from "vite"
import { BuildContext, ServerContext } from "./serverContext.js"

type SSRManifestChunk = ManifestChunk & { manifestKey: string }

interface ScriptResource {
  type: "script"
  src: string
}

interface ExtraScriptResource {
  type: "extra-script"
  src: string
}

interface StylesheetResource {
  type: "stylesheet"
  src: string
}

export type TransformedResource = ScriptResource | ExtraScriptResource | StylesheetResource

export function shouldTransformImport(context: ServerContext | undefined): context is BuildContext {
  return context?.command === "build"
}

export function shouldServeImport(context: ServerContext | undefined): boolean {
  return context?.command === "serve"
}

export function getTransformedResource(
  context: BuildContext,
  type: "script" | "stylesheet",
  src: string,
): TransformedResource {
  const chunk = findManifestChunk(context, src)

  if (chunk === undefined) {
    return { type, src }
  }

  return {
    type,
    src: assetPath(context, chunk.file),
  }
}

export function getExtraResources(context: BuildContext, src: string): Array<TransformedResource> {
  const chunk = findManifestChunk(context, src)
  if (chunk === undefined) return []

  return dependenciesOf(context, chunk, new Set())
}

function dependenciesOf(
  context: BuildContext,
  chunk: SSRManifestChunk,
  fetched: Set<string>,
): Array<TransformedResource> {
  fetched.add(chunk.manifestKey)

  const resources: Array<TransformedResource> = []

  for (const script of [...(chunk.imports ?? []), ...(chunk.dynamicImports ?? [])]) {
    // check here rather than up front since fetching a sibling may fetch this script
    if (!fetched.has(script)) {
      resources.push(...extraScript(context, script, fetched))
    }
  }

  for (const stylesheetSrc of chunk.css ?? []) {
    resources.push({ type: "stylesheet", src: assetPath(context, stylesheetSrc) })
  }

  return resources
}

function extraScript(
  context: BuildContext,
  src: string,
  fetched: Set<string>,
): Array<TransformedResource> {
  const chunk = findManifestChunk(context, src)
  if (chunk === undefined) return []

  return [
    { type: "extra-script", src: assetPath(context, chunk.file) },
    ...dependenciesOf(context, chunk, fetched),
  ]
}

function findManifestChunk(context: BuildContext, path: string): SSRManifestChunk | undefined {
  for (const file in context.manifest) {
    if (path.endsWith(file)) {
      return {
        ...context.manifest[file],
        manifestKey: file,
      }
    }
  }

  return undefined
}

function assetPath(context: BuildContext, file: string): string {
  const base = context.base ?? "/"
  return base.endsWith("/") ? `${base}${file}` : `${base}/${file}`
}
