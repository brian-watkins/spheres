import { Stateful } from "../../../store/index.js"
import { ElementConfig, ElementConfigSupport } from "../../../view/elementSupport.js"
import { emptyTemplate, HTMLTemplate } from "../template.js"
import { getTransformedResource } from "../assetResources.js"
import { BuildContext } from "../serverContext.js"

export function configureTransformedResourceAttribute(
  config: ElementConfig,
  name: string,
  context: BuildContext,
  type: "script" | "stylesheet",
  value: string | Stateful<string>,
): void {
  if (typeof value === "function") {
    config.attribute(name, (get) => {
      const src = value(get) ?? ""
      return getTransformedResource(context, type, src).src
    })
  } else {
    config.attribute(name, getTransformedResource(context, type, value).src)
  }
}

export interface ElementRenderer {
  getConfigSupport(): ElementConfigSupport | undefined
  preTagTemplate(): HTMLTemplate
  preChildrenTemplate(): HTMLTemplate
  postChildrenTemplate(): HTMLTemplate
  postTagTemplate(): HTMLTemplate
}

export class BaseElementRenderer implements ElementRenderer {
  getConfigSupport(): ElementConfigSupport | undefined {
    return undefined
  }

  preTagTemplate(): HTMLTemplate {
    return emptyTemplate()
  }

  preChildrenTemplate(): HTMLTemplate {
    return emptyTemplate()
  }

  postChildrenTemplate(): HTMLTemplate {
    return emptyTemplate()
  }

  postTagTemplate(): HTMLTemplate {
    return emptyTemplate()
  }
}
