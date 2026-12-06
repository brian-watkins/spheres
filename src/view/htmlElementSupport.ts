import {
  BasicElementConfigSupport,
  ElementConfig,
  ElementConfigSupport,
  ElementSupport,
} from "./elementSupport.js"

export class HTMLElementSupport implements ElementSupport {
  private configSupport = new PropertyConfigSupport(
    { class: "className", checked: "checked" },
    new BasicElementConfigSupport(),
  )
  private valueConfigSupport = new PropertyConfigSupport({ value: "value" }, this.configSupport)

  createElement(tag: string): Element {
    return document.createElement(tag)
  }

  getConfigSupport(tag: string): ElementConfigSupport {
    switch (tag) {
      case "input":
      case "textarea":
        return this.valueConfigSupport
      default:
        return this.configSupport
    }
  }
}

class PropertyConfigSupport implements ElementConfigSupport {
  private properties: Map<string, string>

  constructor(
    properties: Record<string, string>,
    private next: ElementConfigSupport,
  ) {
    this.properties = new Map(Object.entries(properties))
  }

  configure(config: ElementConfig, name: string, args: Array<any>): void {
    const property = this.properties.get(name)
    if (property !== undefined) {
      config.property(property, args[0])
      return
    }

    this.next.configure(config, name, args)
  }
}
