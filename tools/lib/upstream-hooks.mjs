// Loaded before an original test script. Its migrator also creates this project's own tables,
// so the original scripts run here without being edited.
import { registerHooks } from "node:module";
const wrapper = new URL("./upstream-migrator.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "drizzle-orm/node-postgres/migrator" && context.parentURL !== wrapper) return { url: wrapper, format: "module", shortCircuit: true };
    return next(specifier, context);
  },
});
