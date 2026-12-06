type AbstractClass = abstract new (...args: any) => any

type MissingMethod = (target: any, name: string | symbol, receiver: any) => (...args: any) => any

export function extendWithDefaultMethod<C extends AbstractClass>(
  baseClass: C,
  missingMethod: MissingMethod,
): C {
  return new Proxy(baseClass, {
    construct(targetClass, args, newInstanceClass) {
      const obj = Reflect.construct(targetClass, args, newInstanceClass)
      return new Proxy(obj, {
        get: function (target, prop, receiver) {
          if (Reflect.has(obj, prop)) {
            return Reflect.get(target, prop, receiver)
          }
          return missingMethod(target, prop, receiver)
        },
      })
    },
  })
}
