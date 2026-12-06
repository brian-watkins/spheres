import { ElementConfig, ElementConfigSupport } from "../../../view/elementSupport.js"
import { shouldTransformImport, ViteContext } from "../viteContext.js"
import { BaseElementRenderer, configureTransformedResourceAttribute } from "./elementRenderer.js"

export class LinkElementRenderer extends BaseElementRenderer {
  private configSupport: LinkConfigSupport

  constructor(viteContext: ViteContext | undefined) {
    super()
    this.configSupport = new LinkConfigSupport(viteContext)
  }

  getConfigSupport(): ElementConfigSupport | undefined {
    return this.configSupport
  }
}

class LinkConfigSupport implements ElementConfigSupport {
  constructor(private viteContext: ViteContext | undefined) {}

  configure(config: ElementConfig, name: string, args: Array<any>): void {
    if (name === "href" && shouldTransformImport(this.viteContext)) {
      configureTransformedResourceAttribute(config, name, this.viteContext, "stylesheet", args[0])
    } else {
      config.attribute(name, args[0])
    }
  }
}
