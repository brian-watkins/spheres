import { ElementConfig, ElementConfigSupport } from "../../../view/elementSupport.js"
import { shouldTransformImport } from "../assetResources.js"
import { ServerContext } from "../serverContext.js"
import { BaseElementRenderer, configureTransformedResourceAttribute } from "./elementRenderer.js"

export class LinkElementRenderer extends BaseElementRenderer {
  private configSupport: LinkConfigSupport

  constructor(serverContext: ServerContext | undefined) {
    super()
    this.configSupport = new LinkConfigSupport(serverContext)
  }

  getConfigSupport(): ElementConfigSupport | undefined {
    return this.configSupport
  }
}

class LinkConfigSupport implements ElementConfigSupport {
  constructor(private serverContext: ServerContext | undefined) {}

  configure(config: ElementConfig, name: string, args: Array<any>): void {
    if (name === "href" && shouldTransformImport(this.serverContext)) {
      configureTransformedResourceAttribute(config, name, this.serverContext, "stylesheet", args[0])
    } else {
      config.attribute(name, args[0])
    }
  }
}
