import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./auth-schema";

export const serrianRole = pgEnum("serrian_role", [
  "admin",
  "god",
  "player",
]);

export const userRole = pgTable(
  "user_role",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),

    role: serrianRole("role").notNull(),

    // G.O.D. access that came with a membership or a purchase. Access given by hand counts as the G.O.D. level itself.
    included: boolean("included").notNull().default(false),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.userId, table.role],
    }),

    index("user_role_user_id_idx").on(table.userId),
  ],
);

export const userRoleRelations = relations(userRole, ({ one }) => ({
  user: one(user, {
    fields: [userRole.userId],
    references: [user.id],
  }),
}));

export type SerrianRole = (typeof serrianRole.enumValues)[number];