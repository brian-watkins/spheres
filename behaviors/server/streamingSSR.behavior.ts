import { behavior, effect, example, fact, step } from "best-behavior"
import { ssrTestAppContext } from "./helpers/testSSRServer"
import { equalTo, expect, is, resolvesTo, stringContaining } from "great-expectations"
import { UNTRUSTED_TEXT } from "./fixtures/ssrApp/streamingUntrustedText/state"
import { UNTRUSTED_TEXT as UNTRUSTED_ZONE_TEXT } from "./fixtures/ssrApp/streamingZoneWithUntrustedText/state"

export default behavior("ssr with streaming data", [
  example(ssrTestAppContext())
    .description("initial html and streaming data updates")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setStreamingSSRApp({
            view: "./behaviors/server/fixtures/ssrApp/streaming/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the list is loaded eventually", async (context) => {
          await expect(
            context.browser.display.select("[data-title]").text(),
            resolvesTo("Behold, the 6 things!"),
          )
        }),
        effect(
          "the value is loaded eventually and updated after the response is complete",
          async (context) => {
            await expect(
              context.browser.display.select("[data-value]").text(),
              resolvesTo(stringContaining("hundreds of")),
            )
          },
        ),
        effect(
          "the message sent to a container on the server is also sent to the container on the client",
          async (context) => {
            await expect(
              context.browser.display.select("[data-word]").text(),
              resolvesTo("Transformed in hook: Hello from server!"),
            )
          },
        ),
      ],
    }),

  example(ssrTestAppContext())
    .description("error in streamed data")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setStreamingSSRApp({
            view: "./behaviors/server/fixtures/ssrApp/streamingError/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the list error is shown eventually", async (context) => {
          await expect(
            context.browser.display.select("[data-title]").text(),
            resolvesTo(stringContaining("Oops!")),
          )
        }),
        effect(
          "the value is loaded eventually and updated after the response is complete",
          async (context) => {
            await expect(
              context.browser.display.select("[data-value]").text(),
              resolvesTo(stringContaining("hundreds of")),
            )
          },
        ),
      ],
    }),

  example(ssrTestAppContext())
    .description("streaming but store init has no promises")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setStreamingSSRApp({
            view: "./behaviors/server/fixtures/ssrApp/streamingSync/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the list is loaded eventually", async (context) => {
          await expect(
            context.browser.display.select("[data-title]").text(),
            resolvesTo("Behold, the 6 things!"),
          )
        }),
        effect(
          "the value is loaded eventually and updated after the response is complete",
          async (context) => {
            await expect(
              context.browser.display.select("[data-value]").text(),
              resolvesTo(stringContaining("hundreds of")),
            )
          },
        ),
      ],
    }),

  example(ssrTestAppContext())
    .description("streaming a page without a head element")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setStreamingSSRApp({
            view: "./behaviors/server/fixtures/ssrApp/streamingWithoutHead/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the streamed value is displayed", async (context) => {
          await expect(
            context.browser.display.select("[data-count]").text(),
            resolvesTo("The count is 27"),
          )
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("streamed state arrives in parts")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setStreamingSSRApp({
            view: "./behaviors/server/fixtures/ssrApp/streamingSplitChunks/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the streamed value is displayed once it is complete", async (context) => {
          await expect(
            context.browser.display.select("[data-count]").text(),
            resolvesTo("The count is 27"),
          )
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("streaming multiple zones")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setStreamingSSRApp({
            view: "./behaviors/server/fixtures/ssrApp/streamingZones/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the data for each zone is streamed to the browser", async (context) => {
          await expect(
            context.browser.display.select(`[data-zone="one"] h3`).text(),
            resolvesTo("The count is 17"),
          )
          await expect(
            context.browser.display.select(`[data-zone="two"] h3`).text(),
            resolvesTo("The count is 21"),
          )
          await expect(
            context.browser.display.select(`[data-zone="three"] h3`).text(),
            resolvesTo(stringContaining("Oops")),
          )
        }),
      ],
    })
    .andThen({
      perform: [
        step("click the button in the first zone", async (context) => {
          await context.browser.display.select(`[data-zone="one"] button`).click()
          await context.browser.display.select(`[data-zone="one"] button`).click()
        }),
        step("click the button the second zone", async (context) => {
          await context.browser.display.select(`[data-zone="two"] button`).click()
          await context.browser.display.select(`[data-zone="two"] button`).click()
          await context.browser.display.select(`[data-zone="two"] button`).click()
          await context.browser.display.select(`[data-zone="two"] button`).click()
        }),
      ],
      observe: [
        effect("the counts update for each zone", async (context) => {
          await expect(
            context.browser.display.select(`[data-zone="one"] h3`).text(),
            resolvesTo("The count is 19"),
          )
          await expect(
            context.browser.display.select(`[data-zone="two"] h3`).text(),
            resolvesTo("The count is 25"),
          )
          await expect(
            context.browser.display.select(`[data-zone="three"] h3`).text(),
            resolvesTo(stringContaining("Oops")),
          )
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("streaming zones with a content security policy that blocks inline scripts")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setStreamingSSRApp({
            view: "./behaviors/server/fixtures/ssrApp/streamingZones/server.ts",
            contentSecurityPolicy: "script-src 'self'",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("each zone shows its streamed state", async (context) => {
          await expect(
            context.browser.display.selectAll("[data-zone] h3").texts(),
            resolvesTo(["The count is 17", "The count is 21", "Oops there was an error!"]),
          )
        }),
      ],
    })
    .andThen({
      perform: [
        step("click the button in the first zone", async (context) => {
          await context.browser.display.select(`[data-zone="one"] button`).click()
        }),
      ],
      observe: [
        effect("only the count in the first zone updates", async (context) => {
          await expect(
            context.browser.display.selectAll("[data-zone] h3").texts(),
            resolvesTo(["The count is 18", "The count is 21", "Oops there was an error!"]),
          )
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("streaming a zone that contains a shadow root host")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setStreamingSSRApp({
            view: "./behaviors/server/fixtures/ssrApp/streamingZoneWithShadowRoot/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the shadow root content is displayed", async (context) => {
          await expect(
            context.browser.display.select("[data-shadow-host] p").text(),
            resolvesTo("In the shadows!"),
          )
        }),
      ],
    })
    .andThen({
      perform: [
        step("click the light dom button inside the shadow root host", async (context) => {
          await context.browser.display.selectWithText("Click me").click()
        }),
      ],
      observe: [
        effect("the click count updates", async (context) => {
          await expect(
            context.browser.display.select(`[data-zone="shadow"] h3`).text(),
            resolvesTo("Clicks: 1"),
          )
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("streaming state with text that tries to close the state script")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setStreamingSSRApp({
            view: "./behaviors/server/fixtures/ssrApp/streamingUntrustedText/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the text is displayed as it was written", async (context) => {
          await expect(
            context.browser.display.select("[data-message]").text(),
            resolvesTo(UNTRUSTED_TEXT),
          )
        }),
        effect("the script in the text does not run", async (context) => {
          const scriptRan = await context.browser.browser.page.evaluate(
            () => (window as any).__untrustedScriptRan === true,
          )
          expect(scriptRan, is(equalTo(false)))
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("streaming a zone with text that tries to run a script")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setStreamingSSRApp({
            view: "./behaviors/server/fixtures/ssrApp/streamingZoneWithUntrustedText/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the script in the text does not run", async (context) => {
          const scriptRan = await context.browser.browser.page.evaluate(
            () => (window as any).__untrustedScriptRan === true,
          )
          expect(scriptRan, is(equalTo(false)))
        }),
        effect("the text is displayed as it was written", async (context) => {
          const message = context.browser.display.select("[data-message]")
          await expect(message.text(), resolvesTo(UNTRUSTED_ZONE_TEXT))
          await expect(message.attribute("title"), resolvesTo(UNTRUSTED_ZONE_TEXT))
        }),
      ],
    }),
])
