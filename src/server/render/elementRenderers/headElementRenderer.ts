import { emptyTemplate, HTMLTemplate, templateFromString } from "../template.js"
import { shouldServeImport } from "../assetResources.js"
import { ServerContext } from "../serverContext.js"
import { BaseElementRenderer } from "./elementRenderer.js"

export class HeadElementRenderer extends BaseElementRenderer {
  constructor(private serverContext: ServerContext | undefined) {
    super()
  }

  preChildrenTemplate(): HTMLTemplate {
    if (shouldServeImport(this.serverContext)) {
      return templateFromString(`<script type="module" src="/@vite/client"></script>`)
    } else {
      return emptyTemplate()
    }
  }
}
