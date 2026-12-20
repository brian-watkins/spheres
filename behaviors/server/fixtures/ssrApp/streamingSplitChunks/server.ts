import { StreamingSSRParts } from "../../../helpers/ssrApp"
import streamingApp from "../streamingWithoutHead/server"

export default function (): StreamingSSRParts {
  return {
    stream: streamingApp().stream.pipeThrough(splitStreamedState()),
  }
}

// Sends the first part of each streamed state tag and then waits before sending the rest, so that the
// view is activated while the state is incomplete.
function splitStreamedState(): TransformStream<string, string> {
  return new TransformStream({
    async transform(chunk, controller) {
      if (!chunk.startsWith(`<script type="application/json"`)) {
        controller.enqueue(chunk)
        return
      }

      const splitIndex = chunk.indexOf(">") + 5
      controller.enqueue(chunk.slice(0, splitIndex))
      await new Promise((resolve) => setTimeout(resolve, 500))
      controller.enqueue(chunk.slice(splitIndex))
    },
  })
}
