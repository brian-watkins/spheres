import { behavior, effect, example, fact, step } from "best-behavior"
import { testStoreContext } from "./helpers/testStore.js"
import { Cell, container, Container } from "@store/index.js"
import { arrayWith, equalTo, expect, is, objectWithProperty } from "great-expectations"

interface CellContext {
  id: string
  name: Cell<string>
  age: Cell<number>
}

export default behavior("cell", [
  example(testStoreContext<Container<CellContext>>())
    .description("cells in a container")
    .script({
      suppose: [
        fact("there is a container with cells", (context) => {
          context.setTokens(
            container({
              initialValue() {
                return {
                  id: "my-id",
                  name: this.cell("Cool Dude"),
                  age: this.cell(38),
                }
              },
            }),
          )
        }),
        fact("there is a subscriber to the container", (context) => {
          context.subscribeTo(context.tokens, "sub-1")
        }),
        fact("there is a subscriber to the cell", (context) => {
          context.subscribeTo(
            context.tokens.at(($) => $.name),
            "name-sub",
          )
        }),
        fact("there is a subscriber to the other cell", (context) => {
          context.subscribeTo(
            context.tokens.at(($) => $.age),
            "age-sub",
          )
        }),
      ],
      observe: [
        effect("the container subscriber gets the initial value", (context) => {
          expect(
            context.valuesForSubscriber("sub-1"),
            is(arrayWith([objectWithProperty("id", equalTo("my-id"))])),
          )
        }),
        effect("the cell subscriber gets the initial value", (context) => {
          expect(context.valuesForSubscriber("name-sub"), is(["Cool Dude"]))
        }),
        effect("the age subscriber gets the initial value", (context) => {
          expect(context.valuesForSubscriber("age-sub"), is([38]))
        }),
      ],
    })
    .andThen({
      perform: [
        step("the cell is updated", (context) => {
          context.writeTo(
            context.tokens.at(($) => $.name),
            "Awesome Person",
          )
        }),
      ],
      observe: [
        effect("the container subscriber does not update", (context) => {
          expect(
            context.valuesForSubscriber("sub-1"),
            is(arrayWith([objectWithProperty("id", equalTo("my-id"))])),
          )
        }),
        effect("the cell subscriber gets the update", (context) => {
          expect(context.valuesForSubscriber("name-sub"), is(["Cool Dude", "Awesome Person"]))
        }),
        effect("the age subscriber does not update", (context) => {
          expect(context.valuesForSubscriber("age-sub"), is([38]))
        }),
      ],
    }),

  example(testStoreContext<Container<Array<Cell<string>>, string>>())
    .description("cell created in an update function")
    .script({
      suppose: [
        fact("there is a container that creates cells when updated", (context) => {
          context.setTokens(
            container<Array<Cell<string>>, string>({
              initialValue() {
                return [this.cell("Cool Dude")]
              },
              update(name, current) {
                return { value: [...current, this.cell(name)] }
              },
            }),
          )
        }),
        fact("there is a subscriber to the container", (context) => {
          context.subscribeTo(context.tokens, "sub-1")
        }),
      ],
      perform: [
        step("a message is sent to the container", (context) => {
          context.writeTo(context.tokens, "Fun Person")
        }),
        step("there is a subscriber to the new cell", (context) => {
          context.subscribeTo(
            context.tokens.at(($) => $[1]),
            "cell-sub",
          )
        }),
        step("the new cell is updated", (context) => {
          context.writeTo(
            context.tokens.at(($) => $[1]),
            "Awesome Person",
          )
        }),
      ],
      observe: [
        effect("the cell subscriber gets the updates", (context) => {
          expect(context.valuesForSubscriber("cell-sub"), is(["Fun Person", "Awesome Person"]))
        }),
        effect("the container subscriber does not update when the cell is updated", (context) => {
          expect(context.valuesForSubscriber("sub-1").length, is(2))
        }),
      ],
    }),
  example(testStoreContext<Container<CellContext>>())
    .description("subscribing to a cell when the container is reset")
    .script({
      suppose: [
        fact("there is a container with cells", (context) => {
          context.setTokens(
            container({
              initialValue() {
                return {
                  id: "my-id",
                  name: this.cell("Cool Dude"),
                  age: this.cell(38),
                }
              },
            }),
          )
        }),
        fact("there is a subscriber to a cell", (context) => {
          context.subscribeTo(
            context.tokens.at(($) => $.name),
            "name-sub",
          )
        }),
      ],
      perform: [
        step("the cell is updated", (context) => {
          context.writeTo(
            context.tokens.at(($) => $.name),
            "Awesome Person",
          )
        }),
        step("the container is reset", (context) => {
          context.sendReset(context.tokens)
        }),
        step("the cell is updated after the reset", (context) => {
          context.writeTo(
            context.tokens.at(($) => $.name),
            "Fun Person",
          )
        }),
      ],
      observe: [
        effect(
          "the cell subscriber gets the initial value on reset and then the update",
          (context) => {
            expect(
              context.valuesForSubscriber("name-sub"),
              is(["Cool Dude", "Awesome Person", "Cool Dude", "Fun Person"]),
            )
          },
        ),
      ],
    }),
])
