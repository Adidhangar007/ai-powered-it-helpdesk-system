import {
  pgTable,
  serial,
  varchar,
  text,
  timestamp,
  boolean,
  integer,
  jsonb,
  pgEnum,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ─── Enums ───────────────────────────────────────────────────────────────────
export const roleEnum = pgEnum("role", ["EMPLOYEE", "TECHNICIAN", "ADMIN"]);

export const categoryEnum = pgEnum("category", [
  "NETWORK",
  "HARDWARE",
  "SOFTWARE",
  "APPLICATION",
  "ACCESS",
  "SECURITY",
  "OTHER",
]);

export const priorityEnum = pgEnum("priority", [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
]);

export const statusEnum = pgEnum("status", [
  "OPEN",
  "ASSIGNED",
  "IN_PROGRESS",
  "PENDING",
  "RESOLVED",
  "CLOSED",
]);

// ─── Tables ──────────────────────────────────────────────────────────────────
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  fullName: varchar("full_name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: roleEnum("role").notNull().default("EMPLOYEE"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const tickets = pgTable(
  "tickets",
  {
    id: serial("id").primaryKey(),
    ticketNumber: varchar("ticket_number", { length: 20 }).notNull().unique(),
    title: varchar("title", { length: 500 }).notNull(),
    description: text("description").notNull(),
    category: categoryEnum("category").notNull().default("OTHER"),
    priority: priorityEnum("priority").notNull().default("MEDIUM"),
    status: statusEnum("status").notNull().default("OPEN"),
    createdBy: integer("created_by")
      .notNull()
      .references(() => users.id),
    assignedTo: integer("assigned_to").references(() => users.id),
    aiSummary: text("ai_summary"),
    aiSeverity: varchar("ai_severity", { length: 20 }),
    aiRootCause: text("ai_root_cause"),
    aiRecommendations: text("ai_recommendations"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at"),
  },
  (t) => [
    index("tickets_status_idx").on(t.status),
    index("tickets_priority_idx").on(t.priority),
    index("tickets_created_by_idx").on(t.createdBy),
    index("tickets_assigned_to_idx").on(t.assignedTo),
  ]
);

export const comments = pgTable("comments", {
  id: serial("id").primaryKey(),
  ticketId: integer("ticket_id")
    .notNull()
    .references(() => tickets.id, { onDelete: "cascade" }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  comment: text("comment").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const aiDiagnoses = pgTable("ai_diagnoses", {
  id: serial("id").primaryKey(),
  ticketId: integer("ticket_id")
    .notNull()
    .references(() => tickets.id, { onDelete: "cascade" }),
  provider: varchar("provider", { length: 100 }).notNull(),
  model: varchar("model", { length: 255 }).notNull(),
  inputText: text("input_text").notNull(),
  resultJson: jsonb("result_json").notNull(),
  createdBy: integer("created_by")
    .notNull()
    .references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const activityLogs = pgTable("activity_logs", {
  id: serial("id").primaryKey(),
  ticketId: integer("ticket_id")
    .notNull()
    .references(() => tickets.id, { onDelete: "cascade" }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  action: varchar("action", { length: 255 }).notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ─── Relations ────────────────────────────────────────────────────────────────
export const usersRelations = relations(users, ({ many }) => ({
  createdTickets: many(tickets, { relationName: "createdTickets" }),
  assignedTickets: many(tickets, { relationName: "assignedTickets" }),
  comments: many(comments),
  activityLogs: many(activityLogs),
  aiDiagnoses: many(aiDiagnoses),
}));

export const ticketsRelations = relations(tickets, ({ one, many }) => ({
  creator: one(users, {
    fields: [tickets.createdBy],
    references: [users.id],
    relationName: "createdTickets",
  }),
  assignee: one(users, {
    fields: [tickets.assignedTo],
    references: [users.id],
    relationName: "assignedTickets",
  }),
  comments: many(comments),
  aiDiagnoses: many(aiDiagnoses),
  activityLogs: many(activityLogs),
}));

export const commentsRelations = relations(comments, ({ one }) => ({
  ticket: one(tickets, {
    fields: [comments.ticketId],
    references: [tickets.id],
  }),
  user: one(users, {
    fields: [comments.userId],
    references: [users.id],
  }),
}));

export const aiDiagnosesRelations = relations(aiDiagnoses, ({ one }) => ({
  ticket: one(tickets, {
    fields: [aiDiagnoses.ticketId],
    references: [tickets.id],
  }),
  creator: one(users, {
    fields: [aiDiagnoses.createdBy],
    references: [users.id],
  }),
}));

export const activityLogsRelations = relations(activityLogs, ({ one }) => ({
  ticket: one(tickets, {
    fields: [activityLogs.ticketId],
    references: [tickets.id],
  }),
  user: one(users, {
    fields: [activityLogs.userId],
    references: [users.id],
  }),
}));

// ─── Types ────────────────────────────────────────────────────────────────────
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Ticket = typeof tickets.$inferSelect;
export type NewTicket = typeof tickets.$inferInsert;
export type Comment = typeof comments.$inferSelect;
export type NewComment = typeof comments.$inferInsert;
export type AiDiagnosis = typeof aiDiagnoses.$inferSelect;
export type NewAiDiagnosis = typeof aiDiagnoses.$inferInsert;
export type ActivityLog = typeof activityLogs.$inferSelect;
export type NewActivityLog = typeof activityLogs.$inferInsert;
