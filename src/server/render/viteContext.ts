import type { Manifest, ManifestChunk } from "vite"

export interface ViteContext {
  command: "serve" | "build"
  base: string
  manifest: Manifest | undefined
}

type SSRManifestChunk = ManifestChunk & { manifestKey: string }

export interface ScriptResource {
  type: "script"
  src: string
}

export interface ExtraScriptResource {
  type: "extra-script"
  src: string
}

export interface StylesheetResource {
  type: "stylesheet"
  src: string
}

export type TransformedResource = ScriptResource | ExtraScriptResource | StylesheetResource

export function shouldTransformImport(
  viteContext: ViteContext | undefined,
): viteContext is ViteContext {
  if (viteContext === undefined) {
    return false
  }

  if (viteContext.command === "serve") {
    return false
  }

  return true
}

export function shouldServeImport(viteContext: ViteContext | undefined): boolean {
  if (viteContext === undefined) {
    return false
  }

  if (viteContext.command === "serve") {
    return true
  }

  return false
}

export function getTransformedResource(
  viteContext: ViteContext,
  type: "script" | "stylesheet",
  src: string,
): TransformedResource {
  const chunk = findManifestChunk(viteContext, src)

  if (chunk === undefined) {
    return { type, src }
  }

  return {
    type,
    src: `${viteContext.base}${chunk.file}`,
  }
}

export function getExtraResources(
  viteContext: ViteContext,
  src: string,
): Array<TransformedResource> {
  const chunk = findManifestChunk(viteContext, src)
  if (chunk === undefined) return []

  return dependenciesOf(viteContext, chunk, new Set())
}

function dependenciesOf(
  viteContext: ViteContext,
  chunk: SSRManifestChunk,
  fetched: Set<string>,
): Array<TransformedResource> {
  fetched.add(chunk.manifestKey)

  const resources: Array<TransformedResource> = []

  for (const script of [...(chunk.imports ?? []), ...(chunk.dynamicImports ?? [])]) {
    // check here rather than up front since fetching a sibling may fetch this script
    if (!fetched.has(script)) {
      resources.push(...extraScript(viteContext, script, fetched))
    }
  }

  for (const stylesheetSrc of chunk.css ?? []) {
    resources.push({ type: "stylesheet", src: `${viteContext.base}${stylesheetSrc}` })
  }

  return resources
}

function extraScript(
  viteContext: ViteContext,
  src: string,
  fetched: Set<string>,
): Array<TransformedResource> {
  const chunk = findManifestChunk(viteContext, src)
  if (chunk === undefined) return []

  return [
    { type: "extra-script", src: `${viteContext.base}${chunk.file}` },
    ...dependenciesOf(viteContext, chunk, fetched),
  ]
}

function findManifestChunk(viteContext: ViteContext, path: string): SSRManifestChunk | undefined {
  for (const file in viteContext.manifest) {
    if (path.endsWith(file)) {
      return {
        ...viteContext.manifest[file],
        manifestKey: file,
      }
    }
  }

  return undefined
}
