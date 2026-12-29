import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fileToBase64 } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import sheikhImg from "./assets/sheikh.jpg";
import sheikhSmall from "./assets/sheikh-small.jpg";
import {
  BookMarked,
  BookOpen,
  CalendarDays,
  ChevronRight,
  CircleHelp,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Facebook,
  GraduationCap,
  Headphones, Images,
  Inbox,
  Instagram,
  Landmark,
  Library,
  LogIn,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  MessagesSquare,
  Mic,
  MonitorPlay,
  Newspaper,
  Pencil,
  Phone,
  Pin,
  Play,
  Plus,
  Scale,
  ScrollText,
  Search,
  Send,
  Settings,
  Trash2,
  UserRound,
  X,
  Youtube,
  type LucideIcon
} from "lucide-react";

const FIELDS = actionFields<typeof Actions>();

type Site = ApiResponse<typeof api, "getSite">;
type Item = Site["latest"][number];
type Settings = Site["settings"];
type SectionKey = Item["section"];
type User = NonNullable<ApiResponse<typeof api, "me">["user"]>;

const SECTIONS: { key: SectionKey; label: string; blurb: string; icon: LucideIcon }[] = [
  { key: "bio", label: "السيرة الذاتية", blurb: "نشأة الشيخ ومسيرته العلمية", icon: UserRound },
  { key: "lectures", label: "المحاضرات", blurb: "محاضرات عامة ودروس مفتوحة", icon: Mic },
  { key: "sermons", label: "الخطب", blurb: "خطب الجمعة والمناسبات", icon: Landmark },
  { key: "lessons", label: "الدروس والسلاسل", blurb: "سلاسل علمية مرتبة", icon: GraduationCap },
  { key: "articles", label: "المقالات", blurb: "مقالات وكلمات مكتوبة", icon: Newspaper },
  { key: "books", label: "الكتب والمؤلفات", blurb: "مؤلفات الشيخ ورسائله", icon: Library },
  { key: "fatwas", label: "الفتاوى", blurb: "فتاوى وأجوبة شرعية", icon: Scale },
  { key: "audio", label: "الصوتيات", blurb: "تسجيلات صوتية للاستماع", icon: Headphones },
  { key: "video", label: "المرئيات", blurb: "دروس ومقاطع مرئية", icon: MonitorPlay },
  { key: "news", label: "الأخبار والمواعيد", blurb: "جديد النشاطات والمواعيد", icon: CalendarDays },
  { key: "photos", label: "الصور", blurb: "صور من اللقاءات والنشاطات", icon: Images },
  { key: "faq", label: "الأسئلة الشائعة", blurb: "أجوبة عن أكثر الأسئلة تكرارًا", icon: CircleHelp },
];

const sectionMeta = (key: SectionKey) =>
  SECTIONS.find((s) => s.key === key) ?? {
    key,
    label: key,
    blurb: "",
    icon: BookOpen,
  };

type Route =
  | { name: "home" }
  | { name: "section"; section: SectionKey }
  | { name: "item"; id: number }
  | { name: "contact" }
  | { name: "login" }
  | { name: "admin" }
  | { name: "search"; q: string };

function parseHash(): Route {
  const raw = window.location.hash.replace(/^#\/?/, "");
  const [path = "", query = ""] = raw.split("?");
  const parts = path.split("/").filter(Boolean);
  if (parts[0] === "section" && parts[1]) {
    const found = SECTIONS.find((s) => s.key === parts[1]);
    if (found) return { name: "section", section: found.key };
  }
  if (parts[0] === "item" && parts[1]) {
    const id = Number(parts[1]);
    if (Number.isFinite(id) && id > 0) return { name: "item", id };
  }
  if (parts[0] === "contact") return { name: "contact" };
  if (parts[0] === "login") return { name: "login" };
  if (parts[0] === "admin") return { name: "admin" };
  if (parts[0] === "search") {
    return { name: "search", q: new URLSearchParams(query).get("q") ?? "" };
  }
  return { name: "home" };
}

function navigate(hash: string) {
  if (window.location.hash === hash) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  } else {
    window.location.hash = hash;
  }
}
const goHome = () => navigate("#/");
const goSection = (s: SectionKey) => navigate(`#/section/${s}`);
const goItem = (id: number) => navigate(`#/item/${id}`);

const TOKEN_KEY = "sheikh-site-token";

// Server errors are already Arabic and definitive (wrong password, taken
// email…). Anything else — a lost confirmation on a weak connection, a
// network drop — arrives as an English transport message; never show that
// raw to the visitor, and treat it as retryable instead of final.
const ARABIC_RE = /[\u0600-\u06FF]/;

function arabicError(e: unknown, fallback: string): string {
  const msg = e instanceof Error ? e.message : "";
  if (msg && ARABIC_RE.test(msg)) return msg;
  if (/could not confirm|confirm the result/i.test(msg)) {
    return "لم يصل تأكيد من الموقع بسبب ضعف الاتصال. اضغط الزر مرة ثانية، وإذا كنت قد سجّلت دخولك قبل قليل فحدّث الصفحة.";
  }
  if (/fetch|network|offline|timeout|timed out|load failed/i.test(msg)) {
    return "الاتصال ضعيف أو انقطع. تأكد من الإنترنت وحاول من جديد.";
  }
  return fallback;
}

function isTransportError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : "";
  return !ARABIC_RE.test(msg);
}

function todayLabels(): { hijri: string; gregorian: string } {
  const now = new Date();
  let hijri = "";
  try {
    hijri = new Intl.DateTimeFormat("ar-SA-u-ca-islamic", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(now);
  } catch {
    hijri = "";
  }
  const gregorian = new Intl.DateTimeFormat("ar-EG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);
  return { hijri, gregorian };
}

// TikTok has no Lucide brand icon, so its note glyph is drawn inline.
function TiktokIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
    </svg>
  );
}

type SocialIcon = LucideIcon | typeof TiktokIcon;

function socialLinks(settings: Settings) {
  const wa = settings.whatsapp.trim();
  const waHref = wa
    ? /^https?:\/\//i.test(wa)
      ? wa
      : `https://wa.me/${wa.replace(/[^0-9]/g, "")}`
    : "";
  const links: { label: string; href: string; icon: SocialIcon; color: string }[] = [];
  if (settings.youtube.trim()) links.push({ label: "يوتيوب", href: settings.youtube.trim(), icon: Youtube, color: "#e62117" });
  if (settings.facebook.trim()) links.push({ label: "فيسبوك", href: settings.facebook.trim(), icon: Facebook, color: "#1877f2" });
  if (settings.tiktok.trim()) links.push({ label: "تيك توك", href: settings.tiktok.trim(), icon: TiktokIcon, color: "#111111" });
  if (waHref) links.push({ label: "واتساب", href: waHref, icon: MessageCircle, color: "#25a55f" });
  if (settings.instagram.trim()) links.push({ label: "إنستغرام", href: settings.instagram.trim(), icon: Instagram, color: "#c13584" });
  if (settings.telegram.trim()) links.push({ label: "تيليغرام", href: settings.telegram.trim(), icon: Send, color: "#229ed9" });
  if (settings.x.trim()) links.push({ label: "منصة إكس", href: settings.x.trim(), icon: MessagesSquare, color: "#333333" });
  if (settings.email.trim()) links.push({ label: "البريد الإلكتروني", href: `mailto:${settings.email.trim()}`, icon: Mail, color: "#5a3d2b" });
  if (settings.phone.trim()) links.push({ label: "الهاتف", href: `tel:${settings.phone.trim()}`, icon: Phone, color: "#5a3d2b" });
  return links;
}

// Small pretty circular contact buttons in each network's own color;
// `withLabels` adds the network's name under its circle (home page).
function SocialRow({
  settings,
  dark = false,
  withLabels = false,
}: {
  settings: Settings;
  dark?: boolean;
  withLabels?: boolean;
}) {
  const links = socialLinks(settings);
  if (!links.length) return null;
  return (
    <div className={`flex flex-wrap items-start ${withLabels ? "justify-center gap-4 sm:gap-5" : "gap-2.5"}`}>
      {links.map((l) => (
        <a
          key={l.label}
          href={l.href}
          target="_blank"
          rel="noreferrer"
          aria-label={l.label}
          title={l.label}
          className="group flex flex-col items-center gap-1.5"
        >
          <span
            className={`flex items-center justify-center rounded-full text-white shadow-md ring-2 transition group-hover:-translate-y-0.5 group-hover:shadow-lg ${
              withLabels ? "h-14 w-14" : "h-11 w-11"
            } ${dark ? "ring-[var(--gold)]/50" : "ring-white"}`}
            style={{ backgroundColor: l.color }}
          >
            <l.icon size={withLabels ? 26 : 20} />
          </span>
          {withLabels && (
            <span className={`text-xs font-bold ${dark ? "text-[#e9dfc8]" : "text-[var(--accent)]"}`}>
              {l.label}
            </span>
          )}
        </a>
      ))}
    </div>
  );
}


// Tiny hand-drawn vector "picture" for every section button: an expressive
// miniature scene (minbar, open book, scales, headphones…) in the site's
// navy/gold/brown palette. Inline SVG = zero image download, so each button
// paints instantly even on a very weak connection, and never a single letter.
type ArtKey = SectionKey | "contact" | "home";
function SectionArt({ art, className = "h-12 w-16" }: { art: ArtKey; className?: string }) {
  const gold = "#d9b45c", cream = "#fdf6e3", brown = "#8a5a33", navy = "#22303f";
  const scene: Record<ArtKey, React.ReactNode> = {
    bio: (<><circle cx="32" cy="17" r="7" fill={cream}/><path d="M18 42c2-9 8-13 14-13s12 4 14 13z" fill={brown}/><path d="M25 10c4-3 10-3 14 0l-2 5H27z" fill={gold}/><rect x="44" y="30" width="10" height="13" rx="1.5" fill={gold}/><path d="M47 34h4M47 38h4" stroke={navy} strokeWidth="1.6"/></>),
    lectures: (<><rect x="28" y="7" width="8" height="16" rx="4" fill={gold}/><path d="M22 18a10 10 0 0 0 20 0M32 28v8M24 40h16" stroke={cream} strokeWidth="2.6" fill="none" strokeLinecap="round"/><circle cx="14" cy="36" r="4" fill={cream}/><circle cx="50" cy="36" r="4" fill={cream}/><path d="M8 44c1-4 4-6 6-6s5 2 6 6M44 44c1-4 4-6 6-6s5 2 6 6" fill={brown}/></>),
    sermons: (<><path d="M14 44V22l10-8v30z" fill={brown}/><path d="M24 44V14l8 6v24z" fill={gold}/><path d="M32 44h18l-4-8H36zM36 36h12l-3-7h-6z" fill={cream}/><circle cx="28" cy="9" r="3" fill={gold}/><path d="M10 44h44" stroke={gold} strokeWidth="2.4" strokeLinecap="round"/></>),
    lessons: (<><path d="M32 14c-5-4-12-5-19-3v27c7-2 14-1 19 3 5-4 12-5 19-3V11c-7-2-14-1-19 3z" fill={cream}/><path d="M32 14v27" stroke={brown} strokeWidth="2"/><path d="M17 18c4-1 8 0 11 2M17 25c4-1 8 0 11 2M36 20c3-2 7-3 11-2M36 27c3-2 7-3 11-2" stroke={gold} strokeWidth="1.8" fill="none"/><path d="M18 8l14-4 14 4-14 4z" fill={gold}/><path d="M46 8v7" stroke={gold} strokeWidth="2"/></>),
    articles: (<><rect x="16" y="7" width="28" height="36" rx="2" fill={cream}/><path d="M21 15h18M21 21h18M21 27h12" stroke={brown} strokeWidth="2.2" strokeLinecap="round"/><path d="M44 38c6-8 8-15 8-22-7 1-14 5-19 12l-3 9 9-2c2 0 4 1 5 3z" fill={gold}/></>),
    books: (<><rect x="14" y="34" width="36" height="8" rx="2" fill={brown}/><rect x="17" y="25" width="32" height="8" rx="2" fill={gold}/><rect x="20" y="16" width="28" height="8" rx="2" fill={cream}/><path d="M24 20h14M22 29h16M20 38h18" stroke={navy} strokeWidth="1.8"/><path d="M44 7l3 5-3 5-3-5z" fill={gold}/></>),
    fatwas: (<><path d="M32 8v30M20 42h24M14 16h36" stroke={gold} strokeWidth="2.6" strokeLinecap="round"/><circle cx="32" cy="8" r="3.4" fill={gold}/><path d="M14 16l-6 11h12zM50 16l-6 11h12z" fill={cream}/><path d="M6 27a8 5 0 0 0 16 0M42 27a8 5 0 0 0 16 0" fill={brown}/></>),
    audio: (<><path d="M16 34V24a16 16 0 0 1 32 0v10" stroke={gold} strokeWidth="3.4" fill="none" strokeLinecap="round"/><rect x="11" y="30" width="10" height="15" rx="4" fill={cream}/><rect x="43" y="30" width="10" height="15" rx="4" fill={cream}/><path d="M27 26v10M32 21v20M37 26v10" stroke={gold} strokeWidth="2.6" strokeLinecap="round"/></>),
    video: (<><rect x="10" y="12" width="44" height="30" rx="4" fill={cream}/><rect x="14" y="16" width="36" height="22" rx="2" fill={navy}/><path d="M29 21l11 6-11 6z" fill={gold}/><path d="M24 46h16" stroke={gold} strokeWidth="2.6" strokeLinecap="round"/></>),
    news: (<><rect x="13" y="10" width="30" height="34" rx="3" fill={cream}/><path d="M13 19h30" stroke={gold} strokeWidth="3"/><circle cx="21" cy="27" r="2.4" fill={brown}/><circle cx="29" cy="27" r="2.4" fill={gold}/><circle cx="21" cy="35" r="2.4" fill={gold}/><circle cx="29" cy="35" r="2.4" fill={brown}/><path d="M43 30l11-6v18l-11-6z" fill={gold}/><path d="M46 38v6" stroke={cream} strokeWidth="2.6" strokeLinecap="round"/></>),
    photos: (<><rect x="10" y="10" width="44" height="32" rx="3" fill={cream}/><circle cx="21" cy="20" r="4" fill={gold}/><path d="M13 39l13-13 8 8 6-6 11 11z" fill={brown}/><path d="M24 46h16" stroke={gold} strokeWidth="2.4" strokeLinecap="round"/></>),
    faq: (<><path d="M14 10h36a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H28l-12 9v-9h-2a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z" fill={cream}/><path d="M26 20a6 6 0 1 1 8 5c-2 1-2 2-2 5" stroke={brown} strokeWidth="3" fill="none" strokeLinecap="round"/><circle cx="32" cy="35" r="2" fill={gold}/></>),
    contact: (<><rect x="9" y="14" width="40" height="26" rx="3" fill={cream}/><path d="M10 16l19 14 19-14" stroke={brown} strokeWidth="2.6" fill="none"/><circle cx="49" cy="36" r="9" fill={gold}/><path d="M45 32c1 5 3 7 8 8l2-3-4-2-2 2c-1-1-2-2-3-3l2-2-2-4z" fill={navy}/></>),
    home: (<><path d="M12 44V26c0-10 9-18 20-18s20 8 20 18v18z" fill={brown}/><path d="M20 44V28c0-7 5-12 12-12s12 5 12 12v16z" fill={cream}/><path d="M32 44V30" stroke={gold} strokeWidth="2.4"/><circle cx="32" cy="6" r="3" fill={gold}/></>),
  };
  return (
    <svg viewBox="0 0 64 52" className={className} role="img" aria-hidden="true">
      <defs>
        <linearGradient id={`artbg-${art}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2e4154" /><stop offset="100%" stopColor="#22303f" />
        </linearGradient>
      </defs>
      <path d="M6 50V24C6 11 17 2 32 2s26 9 26 22v26z" fill={`url(#artbg-${art})`} stroke={gold} strokeWidth="1.6" />
      {scene[art]}
    </svg>
  );
}

function Ornament({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-2 ${className}`} aria-hidden="true">
      <span className="h-px w-10 bg-[var(--gold)]/70" />
      <span className="block h-2 w-2 rotate-45 bg-[var(--gold)]" />
      <span className="block h-1.5 w-1.5 rotate-45 border border-[var(--gold)]" />
      <span className="block h-2 w-2 rotate-45 bg-[var(--gold)]" />
      <span className="h-px w-10 bg-[var(--gold)]/70" />
    </div>
  );
}

function EmptyState({ label, art }: { label: string; art?: ArtKey }) {
  return (
    <div className="pattern-light flex flex-col items-center gap-2 rounded-[var(--radius)] border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-10 text-center">
{art ? <SectionArt art={art} className="h-20 w-24" /> : <SectionArt art="books" className="h-20 w-24" />}
      <p className="font-display text-xl text-[var(--accent)]">سيُضاف المحتوى قريبًا بإذن الله</p>
      <p className="max-w-sm text-sm text-[var(--dim)]">
        قسم «{label}» جاهز، وسيُملأ بالمحتوى تباعًا. تابعنا ليصلك الجديد أولًا بأول.
      </p>
    </div>
  );
}

function BackBar({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <button
        type="button"
        onClick={onBack}
        aria-label="رجوع"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--accent)]"
      >
        <ChevronRight size={20} />
      </button>
      <h2 className="font-display text-2xl font-bold text-[var(--accent)] sm:text-3xl">{title}</h2>
    </div>
  );
}

function ItemCard({ item }: { item: Item }) {
  const meta = sectionMeta(item.section);
  return (
    <article className="gold-frame flex flex-col overflow-hidden rounded-[var(--radius)] bg-[var(--surface)]">
      {item.imageUrl ? (
        <button type="button" onClick={() => goItem(item.id)} aria-label={item.title} className="block">
          <img src={item.imageUrl} alt={item.title} className="h-40 w-full object-cover" loading="lazy" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => goItem(item.id)}
          aria-label={item.title}
          className="pattern-light flex h-28 w-full items-center justify-center bg-[var(--surface-2)] text-[var(--gold)]"
        >
<SectionArt art={item.section} className="h-24 w-32" />
        </button>
      )}
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <div className="flex items-center gap-2 text-xs text-[var(--dim)]">
          <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[var(--accent)]">{meta.label}</span>
          {item.dateLabel && <span>{item.dateLabel}</span>}
          {item.pinned && (
            <span className="flex items-center gap-0.5 text-[var(--gold)]">
              <Pin size={12} /> مثبّت
            </span>
          )}
        </div>
        <button type="button" onClick={() => goItem(item.id)} className="text-right">
          <h3 className="font-display text-lg font-bold leading-snug text-[var(--text)]">{item.title}</h3>
        </button>
        {item.description && (
          <p className="line-clamp-2 text-sm leading-relaxed text-[var(--dim)]">{item.description}</p>
        )}
        <div className="mt-auto flex items-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => goItem(item.id)}
            className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--on-accent)]"
          >
            {item.section === "audio" || item.section === "video" ? "استمع وشاهد" : "اقرأ المزيد"}
          </button>
          {item.fileUrl && (
            <a
              href={item.fileUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`تحميل ${item.title}`}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--accent)]"
            >
              <Download size={16} />
            </a>
          )}
          {item.linkUrl && (
            <a
              href={item.linkUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`رابط ${item.title}`}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--accent)]"
            >
              <ExternalLink size={16} />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

function Header({
  settings,
  user,
  route,
}: {
  settings: Settings;
  user: User | null;
  route: Route;
}) {
  const [hidden, setHidden] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState("");
  const lastY = useRef(0);
  const dates = useMemo(todayLabels, []);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
    setHidden(false);
    lastY.current = 0;
  }, [route]);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      if (menuOpen || searchOpen) {
        setHidden(false);
      } else if (y > 140 && y > lastY.current + 6) {
        setHidden(true);
      } else if (y < lastY.current - 6 || y < 60) {
        setHidden(false);
      }
      lastY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("scroll", onScroll, { passive: true, capture: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, [menuOpen, searchOpen]);

  const navLinks: { label: string; action: () => void; active: boolean }[] = [
    { label: "الرئيسية", action: goHome, active: route.name === "home" },
    { label: "السيرة الذاتية", action: () => goSection("bio"), active: route.name === "section" && route.section === "bio" },
    { label: "المحاضرات", action: () => goSection("lectures"), active: route.name === "section" && route.section === "lectures" },
    { label: "الخطب", action: () => goSection("sermons"), active: route.name === "section" && route.section === "sermons" },
    { label: "المقالات", action: () => goSection("articles"), active: route.name === "section" && route.section === "articles" },
    { label: "الكتب", action: () => goSection("books"), active: route.name === "section" && route.section === "books" },
    { label: "الفتاوى", action: () => goSection("fatwas"), active: route.name === "section" && route.section === "fatwas" },
    { label: "اتصل بنا", action: () => navigate("#/contact"), active: route.name === "contact" },
  ];

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) navigate(`#/search?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <header
      className={`sticky top-0 z-40 shadow-lg shadow-black/20 transition-transform duration-300 ${
        hidden ? "-translate-y-full" : "translate-y-0"
      }`}
    >
      <div className="bg-[var(--navy)] text-[#e9dfc8]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 pt-safe text-[11px] sm:text-xs">
          <span className="py-1.5">{dates.gregorian}</span>
          {dates.hijri && <span className="py-1.5 text-[var(--gold-bright)]">{dates.hijri}</span>}
        </div>
      </div>
      <div className="pattern-bg border-y-2 border-[var(--gold)] bg-[var(--navy-2)] text-white">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2.5">
          <button type="button" onClick={goHome} className="flex min-w-0 items-center gap-2.5 text-right" aria-label="الرئيسية">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-t-full rounded-b-xl border border-[var(--gold)] bg-[var(--navy)] text-[var(--gold-bright)]">
              <Landmark size={22} />
            </span>
            <span className="min-w-0">
              <span className="font-display block truncate text-base font-bold leading-snug sm:text-lg sm:leading-tight">
                {"موقع الشيخ د. صلاح زعرب"}
              </span>
              <span className="block truncate text-[11px] text-[#cbbd97]">
                {settings.title || "محاضرات وخطب ومقالات"}
              </span>
            </span>
          </button>
          <nav className="mx-auto hidden items-center gap-1 xl:flex" aria-label="أقسام الموقع">
            {navLinks.map((l) => (
              <button
                key={l.label}
                type="button"
                onClick={l.action}
                className={`rounded-full px-3 py-1.5 text-sm transition hover:bg-white/10 hover:text-[var(--gold-bright)] ${
                  l.active ? "bg-white/10 font-bold text-[var(--gold-bright)]" : ""
                }`}
              >
                {l.label}
              </button>
            ))}
          </nav>
          <div className="ms-auto flex shrink-0 items-center gap-1.5 xl:ms-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="بحث في الموقع"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 hover:bg-white/10"
            >
              <Search size={18} />
            </button>
            <button
              type="button"
              onClick={() => navigate("#/login")}
              aria-label={user ? `حساب ${user.username}` : "تسجيل الدخول"}
              className="flex h-10 items-center gap-1.5 rounded-full border border-[var(--gold)]/70 px-3 text-sm text-[var(--gold-bright)] hover:bg-white/10"
            >
              {user ? <UserRound size={17} /> : <LogIn size={17} />}
              <span className="hidden sm:inline">{user ? user.username : "دخول"}</span>
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? "إغلاق القائمة" : "فتح قائمة الأقسام"}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 hover:bg-white/10 xl:hidden"
            >
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>
        {searchOpen && (
          <form onSubmit={submitSearch} className="mx-auto flex max-w-6xl gap-2 px-3 pb-3">
            <input
              aria-label="كلمة البحث"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ابحث عن محاضرة أو مقال أو كتاب…"
              className="min-w-0 flex-1 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-sm text-white placeholder:text-[#cbbd97] focus:outline-none focus:ring-2 focus:ring-[var(--gold)]"
            />
            <button type="submit" className="rounded-full bg-[var(--gold)] px-5 py-2 text-sm font-bold text-[#2b211a]">
              بحث
            </button>
          </form>
        )}
        {menuOpen && (
          <nav className="mx-auto grid max-w-6xl grid-cols-3 gap-2 px-3 pb-4 sm:grid-cols-4 xl:hidden" aria-label="كل الأقسام">
            <button
              type="button"
              onClick={goHome}
              className="flex flex-col items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2 py-3 text-xs hover:bg-white/10"
            >
              <SectionArt art="home" className="h-11 w-14" />
              الرئيسية
            </button>
            {SECTIONS.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => goSection(s.key)}
                className="flex flex-col items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2 py-3 text-xs hover:bg-white/10"
              >
                <SectionArt art={s.key} className="h-11 w-14" />
                {s.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigate("#/contact")}
              className="flex flex-col items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2 py-3 text-xs hover:bg-white/10"
            >
              <SectionArt art="contact" className="h-11 w-14" />
              اتصل بنا
            </button>
            <button
              type="button"
              onClick={() => navigate("#/login")}
              className="flex flex-col items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2 py-3 text-xs hover:bg-white/10"
            >
              <LogIn size={20} className="text-[var(--gold-bright)]" />
              تسجيل الدخول
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}

function LatestBox({
  title,
  section,
  items,
}: {
  title: string;
  section: SectionKey;
  items: Item[];
}) {
  const meta = sectionMeta(section);
  const list = items.filter((i) => i.section === section).slice(0, 4);
  return (
    <section className="gold-frame flex flex-col rounded-[var(--radius)] bg-[var(--surface)]">
      <button
        type="button"
        onClick={() => goSection(section)}
        className="flex items-center gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-right"
        aria-label={`فتح قسم ${meta.label}`}
      >
        <SectionArt art={section} className="h-9 w-11 shrink-0" />
        <span className="font-display text-lg font-bold text-[var(--accent)]">{title}</span>
        <span className="ms-auto text-xs text-[var(--dim)]">المزيد ←</span>
      </button>
      <div className="flex flex-1 flex-col divide-y divide-[var(--border)]/70">
        {list.length === 0 ? (
          <p className="flex flex-1 items-center justify-center px-4 py-8 text-center text-sm text-[var(--dim)]">
            سيُضاف المحتوى قريبًا بإذن الله
          </p>
        ) : (
          list.map((item) => (
            <button key={item.id} type="button" onClick={() => goItem(item.id)} className="px-4 py-3 text-right hover:bg-[var(--surface-2)]/60">
              <span className="block font-bold leading-snug text-[var(--text)]">{item.title}</span>
              {item.description && (
                <span className="mt-0.5 line-clamp-1 block text-sm text-[var(--dim)]">{item.description}</span>
              )}
              {item.dateLabel && <span className="mt-0.5 block text-xs text-[var(--gold)]">{item.dateLabel}</span>}
            </button>
          ))
        )}
      </div>
    </section>
  );
}

function HomePage({ site }: { site: Site }) {
  const { settings, latest, counts } = site;
  const pinned = latest.find((i) => i.pinned);
  return (
    <div>
      {/* Hero */}
      <section className="pattern-bg bg-[var(--navy)] text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 pb-10 pt-8 sm:pt-10 md:grid-cols-[1.15fr_0.85fr] md:gap-10">
          <div className="order-2 text-center md:order-1 md:text-right">
            <p className="font-display text-lg text-[var(--gold-bright)]">بسم الله الرحمن الرحيم</p>
            <Ornament className="my-3 md:justify-start" />
            <p className="text-sm tracking-wide text-[#cbbd97]">الموقع الرسمي لفضيلة الشيخ</p>
            <h1 className="font-display mt-1 text-4xl font-bold leading-tight sm:text-5xl">
              {settings.sheikhName || "الموقع الرسمي"}
            </h1>
            <p className="mt-2 text-base text-[#e9dfc8]">
              {settings.title || "حفظه الله ورعاه"}
            </p>
            {settings.bioShort && (
              <p className="mx-auto mt-4 max-w-xl leading-relaxed text-[#d8cdb2] md:mx-0">
                {settings.bioShort}
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 md:justify-start">
              <button
                type="button"
                onClick={() => goSection("lectures")}
                className="flex items-center gap-2 rounded-full bg-[var(--gold)] px-6 py-2.5 font-bold text-[#2b211a] shadow hover:bg-[var(--gold-bright)]"
              >
                <Play size={17} /> المحاضرات
              </button>
              <button
                type="button"
                onClick={() => goSection("bio")}
                className="rounded-full border border-[var(--gold)]/70 px-6 py-2.5 font-bold text-[var(--gold-bright)] hover:bg-white/10"
              >
                السيرة الذاتية
              </button>
            </div>
            <div className="mt-5 flex justify-center md:justify-start">
              <SocialRow settings={settings} dark />
            </div>
          </div>
          <div className="order-1 mx-auto w-full max-w-[300px] md:order-2 md:max-w-[340px]">
            <div className="rounded-t-[999px] rounded-b-3xl border-2 border-[var(--gold)] bg-[var(--navy-2)] p-1.5 shadow-2xl shadow-black/50">
              <img
                src={sheikhSmall}
                srcSet={`${sheikhSmall} 480w, ${sheikhImg} 800w`}
                sizes="(max-width: 640px) 300px, 340px"
                alt={settings.sheikhName ? `صورة الشيخ ${settings.sheikhName}` : "صورة الشيخ صاحب الموقع"}
                className="aspect-[3/4] w-full rounded-t-[999px] rounded-b-[20px] object-cover object-top"
                fetchPriority="high"
              />
            </div>
          </div>
        </div>
        <div className="border-t border-[var(--gold)]/40 bg-black/20">
          <p className="font-display mx-auto max-w-6xl px-4 py-3 text-center text-lg text-[#e9dfc8]">
            ﴿وَقُل رَّبِّ زِدْنِي عِلْمًا﴾ <span className="text-sm text-[var(--gold-bright)]">[طه: ١١٤]</span>
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-3 pb-12 sm:px-4">
        {/* Section tiles */}
        <h2 className="font-display mt-8 text-center text-2xl font-bold text-[var(--accent)]">أقسام الموقع</h2>
        <Ornament className="mb-5 mt-2" />
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3 lg:grid-cols-6">
          {SECTIONS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => goSection(s.key)}
              aria-label={`قسم ${s.label}`}
              className="gold-frame group flex flex-col items-center gap-1.5 rounded-[var(--radius)] bg-[var(--surface)] px-2 py-4 text-center transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              <SectionArt art={s.key} className="h-14 w-[4.4rem] drop-shadow-sm transition group-hover:scale-105" />
              <span className="text-[13px] font-bold leading-tight text-[var(--text)]">{s.label}</span>
              <span className="text-[11px] leading-tight text-[var(--dim)]">
                {s.key === "bio" ? "اقرأ السيرة الكاملة" : (counts[s.key] ?? 0) > 0 ? `${counts[s.key]} عنصرًا` : "قريبًا بإذن الله"}
              </span>
            </button>
          ))}
        </div>

        {pinned && (
          <section className="gold-frame mt-8 rounded-[var(--radius)] bg-[var(--surface)] p-5">
            <p className="flex items-center gap-2 text-sm font-bold text-[var(--gold)]">
              <BookMarked size={17} /> اخترنا لكم
            </p>
            <button type="button" onClick={() => goItem(pinned.id)} className="mt-1 text-right">
              <h3 className="font-display text-2xl font-bold text-[var(--accent)]">{pinned.title}</h3>
            </button>
            {pinned.description && <p className="mt-1 leading-relaxed text-[var(--dim)]">{pinned.description}</p>}
          </section>
        )}

        {/* Latest boxes, like the big official sheikh sites */}
        <h2 className="font-display mt-10 text-center text-2xl font-bold text-[var(--accent)]">جديد الموقع</h2>
        <Ornament className="mb-5 mt-2" />
        <div className="grid gap-4 md:grid-cols-2">
          <LatestBox title="جديد المحاضرات" section="lectures" items={latest} />
          <LatestBox title="جديد الخطب" section="sermons" items={latest} />
          <LatestBox title="جديد المقالات" section="articles" items={latest} />
          <LatestBox title="جديد الأخبار والمواعيد" section="news" items={latest} />
          <LatestBox title="آخر الكتب والمؤلفات" section="books" items={latest} />
          <LatestBox title="جديد الفتاوى" section="fatwas" items={latest} />
        </div>

        {/* Contact channels, last thing on the home page */}
        <section className="pattern-bg mt-10 rounded-[var(--radius)] bg-[var(--navy)] px-5 py-8 text-center text-white">
          <h2 className="font-display text-2xl font-bold">تواصل معنا وتابعنا</h2>
          <Ornament className="my-3" />
          <p className="mx-auto max-w-md text-sm leading-relaxed text-[#d8cdb2]">
            تابع جديد المحاضرات والدروس على قنواتنا، أو راسلنا مباشرة للاستفسار أو إرسال سؤال شرعي.
          </p>
          <div className="mt-6">
            <SocialRow settings={settings} dark withLabels />
          </div>
          <button
            type="button"
            onClick={() => navigate("#/contact")}
            className="mt-6 rounded-full bg-[var(--gold)] px-6 py-2.5 font-bold text-[#2b211a] hover:bg-[var(--gold-bright)]"
          >
            اتصل بنا
          </button>
        </section>
      </main>
    </div>
  );
}

function MessageForm({ kind }: { kind: "contact" | "fatwa" }) {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const send = useMutation({
    mutationFn: () => api.sendMessage({ kind, name: name.trim(), contact: contact.trim(), subject: subject.trim(), body: body.trim() }),
    onSuccess: () => {
      setSent(true);
      setName("");
      setContact("");
      setSubject("");
      setBody("");
    },
    onError: (e) => setError(arabicError(e, "تعذّر الإرسال، حاول من جديد.")),
  });
  const inputCls =
    "w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-[var(--text)] placeholder:text-[var(--dim)] focus:outline-none focus:ring-2 focus:ring-[var(--gold)]";
  if (sent) {
    return (
      <div className="gold-frame rounded-[var(--radius)] bg-[var(--surface)] px-5 py-8 text-center">
        <p className="font-display text-xl font-bold text-[var(--accent)]">جزاك الله خيرًا، وصلت رسالتك</p>
        <p className="mt-1 text-sm text-[var(--dim)]">سيتم الرد عليك بإذن الله في أقرب وقت.</p>
        <button
          type="button"
          onClick={() => setSent(false)}
          className="mt-4 rounded-full border border-[var(--border)] px-5 py-2 text-sm font-bold text-[var(--accent)]"
        >
          إرسال رسالة أخرى
        </button>
      </div>
    );
  }
  return (
    <form
      className="gold-frame space-y-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 sm:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        if (!name.trim()) return setError("اكتب اسمك أولًا.");
        if (!body.trim()) return setError(kind === "fatwa" ? "اكتب سؤالك أولًا." : "اكتب نص الرسالة أولًا.");
        send.mutate();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`mf-name-${kind}`} className="mb-1 block text-sm font-bold text-[var(--accent)]">الاسم</label>
          <input id={`mf-name-${kind}`} {...FIELDS.sendMessage.name} value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="اسمك الكريم" />
        </div>
        <div>
          <label htmlFor={`mf-contact-${kind}`} className="mb-1 block text-sm font-bold text-[var(--accent)]">وسيلة التواصل للرد</label>
          <input id={`mf-contact-${kind}`} {...FIELDS.sendMessage.contact} value={contact} onChange={(e) => setContact(e.target.value)} className={inputCls} placeholder="رقم واتساب أو بريد إلكتروني" />
        </div>
      </div>
      <div>
        <label htmlFor={`mf-subject-${kind}`} className="mb-1 block text-sm font-bold text-[var(--accent)]">
          {kind === "fatwa" ? "موضوع السؤال" : "موضوع الرسالة"}
        </label>
        <input id={`mf-subject-${kind}`} {...FIELDS.sendMessage.subject} value={subject} onChange={(e) => setSubject(e.target.value)} className={inputCls} placeholder={kind === "fatwa" ? "مثال: أحكام الصيام" : "عنوان مختصر"} />
      </div>
      <div>
        <label htmlFor={`mf-body-${kind}`} className="mb-1 block text-sm font-bold text-[var(--accent)]">
          {kind === "fatwa" ? "نص السؤال" : "نص الرسالة"}
        </label>
        <textarea id={`mf-body-${kind}`} {...FIELDS.sendMessage.body} value={body} onChange={(e) => setBody(e.target.value)} rows={5} className={inputCls} placeholder={kind === "fatwa" ? "اكتب سؤالك بوضوح…" : "اكتب رسالتك…"} />
      </div>
      {error && <p role="alert" className="text-sm font-bold text-red-700 dark:text-red-300">{error}</p>}
      <button
        type="submit"
        disabled={send.isPending}
        className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-60"
      >
        <Send size={16} /> {send.isPending ? "جارٍ الإرسال…" : kind === "fatwa" ? "إرسال السؤال" : "إرسال الرسالة"}
      </button>
    </form>
  );
}


// Full professional biography, supplied by the site owner: flowing
// paragraphs (never a word per line), big display headings, smaller
// sub-headings, a basic-data card, qualifications, accreditations,
// the sixteen authored works, and his scientific/media activity.
const BIO_QUALIFICATIONS: { title: string; place: string }[] = [
  { title: "بكالوريوس الدعوة الإسلامية", place: "كلية الدعوة الإسلامية – دير البلح" },
  { title: "ماجستير الفقه المقارن", place: "جامعة الأزهر" },
  { title: "دكتوراه الفقه المقارن", place: "جامعة طرابلس – لبنان" },
  { title: "دكتوراه الدراسات الإسلامية", place: "جامعة المقاصد – بيروت" },
  { title: "دبلوم التسويق وإدارة المشروعات", place: "جامعة لندن – بريطانيا" },
  { title: "حافظ للقرآن الكريم", place: "ومجاز بالعديد من الأسانيد والإجازات العلمية" },
];
const BIO_BOOKS = [
  "الكافية في إتقان سورة الفاتحة", "الوصايا التسع في سورة الحجرات", "يوميات نازح",
  "رسائل من آيات القرآن", "فإنك بأعيننا", "رسائل إلى المشتاقين", "برنامج تصحيح مفاهيم",
  "نفي الولاء وفضح البلاء (مئة مسألة عن التطبيع)", "القاعدة القرآنية", "تحفة الفرقان",
  "أسرار التواصل وقوة الاتصال", "الاحتجاج السلمي ومشروعيته في الفقه الإسلامي",
  "سورة يوسف عليه السلام من الكيد إلى المجد", "الكون كله يسبح بحمد الله",
  "ابدأ من الصفر واهتم ببناء نفسك", "وجدت نفسي",
];

function BioHeading({ children, sub }: { children: string; sub?: string }) {
  return (
    <div className="mt-10">
      <h3 className="font-display text-3xl font-bold leading-snug text-[var(--accent)] sm:text-4xl">{children}</h3>
      {sub && <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{sub}</p>}
      <Ornament className="mb-5 mt-3 justify-start" />
    </div>
  );
}

function Biography({ settings }: { settings: Settings }) {
  const facts: { label: string; value: string }[] = [
    { label: "الاسم الكامل", value: "د. صلاح محروس سعيد زعرب" },
    { label: "تاريخ الميلاد", value: "14 / 4 / 1985" },
    { label: "الجنسية", value: "فلسطيني" },
    { label: "المهنة", value: "إمام وخطيب بوزارة الأوقاف والشؤون الدينية" },
  ];
  const para = "text-[17px] leading-[2.15] text-[var(--text)] sm:text-lg sm:leading-[2.2]";
  return (
    <div>
      {/* Portrait + basic data */}
      <section className="pattern-bg overflow-hidden rounded-[var(--radius)] bg-[var(--navy)] text-white shadow-lg">
        <div className="grid items-center gap-6 p-5 sm:p-7 md:grid-cols-[240px_1fr]">
          <div className="mx-auto w-full max-w-[240px]">
            <div className="rounded-t-[999px] rounded-b-3xl border-2 border-[var(--gold)] bg-[var(--navy-2)] p-1.5 shadow-2xl shadow-black/50">
              <img
                src={sheikhSmall}
                srcSet={`${sheikhSmall} 480w, ${sheikhImg} 800w`}
                sizes="240px"
                alt="صورة الدكتور صلاح محروس سعيد زعرب"
                className="aspect-[3/4] w-full rounded-t-[999px] rounded-b-[20px] object-cover object-top"
                fetchPriority="high"
              />
            </div>
          </div>
          <div className="text-center md:text-right">
            <p className="text-sm tracking-wide text-[var(--gold-bright)]">السيرة الذاتية لفضيلة الشيخ</p>
            <h3 className="font-display mt-1 text-4xl font-bold leading-tight sm:text-5xl">د. صلاح محروس سعيد زعرب</h3>
            <p className="mt-2 text-lg text-[#e9dfc8]">إمام وخطيب بوزارة الأوقاف والشؤون الدينية</p>
            <Ornament className="my-4 md:justify-start" />
            <p className="mx-auto max-w-2xl text-[16px] leading-[2.1] text-[#e6dcc4] md:mx-0">
              عالمٌ وداعيةٌ فلسطيني، جمع بين التأصيل الشرعي العميق في الفقه المقارن والدراسات
              الإسلامية، وبين الحضور الدعوي والإعلامي الواسع، فحمل رسالة العلم والقرآن إلى
              المنبر والمحاضرة والكتاب، وإلى أكثر من مليون متابع عبر منصات التواصل المختلفة.
            </p>
            <div className="mt-5 flex justify-center md:justify-start">
              <SocialRow settings={settings} dark />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-px border-t border-[var(--gold)]/40 bg-[var(--gold)]/30 lg:grid-cols-4">
          {facts.map((f) => (
            <div key={f.label} className="bg-[var(--navy-2)] px-4 py-3.5 text-center">
              <p className="text-xs font-bold text-[var(--gold-bright)]">{f.label}</p>
              <p className="mt-1 font-bold leading-snug text-white">{f.value}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Flowing introduction */}
      <BioHeading sub="مسيرة علمية ودعوية ممتدة بين المنبر والجامعة والكتاب والإعلام">نبذة عن الشيخ</BioHeading>
      <div className="space-y-4">
        <p className={para}>
          وُلد الدكتور صلاح محروس سعيد زعرب في الرابع عشر من نيسان عام 1985، وهو فلسطيني
          الجنسية، يعمل إمامًا وخطيبًا في وزارة الأوقاف والشؤون الدينية، فيؤمّ الناس ويخطب
          فيهم ويعلّمهم أمور دينهم من على منبر الجمعة وفي حلقات العلم والدروس، جامعًا في
          خطابه بين أصالة العلم الشرعي وقرب الأسلوب من قلوب الناس وعقولهم.
        </p>
        <p className={para}>
          سلك الشيخ طريق طلب العلم الشرعي بجدٍّ واجتهاد، فبدأ بدراسة الدعوة الإسلامية، ثم
          تخصّص في الفقه المقارن حتى نال فيه درجتي الماجستير والدكتوراه، وأتبع ذلك بدكتوراه
          أخرى في الدراسات الإسلامية، فاجتمع له عمق التخصص الفقهي وسعة الاطلاع على علوم
          الشريعة والفكر الإسلامي، مع عناية خاصة بكتاب الله حفظًا وإجازةً وإقراءً، إذ هو
          حافظ للقرآن الكريم ومجاز بالعديد من الأسانيد والإجازات العلمية.
        </p>
        <p className={para}>
          ولم يقتصر عطاؤه على المنبر وقاعة الدرس، بل امتد إلى التأليف والكتابة، فأخرج ستة
          عشر مؤلفًا في التفسير والفقه والدعوة وتزكية النفس وبناء الذات، وإلى التدريب
          والتطوير باعتمادات دولية، وإلى الإعلام الرقمي ببرامج دعوية وحضور نشط واسع يتابعه
          فيه أكثر من مليون متابع عبر منصاته المختلفة، فصارت كلمته تصل إلى الناس في بيوتهم
          أينما كانوا.
        </p>
      </div>

      {/* Highlights strip */}
      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { big: "دكتوراهان", small: "في الفقه المقارن والدراسات الإسلامية" },
          { big: "16 مؤلفًا", small: "في التفسير والفقه والدعوة وبناء الذات" },
          { big: "+ مليون", small: "متابع عبر منصات التواصل المختلفة" },
          { big: "حافظ للقرآن", small: "ومجاز بالعديد من الأسانيد العلمية" },
        ].map((h) => (
          <div key={h.big} className="gold-frame rounded-[var(--radius)] bg-[var(--surface)] px-4 py-5 text-center">
            <p className="font-display text-2xl font-bold text-[var(--accent)] sm:text-3xl">{h.big}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">{h.small}</p>
          </div>
        ))}
      </div>

      {/* Qualifications */}
      <BioHeading sub="شهادات جامعية وإجازات علمية في الشريعة والدعوة وإدارة المشروعات">المؤهلات العلمية</BioHeading>
      <p className={para}>
        تدرّج الشيخ في التحصيل العلمي من البكالوريوس إلى أعلى الدرجات الجامعية، متنقلًا
        بين جامعات فلسطين ولبنان وبريطانيا، ومقرنًا الدراسة الأكاديمية بالإجازات العلمية
        في القرآن الكريم، وفيما يلي أبرز مؤهلاته مرتبة كما يلي:
      </p>
      <ol className="mt-5 grid gap-3 sm:grid-cols-2">
        {BIO_QUALIFICATIONS.map((q, i) => (
          <li key={q.title} className="gold-frame flex items-start gap-3 rounded-[var(--radius)] bg-[var(--surface)] p-4">
            <span className="font-display flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-lg font-bold text-[var(--on-accent)]">
              {i + 1}
            </span>
            <span>
              <span className="font-display block text-xl font-bold leading-snug text-[var(--text)]">{q.title}</span>
              <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">{q.place}</span>
            </span>
          </li>
        ))}
      </ol>

      {/* Experience */}
      <BioHeading sub="اعتمادات دولية في التدريب والتطوير وبناء الإنسان">الخبرات والاعتمادات</BioHeading>
      <div className="space-y-4">
        <p className={para}>
          إلى جانب عمله إمامًا وخطيبًا ومحاضرًا، يعمل الشيخ في ميدان التدريب والتطوير
          البشري، وقد حصل على الاعتماد الدولي من المجلس الأمريكي بصفته مدربًا دوليًا
          معتمدًا، كما أنه مدرب معتمد وعضو شريك استراتيجي لدى مؤسسة السلام، فيجمع بذلك بين
          التوجيه الشرعي وبناء الشخصية وتطوير المهارات، وهو ما يظهر جليًا في مؤلفاته
          وبرامجه التي تخاطب الإنسان في عقله وقلبه وسلوكه معًا.
        </p>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {[
          { t: "مدرب دولي معتمد", d: "حاصل على الاعتماد الدولي من المجلس الأمريكي." },
          { t: "شريك استراتيجي", d: "مدرب معتمد وعضو شريك استراتيجي لدى مؤسسة السلام." },
        ].map((e) => (
          <div key={e.t} className="gold-frame rounded-[var(--radius)] bg-[var(--surface)] p-5 text-center">
            <SectionArt art="lessons" className="mx-auto h-16 w-20" />
            <p className="font-display mt-2 text-2xl font-bold text-[var(--accent)]">{e.t}</p>
            <p className="mt-1 leading-relaxed text-[var(--dim)]">{e.d}</p>
          </div>
        ))}
      </div>

      {/* Books */}
      <BioHeading sub="ستة عشر كتابًا وبرنامجًا في القرآن والفقه والدعوة وتزكية النفس">المؤلفات العلمية</BioHeading>
      <p className={para}>
        أثرى الشيخ المكتبة الإسلامية بجملة من المؤلفات التي تتنوع موضوعاتها بين تدبر سور
        القرآن الكريم وآياته، ومعالجة قضايا الفقه والواقع، ورسائل التزكية وبناء النفس
        والتواصل الإنساني، ومن أشهر هذه المؤلفات ما يلي، ويمكن الاطلاع عليها ومتابعة
        جديدها من قسم الكتب والمؤلفات في هذا الموقع:
      </p>
      <ol className="mt-5 grid gap-2.5 sm:grid-cols-2">
        {BIO_BOOKS.map((title, i) => (
          <li key={title}>
            <button
              type="button"
              onClick={() => goSection("books")}
              aria-label={`كتاب ${title} – قسم الكتب والمؤلفات`}
              className="gold-frame flex w-full items-center gap-3 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 text-right transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <span className="font-display flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--gold)] bg-[var(--surface-2)] font-bold text-[var(--accent)]">
                {i + 1}
              </span>
              <span className="font-display text-lg font-bold leading-snug text-[var(--text)]">{title}</span>
            </button>
          </li>
        ))}
      </ol>

      {/* Activity */}
      <BioHeading sub="محاضرات ودروس وبرامج دعوية وحضور واسع على منصات التواصل">الأنشطة العلمية والإعلامية</BioHeading>
      <div className="space-y-4">
        <p className={para}>
          يلقي الشيخ العديد من المحاضرات والدروس العلمية في مجالات الشريعة والفكر الإسلامي،
          ويقدّم العديد من البرامج الدعوية التي تخاطب مختلف شرائح المجتمع، بأسلوب يجمع بين
          التأصيل العلمي والبيان القريب من الناس، ويتمتع بحضور واسع ونشط عبر منصات التواصل
          الاجتماعي، حيث يتابعه أكثر من مليون متابع عبر منصاته المختلفة، يصلهم من خلالها
          جديد محاضراته ودروسه وكلماته أولًا بأول.
        </p>
        <p className={para}>
          ويأتي هذا الموقع الرسمي ليكون بيتًا جامعًا لتراثه العلمي والدعوي، تُنشر فيه
          محاضراته وخطبه ودروسه ومقالاته وكتبه وفتاواه وصوتياته ومرئياته، ليبقى العلم
          محفوظًا ومتاحًا لطلابه ومحبيه في كل مكان، سائلين الله أن ينفع به وبعلمه، وأن
          يجعل ذلك كله في ميزان حسناته.
        </p>
      </div>
      <div className="pattern-bg mt-8 rounded-[var(--radius)] bg-[var(--navy)] px-5 py-7 text-center text-white">
        <p className="font-display text-2xl font-bold">تابع الشيخ وتواصل معه</p>
        <Ornament className="my-3" />
        <div className="flex justify-center">
          <SocialRow settings={settings} dark withLabels />
        </div>
      </div>
    </div>
  );
}

function SectionPage({ section, settings }: { section: SectionKey; settings: Settings }) {
  const meta = sectionMeta(section);
  const query = useQuery({
    queryKey: ["section", section],
    queryFn: () => api.listSection({ section }),
  });
  const items = query.data?.items ?? [];
  return (
    <main className="mx-auto max-w-6xl px-3 pb-12 pt-5 sm:px-4">
      <BackBar title={meta.label} onBack={goHome} />
      {section !== "bio" && (
        <div className="gold-frame mb-5 flex items-center gap-4 rounded-[var(--radius)] bg-[var(--surface)] p-4">
          <SectionArt art={section} className="h-16 w-20 shrink-0" />
          <div>
            <p className="font-display text-xl font-bold text-[var(--accent)]">{meta.label}</p>
            <p className="text-sm leading-relaxed text-[var(--dim)]">{meta.blurb}</p>
          </div>
        </div>
      )}

      {section === "bio" ? (
        <Biography settings={settings} />
      ) : null}

      {query.isPending ? (
        <p className="py-10 text-center text-[var(--dim)]">جارٍ التحميل…</p>
      ) : query.isError ? (
        <div className="py-10 text-center">
          <p className="text-[var(--dim)]">تعذّر تحميل القسم، تأكد من الاتصال وحاول من جديد.</p>
          <button type="button" onClick={() => query.refetch()} className="mt-3 rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-[var(--on-accent)]">
            إعادة المحاولة
          </button>
        </div>
      ) : items.length === 0 ? (
        section !== "bio" && <EmptyState label={meta.label} art={section} />
      ) : section === "photos" ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => (
            <button key={item.id} type="button" onClick={() => goItem(item.id)} className="gold-frame overflow-hidden rounded-[var(--radius)] bg-[var(--surface)] text-right" aria-label={item.title}>
              {item.imageUrl ? (
                <img src={item.imageUrl} alt={item.title} className="aspect-square w-full object-cover" loading="lazy" />
              ) : (
                <span className="pattern-light flex aspect-square items-center justify-center text-[var(--gold)]">
                  <Images size={36} />
                </span>
              )}
              <span className="block truncate px-3 py-2 text-sm font-bold">{item.title}</span>
            </button>
          ))}
        </div>
      ) : section === "faq" ? (
        <div className="space-y-3">
          {items.map((item) => (
            <details key={item.id} className="gold-frame rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3">
              <summary className="cursor-pointer font-display text-lg font-bold text-[var(--accent)]">{item.title}</summary>
              <div className="mt-2 space-y-2 leading-loose text-[var(--text)]">
                {(item.body || item.description).split("\n").filter(Boolean).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </details>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}

      {section === "fatwas" && (
        <section className="mt-8">
          <h3 className="font-display mb-3 text-2xl font-bold text-[var(--accent)]">أرسل سؤالك</h3>
          <MessageForm kind="fatwa" />
        </section>
      )}
    </main>
  );
}

function ItemPage({ id }: { id: number }) {
  const query = useQuery({ queryKey: ["item", id], queryFn: () => api.getItem({ id }) });
  const item = query.data?.item;
  if (query.isPending) {
    return <main className="mx-auto max-w-3xl px-4 py-16 text-center text-[var(--dim)]">جارٍ التحميل…</main>;
  }
  if (!item) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <BackBar title="غير موجود" onBack={goHome} />
        <EmptyState label="هذا العنصر" />
      </main>
    );
  }
  const meta = sectionMeta(item.section);
  const paragraphs = (item.body || item.description).split("\n").filter((p) => p.trim());
  return (
    <main className="mx-auto max-w-3xl px-3 pb-12 pt-5 sm:px-4">
      <BackBar title={meta.label} onBack={() => goSection(item.section)} />
      <article className="gold-frame rounded-[var(--radius)] bg-[var(--surface)] p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--dim)]">
          <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-1 font-bold text-[var(--accent)]">{meta.label}</span>
          {item.dateLabel && <span>{item.dateLabel}</span>}
        </div>
        <h1 className="font-display mt-3 text-3xl font-bold leading-snug text-[var(--accent)]">{item.title}</h1>
        <Ornament className="my-4 justify-start" />
        {item.imageUrl && (
          <img src={item.imageUrl} alt={item.title} className="mb-5 w-full rounded-2xl border border-[var(--border)] object-cover" />
        )}
        {item.section === "audio" && item.fileUrl && (
          <audio controls src={item.fileUrl} className="mb-5 w-full" aria-label={`الاستماع إلى ${item.title}`} />
        )}
        {item.section === "video" && item.fileUrl && (
          <video controls src={item.fileUrl} className="mb-5 w-full rounded-2xl" aria-label={`مشاهدة ${item.title}`} />
        )}
        {item.description && item.body && (
          <p className="mb-4 border-r-4 border-[var(--gold)] bg-[var(--surface-2)]/60 px-4 py-3 leading-loose text-[var(--text)]">
            {item.description}
          </p>
        )}
        <div className="space-y-3 text-[17px] leading-loose text-[var(--text)]">
          {paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          {item.linkUrl && (
            <a
              href={item.linkUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]"
            >
              <ExternalLink size={16} />
              {item.section === "video" ? "مشاهدة الفيديو" : item.section === "audio" ? "الاستماع" : "فتح الرابط"}
            </a>
          )}
          {item.fileUrl && item.section !== "audio" && item.section !== "video" && (
            <a
              href={item.fileUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 rounded-full border border-[var(--gold)] px-6 py-2.5 font-bold text-[var(--accent)]"
            >
              <Download size={16} /> {item.fileName || "تحميل الملف"}
            </a>
          )}
        </div>
      </article>
    </main>
  );
}

function ContactPage({ settings }: { settings: Settings }) {
  return (
    <main className="mx-auto max-w-3xl px-3 pb-12 pt-5 sm:px-4">
      <BackBar title="اتصل بنا" onBack={goHome} />
      <div className="mb-5 flex justify-center"><SectionArt art="contact" className="h-24 w-32" /></div>
      <p className="-mt-2 mb-5 text-sm leading-relaxed text-[var(--dim)]">
        يسعدنا تواصلكم للاستفسار أو طلب محاضرة أو إرسال ملاحظة. اكتب رسالتك وسيصلك الرد بإذن الله.
      </p>
      {(settings.phone || settings.email || socialLinks(settings).length > 0) && (
        <div className="gold-frame mb-5 rounded-[var(--radius)] bg-[var(--surface)] p-5">
          <p className="font-display mb-4 text-center text-lg font-bold text-[var(--accent)]">
            قنوات التواصل
          </p>
          <SocialRow settings={settings} withLabels />
          {(settings.phone || settings.email) && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
              {settings.phone && (
                <a href={`tel:${settings.phone}`} className="flex items-center gap-2 font-bold text-[var(--accent)]" dir="ltr">
                  <Phone size={17} /> {settings.phone}
                </a>
              )}
              {settings.email && (
                <a href={`mailto:${settings.email}`} className="flex items-center gap-2 font-bold text-[var(--accent)]">
                  <Mail size={17} /> {settings.email}
                </a>
              )}
            </div>
          )}
        </div>
      )}
      <MessageForm kind="contact" />
    </main>
  );
}

function SearchPage({ q, latest }: { q: string; latest: Item[] }) {
  const [term, setTerm] = useState(q);
  useEffect(() => setTerm(q), [q]);
  const needle = q.trim();
  const results = needle
    ? latest.filter(
        (i) =>
          i.title.includes(needle) || i.description.includes(needle) || i.body.includes(needle),
      )
    : [];
  return (
    <main className="mx-auto max-w-6xl px-3 pb-12 pt-5 sm:px-4">
      <BackBar title="البحث في الموقع" onBack={goHome} />
      <form
        className="mb-6 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (term.trim()) navigate(`#/search?q=${encodeURIComponent(term.trim())}`);
        }}
      >
        <input
          aria-label="كلمة البحث"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="ابحث عن محاضرة أو مقال أو كتاب…"
          className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[var(--gold)]"
        />
        <button type="submit" className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
          بحث
        </button>
      </form>
      {needle && (
        <p className="mb-4 text-sm text-[var(--dim)]">
          نتائج البحث عن «{needle}»: {results.length} نتيجة
        </p>
      )}
      {results.length === 0 ? (
        <EmptyState label="نتائج البحث" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </main>
  );
}

const inputCls =
  "w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-[var(--text)] placeholder:text-[var(--dim)] focus:outline-none focus:ring-2 focus:ring-[var(--gold)]";
const labelCls = "mb-1 block text-sm font-bold text-[var(--accent)]";

function LoginPage({
  user,
  authPending,
  onAuth,
  onLogout,
}: {
  user: User | null;
  authPending: boolean;
  onAuth: (token: string, user: User) => void;
  onLogout: () => void;
}) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const auth = useMutation({
    mutationFn: async () => {
      const attempt = async () =>
        mode === "register"
          ? await api.register({ username: username.trim(), email: email.trim(), password })
          : await api.login({ identifier: identifier.trim(), password });
      try {
        return await attempt();
      } catch (e) {
        // A definitive Arabic server error (wrong password…) is final.
        if (!isTransportError(e)) throw e;
        // Lost confirmation on a weak connection: the sign-in may already
        // have succeeded. First confirm any saved session, then retry once
        // before showing the visitor any error at all.
        const saved = localStorage.getItem(TOKEN_KEY);
        if (saved) {
          try {
            const confirmed = await api.me({ token: saved });
            const entered = (mode === "register" ? email : identifier).trim().toLowerCase();
            if (confirmed.user && confirmed.user.email.toLowerCase() === entered) {
              return { token: saved, user: confirmed.user };
            }
          } catch {
            // fall through to the retry
          }
        }
        await new Promise((resolve) => setTimeout(resolve, 900));
        try {
          return await attempt();
        } catch (e2) {
          // Registration may have landed server-side despite the lost
          // confirmation ("email already registered" on the retry):
          // sign in with the same credentials instead of failing.
          if (mode === "register") {
            try {
              return await api.login({ identifier: email.trim(), password });
            } catch {
              throw e2;
            }
          }
          throw e2;
        }
      }
    },
    onSuccess: (data) => {
      onAuth(data.token, data.user);
      // The control panel is merged into sign-in: the site owner's account
      // lands straight in the panel, a member lands on their account page.
      // Nothing anywhere on the public site mentions or links to the panel.
      navigate(data.user.role === "owner" ? "#/admin" : "#/login");
    },
    onError: (e) => setError(arabicError(e, "تعذّر تسجيل الدخول، حاول من جديد.")),
  });

  // Already signed in as the site owner: sign-in goes straight to the panel.
  useEffect(() => {
    if (user?.role === "owner") navigate("#/admin");
  }, [user]);

  if (authPending || user?.role === "owner") {
    return (
      <main className="mx-auto max-w-md px-3 pb-12 pt-5 sm:px-4">
        <BackBar title="تسجيل الدخول" onBack={goHome} />
        <p className="py-10 text-center text-[var(--dim)]">جارٍ التحميل…</p>
      </main>
    );
  }

  if (user) {
    return (
      <main className="mx-auto max-w-md px-3 pb-12 pt-5 sm:px-4">
        <BackBar title="حسابي" onBack={goHome} />
        <div className="gold-frame rounded-[var(--radius)] bg-[var(--surface)] p-6 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-t-full rounded-b-2xl border border-[var(--gold)]/60 bg-[var(--surface-2)] text-[var(--accent)]">
            <UserRound size={30} />
          </span>
          <h3 className="font-display mt-3 text-2xl font-bold text-[var(--accent)]">{user.username}</h3>
          <p className="mt-1 text-sm text-[var(--dim)]" dir="ltr">{user.email}</p>
          <p className="mt-2 inline-block rounded-full bg-[var(--surface-2)] px-3 py-1 text-xs font-bold text-[var(--accent)]">
            عضو في الموقع
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center justify-center gap-2 rounded-full border border-[var(--border)] px-6 py-2.5 font-bold text-[var(--accent)]"
            >
              <LogOut size={17} /> تسجيل الخروج
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-3 pb-12 pt-5 sm:px-4">
      <BackBar title="تسجيل الدخول" onBack={goHome} />
      <div className="gold-frame rounded-[var(--radius)] bg-[var(--surface)] p-5 sm:p-6">
        <div className="mb-5 grid grid-cols-2 gap-2 rounded-full bg-[var(--surface-2)] p-1">
          <button
            type="button"
            onClick={() => { setMode("login"); setError(""); }}
            className={`rounded-full py-2 text-sm font-bold ${mode === "login" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--accent)]"}`}
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={() => { setMode("register"); setError(""); }}
            className={`rounded-full py-2 text-sm font-bold ${mode === "register" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--accent)]"}`}
          >
            إنشاء حساب
          </button>
        </div>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            if (mode === "register") {
              if (username.trim().length < 3) return setError("اسم المستخدم 3 أحرف على الأقل.");
              if (!email.includes("@")) return setError("اكتب بريدًا إلكترونيًا صحيحًا.");
            } else if (!identifier.trim().includes("@")) {
              return setError("اكتب بريدك الإلكتروني.");
            }
            if (password.length < 6) return setError("كلمة المرور 6 أحرف على الأقل.");
            auth.mutate();
          }}
        >
          {mode === "register" ? (
            <>
              <div>
                <label htmlFor="reg-username" className={labelCls}>اسم المستخدم</label>
                <input id="reg-username" {...FIELDS.register.username} value={username} onChange={(e) => setUsername(e.target.value)} className={inputCls} placeholder="اسمك الذي يظهر في الموقع" autoComplete="username" />
              </div>
              <div>
                <label htmlFor="reg-email" className={labelCls}>البريد الإلكتروني</label>
                <input id="reg-email" {...FIELDS.register.email} type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} placeholder="name@example.com" autoComplete="email" dir="ltr" />
              </div>
            </>
          ) : (
            <div>
              <label htmlFor="login-id" className={labelCls}>البريد الإلكتروني</label>
              <input id="login-id" {...FIELDS.login.identifier} type="email" value={identifier} onChange={(e) => setIdentifier(e.target.value)} className={inputCls} placeholder="name@example.com" autoComplete="email" dir="ltr" />
            </div>
          )}
          <div>
            <label htmlFor="auth-password" className={labelCls}>كلمة المرور</label>
            <div className="relative">
              <input
                id="auth-password"
                {...FIELDS.register.password}
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputCls} pe-11`}
                placeholder="••••••••"
                autoComplete={mode === "register" ? "new-password" : "current-password"}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                className="absolute end-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[var(--dim)]"
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>
          {error && <p role="alert" className="text-sm font-bold text-red-700 dark:text-red-300">{error}</p>}
          <button
            type="submit"
            disabled={auth.isPending}
            className="w-full rounded-full bg-[var(--accent)] px-6 py-3 font-bold text-[var(--on-accent)] disabled:opacity-60"
          >
            {auth.isPending ? "جارٍ التحقق…" : mode === "register" ? "إنشاء الحساب" : "تسجيل الدخول"}
          </button>
        </form>
      </div>
    </main>
  );
}

type Upload = { dataBase64: string; mimeType: string; name: string } | null;

function AdminPage({
  token,
  user,
  authPending,
  settings,
  onLogout,
}: {
  token: string;
  user: User | null;
  authPending: boolean;
  settings: Settings;
  onLogout: () => void;
}) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"add" | "items" | "settings" | "messages">("add");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Item form
  const [editingId, setEditingId] = useState<number | null>(null);
  const [section, setSection] = useState<SectionKey>("lectures");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [body, setBody] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [dateLabel, setDateLabel] = useState("");
  const [pinned, setPinned] = useState(false);
  const [published, setPublished] = useState(true);
  const [image, setImage] = useState<Upload>(null);
  const [file, setFile] = useState<Upload>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [removeFile, setRemoveFile] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Settings form
  const [form, setForm] = useState<Settings>(settings);

  const isOwner = user?.role === "owner";
  const adminItems = useQuery({
    queryKey: ["admin-items"],
    queryFn: () => api.adminList({ token }),
    enabled: isOwner && !!token,
  });
  const messages = useQuery({
    queryKey: ["admin-messages"],
    queryFn: () => api.listMessages({ token }),
    enabled: isOwner && !!token,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["site"] });
    void queryClient.invalidateQueries({ queryKey: ["section"] });
    void queryClient.invalidateQueries({ queryKey: ["item"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-items"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-messages"] });
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setBody("");
    setLinkUrl("");
    setDateLabel("");
    setPinned(false);
    setPublished(true);
    setImage(null);
    setFile(null);
    setRemoveImage(false);
    setRemoveFile(false);
  };

  const saveItem = useMutation({
    mutationFn: () =>
      api.saveItem({
        token,
        id: editingId,
        section,
        title: title.trim(),
        description: description.trim(),
        body: body.trim(),
        linkUrl: linkUrl.trim(),
        dateLabel: dateLabel.trim(),
        pinned,
        published,
        image,
        removeImage,
        file,
        removeFile,
      }),
    onSuccess: (data) => {
      setNotice(
        editingId
          ? `تم حفظ تعديل «${data.item.title}» في قسم ${sectionMeta(data.item.section).label}.`
          : `تمت إضافة «${data.item.title}» إلى قسم ${sectionMeta(data.item.section).label} وظهرت في صفحته.`,
      );
      setError("");
      resetForm();
      invalidateAll();
    },
    onError: (e) => setError(arabicError(e, "تعذّر الحفظ، حاول من جديد.")),
  });

  const deleteItem = useMutation({
    mutationFn: (id: number) => api.deleteItem({ token, id }),
    onSuccess: () => {
      setNotice("تم حذف العنصر.");
      setConfirmDeleteId(null);
      invalidateAll();
    },
    onError: (e) => setError(arabicError(e, "تعذّر الحذف.")),
  });

  const toggleItem = useMutation({
    mutationFn: (args: { item: Item; pinned?: boolean; published?: boolean }) =>
      api.saveItem({
        token,
        id: args.item.id,
        section: args.item.section,
        title: args.item.title,
        description: args.item.description,
        body: args.item.body,
        linkUrl: args.item.linkUrl,
        dateLabel: args.item.dateLabel,
        pinned: args.pinned ?? args.item.pinned,
        published: args.published ?? args.item.published,
        image: null,
        removeImage: false,
        file: null,
        removeFile: false,
      }),
    onSuccess: (data) => {
      setNotice(
        data.item.published
          ? `«${data.item.title}» ظاهر للزوار الآن${data.item.pinned ? " ومثبّت في أول قسمه" : ""}.`
          : `«${data.item.title}» مخفي عن الزوار الآن.`,
      );
      setError("");
      invalidateAll();
    },
    onError: (e) => setError(arabicError(e, "تعذّر التحديث.")),
  });

  const saveSettings = useMutation({
    mutationFn: () => api.saveSettings({ token, ...form }),
    onSuccess: () => {
      setNotice("تم حفظ إعدادات الموقع، وظهر الاسم والروابط في الواجهة.");
      setError("");
      invalidateAll();
    },
    onError: (e) => setError(arabicError(e, "تعذّر حفظ الإعدادات.")),
  });

  const updateMessage = useMutation({
    mutationFn: (args: { id: number; read: boolean | null; remove: boolean }) =>
      api.updateMessage({ token, ...args }),
    onSuccess: invalidateAll,
    onError: (e) => setError(arabicError(e, "تعذّر تحديث الرسالة.")),
  });

  // Hidden panel: anyone who is not the signed-in site owner is sent
  // silently to the ordinary sign-in page, with no mention of the panel.
  useEffect(() => {
    if (!authPending && !isOwner) navigate("#/login");
  }, [authPending, isOwner]);

  if (authPending || !isOwner || !user) {
    return (
      <main className="mx-auto max-w-md px-3 pb-12 pt-5 sm:px-4">
        <p className="py-16 text-center text-[var(--dim)]">جارٍ التحميل…</p>
      </main>
    );
  }

  const pickFile = async (
    picked: File | undefined,
    setter: (u: Upload) => void,
    maxMb: number,
  ) => {
    if (!picked) return;
    if (picked.size > maxMb * 1024 * 1024) {
      setError(`الملف كبير، الحد الأقصى ${maxMb} ميغابايت حتى يفتح على النت الضعيف.`);
      return;
    }
    const { dataBase64, mimeType } = await fileToBase64(picked);
    setter({ dataBase64, mimeType: mimeType || picked.type || "application/octet-stream", name: picked.name });
  };

  const startEdit = (item: Item) => {
    setEditingId(item.id);
    setSection(item.section);
    setTitle(item.title);
    setDescription(item.description);
    setBody(item.body);
    setLinkUrl(item.linkUrl);
    setDateLabel(item.dateLabel);
    setPinned(item.pinned);
    setPublished(item.published);
    setImage(null);
    setFile(null);
    setRemoveImage(false);
    setRemoveFile(false);
    setTab("add");
    window.scrollTo({ top: 0 });
  };

  const tabs: { key: typeof tab; label: string; icon: LucideIcon }[] = [
    { key: "add", label: editingId ? "تعديل عنصر" : "إضافة محتوى", icon: Plus },
    { key: "items", label: "العناصر", icon: ScrollText },
    { key: "settings", label: "الإعدادات", icon: Settings },
    { key: "messages", label: "الرسائل والأسئلة", icon: Inbox },
  ];
  const unread = (messages.data?.messages ?? []).filter((m) => !m.read).length;

  return (
    <main className="mx-auto max-w-4xl px-3 pb-12 pt-5 sm:px-4">
      <BackBar title="لوحة التحكم" onBack={goHome} />
      <div className="-mt-2 mb-4 flex flex-wrap items-center gap-2">
        <p className="w-full min-w-0 text-sm leading-6 text-[var(--dim)] sm:w-auto sm:flex-1">
          أهلًا <bdi>{user.username}</bdi>. من هنا تنشر في كل أقسام الموقع، وتعدّل اسم الشيخ وروابط التواصل، وتقرأ الرسائل وأسئلة الفتاوى.
        </p>
        <button
          type="button"
          onClick={goHome}
          className="flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-bold text-[var(--accent)]"
        >
          <Eye size={16} /> معاينة الموقع
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]"
        >
          <LogOut size={16} /> تسجيل الخروج
        </button>
      </div>
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`relative flex items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-sm font-bold ${
              tab === t.key
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--accent)]"
            }`}
          >
            <t.icon size={16} /> {t.label}
            {t.key === "messages" && unread > 0 && (
              <span className="absolute -top-1.5 end-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-700 px-1 text-[11px] font-bold text-white">
                {unread}
              </span>
            )}
          </button>
        ))}
      </div>

      {notice && (
        <p role="status" className="mb-4 rounded-xl border border-[var(--gold)]/60 bg-[var(--surface-2)] px-4 py-3 text-sm font-bold text-[var(--accent)]">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-bold text-red-800 dark:bg-red-950 dark:text-red-200">
          {error}
        </p>
      )}

      {tab === "add" && (
        <form
          className="gold-frame space-y-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 sm:p-5"
          onSubmit={(e) => {
            e.preventDefault();
            setNotice("");
            setError("");
            if (!title.trim()) return setError("اكتب عنوان العنصر أولًا.");
            if (linkUrl.trim() && !/^https?:\/\//i.test(linkUrl.trim()))
              return setError("الرابط يجب أن يبدأ بـ http أو https.");
            saveItem.mutate();
          }}
        >
          <div>
            <p className={labelCls}>أقسام الموقع — اختر القسم الذي تنشر فيه</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {SECTIONS.map((s) => {
                const count = (adminItems.data?.items ?? []).filter((i) => i.section === s.key).length;
                const selected = section === s.key;
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setSection(s.key)}
                    aria-pressed={selected}
                    aria-label={`النشر في قسم ${s.label}`}
                    className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-3 text-center text-xs font-bold transition ${
                      selected
                        ? "border-[var(--gold)] bg-[var(--accent)] text-[var(--on-accent)]"
                        : "border-[var(--border)] bg-[var(--surface-2)]/60 text-[var(--accent)] hover:border-[var(--gold)]"
                    }`}
                  >
                    <s.icon size={20} strokeWidth={1.7} />
                    <span className="leading-tight">{s.label}</span>
                    <span className={`text-[11px] font-normal ${selected ? "text-[var(--on-accent)]/80" : "text-[var(--dim)]"}`}>
                      {count > 0 ? `${count} عنصرًا` : "فارغ"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label htmlFor="item-date" className={labelCls}>التاريخ (يظهر كما تكتبه)</label>
            <input id="item-date" {...FIELDS.saveItem.dateLabel} value={dateLabel} onChange={(e) => setDateLabel(e.target.value)} className={inputCls} placeholder="مثال: ١٢ رجب ١٤٤٨هـ" />
          </div>
          <div>
            <label htmlFor="item-title" className={labelCls}>العنوان</label>
            <input id="item-title" {...FIELDS.saveItem.title} value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} placeholder="عنوان المحاضرة أو المقال أو الكتاب" />
          </div>
          <div>
            <label htmlFor="item-desc" className={labelCls}>وصف مختصر</label>
            <textarea id="item-desc" {...FIELDS.saveItem.description} value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className={inputCls} placeholder="سطر أو سطران يظهران في بطاقة العنصر" />
          </div>
          <div>
            <label htmlFor="item-body" className={labelCls}>النص الكامل</label>
            <textarea id="item-body" {...FIELDS.saveItem.body} value={body} onChange={(e) => setBody(e.target.value)} rows={7} className={inputCls} placeholder="نص المقال أو الفتوى أو تفاصيل الدرس…" />
          </div>
          <div>
            <label htmlFor="item-link" className={labelCls}>رابط خارجي (يوتيوب أو غيره)</label>
            <input id="item-link" {...FIELDS.saveItem.linkUrl} value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} className={inputCls} placeholder="https://…" dir="ltr" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="item-image" className={labelCls}>صورة العنصر</label>
              <input
                id="item-image"
                type="file"
                accept="image/*"
                className={inputCls}
                onChange={(e) => void pickFile(e.target.files?.[0], setImage, 6)}
              />
              {image && <p className="mt-1 text-xs text-[var(--dim)]">اخترت: {image.name}</p>}
              {editingId && (
                <label className="mt-2 flex items-center gap-2 text-sm text-[var(--dim)]">
                  <input type="checkbox" checked={removeImage} onChange={(e) => setRemoveImage(e.target.checked)} className="h-4 w-4" />
                  حذف الصورة الحالية
                </label>
              )}
            </div>
            <div>
              <label htmlFor="item-file" className={labelCls}>ملف مرفق (PDF أو صوت أو فيديو)</label>
              <input
                id="item-file"
                type="file"
                className={inputCls}
                onChange={(e) => void pickFile(e.target.files?.[0], setFile, 12)}
              />
              {file && <p className="mt-1 text-xs text-[var(--dim)]">اخترت: {file.name}</p>}
              {editingId && (
                <label className="mt-2 flex items-center gap-2 text-sm text-[var(--dim)]">
                  <input type="checkbox" checked={removeFile} onChange={(e) => setRemoveFile(e.target.checked)} className="h-4 w-4" />
                  حذف الملف الحالي
                </label>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-5">
            <label className="flex items-center gap-2 text-sm font-bold text-[var(--accent)]">
              <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} className="h-4 w-4" />
              منشور ويظهر للزوار
            </label>
            <label className="flex items-center gap-2 text-sm font-bold text-[var(--accent)]">
              <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="h-4 w-4" />
              مثبّت في أول القسم و«اخترنا لكم»
            </label>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="submit" disabled={saveItem.isPending} className="rounded-full bg-[var(--accent)] px-7 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-60">
              {saveItem.isPending ? "جارٍ الحفظ…" : editingId ? "حفظ التعديل" : "إضافة إلى الموقع"}
            </button>
            {editingId && (
              <button type="button" onClick={resetForm} className="rounded-full border border-[var(--border)] px-6 py-2.5 font-bold text-[var(--accent)]">
                إلغاء التعديل
              </button>
            )}
          </div>
        </form>
      )}

      {tab === "items" && (
        <div className="space-y-2.5">
          {adminItems.isPending ? (
            <p className="py-8 text-center text-[var(--dim)]">جارٍ التحميل…</p>
          ) : (adminItems.data?.items ?? []).length === 0 ? (
            <EmptyState label="عناصر الموقع" />
          ) : (
            (adminItems.data?.items ?? []).map((item) => (
              <div key={item.id} className="gold-frame flex flex-wrap items-center gap-2.5 rounded-[var(--radius)] bg-[var(--surface)] p-3.5">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                ) : (
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-2)] text-[var(--gold)]">
                    {(() => { const Icon = sectionMeta(item.section).icon; return <Icon size={20} />; })()}
                  </span>
                )}
                <div className="min-w-[130px] flex-1">
                  <p className="truncate font-bold text-[var(--text)]">{item.title}</p>
                  <p className="text-xs text-[var(--dim)]">
                    {sectionMeta(item.section).label}
                    {item.dateLabel ? ` · ${item.dateLabel}` : ""}
                    {item.published ? "" : " · غير منشور"}
                    {item.pinned ? " · مثبّت" : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleItem.mutate({ item, pinned: !item.pinned })}
                  aria-label={item.pinned ? `إلغاء تثبيت ${item.title}` : `تثبيت ${item.title}`}
                  aria-pressed={item.pinned}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${
                    item.pinned
                      ? "border-[var(--gold)] bg-[var(--accent)] text-[var(--on-accent)]"
                      : "border-[var(--border)] text-[var(--accent)]"
                  }`}
                >
                  <Pin size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => toggleItem.mutate({ item, published: !item.published })}
                  aria-label={item.published ? `إخفاء ${item.title} عن الزوار` : `إظهار ${item.title} للزوار`}
                  aria-pressed={!item.published}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${
                    item.published
                      ? "border-[var(--border)] text-[var(--accent)]"
                      : "border-[var(--gold)] bg-[var(--surface-2)] text-[var(--gold)]"
                  }`}
                >
                  {item.published ? <Eye size={16} /> : <EyeOff size={16} />}
                </button>
                <button type="button" onClick={() => startEdit(item)} aria-label={`تعديل ${item.title}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-[var(--accent)]">
                  <Pencil size={16} />
                </button>
                {confirmDeleteId === item.id ? (
                  <button
                    type="button"
                    onClick={() => deleteItem.mutate(item.id)}
                    className="shrink-0 rounded-full bg-red-700 px-4 py-2 text-sm font-bold text-white"
                  >
                    تأكيد الحذف
                  </button>
                ) : (
                  <button type="button" onClick={() => setConfirmDeleteId(item.id)} aria-label={`حذف ${item.title}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-red-700 dark:text-red-300">
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === "settings" && (
        <form
          className="gold-frame space-y-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 sm:p-5"
          onSubmit={(e) => {
            e.preventDefault();
            setNotice("");
            setError("");
            saveSettings.mutate();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="set-name" className={labelCls}>اسم الشيخ</label>
              <input id="set-name" {...FIELDS.saveSettings.sheikhName} value={form.sheikhName} onChange={(e) => setForm({ ...form, sheikhName: e.target.value })} className={inputCls} placeholder="الاسم الذي يظهر في الواجهة" />
            </div>
            <div>
              <label htmlFor="set-title" className={labelCls}>اللقب / الصفة</label>
              <input id="set-title" {...FIELDS.saveSettings.title} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputCls} placeholder="مثال: الداعية إلى الله، حفظه الله" />
            </div>
          </div>
          <div>
            <label htmlFor="set-bio" className={labelCls}>نبذة قصيرة</label>
            <textarea id="set-bio" {...FIELDS.saveSettings.bioShort} value={form.bioShort} onChange={(e) => setForm({ ...form, bioShort: e.target.value })} rows={3} className={inputCls} placeholder="نبذة تظهر في الواجهة وصفحة السيرة الذاتية" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["whatsapp", "واتساب (رقم أو رابط)", "0595… أو https://wa.me/…"],
                ["youtube", "رابط يوتيوب", "https://youtube.com/…"],
                ["facebook", "رابط فيسبوك", "https://facebook.com/…"],
                ["tiktok", "رابط تيك توك", "https://tiktok.com/…"],
                ["instagram", "رابط إنستغرام", "https://instagram.com/…"],
                ["telegram", "رابط تيليغرام", "https://t.me/…"],
                ["x", "رابط منصة إكس", "https://x.com/…"],
                ["email", "البريد الإلكتروني", "name@example.com"],
                ["phone", "رقم الهاتف", "0595…"],
              ] as [keyof Settings, string, string][]
            ).map(([key, label, placeholder]) => (
              <div key={key}>
                <label htmlFor={`set-${key}`} className={labelCls}>{label}</label>
                <input
                  id={`set-${key}`}
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  className={inputCls}
                  placeholder={placeholder}
                  dir="ltr"
                />
              </div>
            ))}
          </div>
          <button type="submit" disabled={saveSettings.isPending} className="rounded-full bg-[var(--accent)] px-7 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-60">
            {saveSettings.isPending ? "جارٍ الحفظ…" : "حفظ الإعدادات"}
          </button>
        </form>
      )}

      {tab === "messages" && (
        <div className="space-y-2.5">
          {messages.isPending ? (
            <p className="py-8 text-center text-[var(--dim)]">جارٍ التحميل…</p>
          ) : (messages.data?.messages ?? []).length === 0 ? (
            <div className="gold-frame rounded-[var(--radius)] bg-[var(--surface)] px-5 py-10 text-center text-[var(--dim)]">
              لا رسائل ولا أسئلة بعد. ستظهر هنا رسائل «اتصل بنا» وأسئلة الفتاوى.
            </div>
          ) : (
            (messages.data?.messages ?? []).map((m) => (
              <article key={m.id} className={`gold-frame rounded-[var(--radius)] bg-[var(--surface)] p-4 ${m.read ? "opacity-75" : ""}`}>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--dim)]">
                  <span className={`rounded-full px-2.5 py-1 font-bold ${m.kind === "fatwa" ? "bg-[var(--surface-2)] text-[var(--accent)]" : "bg-[var(--navy)] text-[#e9dfc8]"}`}>
                    {m.kind === "fatwa" ? "سؤال فتوى" : "رسالة تواصل"}
                  </span>
                  <span className="font-bold text-[var(--text)]">{m.name}</span>
                  {m.contact && <span dir="ltr">{m.contact}</span>}
                  <span>{new Date(m.createdAt).toLocaleString("ar-EG")}</span>
                  {!m.read && <span className="font-bold text-red-700 dark:text-red-300">جديدة</span>}
                </div>
                {m.subject && <h4 className="font-display mt-2 text-lg font-bold text-[var(--accent)]">{m.subject}</h4>}
                <p className="mt-1 whitespace-pre-line leading-loose text-[var(--text)]">{m.body}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => updateMessage.mutate({ id: m.id, read: !m.read, remove: false })}
                    className="rounded-full border border-[var(--border)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]"
                  >
                    {m.read ? "تعليم كغير مقروءة" : "تعليم كمقروءة"}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateMessage.mutate({ id: m.id, read: null, remove: true })}
                    aria-label={`حذف رسالة ${m.name}`}
                    className="flex items-center gap-1 rounded-full border border-[var(--border)] px-4 py-1.5 text-sm font-bold text-red-700 dark:text-red-300"
                  >
                    <Trash2 size={14} /> حذف
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      )}
    </main>
  );
}

function Footer({ settings }: { settings: Settings }) {
  return (
    <footer className="pattern-bg bg-[var(--navy)] text-[#d8cdb2]">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <p className="font-display text-xl font-bold text-white">
              {"موقع الشيخ د. صلاح زعرب"}
            </p>
            <p className="mt-2 text-sm leading-relaxed">
              {settings.bioShort || "محاضرات وخطب ودروس ومقالات وكتب وفتاوى، تُضاف تباعًا بإذن الله."}
            </p>
            <div className="mt-4">
              <SocialRow settings={settings} dark />
            </div>
          </div>
          <nav aria-label="أقسام الموقع في التذييل">
            <p className="font-display text-lg font-bold text-[var(--gold-bright)]">أقسام الموقع</p>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {SECTIONS.map((s) => (
                <li key={s.key}>
                  <button type="button" onClick={() => goSection(s.key)} className="hover:text-[var(--gold-bright)]">
                    {s.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="روابط سريعة">
            <p className="font-display text-lg font-bold text-[var(--gold-bright)]">روابط سريعة</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><button type="button" onClick={goHome} className="hover:text-[var(--gold-bright)]">الرئيسية</button></li>
              <li><button type="button" onClick={() => navigate("#/contact")} className="hover:text-[var(--gold-bright)]">اتصل بنا</button></li>
              <li><button type="button" onClick={() => navigate("#/login")} className="hover:text-[var(--gold-bright)]">تسجيل الدخول</button></li>
              <li><button type="button" onClick={() => goSection("fatwas")} className="hover:text-[var(--gold-bright)]">أرسل سؤالك</button></li>
            </ul>
          </nav>
        </div>
        <Ornament className="my-6" />
        <p className="pb-safe text-center text-xs text-[#a99a78]">
          جميع الحقوق محفوظة © {settings.sheikhName ? `للشيخ ${settings.sheikhName}` : "للموقع الرسمي"} — {new Date().getFullYear()}
        </p>
      </div>
    </footer>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const [route, setRoute] = useState<Route>(() => parseHash());
  const [token, setToken] = useState<string>(() => localStorage.getItem(TOKEN_KEY) ?? "");
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const onHash = () => {
      setRoute(parseHash());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const site = useQuery({ queryKey: ["site"], queryFn: () => api.getSite({}) });
  const me = useQuery({
    queryKey: ["me", token],
    queryFn: () => api.me({ token }),
    enabled: !!token,
  });
  useEffect(() => {
    if (!me.data) return;
    setUser(me.data.user);
    // A saved token this copy of the site does not recognise (e.g. minted
    // on the main site, presented to the public-link copy) is dropped so
    // the sign-in form starts clean instead of half-signed-in.
    if (!me.data.user && token) {
      localStorage.removeItem(TOKEN_KEY);
      setToken("");
    }
  }, [me.data, token]);

  const logout = useMutation({
    mutationFn: () => api.logout({ token }),
    onError: () => {},
    onSettled: () => {
      localStorage.removeItem(TOKEN_KEY);
      setToken("");
      setUser(null);
      queryClient.removeQueries({ queryKey: ["me"] });
      queryClient.removeQueries({ queryKey: ["admin-items"] });
      queryClient.removeQueries({ queryKey: ["admin-messages"] });
      void queryClient.invalidateQueries({ queryKey: ["site"] });
      navigate("#/");
    },
  });

  const onAuth = (newToken: string, newUser: User) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
    setUser(newUser);
    void queryClient.invalidateQueries({ queryKey: ["site"] });
  };

  if (site.isPending) {
    return (
      <div className="pattern-bg flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--navy)] px-4 text-center text-white">
        <span className="flex h-16 w-16 items-center justify-center rounded-t-full rounded-b-2xl border border-[var(--gold)] text-[var(--gold-bright)]">
          <Landmark size={30} />
        </span>
        <p className="font-display text-2xl font-bold">الموقع الرسمي للشيخ</p>
        <p className="text-sm text-[#cbbd97]">جارٍ التحميل…</p>
      </div>
    );
  }
  if (site.isError || !site.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--bg)] px-4 text-center">
        <p className="font-display text-2xl font-bold text-[var(--accent)]">تعذّر تحميل الموقع</p>
        <p className="text-sm text-[var(--dim)]">تأكد من الاتصال بالإنترنت وحاول من جديد.</p>
        <button type="button" onClick={() => site.refetch()} className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
          إعادة المحاولة
        </button>
      </div>
    );
  }

  const { settings } = site.data;
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Header settings={settings} user={user} route={route} />
      {route.name === "home" && <HomePage site={site.data} />}
      {route.name === "section" && <SectionPage section={route.section} settings={settings} />}
      {route.name === "item" && <ItemPage id={route.id} />}
      {route.name === "contact" && <ContactPage settings={settings} />}
      {route.name === "search" && <SearchPage q={route.q} latest={site.data.latest} />}
      {route.name === "login" && (
        <LoginPage
          user={user}
          authPending={!!token && me.isPending}
          onAuth={onAuth}
          onLogout={() => logout.mutate()}
        />
      )}
      {route.name === "admin" && (
        <AdminPage
          token={token}
          user={user}
          authPending={!!token && me.isPending}
          settings={settings}
          onLogout={() => logout.mutate()}
        />
      )}
      <Footer settings={settings} />
    </div>
  );
}
