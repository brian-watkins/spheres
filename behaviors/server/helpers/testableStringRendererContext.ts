import { createStringRenderer, setServerContext } from "@server/index"
import { createStore } from "@store/store"
import { HTMLView } from "@view/index"
import { Context } from "best-behavior"
import { Manifest } from "vite"

export const testableStringRendererContext: Context<TestableStringRenderer> = {
  init: () => new TestableStringRenderer(),
  teardown: () => {
    // with an empty manifest, assets are rendered as written, just as if no context were set
    setServerContext({ command: "build", manifest: {} })
  },
}

class TestableStringRenderer {
  private manifest: Manifest = {}
  private html: string = ""

  useManifest(manifest: Manifest) {
    this.manifest = manifest
  }

  renderView(view: HTMLView) {
    setServerContext({ command: "build", manifest: this.manifest })
    const renderer = createStringRenderer(view)
    this.html = renderer(createStore())
  }

  getHTML(): string {
    return this.html
  }
}
