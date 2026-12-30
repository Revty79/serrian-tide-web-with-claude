import assert from "node:assert/strict";
import { test } from "node:test";
import { isForPeople, offerMessages, restoreMessages } from "../../src/platform/messages";

// Separate classes stand in for the server's and the browser's Error, so this process keeps its own.
class ServerError extends Error {}
class BrowserError extends Error {}
offerMessages(ServerError.prototype); restoreMessages(BrowserError.prototype);
/** What Next.js and React do in a production build. */
function send(error: Error) {
  const onServer = error as Error & { digest?: string }, sent = onServer.digest || (onServer.digest = "1288108709");
  const received = new BrowserError("Minified React error #441; visit https://react.dev/errors/441") as Error & { digest?: string };
  received.digest = JSON.parse(JSON.stringify(sent));
  return received;
}

test("a refusal reaches the person as it was written", () => {
  for (const text of ["This Campaign has no allowed Races, so a legal random Character cannot be generated.", "You’re not a member of “The Drowned Bell”."])
    assert.equal(send(new ServerError(text)).message, text);
});
test("technical details stay on the server", () => {
  const database = Object.assign(new ServerError("Duplicate key value violates a constraint."), { code: "23505" });
  const named = new ServerError("Cannot read the thing."); named.name = "TypeError";
  for (const error of [database, named, new ServerError("connect ECONNREFUSED 127.0.0.1:55432"), new ServerError("Failed query: select * from \"user\"\nparams: 1"),
    new ServerError("Could not open D:\\site\\storage\\file."), new ServerError("Set DATABASE_URL first."), new ServerError("See postgresql://name:password@host.")]) {
    assert.equal(isForPeople(error), false, error.message);
    const { message, digest } = send(error);
    assert.equal(digest, "1288108709");
    assert.equal(message, "Something went wrong. Reload the page and check before you try again. Reference: 1288108709");
  }
});
test("the framework's own signals pass through unchanged", () => {
  const redirect = new ServerError("NEXT_REDIRECT") as Error & { digest?: string };
  redirect.digest = "NEXT_REDIRECT;replace;/login;307;";
  assert.equal(send(redirect).digest, "NEXT_REDIRECT;replace;/login;307;");
});
