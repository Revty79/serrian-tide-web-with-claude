// Only the test site loads this (tools/test-server.mjs). What would go to Resend is written down here instead, and the journeys read it.
import { appendFileSync } from "node:fs";

const real = globalThis.fetch;
globalThis.fetch = async (to, options) => {
  if (!String(to).startsWith("https://api.resend.com/")) return real(to, options);
  appendFileSync(process.env.SERRIAN_TEST_MAILBOX, options.body + "\n");
  return Response.json({ id: "kept-here" });
};
