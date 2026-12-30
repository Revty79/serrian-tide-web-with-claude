import { pgSchema } from "drizzle-orm/pg-core";

/**
 * Everything this project adds lives in its own database schema. The functional
 * site's tables stay exactly as that site defines them, so its future migrations
 * and existing data can be brought in without translation.
 */
export const platform = pgSchema("platform");
