import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Mail, MessageCircle, Search, Send, Share2 } from "lucide-react";
import { friendlyError, me, supabase } from "../../lib/supabase";
import { Alert, Field, PageHeader } from "../../components/ui";
import { dateTime } from "../../lib/format";

type QA = { q: string; a: React.ReactNode; text: string };
const L = ({ to, children }: { to: string; children: React.ReactNode }) => <Link to={to} className="font-semibold text-wine-700 underline">{children}</Link>;
const qa = (q: string, text: string, a?: React.ReactNode): QA => ({ q, text, a: a ?? text });

const FAQ: { id: string; title: string; items: QA[] }[] = [
  { id: "start", title: "Getting started", items: [
    qa("How do I make my first landing page?", "Add your product, then make a page from a template and press Publish.",
      <>1. Go to <L to="/app/products">Products</L> and add your product with its price and photo.<br />2. Go to <L to="/app/pages">Landing pages</L> → <b>New page</b>, pick a template and choose your product.<br />3. Change the text and photos in the editor, then press <b>Publish</b>. It takes about 10 minutes.</>),
    qa("Can I use StoreForge Landing Pages from my phone?", "Yes. The dashboard, editor and order screens all work on a phone browser. For editing long pages a computer is a little easier."),
    qa("What should I fill in Settings first?", "Your business name, mobile, delivery charges for inside and outside Dhaka, and your WhatsApp number.",
      <>In <L to="/app/settings">Settings</L>, fill in your business name and mobile, your delivery charges (for example inside Dhaka ৳60, outside ৳120) and your WhatsApp number. These show on your order form.</>),
  ]},
  { id: "pages", title: "Landing pages & editor", items: [
    qa("How many landing pages can I make?", "1 page during the 7-day free trial. After you pay, up to 5 pages, one for each product."),
    qa("Can I delete a page?", "On the free trial you can edit your page as much as you like but not delete it. After you pay, you can delete pages."),
    qa("How do I change my page link?", "Open the page in the editor, go to Page settings and change the link. Use short English words, like aloe-gel. Old links stop working when you change it."),
    qa("Why does my page say “This page is not available”?", "The page is unpublished, it has no product, or your free trial or plan has ended.",
      <>Check three things: the page is <b>Published</b> (editor, top right), a product is chosen in <b>Page settings</b>, and your trial or plan is active (see <L to="/app/billing">Billing</L>).</>),
    qa("How do I add or change photos?", "Click a section in the editor and press the image box. You can upload from your phone or computer; we shrink big photos automatically so your page loads fast."),
    qa("Can I hide or reorder sections?", "Yes. In the editor, use the eye icon to hide a section and the arrows (or drag) to move it. The order form always stays on the page."),
  ]},
  { id: "orders", title: "Orders & courier", items: [
    qa("Where do I see new orders?", "All orders show in Orders the moment a customer submits the form, with name, phone, address and total.",
      <>Every order shows in <L to="/app/orders">Orders</L> as soon as the customer submits the form. Call the customer, then change the status to Confirmed.</>),
    qa("What are incomplete orders?", "People who started typing their name and phone in your order form but didn't press the order button. Call them — many will still buy.",
      <>People who typed their phone number in your form but didn't press the order button. They show in <L to="/app/incomplete">Incomplete orders</L>. A quick call often turns them into a real order.</>),
    qa("How does the fraud check work?", "Open an order and press Fraud check. You'll see how many orders that phone number had delivered, cancelled or returned. Use it as a signal, not a final answer."),
    qa("How do I send a parcel to Steadfast or Pathao?", "Add your courier API keys in Settings once. Then open an order and press Send to courier — the parcel is booked under your own courier account.",
      <>Add your own Steadfast or Pathao keys once in <L to="/app/settings">Settings</L>. Then open a confirmed order and press <b>Send to courier</b>. The parcel is booked under your account and your rates.</>),
    qa("Can customers pay online?", "Right now orders are Cash on Delivery. Customers pay the delivery person."),
  ]},
  { id: "facebook", title: "Facebook & ads", items: [
    qa("How do I use my page on Facebook?", "Copy your page link and put it in your posts, ads, Messenger replies and Facebook page button. The Use on Facebook screen has step-by-step help.",
      <>See <L to="/app/facebook">Use on Facebook</L>. It gives you ready links for your Facebook page button, posts, ads and Messenger, and shows where each one goes.</>),
    qa("How do I add my Facebook Pixel?", "Copy your Pixel ID from Meta Events Manager and paste it in Settings → Facebook Pixel & Conversions API."),
    qa("What is the Conversions API token and do I need it?", "It sends your sales to Facebook from our server too, so Facebook counts sales even when the browser blocks the Pixel. It's optional but helps your ads learn."),
  ]},
  { id: "billing", title: "Plan & billing", items: [
    qa("How much does it cost?", "৳500 per month after the 7-day free trial. Every feature is included."),
    qa("How do I pay?", "Send Money by bKash, then enter your sender number and the TrxID on the Billing page. We add the months to your plan after we check the payment.",
      <>Send Money by bKash to the number on the <L to="/app/billing">Billing</L> page, then submit your sender number and the TrxID from the bKash SMS. We add the months to your plan after we check it.</>),
    qa("What happens if my plan ends?", "Your pages go offline but nothing is deleted. Pay any time and everything comes back with all your orders."),
    qa("Can I get a refund?", "Payments are not refundable, except if we made a mistake, like you paid twice for the same month."),
  ]},
  { id: "account", title: "Account", items: [
    qa("How do I change my password?", "Go to Settings → Password. If you forgot it, use “Forgot password” on the login screen and check your email (and spam)."),
    qa("I didn't get the confirmation email.", "Check your spam or Promotions folder. If it's not there after 10 minutes, send us a message below with the email you signed up with."),
  ]},
];

const TOPICS = [
  ["pages", "Landing pages & editor"], ["orders", "Orders"], ["courier", "Courier"], ["facebook", "Facebook & Pixel"],
  ["billing", "Plan & billing"], ["account", "Account & login"], ["other", "Something else"],
] as const;

type Ticket = { id: string; ticket_no: number; topic: string; subject: string; message: string; status: "open" | "answered" | "closed"; admin_reply: string | null; replied_at: string | null; created_at: string };
const STATUS: Record<Ticket["status"], [string, string]> = {
  open: ["Waiting for reply", "bg-amber-100 text-amber-800"], answered: ["Answered", "bg-emerald-100 text-emerald-800"], closed: ["Closed", "bg-gray-100 text-gray-600"],
};

export default function Help() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [contact, setContact] = useState<{ whatsapp: string | null; support_email: string | null; facebook_page: string | null } | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [f, setF] = useState({ topic: "pages", subject: "", message: "" });
  const [err, setErr] = useState(""); const [ok, setOk] = useState(""); const [busy, setBusy] = useState(false);

  const load = () => supabase.from("support_tickets").select("*").eq("seller_id", me.id).order("created_at", { ascending: false }).then(({ data }) => setTickets((data as Ticket[]) ?? []));
  useEffect(() => {
    supabase.from("platform_settings").select("whatsapp,support_email,facebook_page").single().then(({ data }) => setContact(data));
    load();
  }, []);

  const groups = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return FAQ;
    return FAQ.map((g) => ({ ...g, items: g.items.filter((i) => (i.q + " " + i.text).toLowerCase().includes(s)) })).filter((g) => g.items.length);
  }, [q]);

  const send = async () => {
    setErr(""); setOk("");
    if (f.subject.trim().length < 3) return setErr("Write a short subject (at least 3 letters).");
    if (f.message.trim().length < 10) return setErr("Tell us a bit more (at least 10 letters) so we can help.");
    setBusy(true);
    const { error } = await supabase.from("support_tickets").insert({ seller_id: me.id, topic: f.topic, subject: f.subject.trim(), message: f.message.trim() });
    setBusy(false);
    if (error) return setErr(friendlyError(error));
    setOk("Message sent. We'll reply here, and you'll see it under “Your messages”.");
    setF({ ...f, subject: "", message: "" }); load();
  };
  const closeTicket = async (t: Ticket) => { await supabase.rpc("close_my_ticket", { p_id: t.id }); load(); };

  const wa = contact?.whatsapp; const email = contact?.support_email; const fb = contact?.facebook_page;

  return (
    <>
      <PageHeader title="Help Center" text="Answers to common questions, or message the StoreForge team." />

      <div className="relative mb-6 max-w-2xl">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-mut" />
        <input className="input !rounded-full !pl-11" placeholder="Search questions, e.g. courier, Pixel, link, bKash" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        {/* FAQ */}
        <div className="space-y-6">
          {!groups.length && (
            <div className="card p-6 text-center text-mut">No answers found for “{q}”. Send us a message and we'll help.</div>
          )}
          {groups.map((g) => (
            <section key={g.id}>
              <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-[.14em] text-wine-700">{g.title}</h2>
              <div className="card divide-y divide-line overflow-hidden !rounded-2xl">
                {g.items.map((i) => {
                  const k = g.id + i.q; const isOpen = open === k || !!q.trim();
                  return (
                    <div key={k}>
                      <button className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left font-semibold hover:bg-cream" onClick={() => setOpen(open === k ? null : k)} aria-expanded={isOpen}>
                        {i.q}<ChevronDown className={"h-4 w-4 flex-none text-mut transition " + (isOpen ? "rotate-180" : "")} />
                      </button>
                      {isOpen && <div className="px-5 pb-5 text-[15px] leading-relaxed text-mut">{i.a}</div>}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {/* Contact */}
        <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <div className="card p-5">
            <h2 className="text-lg font-bold">Contact the StoreForge team</h2>
            <p className="mt-1 text-sm text-mut">Didn't find your answer? Send us a message. You'll see our reply right here.</p>
            <p className="mt-1 font-bn text-sm text-mut">বাংলায় লিখতে পারেন।</p>
            <div className="mt-4 space-y-3">
              <Field label="What is it about?">
                <select className="input" value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })}>
                  {TOPICS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </Field>
              <Field label="Subject"><input className="input" maxLength={120} placeholder="e.g. Pathao booking shows an error" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></Field>
              <Field label="Message" hint="Tell us what you tried and what happened. Don't send passwords or API keys.">
                <textarea className="input min-h-[120px]" maxLength={3000} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
              </Field>
              {err && <Alert>{err}</Alert>}
              {ok && <Alert kind="ok">{ok}</Alert>}
              <button className="btn-primary w-full" onClick={send} disabled={busy}><Send className="h-4 w-4" />{busy ? "Sending…" : "Send message"}</button>
            </div>
          </div>

          {(wa || email || fb) && (
            <div className="card p-5">
              <p className="text-sm font-semibold">Or reach us directly</p>
              <div className="mt-3 grid gap-2">
                {wa && <a className="btn-ghost justify-start" href={`https://wa.me/${wa}`} target="_blank" rel="noopener"><MessageCircle className="h-4 w-4 text-emerald-600" />WhatsApp</a>}
                {fb && <a className="btn-ghost justify-start" href={fb} target="_blank" rel="noopener"><Share2 className="h-4 w-4 text-blue-600" />Facebook page</a>}
                {email && <a className="btn-ghost justify-start" href={`mailto:${email}`}><Mail className="h-4 w-4 text-wine-700" /><span className="truncate">{email}</span></a>}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Your messages */}
      {tickets.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-lg font-bold">Your messages</h2>
          <div className="space-y-3">
            {tickets.map((t) => (
              <div key={t.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">#{t.ticket_no} · {t.subject}</p>
                    <p className="text-xs text-mut">{TOPICS.find(([v]) => v === t.topic)?.[1]} · sent {dateTime(t.created_at)}</p>
                  </div>
                  <span className={"chip " + STATUS[t.status][1]}>{STATUS[t.status][0]}</span>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-[15px] text-ink/80">{t.message}</p>
                {t.admin_reply && (
                  <div className="mt-4 rounded-2xl border border-wine-700/15 bg-tile p-4">
                    <p className="mb-1 text-xs font-bold uppercase tracking-wider text-wine-700">StoreForge team{t.replied_at && <span className="ml-2 font-normal normal-case tracking-normal text-mut">{dateTime(t.replied_at)}</span>}</p>
                    <p className="whitespace-pre-wrap text-[15px]">{t.admin_reply}</p>
                  </div>
                )}
                {t.status === "answered" && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-mut">
                    Did this solve it?
                    <button className="btn-ghost btn-sm" onClick={() => closeTicket(t)}>Yes, close it</button>
                    <span>If not, send a new message above.</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
