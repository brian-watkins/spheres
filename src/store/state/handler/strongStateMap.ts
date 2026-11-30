import { StateMap, State, TokenOrigin } from "../../tokenRegistry.js"
import { withTokenOrigin } from "../tokenOrigin.js"

export class StrongStateMap<Key, S extends State<any>> implements StateMap<Key, S> {
  private registry = new Map<Key, S>()

  constructor(
    private generator: (id: Key) => S,
    private origin: TokenOrigin | undefined,
  ) {}

  get(key: Key): S {
    let item = this.registry.get(key)
    if (item === undefined) {
      item = withTokenOrigin(this.origin, () => this.generator(key))
      this.registry.set(key, item)
    }
    return item
  }
}
