// Drizzle schema for the official sheikh site.
//
// Tables:
// - settings: singleton row (id=1) with the sheikh's name/title/bio/socials,
//   editable from the admin panel. Created lazily by actions, never seeded
//   with invented content.
// - items: CMS content rows, one `section` per site page. Starts empty —
//   the owner adds lectures/sermons/articles/... later from the admin.
// - users / sessions: accounts. Only the site owner's allowlisted email
//   gets role "owner" and unlocks the hidden CMS; all other accounts are
//   members. The owner's account is promoted on sign-in if it was created
//   as a member, and created on first sign-in if it does not exist yet.
// - messages: contact-form and fatwa-question submissions for the inbox.

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const SECTIONS = [
  "bio",
  "lectures",
  "sermons",
  "lessons",
  "articles",
  "books",
  "fatwas",
  "audio",
  "video",
  "news",
  "photos",
  "faq",
] as const;
export type Section = (typeof SECTIONS)[number];

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  sheikhName: text("sheikh_name").notNull().default(""),
  title: text("title").notNull().default(""),
  bioShort: text("bio_short").notNull().default(""),
  whatsapp: text("whatsapp").notNull().default(""),
  youtube: text("youtube").notNull().default(""),
  facebook: text("facebook").notNull().default(""),
  tiktok: text("tiktok").notNull().default(""),
  x: text("x").notNull().default(""),
  instagram: text("instagram").notNull().default(""),
  telegram: text("telegram").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const items = sqliteTable("items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  section: text("section", { enum: SECTIONS }).notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  body: text("body").notNull().default(""),
  linkUrl: text("link_url").notNull().default(""),
  dateLabel: text("date_label").notNull().default(""),
  imageBlobKey: text("image_blob_key"),
  fileBlobKey: text("file_blob_key"),
  fileName: text("file_name").notNull().default(""),
  pinned: integer("pinned", { mode: "boolean" }).notNull().default(false),
  published: integer("published", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  salt: text("salt").notNull(),
  role: text("role", { enum: ["owner", "member"] }).notNull().default("member"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const sessions = sqliteTable("sessions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const messages = sqliteTable("messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind", { enum: ["contact", "fatwa"] }).notNull(),
  name: text("name").notNull(),
  contact: text("contact").notNull().default(""),
  subject: text("subject").notNull().default(""),
  body: text("body").notNull(),
  read: integer("read", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
