import { Stateful } from "../../../store/index.js"
import { runQuery } from "../../../store/tokenRegistry.js"
import {
  BasicElementConfigSupport,
  ElementConfig,
  ElementConfigSupport,
} from "../../../view/elementSupport.js"
import {
  addTemplate,
  emptyTemplate,
  HTMLTemplate,
  renderWithRegistry,
  templateFromStateful,
} from "../template.js"
import { getExtraResources, shouldTransformImport } from "../assetResources.js"
import { ServerContext } from "../serverContext.js"
import { templateForResource } from "./activationElements.js"
import { BaseElementRenderer, configureTransformedResourceAttribute } from "./elementRenderer.js"

export class ScriptElementRenderer extends BaseElementRenderer {
  private configSupport: ScriptConfigSupport

  constructor(private serverContext: ServerContext | undefined) {
    super()
    this.configSupport = new ScriptConfigSupport(serverContext, new BasicElementConfigSupport())
  }

  getConfigSupport(): ElementConfigSupport | undefined {
    return this.configSupport
  }

  postTagTemplate(): HTMLTemplate {
    const serverContext = this.serverContext
    if (this.configSupport.scriptSrc !== undefined && shouldTransformImport(serverContext)) {
      const scriptSrc = this.configSupport.scriptSrc
      if (typeof scriptSrc === "function") {
        return templateFromStateful((registry) => {
          const src = runQuery(registry, scriptSrc) ?? ""
          const extraResources = getExtraResources(serverContext, src)
          let template = emptyTemplate()
          for (const resource of extraResources) {
            template = addTemplate(template, templateForResource(resource))
          }
          return renderWithRegistry(registry, template)
        })
      } else {
        let template = emptyTemplate()
        const extraResources = getExtraResources(serverContext, scriptSrc)
        for (const resource of extraResources) {
          template = addTemplate(template, templateForResource(resource))
        }
        return template
      }
    }

    return emptyTemplate()
  }
}

class ScriptConfigSupport implements ElementConfigSupport {
  scriptSrc: string | Stateful<string> | undefined = undefined

  constructor(
    private serverContext: ServerContext | undefined,
    private next: ElementConfigSupport,
  ) {}

  configure(config: ElementConfig, name: string, args: Array<any>): void {
    if (name === "src" && shouldTransformImport(this.serverContext)) {
      this.scriptSrc = args[0]
      configureTransformedResourceAttribute(config, name, this.serverContext, "script", args[0])
    } else {
      this.next.configure(config, name, args)
    }
  }
}
