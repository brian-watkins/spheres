import { container } from "@store/index"

// Text from an untrusted source, like a user's message, with characters that have a special meaning
// in a script and that tries to run scripts of its own -- by closing a string that contains it and
// by closing a script tag that contains it
export const UNTRUSTED_TEXT = `It's in C:\\new
');window.__untrustedScriptRan = true;('</script><script>window.__untrustedScriptRan = true</script>`

export const message = container({ initialValue: UNTRUSTED_TEXT })
