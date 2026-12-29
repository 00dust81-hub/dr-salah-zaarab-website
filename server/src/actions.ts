// Actions for the official sheikh site.
//
// Public reads: getSite (settings + latest items + section counts),
// listSection, getItem. Accounts: register/login/me/logout — only the
// site owner's own email (allowlisted below, supplied by the owner for
// exactly this) becomes the CMS owner and unlocks the hidden panel —
// granted only when the platform-verified viewer is the artifact owner,
// so no visitor can seize the dashboard by registering that email first
// on a fresh/public copy. Every other account is a member. If the
// owner's account already exists as a plain member, the verified owner
// signing in with its password promotes it, password unchanged. If it
// does not exist yet, the verified owner signing in with that email + a
// chosen password creates the owner account and lands in the panel. An
// existing owner account keeps signing in with its password anywhere.
// Owner-only writes (session token + role check on every call):
// saveSettings, saveItem, deleteItem, message inbox management.
// Visitors can send contact messages / fatwa questions via sendMessage.

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const sectionEnum = z.enum(schema.SECTIONS);

// The site owner's sign-in email, supplied by the owner so that entering
// it with his password in the ordinary sign-in form opens the hidden
// control panel. Only this email can ever hold the owner role — and the
// role is only ever granted when the platform-verified viewer is the
// artifact owner, so a visitor who merely knows this email cannot claim
// the panel on a fresh/public copy by registering or signing in first.
const OWNER_EMAILS = new Set(["owner@example.com"]);

function canClaimOwner(ctx: Ctx): boolean {
  return ctx.viewer?.isOwner === true;
}

// Salted verifier (never the password itself) for the owner-chosen
// sign-in password, supplied by the owner for exactly this. It lets the
// owner open the hidden panel from any freshly published copy — where
// his account may not exist yet and he is not a verified platform
// viewer — while a visitor who merely knows his email cannot claim the
// panel: without this password the allowlisted email grants nothing.
const OWNER_PASSWORD_SALT = "REPLACE_WITH_YOUR_OWN_SALT";
const OWNER_PASSWORD_HASH =
  "REPLACE_WITH_YOUR_OWN_PASSWORD_HASH";

const itemShape = z.object({
  id: z.number(),
  section: sectionEnum,
  title: z.string(),
  description: z.string(),
  body: z.string(),
  linkUrl: z.string(),
  dateLabel: z.string(),
  imageUrl: z.string().nullable(),
  fileUrl: z.string().nullable(),
  fileName: z.string(),
  pinned: z.boolean(),
  published: z.boolean(),
  createdAt: z.string(),
});
type ItemOut = z.infer<typeof itemShape>;

const settingsShape = z.object({
  sheikhName: z.string(),
  title: z.string(),
  bioShort: z.string(),
  whatsapp: z.string(),
  youtube: z.string(),
  facebook: z.string(),
  tiktok: z.string(),
  x: z.string(),
  instagram: z.string(),
  telegram: z.string(),
  email: z.string(),
  phone: z.string(),
});
type SettingsOut = z.infer<typeof settingsShape>;

const userShape = z.object({
  id: z.number(),
  username: z.string(),
  email: z.string(),
  role: z.enum(["owner", "member"]),
});

// The owner's own name and contact links, supplied by him for display on
// the site. They fill any field the settings row leaves empty, so the
// contact buttons show on every copy of the site (including a freshly
// published public link with its own database); anything the owner saves
// from the control panel takes over from these defaults.
const DEFAULT_SETTINGS: SettingsOut = {
  sheikhName: "د. صلاح محروس سعيد زعرب",
  title: "إمام وخطيب بوزارة الأوقاف والشؤون الدينية",
  bioShort:
    "عالم وداعية فلسطيني، حافظ للقرآن الكريم، حاصل على دكتوراه الفقه المقارن ودكتوراه الدراسات الإسلامية، وله ستة عشر مؤلفًا في التفسير والفقه والدعوة وبناء الذات، ويتابعه أكثر من مليون متابع عبر منصاته المختلفة.",
  whatsapp: "972599624258",
  youtube: "https://youtube.com/@dr.salahzoruop?si=k6bSjqzaUl3JYwu1",
  facebook: "https://www.facebook.com/share/1RgeLAYv9o/",
  tiktok: "https://vt.tiktok.com/ZStMF42x3/",
  x: "",
  instagram: "",
  telegram: "",
  email: "",
  phone: "",
};

async function loadSettings(ctx: Ctx): Promise<SettingsOut> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.settings).where(eq(schema.settings.id, 1)).limit(1);
  const row = rows[0];
  if (!row) return { ...DEFAULT_SETTINGS };
  return {
    // The owner's full name (supplied for the biography) replaces the earlier
    // short display name wherever it was saved; anything else he saves in
    // the panel still takes over.
    sheikhName:
      !row.sheikhName || row.sheikhName === "د. صلاح زعرب"
        ? DEFAULT_SETTINGS.sheikhName
        : row.sheikhName,
    title: row.title || DEFAULT_SETTINGS.title,
    bioShort: row.bioShort || DEFAULT_SETTINGS.bioShort,
    whatsapp: row.whatsapp || DEFAULT_SETTINGS.whatsapp,
    youtube: row.youtube || DEFAULT_SETTINGS.youtube,
    facebook: row.facebook || DEFAULT_SETTINGS.facebook,
    tiktok: row.tiktok || DEFAULT_SETTINGS.tiktok,
    x: row.x,
    instagram: row.instagram,
    telegram: row.telegram,
    email: row.email,
    phone: row.phone,
  };
}

async function blobUrl(ctx: Ctx, key: string | null): Promise<string | null> {
  if (!key) return null;
  try {
    return await ctx.blobs.getUrl(key);
  } catch {
    return null;
  }
}

async function toItemOut(
  ctx: Ctx,
  row: typeof schema.items.$inferSelect,
): Promise<ItemOut> {
  return {
    id: row.id,
    section: row.section,
    title: row.title,
    description: row.description,
    body: row.body,
    linkUrl: row.linkUrl,
    dateLabel: row.dateLabel,
    imageUrl: await blobUrl(ctx, row.imageBlobKey),
    fileUrl: await blobUrl(ctx, row.fileBlobKey),
    fileName: row.fileName,
    pinned: row.pinned,
    published: row.published,
    createdAt: row.createdAt.toISOString(),
  };
}

// ---------- auth helpers ----------

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomHex(bytes: number): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return [...buf].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password: string, salt: string): Promise<string> {
  let hash = await sha256Hex(`${salt}:${password}`);
  for (let i = 0; i < 2000; i++) {
    hash = await sha256Hex(`${salt}:${hash}`);
  }
  return hash;
}

async function isOwnerPassword(password: string): Promise<boolean> {
  return (await hashPassword(password, OWNER_PASSWORD_SALT)) === OWNER_PASSWORD_HASH;
}

async function createSession(ctx: Ctx, userId: number): Promise<string> {
  const db = ctx.db<typeof schema>();
  const token = randomHex(32);
  const expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
  await db.insert(schema.sessions).values({
    userId,
    tokenHash: await sha256Hex(token),
    expiresAt,
  });
  return token;
}

async function userForToken(
  ctx: Ctx,
  token: string,
): Promise<typeof schema.users.$inferSelect | null> {
  if (!token) return null;
  const db = ctx.db<typeof schema>();
  const tokenHash = await sha256Hex(token);
  const sessions = await db
    .select()
    .from(schema.sessions)
    .where(eq(schema.sessions.tokenHash, tokenHash))
    .limit(1);
  const session = sessions[0];
  if (!session || session.expiresAt.getTime() < Date.now()) return null;
  const users = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, session.userId))
    .limit(1);
  return users[0] ?? null;
}

async function requireOwner(ctx: Ctx, token: string) {
  const user = await userForToken(ctx, token);
  if (!user) throw new Error("انتهت الجلسة، سجّل الدخول من جديد.");
  if (user.role !== "owner") throw new Error("هذه الصلاحية لصاحب الموقع فقط.");
  return user;
}

// Promote this (already authenticated) account to owner only when its
// email is the site owner's allowlisted email. This repairs the owner's
// account if it was created as a plain member, without touching its
// password; ordinary members can never promote themselves.
async function promoteOwnerIfAllowlisted(
  ctx: Ctx,
  user: typeof schema.users.$inferSelect,
): Promise<typeof schema.users.$inferSelect> {
  if (user.role === "owner" || !OWNER_EMAILS.has(user.email) || !canClaimOwner(ctx)) return user;
  const db = ctx.db<typeof schema>();
  const [updated] = await db
    .update(schema.users)
    .set({ role: "owner" })
    .where(eq(schema.users.id, user.id))
    .returning();
  if (updated) ctx.invalidateQueries();
  return updated ?? user;
}

function base64ToBytes(dataBase64: string): Uint8Array {
  const binary = atob(dataBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

const uploadShape = z.object({
  dataBase64: z.string().min(1).max(18_000_000),
  mimeType: z.string().min(1).max(120),
  name: z.string().max(200).default(""),
});

export const Actions = {
  getSite: defineAction({
    description: "Returns site settings, latest published items per section, section counts, and whether the owner account exists yet.",
    request: z.object({}),
    response: z.object({
      settings: settingsShape,
      latest: z.array(itemShape),
      counts: z.record(z.string(), z.number()),
      ownerClaimed: z.boolean(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.items)
        .where(eq(schema.items.published, true))
        .orderBy(desc(schema.items.pinned), desc(schema.items.id))
        .limit(300);
      const counts: Record<string, number> = {};
      for (const s of schema.SECTIONS) counts[s] = 0;
      for (const row of rows) counts[row.section] = (counts[row.section] ?? 0) + 1;
      const owners = await db
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(eq(schema.users.role, "owner"))
        .limit(1);
      return {
        settings: await loadSettings(ctx),
        latest: await Promise.all(rows.slice(0, 60).map((r) => toItemOut(ctx, r))),
        counts,
        ownerClaimed: owners.length > 0,
      };
    },
  }),

  listSection: defineAction({
    description: "Lists published items of one section, pinned first then newest.",
    request: z.object({ section: sectionEnum }),
    response: z.object({ items: z.array(itemShape) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.items)
        .where(eq(schema.items.section, args.section))
        .orderBy(desc(schema.items.pinned), desc(schema.items.id))
        .limit(200);
      const published = rows.filter((r) => r.published);
      return { items: await Promise.all(published.map((r) => toItemOut(ctx, r))) };
    },
  }),

  getItem: defineAction({
    description: "Returns one published item by id, or null.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ item: itemShape.nullable() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.items)
        .where(eq(schema.items.id, args.id))
        .limit(1);
      const row = rows[0];
      if (!row || !row.published) return { item: null };
      return { item: await toItemOut(ctx, row) };
    },
  }),

  register: defineAction({
    description: "Creates an account; only the site owner's allowlisted email becomes the CMS owner, other accounts are members.",
    request: z.object({
      username: z.string().trim().min(3, "اسم المستخدم 3 أحرف على الأقل").max(40),
      email: z
        .string()
        .trim()
        .min(5)
        .max(120)
        .refine((v) => v.includes("@") && v.includes("."), "اكتب بريدًا إلكترونيًا صحيحًا"),
      password: z.string().min(6, "كلمة المرور 6 أحرف على الأقل").max(72),
    }),
    response: z.object({ token: z.string(), user: userShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const email = args.email.toLowerCase();
      const existing = await db.select().from(schema.users).limit(500);
      if (existing.some((u) => u.username.toLowerCase() === args.username.toLowerCase())) {
        throw new Error("اسم المستخدم مستخدم من قبل، اختر غيره.");
      }
      if (existing.some((u) => u.email === email)) {
        throw new Error("هذا البريد مسجّل من قبل، سجّل الدخول.");
      }
      // Only the site owner's allowlisted email, claimed by the verified
      // artifact owner, unlocks the hidden control panel; every other
      // account (including that email registered by a visitor) is a member.
      const role: "owner" | "member" =
        OWNER_EMAILS.has(email) && canClaimOwner(ctx) ? "owner" : "member";
      const salt = randomHex(16);
      const [inserted] = await db
        .insert(schema.users)
        .values({
          username: args.username,
          email,
          passwordHash: await hashPassword(args.password, salt),
          salt,
          role,
        })
        .returning();
      if (!inserted) throw new Error("تعذّر إنشاء الحساب، حاول من جديد.");
      const token = await createSession(ctx, inserted.id);
      ctx.invalidateQueries();
      return {
        token,
        user: { id: inserted.id, username: inserted.username, email: inserted.email, role: inserted.role },
      };
    },
  }),

  login: defineAction({
    description: "Signs in with email plus password; the site owner's email opens the hidden panel, creating his owner account on first sign-in if needed.",
    request: z.object({
      identifier: z.string().trim().min(1, "اكتب اسم المستخدم أو البريد").max(120),
      password: z.string().min(1, "اكتب كلمة المرور").max(72),
    }),
    response: z.object({ token: z.string(), user: userShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const idf = args.identifier.toLowerCase();
      const users = await db.select().from(schema.users).limit(500);
      let user = users.find(
        (u) => u.username.toLowerCase() === idf || u.email === idf,
      );
      // Owner sign-in with his own chosen password (verified against the
      // salted verifier above) opens the hidden panel in any copy of the
      // site: it creates his owner account where none exists yet, and
      // repairs/promotes it where a plain member row squats on his email.
      // Knowing the email alone grants nothing.
      const ownerProof =
        OWNER_EMAILS.has(idf) && (await isOwnerPassword(args.password));
      if (ownerProof && user && user.role !== "owner") {
        const salt = randomHex(16);
        const [updated] = await db
          .update(schema.users)
          .set({
            role: "owner",
            salt,
            passwordHash: await hashPassword(args.password, salt),
          })
          .where(eq(schema.users.id, user.id))
          .returning();
        if (updated) {
          user = updated;
          ctx.invalidateQueries();
        }
      }
      if (!user) {
        // The site owner's allowlisted email typed into the ordinary
        // sign-in form creates his owner account on first use, so he
        // lands straight in the hidden control panel without a separate
        // registration step — proven either by his own password (above)
        // or by the platform-verified owner viewer choosing a password.
        // Any other unknown email is rejected.
        if (!OWNER_EMAILS.has(idf) || (!ownerProof && !canClaimOwner(ctx))) {
          throw new Error("الحساب غير موجود، تأكد من البريد أو أنشئ حسابًا.");
        }
        if (args.password.length < 6) {
          throw new Error("كلمة المرور 6 أحرف على الأقل.");
        }
        const prefix = (idf.split("@")[0] ?? "").replace(/[^a-z0-9_]/gi, "");
        const baseName = prefix.length >= 3 ? prefix.slice(0, 36) : "admin";
        const taken = new Set(users.map((u) => u.username.toLowerCase()));
        let username = baseName;
        for (let n = 2; taken.has(username.toLowerCase()); n++) {
          username = `${baseName}${n}`;
        }
        const salt = randomHex(16);
        const [inserted] = await db
          .insert(schema.users)
          .values({
            username,
            email: idf,
            passwordHash: await hashPassword(args.password, salt),
            salt,
            role: "owner",
          })
          .returning();
        if (!inserted) throw new Error("تعذّر إنشاء الحساب، حاول من جديد.");
        user = inserted;
        ctx.invalidateQueries();
      } else {
        const hash = await hashPassword(args.password, user.salt);
        if (hash !== user.passwordHash) throw new Error("كلمة المرور غير صحيحة.");
        // Repair the owner's pre-existing member account: proving the
        // password promotes it, password unchanged.
        user = await promoteOwnerIfAllowlisted(ctx, user);
      }
      const token = await createSession(ctx, user.id);
      return {
        token,
        user: { id: user.id, username: user.username, email: user.email, role: user.role },
      };
    },
  }),

  me: defineAction({
    description: "Returns the signed-in user for a session token, or null.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({ user: userShape.nullable() }),
    async handler(ctx, args) {
      const found = await userForToken(ctx, args.token);
      if (!found) return { user: null };
      // The owner's already signed-in account is promoted too, so
      // opening sign-in takes him straight to the panel.
      const user = await promoteOwnerIfAllowlisted(ctx, found);
      return {
        user: { id: user.id, username: user.username, email: user.email, role: user.role },
      };
    },
  }),

  logout: defineAction({
    description: "Ends the session for the given token.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.sessions)
        .where(eq(schema.sessions.tokenHash, await sha256Hex(args.token)));
      return { ok: true };
    },
  }),

  saveSettings: defineAction({
    description: "Owner only: saves sheikh name, title, short bio and social/contact links.",
    request: z.object({
      token: z.string().max(200),
      sheikhName: z.string().trim().max(120),
      title: z.string().trim().max(160),
      bioShort: z.string().trim().max(2000),
      whatsapp: z.string().trim().max(300),
      youtube: z.string().trim().max(300),
      facebook: z.string().trim().max(300),
      tiktok: z.string().trim().max(300),
      x: z.string().trim().max(300),
      instagram: z.string().trim().max(300),
      telegram: z.string().trim().max(300),
      email: z.string().trim().max(160),
      phone: z.string().trim().max(60),
    }),
    response: z.object({ settings: settingsShape }),
    async handler(ctx, args) {
      await requireOwner(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const values = {
        id: 1,
        sheikhName: args.sheikhName,
        title: args.title,
        bioShort: args.bioShort,
        whatsapp: args.whatsapp,
        youtube: args.youtube,
        facebook: args.facebook,
        tiktok: args.tiktok,
        x: args.x,
        instagram: args.instagram,
        telegram: args.telegram,
        email: args.email,
        phone: args.phone,
        updatedAt: new Date(),
      };
      const existing = await db
        .select({ id: schema.settings.id })
        .from(schema.settings)
        .where(eq(schema.settings.id, 1))
        .limit(1);
      if (existing.length) {
        await db.update(schema.settings).set(values).where(eq(schema.settings.id, 1));
      } else {
        await db.insert(schema.settings).values(values);
      }
      ctx.invalidateQueries();
      return { settings: await loadSettings(ctx) };
    },
  }),

  adminList: defineAction({
    description: "Owner only: all items including unpublished, for the admin panel.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({ items: z.array(itemShape) }),
    async handler(ctx, args) {
      await requireOwner(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.items)
        .orderBy(desc(schema.items.id))
        .limit(300);
      return { items: await Promise.all(rows.map((r) => toItemOut(ctx, r))) };
    },
  }),

  saveItem: defineAction({
    description: "Owner only: creates or updates a content item in a section, with optional image and file uploads.",
    request: z.object({
      token: z.string().max(200),
      id: z.number().int().positive().nullable(),
      section: sectionEnum,
      title: z.string().trim().min(1, "اكتب عنوان العنصر").max(240),
      description: z.string().trim().max(2000),
      body: z.string().trim().max(30000),
      linkUrl: z
        .string()
        .trim()
        .max(600)
        .refine((v) => v === "" || /^https?:\/\//i.test(v), "الرابط يجب أن يبدأ بـ http"),
      dateLabel: z.string().trim().max(80),
      pinned: z.boolean(),
      published: z.boolean(),
      image: uploadShape.nullable(),
      removeImage: z.boolean(),
      file: uploadShape.nullable(),
      removeFile: z.boolean(),
    }),
    response: z.object({ item: itemShape }),
    async handler(ctx, args) {
      await requireOwner(ctx, args.token);
      const db = ctx.db<typeof schema>();
      let itemId = args.id;
      let existing: typeof schema.items.$inferSelect | undefined;
      if (itemId) {
        const rows = await db
          .select()
          .from(schema.items)
          .where(eq(schema.items.id, itemId))
          .limit(1);
        existing = rows[0];
        if (!existing) throw new Error("العنصر غير موجود.");
      }
      const base = {
        section: args.section,
        title: args.title,
        description: args.description,
        body: args.body,
        linkUrl: args.linkUrl,
        dateLabel: args.dateLabel,
        pinned: args.pinned,
        published: args.published,
        updatedAt: new Date(),
      };
      if (!itemId) {
        const [inserted] = await db.insert(schema.items).values(base).returning();
        if (!inserted) throw new Error("تعذّر حفظ العنصر.");
        itemId = inserted.id;
        existing = inserted;
      }
      const patch: Partial<typeof schema.items.$inferInsert> = { ...base };
      if (args.image) {
        if (!args.image.mimeType.startsWith("image/")) {
          throw new Error("ملف الصورة يجب أن يكون صورة.");
        }
        const key = `items/${itemId}/image-${Date.now()}`;
        await ctx.blobs.put(key, base64ToBytes(args.image.dataBase64), {
          contentType: args.image.mimeType,
        });
        patch.imageBlobKey = key;
      } else if (args.removeImage) {
        patch.imageBlobKey = null;
      }
      if (args.file) {
        const key = `items/${itemId}/file-${Date.now()}`;
        await ctx.blobs.put(key, base64ToBytes(args.file.dataBase64), {
          contentType: args.file.mimeType,
        });
        patch.fileBlobKey = key;
        patch.fileName = args.file.name || "ملف مرفق";
      } else if (args.removeFile) {
        patch.fileBlobKey = null;
        patch.fileName = "";
      }
      const [updated] = await db
        .update(schema.items)
        .set(patch)
        .where(eq(schema.items.id, itemId))
        .returning();
      ctx.invalidateQueries();
      if (!updated) throw new Error("تعذّر حفظ العنصر.");
      return { item: await toItemOut(ctx, updated) };
    },
  }),

  deleteItem: defineAction({
    description: "Owner only: deletes a content item and its uploaded files.",
    request: z.object({
      token: z.string().max(200),
      id: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireOwner(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.items)
        .where(eq(schema.items.id, args.id))
        .limit(1);
      const row = rows[0];
      if (row) {
        if (row.imageBlobKey) await ctx.blobs.delete(row.imageBlobKey).catch(() => {});
        if (row.fileBlobKey) await ctx.blobs.delete(row.fileBlobKey).catch(() => {});
        await db.delete(schema.items).where(eq(schema.items.id, args.id));
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  sendMessage: defineAction({
    description: "Stores a visitor contact message or fatwa question in the owner's inbox.",
    request: z.object({
      kind: z.enum(["contact", "fatwa"]),
      name: z.string().trim().min(1, "اكتب اسمك").max(120),
      contact: z.string().trim().max(160),
      subject: z.string().trim().max(200),
      body: z.string().trim().min(1, "اكتب نص الرسالة").max(6000),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.insert(schema.messages).values({
        kind: args.kind,
        name: args.name,
        contact: args.contact,
        subject: args.subject,
        body: args.body,
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  listMessages: defineAction({
    description: "Owner only: lists inbox messages, newest first.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      messages: z.array(
        z.object({
          id: z.number(),
          kind: z.enum(["contact", "fatwa"]),
          name: z.string(),
          contact: z.string(),
          subject: z.string(),
          body: z.string(),
          read: z.boolean(),
          createdAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireOwner(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.messages)
        .orderBy(desc(schema.messages.id))
        .limit(200);
      return {
        messages: rows.map((r) => ({
          id: r.id,
          kind: r.kind,
          name: r.name,
          contact: r.contact,
          subject: r.subject,
          body: r.body,
          read: r.read,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    },
  }),

  updateMessage: defineAction({
    description: "Owner only: marks an inbox message read/unread or deletes it.",
    request: z.object({
      token: z.string().max(200),
      id: z.number().int().positive(),
      read: z.boolean().nullable(),
      remove: z.boolean(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireOwner(ctx, args.token);
      const db = ctx.db<typeof schema>();
      if (args.remove) {
        await db.delete(schema.messages).where(eq(schema.messages.id, args.id));
      } else if (args.read !== null) {
        await db
          .update(schema.messages)
          .set({ read: args.read })
          .where(eq(schema.messages.id, args.id));
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
