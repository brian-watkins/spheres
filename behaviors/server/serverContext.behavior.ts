import { behavior, effect, example, fact, step } from "best-behavior"
import { expect, is, stringContaining } from "great-expectations"
import { zone } from "@server/index"
import { container, createStore } from "@store/index"
import { testableServerContext } from "./helpers/testableServerContext"

export default behavior("server context", [
  example(testableServerContext)
    .description("build context is set after a string renderer is created")
    .script({
      suppose: [
        fact("there is a string renderer for a page with a script", (context) => {
          context.createStringRenderer((root) => {
            root.html((el) => {
              el.children.head((el) => {
                el.children.script((el) => {
                  el.config.type("module").src("/src/index.ts")
                })
              })
            })
          })
        }),
        fact("the server context is set with the manifest from a client build", (context) => {
          context.setServerContext({
            command: "build",
            manifest: {
              "src/index.ts": { file: "assets/index-abc123.js" },
            },
          })
        }),
      ],
      perform: [
        step("the page is rendered", (context) => {
          context.render()
        }),
      ],
      observe: [
        effect("the script references the built asset", (context) => {
          expect(
            context.getHTML(),
            is(stringContaining(`<script type="module" src="/assets/index-abc123.js"></script>`)),
          )
        }),
      ],
    }),

  example(testableServerContext)
    .description("serve context is set")
    .script({
      suppose: [
        fact("there is a string renderer for a page with a script", (context) => {
          context.createStringRenderer((root) => {
            root.html((el) => {
              el.children.head((el) => {
                el.children.script((el) => {
                  el.config.type("module").src("/src/index.ts")
                })
              })
            })
          })
        }),
        fact("the server context is set to serve", (context) => {
          context.setServerContext({ command: "serve" })
        }),
      ],
      perform: [
        step("the page is rendered", (context) => {
          context.render()
        }),
      ],
      observe: [
        effect("the head includes the vite client", (context) => {
          expect(
            context.getHTML(),
            is(stringContaining(`<head><script type="module" src="/@vite/client"></script>`)),
          )
        }),
        effect("the script references the source file", (context) => {
          expect(
            context.getHTML(),
            is(stringContaining(`<script type="module" src="/src/index.ts"></script>`)),
          )
        }),
      ],
    }),

  example(testableServerContext)
    .description("build context has a base without a trailing slash")
    .script({
      suppose: [
        fact("there is a string renderer for a page with a script", (context) => {
          context.createStringRenderer((root) => {
            root.html((el) => {
              el.children.head((el) => {
                el.children.script((el) => {
                  el.config.type("module").src("/src/index.ts")
                })
              })
            })
          })
        }),
        fact("the server context is set with a base", (context) => {
          context.setServerContext({
            command: "build",
            base: "/awesome",
            manifest: {
              "src/index.ts": { file: "assets/index-abc123.js" },
            },
          })
        }),
      ],
      perform: [
        step("the page is rendered", (context) => {
          context.render()
        }),
      ],
      observe: [
        effect("the script references the built asset under the base", (context) => {
          expect(
            context.getHTML(),
            is(
              stringContaining(
                `<script type="module" src="/awesome/assets/index-abc123.js"></script>`,
              ),
            ),
          )
        }),
      ],
    }),

  example(testableServerContext)
    .description("build context is set after a zone is created")
    .script({
      suppose: [
        fact("there is a stream renderer with a zone that has an activation script", (context) => {
          const zoneStore = container({ initialValue: createStore() })
          const pageZone = zone(zoneStore, (root) => {
            root.p((el) => el.children.textNode("In the zone!"))
          })

          context.createStreamRenderer(
            (root) => {
              root.html((el) => {
                el.children.body((el) => {
                  el.children.div((el) => el.children.subview(pageZone))
                })
              })
            },
            { zones: [{ store: zoneStore, activationScripts: ["/src/activateZone.ts"] }] },
          )
        }),
        fact("the server context is set with the manifest from a client build", (context) => {
          context.setServerContext({
            command: "build",
            manifest: {
              "src/activateZone.ts": { file: "assets/activateZone-abc123.js" },
            },
          })
        }),
      ],
      perform: [
        step("the page is streamed", async (context) => {
          await context.renderStream()
        }),
      ],
      observe: [
        effect("the activation script for the zone references the built asset", (context) => {
          expect(
            context.getHTML(),
            is(
              stringContaining(
                `<script type="module" async src="/assets/activateZone-abc123.js"></script>`,
              ),
            ),
          )
        }),
      ],
    }),
])
