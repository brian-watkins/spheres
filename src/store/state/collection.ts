import {
  StateMap,
  StateMapToken,
  createStateMap,
  State,
  tokenOrigin,
  TokenOrigin,
  TokenRegistry,
} from "../tokenRegistry.js"
import { StrongStateMap } from "./handler/strongStateMap.js"
import { getTokenOrigin } from "./tokenOrigin.js"
import { stateTokenHandle, StateTokenHandle } from "./stateReference.js"

export interface CollectionInitializer<Key, S extends State<any>> {
  generator: (id: Key) => S
  name?: string
}

export function collection<Key, S extends State<any>>(
  initializer: CollectionInitializer<Key, S> | ((id: Key) => S),
): Collection<Key, S> {
  return typeof initializer === "function"
    ? new Collection(undefined, initializer)
    : new Collection(initializer.name, initializer.generator)
}

export class Collection<Key, S extends State<any>> {
  private collectionToken: CollectionToken<Key, S>

  constructor(name: string | undefined, generator: (id: Key) => S) {
    this.collectionToken = new CollectionToken(name, generator)
  }

  token(key: Key): StateTokenHandle<S> {
    return stateTokenHandle(this.collectionToken, key)
  }
}

class CollectionToken<Key, S extends State<any>> implements StateMapToken<Key, S> {
  [tokenOrigin]: TokenOrigin | undefined = getTokenOrigin()

  constructor(
    readonly name: string | undefined,
    private generator: (id: Key) => S,
  ) {}

  [createStateMap](_: TokenRegistry): StateMap<Key, S> {
    return new StrongStateMap<Key, S>(this.generator, this[tokenOrigin])
  }

  toString() {
    return this.name ?? "collection"
  }
}
