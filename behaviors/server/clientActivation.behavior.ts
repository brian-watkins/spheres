import { behavior, effect, example, fact, step } from "best-behavior"
import {
  arrayWith,
  assignedWith,
  equalTo,
  expect,
  is,
  resolvesTo,
  stringContaining,
} from "great-expectations"
import { ssrTestAppContext } from "./helpers/testSSRServer"
import { UNTRUSTED_TEXT } from "./fixtures/ssrApp/islandWithUntrustedText/state"

export default behavior("client activation of server rendered views", [
  example(ssrTestAppContext())
    .description("rendered content before activating the island")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setSSRApp({
            template: "../fixtures/ssrApp/renderOnly/template.html",
            view: "./behaviors/server/fixtures/ssrApp/basic/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the default state from the server is loaded", async (context) => {
          const clickText = await context.browser.display.select("[data-click-count]").text()
          expect(clickText, is(equalTo("You've clicked the button 0 times!")))
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("simple app with multiple islands sharing state, some of the same element")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setSSRApp({
            template: "../fixtures/ssrApp/basic/template.html",
            view: "./behaviors/server/fixtures/ssrApp/basic/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the default state from the server is loaded", async (context) => {
          const clickText = await context.browser.display.select("[data-click-count]").text()
          expect(clickText, is(equalTo("You've clicked the button 0 times!")))
        }),
      ],
    })
    .andThen({
      perform: [
        step("the button is clicked three times", async (context) => {
          await context.browser.display.select("button").click()
          await context.browser.display.select("button").click()
          await context.browser.display.select("button").click()
        }),
      ],
      observe: [
        effect("both click tally islands are updated", async (context) => {
          const counterTexts = await context.browser.display
            .selectAll("[data-click-count]")
            .map((el) => el.text())
          expect(
            counterTexts,
            is(arrayWith([stringContaining("3 times"), stringContaining("3 times")])),
          )
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("simple app with multiple stores")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setSSRApp({
            template: "../fixtures/ssrApp/multipleStores/template.html",
            view: "./behaviors/server/fixtures/ssrApp/multipleStores/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the default state from the server is loaded", async (context) => {
          const clickText = await context.browser.display
            .select("#fragment-a [data-click-count]")
            .text()
          expect(clickText, is(equalTo("You've clicked the button 4 times!")))
          const secondClickText = await context.browser.display
            .select("#fragment-b [data-click-count]")
            .text()
          expect(secondClickText, is(equalTo("You've clicked the button 2 times!")))
        }),
      ],
    })
    .andThen({
      perform: [
        step("the buttons are clicked times", async (context) => {
          await context.browser.display.select("#fragment-a button").click()
          await context.browser.display.select("#fragment-b button").click()
          await context.browser.display.select("#fragment-a button").click()
        }),
      ],
      observe: [
        effect("both click tally islands are updated", async (context) => {
          const counterText = await context.browser.display
            .select("#fragment-a [data-click-count]")
            .text()
          expect(counterText, is(stringContaining("6 times")))
          const secondCounterText = await context.browser.display
            .select("#fragment-b [data-click-count]")
            .text()
          expect(secondCounterText, is(stringContaining("3 times")))
        }),
        effect("both nodes are independently updated", async (context) => {
          const fragAIsEven = await context.browser.display
            .select("#fragment-a [data-click-count]")
            .attribute("data-isEven")
          expect(fragAIsEven, is(assignedWith(equalTo("true"))))
          const fragBIsEven = await context.browser.display
            .select("#fragment-b [data-click-count]")
            .attribute("data-isEven")
          expect(fragBIsEven, is<string | undefined>(undefined))
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("app with nested islands sharing state, some of the same view")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setSSRApp({
            template: "../fixtures/ssrApp/nested/template.html",
            view: "./behaviors/server/fixtures/ssrApp/nested/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the default state from the server is loaded", async (context) => {
          const clickText = await context.browser.display.select("[data-click-count]").text()
          expect(clickText, is(equalTo("You've clicked the button 0 times!")))
        }),
      ],
    })
    .andThen({
      perform: [
        step("the button is clicked three times", async (context) => {
          await context.browser.display.select("button").click()
          await context.browser.display.select("button").click()
          await context.browser.display.select("button").click()
        }),
      ],
      observe: [
        effect("both click tally islands are updated", async (context) => {
          const counterTexts = await context.browser.display
            .selectAll("[data-click-count]")
            .map((el) => el.text())
          expect(
            counterTexts,
            is(arrayWith([stringContaining("3 times"), stringContaining("3 times")])),
          )
        }),
        effect("both tally islands are missing the isEven data attribute", async (context) => {
          const isEvenAttrs = await context.browser.display
            .selectAll("[data-click-count]")
            .map((el) => el.attribute("data-isEven"))
          expect(
            isEvenAttrs,
            is(
              arrayWith([
                equalTo<string | undefined>(undefined),
                equalTo<string | undefined>(undefined),
              ]),
            ),
          )
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("app with stateful list to activate")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setSSRApp({
            template: "../fixtures/ssrApp/islandWithList/template.html",
            view: "./behaviors/server/fixtures/ssrApp/islandWithList/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the default list is loaded", async (context) => {
          await expect(
            context.browser.display.selectAll("[data-item-name]").map((el) => el.text()),
            resolvesTo(["Apple, red", "Banana, yellow"]),
          )
        }),
        effect("the title is set with the server-side supplied value", async (context) => {
          await expect(
            context.browser.display.select("[data-title]").text(),
            resolvesTo("Fun Stuff!"),
          )
        }),
      ],
    })
    .andThen({
      perform: [
        step("delete a server-rendered item", async (context) => {
          await context.browser.display.select("[data-delete-item='Apple']").click()
        }),
      ],
      observe: [
        effect("the item is deleted", async (context) => {
          await expect(
            context.browser.display.selectAll("[data-item-name]").map((el) => el.text()),
            resolvesTo(["Banana, yellow"]),
          )
        }),
      ],
    })
    .andThen({
      perform: [
        step("create an item", async (context) => {
          await context.browser.display.select("input[name='item-name']").type("Dust")
          await context.browser.display.select("input[name='item-color']").type("gray")
          await context.browser.display.selectWithText("Save Item").click()
        }),
      ],
      observe: [
        effect("the list is updated with the new item", async (context) => {
          await expect(
            context.browser.display.selectAll("[data-item-name]").map((el) => el.text()),
            resolvesTo(["Dust, gray", "Banana, yellow"]),
          )
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("app with a container that holds cells")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setSSRApp({
            template: "../fixtures/ssrApp/islandWithCells/template.html",
            view: "./behaviors/server/fixtures/ssrApp/islandWithCells/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the cell values from the server are displayed", async (context) => {
          await expect(
            context.browser.display.selectAll("[data-counter]").map((el) => el.text()),
            resolvesTo(["apples: 2", "pears: 0"]),
          )
        }),
      ],
    })
    .andThen({
      perform: [
        step("a cell is updated on the client", async (context) => {
          await context.browser.display.select("[data-increment='apples']").click()
        }),
      ],
      observe: [
        effect("the view for that cell is updated", async (context) => {
          await expect(
            context.browser.display.selectAll("[data-counter]").map((el) => el.text()),
            resolvesTo(["apples: 3", "pears: 0"]),
          )
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("app with view fragments nested under the island")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setSSRApp({
            template: "../fixtures/ssrApp/islandWithState/template.html",
            view: "./behaviors/server/fixtures/ssrApp/islandWithState/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the default state from the server is loaded", async (context) => {
          const counters = context.browser.display.selectAll("[data-click-count='0']")
          await expect(
            counters.map((el) => el.text()),
            resolvesTo(
              equalTo(["You've clicked the button 0 times!", "You've clicked the button 0 times!"]),
            ),
          )
          await expect(
            counters.map((el) => el.classes()),
            resolvesTo([["even-style"], ["even-style"]]),
          )
        }),
      ],
    })
    .andThen({
      perform: [
        step("the button is clicked three times", async (context) => {
          await context.browser.display.select("button").click()
          await context.browser.display.select("button").click()
          await context.browser.display.select("button").click()
        }),
      ],
      observe: [
        effect("both click tally islands are updated", async (context) => {
          const counters = context.browser.display.selectAll("[data-click-count='3']")
          await expect(
            counters.map((el) => el.text()),
            resolvesTo(
              equalTo(["You've clicked the button 3 times!", "You've clicked the button 3 times!"]),
            ),
          )
          await expect(
            counters.map((el) => el.classes()),
            resolvesTo([["odd-style"], ["odd-style"]]),
          )
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("ssr view with container with update and onRegister hook in store")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setSSRApp({
            template: "../fixtures/ssrApp/islandWithUpdate/template.html",
            view: "./behaviors/server/fixtures/ssrApp/islandWithUpdate/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the default value is set on the input element", async (context) => {
          await expect(
            context.browser.display.select("[data-item-input]").inputValue(),
            resolvesTo("provided by server"),
          )
        }),
      ],
    })
    .andThen({
      perform: [
        step("add a new item to the list", async (context) => {
          await context.browser.display
            .select("[data-item-input]")
            .type("Super Cool Thing", { clear: true })
          await context.browser.display.select("[data-item-submit]").click()
        }),
      ],
      observe: [
        effect("the server-rendered list is updated", async (context) => {
          await expect(
            context.browser.display.selectAll("LI").texts(),
            resolvesTo(["Item-1", "Item-2", "Item-3", "Super Cool Thing"]),
          )
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("app with empty stateful text on server")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setSSRApp({
            template: "../fixtures/ssrApp/islandWithEmptyState/template.html",
            view: "./behaviors/server/fixtures/ssrApp/islandWithEmptyState/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("there is no stateful text displayed", async (context) => {
          await expect(context.browser.display.select("[data-text]").text(), resolvesTo(""))
        }),
      ],
    })
    .andThen({
      perform: [
        step("enter some text into the text field", async (context) => {
          await context.browser.display.select("input").type("Hello!")
        }),
      ],
      observe: [
        effect("the stateful text updates", async (context) => {
          await expect(context.browser.display.select("[data-text]").text(), resolvesTo("Hello!"))
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("app with empty stateful text in a style element on server")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setSSRApp({
            template: "../fixtures/ssrApp/islandWithEmptyStyle/template.html",
            view: "./behaviors/server/fixtures/ssrApp/islandWithEmptyStyle/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      perform: [
        step("enter some css into the text field", async (context) => {
          await context.browser.display.select("input").type("p { color: red; }")
        }),
      ],
      observe: [
        effect("the style element text updates", async (context) => {
          await expect(
            context.browser.browser.page.evaluate(
              () => document.querySelector("[data-style]")?.textContent,
            ),
            resolvesTo("p { color: red; }"),
          )
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("app with initial state text that tries to close the state script")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setSSRApp({
            template: "../fixtures/ssrApp/islandWithUntrustedText/template.html",
            view: "./behaviors/server/fixtures/ssrApp/islandWithUntrustedText/server.ts",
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
    .description("app with a template element that declares a shadow root")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setSSRApp({
            template: "../fixtures/ssrApp/islandWithShadowRoot/template.html",
            view: "./behaviors/server/fixtures/ssrApp/islandWithShadowRoot/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the shadow root content is displayed", async (context) => {
          await expect(
            context.browser.display.select("#shadow-host p").text(),
            resolvesTo("In the shadows!"),
          )
        }),
      ],
    })
    .andThen({
      perform: [
        step("the button is clicked three times", async (context) => {
          await context.browser.display.select("button").click()
          await context.browser.display.select("button").click()
          await context.browser.display.select("button").click()
        }),
      ],
      observe: [
        effect("the stateful text after the shadow root host is updated", async (context) => {
          await expect(
            context.browser.display.select("[data-click-count]").text(),
            resolvesTo("You've clicked the button 3 times!"),
          )
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("list of items with template elements that declare shadow roots")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setSSRApp({
            template: "../fixtures/ssrApp/listWithShadowRoot/template.html",
            view: "./behaviors/server/fixtures/ssrApp/listWithShadowRoot/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the server-rendered items display their shadow root content", async (context) => {
          await expect(
            context.browser.display.selectAll("[data-item] p").texts(),
            resolvesTo(["In the shadows!", "In the shadows!"]),
          )
        }),
      ],
    })
    .andThen({
      perform: [
        step("an item is added on the client", async (context) => {
          await context.browser.display.selectWithText("Add Item").click()
        }),
      ],
      observe: [
        effect("the added item displays its shadow root content", async (context) => {
          await expect(
            context.browser.display.selectAll("[data-item] p").texts(),
            resolvesTo(["In the shadows!", "In the shadows!", "In the shadows!"]),
          )
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("list of items with shadow roots and light dom children that handle events")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setSSRApp({
            template: "../fixtures/ssrApp/listWithShadowRootEvents/template.html",
            view: "./behaviors/server/fixtures/ssrApp/listWithShadowRootEvents/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      perform: [
        step("the button in a server-rendered item is clicked", async (context) => {
          await context.browser.display.select("[data-item-button]").click()
        }),
      ],
      observe: [
        effect("the click count is updated", async (context) => {
          await expect(
            context.browser.display.select("[data-click-count]").text(),
            resolvesTo("Clicks: 1"),
          )
        }),
      ],
    }),

  example(ssrTestAppContext())
    .description("list of items with an element after a shadow root host that handles events")
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setSSRApp({
            template: "../fixtures/ssrApp/listWithShadowRootEvents/template.html",
            view: "./behaviors/server/fixtures/ssrApp/listWithShadowRootEvents/server.ts",
          })
          await context.browser.loadApp()
        }),
      ],
      perform: [
        step(
          "the button after the shadow root host in a server-rendered item is clicked",
          async (context) => {
            await context.browser.display.select("[data-item-sibling-button]").click()
          },
        ),
      ],
      observe: [
        effect("the click count is updated", async (context) => {
          await expect(
            context.browser.display.select("[data-click-count]").text(),
            resolvesTo("Clicks: 1"),
          )
        }),
      ],
    }),

  customElementShadowRootExample("open", "listWithCustomElementShadowRoot"),
  customElementShadowRootExample("closed", "listWithCustomElementClosedShadowRoot"),
])

function customElementShadowRootExample(mode: ShadowRootMode, fixture: string) {
  return example(ssrTestAppContext())
    .description(`list of custom elements that hydrate a declarative shadow root (${mode})`)
    .script({
      suppose: [
        fact("the app is loaded in the browser", async (context) => {
          context.server.setSSRApp({
            template: `../fixtures/ssrApp/${fixture}/template.html`,
            view: `./behaviors/server/fixtures/ssrApp/${fixture}/server.ts`,
          })
          await context.browser.loadApp()
        }),
      ],
      observe: [
        effect("the server-rendered custom elements are upgraded", async (context) => {
          await expect(
            context.browser.display.selectAll("shadow-card[data-upgraded]").count(),
            resolvesTo(2),
          )
        }),
      ],
    })
    .andThen({
      perform: [
        step("an item is added on the client", async (context) => {
          await context.browser.display.selectWithText("Add Item").click()
        }),
      ],
      observe: [
        effect("the added custom element is upgraded", async (context) => {
          await expect(
            context.browser.display.selectAll("shadow-card[data-upgraded]").count(),
            resolvesTo(3),
          )
        }),
      ],
    })
}
