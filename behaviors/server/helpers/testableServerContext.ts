import {
  createStreamRenderer,
  createStringRenderer,
  HTMLStreamRenderer,
  HTMLStringRenderer,
  RendererOptions,
  ServerContext,
  setServerContext,
  StreamOptions,
} from "@server/index"
import { createStore } from "@store/index"
import { HTMLView } from "@view/index"
import { Context } from "best-behavior"

export const testableServerContext: Context<TestableServer> = {
  init: () => new TestableServer(),
  teardown: () => {
    // with an empty manifest, assets are rendered as written, just as if no context were set
    setServerContext({ command: "build", manifest: {} })
  },
}

class TestableServer {
  private renderToString: HTMLStringRenderer | undefined
  private renderToStream: HTMLStreamRenderer | undefined
  private html: string = ""

  createStringRenderer(view: HTMLView, options?: RendererOptions) {
    this.renderToString = createStringRenderer(view, options)
  }

  createStreamRenderer(view: HTMLView, options?: StreamOptions) {
    this.renderToStream = createStreamRenderer(view, options)
  }

  setServerContext(context: ServerContext) {
    setServerContext(context)
  }

  render() {
    this.html = this.renderToString!(createStore())
  }

  async renderStream() {
    this.html = ""
    for await (const chunk of this.renderToStream!(createStore())) {
      this.html += chunk
    }
  }

  getHTML(): string {
    return this.html
  }
}
