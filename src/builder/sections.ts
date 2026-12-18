// Every section a seller can add, with the fields the editor shows and Bangla starter text.
import { uid } from "../lib/format";
import type { Section } from "../lib/types";

export type FieldType = "text" | "textarea" | "image" | "number" | "color" | "select" | "bool" | "list";
export interface FieldDef {
  key: string; label: string; type: FieldType; hint?: string;
  options?: { value: string; label: string }[];
  fields?: FieldDef[];              // for "list"
  itemLabel?: string;               // for "list"
  newItem?: Record<string, unknown>;
}
export interface SectionDef { type: string; name: string; group: string; emoji: string; fields: FieldDef[]; defaults: Record<string, unknown>; single?: boolean }

const reviewFields: FieldDef[] = [
  { key: "name", label: "Customer name", type: "text" },
  { key: "text", label: "Review", type: "textarea" },
  { key: "rating", label: "Stars (1–5)", type: "number" },
  { key: "image", label: "Photo or screenshot", type: "image" },
];

export const SECTIONS: SectionDef[] = [
  { type: "announcement", name: "Announcement bar", group: "Header", emoji: "📣",
    fields: [{ key: "text", label: "Text", type: "text" }, { key: "style", label: "Style", type: "select", options: [{ value: "primary", label: "Brand colour" }, { value: "dark", label: "Dark" }, { value: "accent", label: "Accent" }] }],
    defaults: { text: "🔥 আজকের অফার — সারা দেশে ক্যাশ অন ডেলিভারি", style: "primary" } },
  { type: "hero", name: "Hero", group: "Header", emoji: "⭐",
    fields: [
      { key: "badge", label: "Small badge", type: "text" },
      { key: "headline", label: "Headline", type: "textarea" },
      { key: "subheadline", label: "Sub-headline", type: "textarea" },
      { key: "image", label: "Main image", type: "image", hint: "Empty = product photo" },
      { key: "layout", label: "Layout", type: "select", options: [{ value: "stack", label: "Image under text" }, { value: "split", label: "Text left, image right" }, { value: "banner", label: "Full-width image first" }] },
      { key: "show_price", label: "Show price", type: "bool" },
      { key: "cta_text", label: "Button text", type: "text" },
    ],
    defaults: { badge: "১০০% অরিজিনাল", headline: "আপনার প্রোডাক্টের সবচেয়ে বড় সুবিধাটি এখানে লিখুন", subheadline: "এক লাইনে বলুন কেন কাস্টমার এটা এখনই কিনবে।", image: "", layout: "stack", show_price: true, cta_text: "এখনই অর্ডার করুন" } },
  { type: "video", name: "YouTube video", group: "Media", emoji: "▶️",
    fields: [{ key: "heading", label: "Heading", type: "text" }, { key: "url", label: "YouTube link", type: "text", hint: "e.g. https://youtu.be/abc123" }],
    defaults: { heading: "ভিডিওতে দেখুন", url: "" } },
  { type: "image", name: "Image", group: "Media", emoji: "🖼️",
    fields: [{ key: "url", label: "Image", type: "image" }, { key: "caption", label: "Caption", type: "text" }, { key: "full", label: "Edge to edge", type: "bool" }],
    defaults: { url: "", caption: "", full: false } },
  { type: "gallery", name: "Photo gallery", group: "Media", emoji: "🎞️",
    fields: [{ key: "heading", label: "Heading", type: "text" }, { key: "columns", label: "Columns", type: "select", options: [{ value: "2", label: "2" }, { value: "3", label: "3" }] },
      { key: "images", label: "Photos", type: "list", itemLabel: "Photo", fields: [{ key: "url", label: "Photo", type: "image" }], newItem: { url: "" } }],
    defaults: { heading: "আরও ছবি", columns: "2", images: [{ url: "" }, { url: "" }] } },
  { type: "before_after", name: "Before / after", group: "Media", emoji: "↔️",
    fields: [{ key: "heading", label: "Heading", type: "text" }, { key: "before", label: "Before photo", type: "image" }, { key: "after", label: "After photo", type: "image" }],
    defaults: { heading: "ব্যবহারের আগে ও পরে", before: "", after: "" } },
  { type: "text", name: "Text block", group: "Content", emoji: "📝",
    fields: [{ key: "heading", label: "Heading", type: "text" }, { key: "body", label: "Text", type: "textarea" },
      { key: "boxed", label: "Show in a coloured box", type: "bool" }],
    defaults: { heading: "আমাদের সম্পর্কে", body: "এখানে আপনার প্রোডাক্ট বা ব্র্যান্ড সম্পর্কে লিখুন।", boxed: false } },
  { type: "benefits", name: "Benefits with pictures", group: "Content", emoji: "✨",
    fields: [{ key: "heading", label: "Heading", type: "text" }, { key: "columns", label: "Columns", type: "select", options: [{ value: "2", label: "2" }, { value: "3", label: "3" }] },
      { key: "items", label: "Benefits", type: "list", itemLabel: "Benefit", fields: [{ key: "image", label: "Picture", type: "image" }, { key: "text", label: "Text", type: "textarea" }], newItem: { image: "", text: "নতুন সুবিধা" } }],
    defaults: { heading: "কেন এটি ব্যবহার করবেন?", columns: "3", items: [{ image: "", text: "প্রথম সুবিধা" }, { image: "", text: "দ্বিতীয় সুবিধা" }, { image: "", text: "তৃতীয় সুবিধা" }] } },
  { type: "checklist", name: "Checklist", group: "Content", emoji: "✅",
    fields: [{ key: "heading", label: "Heading", type: "text" },
      { key: "items", label: "Points", type: "list", itemLabel: "Point", fields: [{ key: "text", label: "Text", type: "text" }], newItem: { text: "নতুন পয়েন্ট" } }],
    defaults: { heading: "আপনি পাচ্ছেন", items: [{ text: "১০০% অরিজিনাল প্রোডাক্ট" }, { text: "সারা দেশে ক্যাশ অন ডেলিভারি" }, { text: "প্রোডাক্ট দেখে টাকা দিন" }] } },
  { type: "price", name: "Price & offer box", group: "Sales", emoji: "🏷️",
    fields: [{ key: "heading", label: "Heading", type: "text" }, { key: "offer_text", label: "Offer line", type: "text" }, { key: "cta_text", label: "Button text", type: "text" }],
    defaults: { heading: "আজকের বিশেষ অফার", offer_text: "অফার সীমিত সময়ের জন্য!", cta_text: "অর্ডার করতে ক্লিক করুন" } },
  { type: "countdown", name: "Offer countdown", group: "Sales", emoji: "⏳",
    fields: [{ key: "heading", label: "Heading", type: "text" }, { key: "minutes", label: "Timer length (minutes)", type: "number", hint: "Starts when each visitor opens the page" }],
    defaults: { heading: "অফার শেষ হতে বাকি", minutes: 30 } },
  { type: "reviews", name: "Customer reviews", group: "Sales", emoji: "💬",
    fields: [{ key: "heading", label: "Heading", type: "text" },
      { key: "items", label: "Reviews", type: "list", itemLabel: "Review", fields: reviewFields, newItem: { name: "কাস্টমার", text: "খুব ভালো প্রোডাক্ট!", rating: 5, image: "" } }],
    defaults: { heading: "কাস্টমারদের মতামত", items: [{ name: "রাহিম", text: "প্রোডাক্ট হাতে পেয়ে খুব খুশি। ধন্যবাদ!", rating: 5, image: "" }, { name: "নুসরাত", text: "দ্রুত ডেলিভারি, কোয়ালিটি দারুণ।", rating: 5, image: "" }] } },
  { type: "trust", name: "Trust badges", group: "Sales", emoji: "🛡️",
    fields: [{ key: "items", label: "Badges", type: "list", itemLabel: "Badge", fields: [{ key: "icon", label: "Emoji", type: "text" }, { key: "text", label: "Text", type: "text" }], newItem: { icon: "✅", text: "নতুন" } }],
    defaults: { items: [{ icon: "🚚", text: "সারা দেশে ডেলিভারি" }, { icon: "💵", text: "ক্যাশ অন ডেলিভারি" }, { icon: "🔄", text: "সহজ রিটার্ন" }, { icon: "📞", text: "২৪/৭ সাপোর্ট" }] } },
  { type: "faq", name: "Questions & answers", group: "Content", emoji: "❓",
    fields: [{ key: "heading", label: "Heading", type: "text" },
      { key: "items", label: "Questions", type: "list", itemLabel: "Question", fields: [{ key: "q", label: "Question", type: "text" }, { key: "a", label: "Answer", type: "textarea" }], newItem: { q: "প্রশ্ন?", a: "উত্তর।" } }],
    defaults: { heading: "সাধারণ জিজ্ঞাসা", items: [{ q: "ডেলিভারি কত দিনে পাব?", a: "ঢাকার ভিতরে ১–২ দিন, ঢাকার বাইরে ২–৪ দিন।" }, { q: "টাকা কখন দেব?", a: "প্রোডাক্ট হাতে পেয়ে, দেখে তারপর টাকা দেবেন।" }] } },
  { type: "cta", name: "Order button", group: "Sales", emoji: "👉",
    fields: [{ key: "text", label: "Button text", type: "text" }, { key: "sub", label: "Small text under it", type: "text" }],
    defaults: { text: "এখনই অর্ডার করুন", sub: "স্টক সীমিত" } },
  { type: "order_form", name: "Order form", group: "Sales", emoji: "🧾", single: true,
    fields: [{ key: "heading", label: "Heading", type: "text" }, { key: "button_text", label: "Button text", type: "text" },
      { key: "note", label: "Note above the button", type: "textarea" }, { key: "show_note_field", label: "Let customers write a note", type: "bool" }],
    defaults: { heading: "অর্ডার করতে নিচের ফর্মটি পূরণ করুন", button_text: "অর্ডার কনফার্ম করুন", note: "অর্ডার কনফার্ম করতে আমাদের প্রতিনিধি আপনাকে কল করবেন।", show_note_field: false } },
  { type: "spacer", name: "Space", group: "Layout", emoji: "↕️",
    fields: [{ key: "height", label: "Height (px)", type: "number" }], defaults: { height: 32 } },
];

export const SECTION_MAP = Object.fromEntries(SECTIONS.map((s) => [s.type, s])) as Record<string, SectionDef>;

export function newSection(type: string, data?: Record<string, unknown>): Section {
  const def = SECTION_MAP[type];
  return { id: uid(), type, data: structuredClone({ ...(def?.defaults ?? {}), ...(data ?? {}) }) };
}

/** Make sure every page ends up with exactly one order form */
export function ensureOrderForm(sections: Section[]): Section[] {
  return sections.some((s) => s.type === "order_form") ? sections : [...sections, newSection("order_form")];
}
