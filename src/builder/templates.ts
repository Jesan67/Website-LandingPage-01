// Ready-made starting points. Sellers pick one, then change text and photos in the editor.
import { newSection } from "./sections";
import type { Section, Theme } from "../lib/types";

export interface Template { id: string; name: string; category: string; description: string; theme: Theme; build: () => Section[] }

export const TEMPLATES: Template[] = [
  {
    id: "beauty", name: "Beauty & skin care", category: "Beauty",
    description: "Soft colours, before/after photos and reviews. Great for gels, creams, oils.",
    theme: { primary: "#16a34a", accent: "#f5d06f", bg: "#f6fbf6", font: "bn" },
    build: () => [
      newSection("announcement", { text: "🔥 আজকের অফার: ৫১০৳ এর প্রোডাক্ট মাত্র ৯৯৳ — সারা দেশে ক্যাশ অন ডেলিভারি" }),
      newSection("hero", { badge: "🌿 ১০০% প্রাকৃতিক", headline: "ত্বকের যত্নে বেশি টাকা খরচ করছেন? এবার মাত্র ৯৯ টাকায়!", subheadline: "রোদে পোড়া, র‍্যাশ আর শুষ্ক ত্বকের জন্য এক টিউবেই সমাধান।", layout: "stack" }),
      newSection("benefits", { heading: "এর উপকারিতা", columns: "3", items: [
        { image: "", text: "মুখের ব্রণ ও দাগ কমায়" }, { image: "", text: "ত্বক নরম ও মসৃণ রাখে" }, { image: "", text: "রোদে পোড়া ভাব দূর করে" },
        { image: "", text: "ত্বকের জ্বালাপোড়া কমায়" }, { image: "", text: "মেকআপের আগে প্রাইমার হিসেবে কাজ করে" }, { image: "", text: "সব ধরনের ত্বকে ব্যবহারযোগ্য" }] }),
      newSection("before_after"),
      newSection("price", { heading: "রেগুলার দাম ৫১০৳ — আজকের অফার মাত্র ৯৯৳!" }),
      newSection("countdown"),
      newSection("reviews"),
      newSection("trust"),
      newSection("faq"),
      newSection("order_form"),
    ],
  },
  {
    id: "fashion", name: "Fashion & clothing", category: "Fashion",
    description: "Big photos, gallery and size info. For panjabi, saree, three-piece, shoes.",
    theme: { primary: "#6b0f1e", accent: "#e8c27a", bg: "#faf9f7", font: "bn" },
    build: () => [
      newSection("announcement", { text: "✨ ঈদ কালেকশন ২০২৬ — ২টি নিলে ডেলিভারি ফ্রি", style: "dark" }),
      newSection("hero", { badge: "নতুন কালেকশন", headline: "প্রিমিয়াম কটন পাঞ্জাবি — আরামে ও স্টাইলে সেরা", subheadline: "নিজস্ব কারখানায় তৈরি, প্রতিটি সেলাই যত্নে করা।", layout: "split" }),
      newSection("gallery", { heading: "সব কালার দেখুন", columns: "2", images: [{ url: "" }, { url: "" }, { url: "" }, { url: "" }] }),
      newSection("checklist", { heading: "প্রোডাক্ট ডিটেইলস", items: [{ text: "ফেব্রিক: ১০০% কটন" }, { text: "সাইজ: M, L, XL, XXL" }, { text: "রং ঝরবে না, সহজে ধোয়া যায়" }] }),
      newSection("price"),
      newSection("reviews"),
      newSection("trust"),
      newSection("order_form", { show_note_field: true, note: "সাইজ ও কালার 'নোট' ঘরে লিখে দিন। আমাদের প্রতিনিধি কল করে কনফার্ম করবেন।" }),
    ],
  },
  {
    id: "gadget", name: "Gadgets & electronics", category: "Electronics",
    description: "Dark, techy look with features, video and warranty badges.",
    theme: { primary: "#2563eb", accent: "#22d3ee", bg: "#0b1220", font: "sans", dark: true },
    build: () => [
      newSection("hero", { badge: "⚡ ১ বছরের ওয়ারেন্টি", headline: "Wireless Earbuds Pro — ৩০ ঘণ্টা ব্যাটারি, ক্রিস্টাল ক্লিয়ার সাউন্ড", subheadline: "নয়েজ ক্যান্সেলেশন, টাচ কন্ট্রোল আর ওয়াটারপ্রুফ বডি।", layout: "split" }),
      newSection("video", { heading: "ভিডিওতে দেখুন কেমন সাউন্ড" }),
      newSection("checklist", { heading: "ফিচারসমূহ", items: [{ text: "Bluetooth 5.3, দ্রুত কানেক্ট" }, { text: "৩০ ঘণ্টা প্লেটাইম কেসসহ" }, { text: "IPX5 ওয়াটার রেজিস্ট্যান্ট" }, { text: "টাইপ-সি ফাস্ট চার্জিং" }] }),
      newSection("countdown", { heading: "ফ্ল্যাশ সেল শেষ হতে বাকি", minutes: 20 }),
      newSection("price"),
      newSection("trust", { items: [{ icon: "🛡️", text: "১ বছর ওয়ারেন্টি" }, { icon: "🚚", text: "২৪–৭২ ঘণ্টায় ডেলিভারি" }, { icon: "💵", text: "ক্যাশ অন ডেলিভারি" }, { icon: "🔄", text: "৭ দিনে রিপ্লেসমেন্ট" }] }),
      newSection("faq"),
      newSection("order_form"),
    ],
  },
  {
    id: "food", name: "Food, honey & organic", category: "Food",
    description: "Warm colours, trust and story. For honey, ghee, dates, spices.",
    theme: { primary: "#b45309", accent: "#fbbf24", bg: "#fffaf0", font: "bn" },
    build: () => [
      newSection("announcement", { text: "🍯 খাঁটি সুন্দরবনের মধু — ১ কেজিতে ৫০০ গ্রাম ঘি ফ্রি", style: "accent" }),
      newSection("hero", { badge: "ল্যাব টেস্টেড", headline: "সুন্দরবনের ১০০% খাঁটি চাকের মধু", subheadline: "কোনো ভেজাল নেই — প্রমাণসহ সরাসরি মৌয়ালদের কাছ থেকে সংগ্রহ।", layout: "banner" }),
      newSection("text", { heading: "আমাদের গল্প", body: "আমরা প্রতি বছর মৌসুমে সুন্দরবনে গিয়ে মৌয়ালদের সাথে থেকে মধু সংগ্রহ করি। প্রতিটি বোতল ল্যাবে পরীক্ষা করা হয়।", boxed: true }),
      newSection("benefits", { heading: "মধুর উপকারিতা", columns: "2", items: [{ image: "", text: "রোগ প্রতিরোধ ক্ষমতা বাড়ায়" }, { image: "", text: "সর্দি-কাশিতে উপকারী" }, { image: "", text: "হজমে সাহায্য করে" }, { image: "", text: "প্রাকৃতিক শক্তি দেয়" }] }),
      newSection("reviews"),
      newSection("price"),
      newSection("trust"),
      newSection("order_form"),
    ],
  },
  {
    id: "blank", name: "Start blank", category: "Basic",
    description: "Only a hero and an order form. Add the sections you want.",
    theme: { primary: "#6b0f1e", accent: "#e8c27a", bg: "#ffffff", font: "bn" },
    build: () => [newSection("hero"), newSection("order_form")],
  },
];
