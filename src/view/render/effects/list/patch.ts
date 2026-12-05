import { PatchResult, VirtualItem } from "./virtualItem.js"

export enum ListUpdateType {
  Insert,
  Delete,
  Change,
}

export interface ListInsert {
  type: ListUpdateType.Insert
  data: any
  before: VirtualItem
  index: number
}

export interface ListChangeItem {
  type: ListUpdateType.Change
  item: VirtualItem
  data: any
  index: number
}

export interface ListDelete {
  type: ListUpdateType.Delete
  item: VirtualItem
}

export type ListUpdate = ListInsert | ListDelete | ListChangeItem

export class ListPatch {
  readonly updates: Array<ListUpdate> = []
  index: number = 0
  someItemRemainsInPlace: boolean = false
  someItemMoves: boolean = false

  private itemCache: Map<any, VirtualItem> = new Map()

  addUpdate(update: ListUpdate) {
    this.updates.push(update)
  }

  getItem(key: any): VirtualItem | undefined {
    return this.itemCache.get(key)
  }

  setItem(item: VirtualItem) {
    this.itemCache.set(item.key, item)
  }

  get replacingAllItems(): boolean {
    return !this.someItemRemainsInPlace && !this.someItemMoves
  }

  get onlyAppendingItems(): boolean {
    return this.updates.length === 0
  }

  scan(first: VirtualItem | undefined, data: ReadonlyArray<any>) {
    let item: VirtualItem | undefined = first
    let index = 0
    let someItemRemainsInPlace = false
    while (item !== undefined) {
      switch (nextAction(item, data, index)) {
        case ScanAction.Keep:
          someItemRemainsInPlace = true
          if (item.index !== index) {
            item.updateIndex(index)
          }
          item = item.next
          index = index + 1
          break
        case ScanAction.Insert:
          this.addInsert(item, data[index], index)
          index = index + 1
          break
        case ScanAction.Delete:
          this.addDelete(item)
          item = item.next
          break
        case ScanAction.Change:
          this.addChange(item, data, index)
          item = item.next
          index = index + 1
          break
      }
    }

    this.index = index
    this.someItemRemainsInPlace = someItemRemainsInPlace
  }

  private addInsert(before: VirtualItem, data: any, index: number) {
    this.addUpdate({
      type: ListUpdateType.Insert,
      data,
      before,
      index,
    })
  }

  private addDelete(item: VirtualItem) {
    item.patchResult = PatchResult.Delete
    this.setItem(item)
    this.addUpdate({
      type: ListUpdateType.Delete,
      item,
    })

    if (item.next !== undefined) {
      this.setItem(item.next)
    }
  }

  private addChange(item: VirtualItem, data: ReadonlyArray<any>, index: number) {
    this.addUpdate({
      type: ListUpdateType.Change,
      item,
      data: data[index],
      index,
    })

    this.setItem(item)
    item.patchResult = PatchResult.Replace

    if (item.next !== undefined && item.next.key === data[index + 1]) {
      this.setItem(item.next)
    }
  }

  scanForItemsToRemove(data: ReadonlyArray<any>): Array<VirtualItem> {
    for (let x = this.index; x < data.length; x++) {
      this.surviveIfCached(data[x])
    }

    const itemsToRemove: Array<VirtualItem> = []
    for (const update of this.updates) {
      switch (update.type) {
        case ListUpdateType.Change:
        case ListUpdateType.Insert:
          this.surviveIfCached(update.data)
          break
        case ListUpdateType.Delete:
          itemsToRemove.push(update.item)
          break
      }
    }

    return itemsToRemove
  }

  private surviveIfCached(key: any) {
    const item = this.getItem(key)
    if (item !== undefined) {
      this.someItemMoves = true
      item.patchResult = PatchResult.Survive
    }
  }
}

enum ScanAction {
  Keep,
  Insert,
  Delete,
  Change,
}

function nextAction(item: VirtualItem, data: ReadonlyArray<any>, index: number): ScanAction {
  // ran out of new data, so delete
  if (index >= data.length) return ScanAction.Delete
  // there is a match, so keep it in place
  if (item.key === data[index]) return ScanAction.Keep
  // the next data matches this item, so insert before it to get back on track
  if (item.key === data[index + 1]) return ScanAction.Insert
  // the next item matches this data, so delete this one to get back on track
  if (data[index] === item.next?.key) return ScanAction.Delete
  // by default, change the item in this slot
  return ScanAction.Change
}
