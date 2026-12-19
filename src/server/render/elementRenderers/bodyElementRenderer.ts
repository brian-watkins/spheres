import { StateManifest } from "../../../store/serialize.js"
import { HTMLTemplate } from "../template.js"
import { ServerContext } from "../serverContext.js"
import { getActivationTemplate } from "./activationElements.js"
import { BaseElementRenderer } from "./elementRenderer.js"

export class BodyElementRenderer extends BaseElementRenderer {
  constructor(
    private serverContext: ServerContext | undefined,
    private stateManifest?: StateManifest,
    private activationScripts?: ReadonlyArray<string>,
  ) {
    super()
  }

  postChildrenTemplate(): HTMLTemplate {
    return getActivationTemplate({
      serverContext: this.serverContext,
      stateManifest: this.stateManifest,
      activationScripts: this.activationScripts,
    })
  }
}
