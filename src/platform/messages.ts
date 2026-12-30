/**
 * Carries a refusal from the server to the person who caused it.
 *
 * In a production build Next.js hides the message of every error a server action or page throws, and
 * people see "Minified React error #441". Only an error's `digest` reaches the browser. The screens from the
 * original site show thrown messages in hundreds of places, so this mends all of them at once: on the
 * server a message written for people travels as the digest, and in the browser it is put back.
 */
const MARK = "serrian-message:";
const SENTENCE = /^[\p{Lu}\p{N}“"‘'][^\n]{2,600}[.!?…”"]$/u;
/** Set on errors from the database, the operating system and validation libraries. */
const TECHNICAL = ["code", "errno", "severity", "issues", "query"];
const PRIVATE = /:\/\/|\b[A-Za-z]:\\|\/(?:src|usr|home|var|srv|node_modules|chunks)\/|\b(?:postgres|DATABASE_URL|BETTER_AUTH|SERRIAN_)/i;
const OWN_NAMES = new Set(["Error", "ChatError", "MechanicsValidationError", "CombatPausedError"]);

/** True for a sentence this project wrote. Anything from a library, or with a path or address in it, stays hidden. */
export const isForPeople = (error: Error) => typeof error.message === "string" && OWN_NAMES.has(error.name)
  && SENTENCE.test(error.message) && !PRIVATE.test(error.message) && !TECHNICAL.some(key => key in error);

const own = (error: Error, key: "digest" | "message", value: unknown, enumerable = false) =>
  Object.defineProperty(error, key, { value, enumerable, writable: true, configurable: true });

/** On the server. Next.js keeps a digest an error already has, and works one out for the rest as usual. */
export function offerMessages(target: object = Error.prototype) {
  Object.defineProperty(target, "digest", {
    configurable: true,
    get(this: Error) { return isForPeople(this) ? MARK + this.message : undefined; },
    set(this: Error, value: unknown) { own(this, "digest", value, true); },
  });
}

/** In the browser. React creates its general error, then sets the digest it received. */
export function restoreMessages(target: object = Error.prototype) {
  Object.defineProperty(target, "digest", {
    configurable: true,
    get() { return undefined; },
    set(this: Error, value: unknown) {
      const text = typeof value === "string" ? value : "";
      own(this, "digest", text.startsWith(MARK) ? "message" : value, true);
      if (text.startsWith(MARK)) own(this, "message", text.slice(MARK.length));
      else if (/^\d/.test(text) && /React error #|omitted in production/.test(this.message)) own(this, "message", `Something went wrong. Reload the page and check before you try again. Reference: ${text}`);
    },
  });
}
