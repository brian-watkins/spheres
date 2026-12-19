import type { PluginOption } from "vite"

// This file must not itself contain text that matches this pattern. Vite may process spheres along
// with the app (when it is linked or bundled, for example) and then the plugin would transform its
// own source, creating a circular import. So, use single quotes to import the module below.
const importsServerModule = /"spheres\/server"/

export function spheresInjectPlugin(): PluginOption {
  const virtualModuleId = "virtual:spheres/server-context"
  const resolvedVirtualModuleId = "\0" + virtualModuleId

  return {
    name: "spheres-inject",
    resolveId(source) {
      return source === virtualModuleId ? resolvedVirtualModuleId : undefined
    },
    load(id) {
      if (id === resolvedVirtualModuleId) {
        return `
import { setServerContext } from 'spheres/server'
import { context } from "virtual:spheres/vite"

setServerContext(context)
`
      }
      return undefined
    },
    transform(code) {
      if (!importsServerModule.test(code)) {
        return undefined
      }

      // Imports are evaluated before the body of the module, so the context will be set before any
      // code in this module runs. Adding the import at the end preserves existing line numbers.
      return {
        code: `${code}\nimport "${virtualModuleId}"\n`,
        map: null,
      }
    },
  }
}
