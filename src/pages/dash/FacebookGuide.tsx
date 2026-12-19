import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Share2 } from "lucide-react";
import { me, supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/auth";
import { Alert, PageHeader } from "../../components/ui";

const PLACES = [
  { ref: "fb-page", label: "Facebook page button & Website" },
  { ref: "fb-post", label: "Facebook posts" },
  { ref: "fb-ad", label: "Facebook / Instagram ads" },
  { ref: "messenger", label: "Messenger replies" },
  { ref: "instagram", label: "Instagram bio" },
];

function Step({ n, title, bn, children }: { n: number; title: string; bn: string; children: ReactNode }) {
  return (
    <div className="card p-5">
      <div className="flex items-start gap-4">
        <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-wine-700 font-bold text-white">{n}</span>
        <div className="min-w-0"><p className="text-lg font-bold tracking-tight">{title}</p><p className="font-bn text-sm text-mut">{bn}</p>
          <div className="mt-3 space-y-2 text-[15px] leading-relaxed">{children}</div></div>
      </div>
    </div>
  );
}

export default function FacebookGuide() {
  const { settings } = useAuth();
  const [pages, setPages] = useState<{ id: string; title: string; slug: string; published: boolean }[]>([]);
  const [slug, setSlug] = useState("");
  const [copied, setCopied] = useState("");
  useEffect(() => {
    supabase.from("pages").select("id,title,slug,published").eq("seller_id", me.id).order("updated_at", { ascending: false }).then(({ data }) => {
      const list = data ?? []; setPages(list); setSlug(list.find((p) => p.published)?.slug ?? list[0]?.slug ?? "");
    });
  }, []);
  const url = (ref: string) => `${location.origin}/p/${slug}?ref=${ref}`;
  const copy = (ref: string) => { navigator.clipboard.writeText(url(ref)); setCopied(ref); setTimeout(() => setCopied(""), 1500); };
  const page = pages.find((p) => p.slug === slug);

  return (
    <>
      <PageHeader title="Use your page on Facebook" text="Put your landing page link everywhere your customers see you on Facebook — so they order in one tap instead of messaging “price?”." />

      <div className="card mb-5 p-5">
        <p className="font-semibold">Your links</p>
        <p className="mb-3 text-sm text-mut">Each place gets its own link, so <Link to="/app/reports" className="font-semibold text-wine-700 underline">Reports → By source</Link> shows which one brings the most orders.</p>
        {!pages.length ? <Alert kind="info">You don't have a page yet. <Link to="/app/pages" className="font-semibold underline">Create one</Link> first.</Alert> : (
          <>
            <select className="input mb-3 max-w-md" value={slug} onChange={(e) => setSlug(e.target.value)}>
              {pages.map((p) => <option key={p.id} value={p.slug}>{p.title}{p.published ? "" : " (unpublished — publish it first)"}</option>)}
            </select>
            {page && !page.published && <div className="mb-3"><Alert kind="warn">This page is not published yet. Customers will see “not available” until you press Publish.</Alert></div>}
            <div className="space-y-2">
              {PLACES.map((pl) => (
                <div key={pl.ref} className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-cream p-2.5 pl-4">
                  <span className="w-56 text-sm font-semibold">{pl.label}</span>
                  <code className="min-w-0 flex-1 truncate text-xs text-mut">{url(pl.ref)}</code>
                  <button className="btn-ghost btn-sm" onClick={() => copy(pl.ref)}>{copied === pl.ref ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}Copy</button>
                </div>))}
            </div>
            <a className="btn-dark btn-sm mt-3" target="_blank" rel="noopener" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url("fb-post"))}`}><Share2 className="h-4 w-4" />Share on Facebook now</a>
          </>
        )}
      </div>

      <div className="space-y-4">
        <Step n={1} title="Add a button to your Facebook page" bn="ফেসবুক পেজে একটি বাটন যোগ করুন">
          <p>Open your Facebook page → under the cover photo click <b>Add button</b> (or <b>Edit button</b>) → choose a button such as <b>Shop now</b> or <b>Learn more</b> → choose <b>Website</b> and paste your <b>Facebook page button</b> link → Save.</p>
          <p className="text-sm text-mut">Facebook changes these menus sometimes; the button is always near the top of your page.</p>
        </Step>
        <Step n={2} title="Put the link in your page's Website field" bn="পেজের About/Intro তে ওয়েবসাইট লিংক দিন">
          <p>Facebook page → <b>Edit details</b> (Intro / About) → <b>Website</b> → paste the same link. It then shows on your page and in search.</p>
        </Step>
        <Step n={3} title="Post it, and pin the post" bn="পোস্ট করুন এবং পিন করে রাখুন">
          <p>Make a post with your best product photo or video, a short offer line, and your <b>Facebook posts</b> link at the end — e.g. “অর্ডার করতে ক্লিক করুন 👉 link”.</p>
          <p>Click <b>⋯ → Pin post</b> so it stays at the top of your page.</p>
        </Step>
        <Step n={4} title="Reply to “price?” with the link" bn="“দাম কত?” কমেন্ট/মেসেজে লিংক দিন">
          <p>In <b>Meta Business Suite → Inbox → Saved replies</b>, save a reply like: “দাম ও অর্ডার করতে এখানে ক্লিক করুন 👉 link”. Use your <b>Messenger replies</b> link. Now you answer every “price?” in one tap.</p>
        </Step>
        <Step n={5} title="Use it in your Facebook ads" bn="ফেসবুক বিজ্ঞাপনে ব্যবহার করুন">
          <p>Ads Manager → create a campaign with the <b>Sales</b> (or Traffic) goal → in the ad, set the destination to <b>Website</b> and paste your <b>Facebook / Instagram ads</b> link. Tip: change <code className="rounded bg-tile px-1">ref=fb-ad</code> to a name per ad, like <code className="rounded bg-tile px-1">ref=eid-video</code>, to compare ads in Reports.</p>
          <p>Choose the button <b>Order now</b> or <b>Shop now</b>.</p>
          {settings?.pixel_id
            ? <Alert kind="ok">Your Pixel ({settings.pixel_id}) is connected — choose it in the ad and pick the <b>Purchase</b> event so Facebook finds real buyers.</Alert>
            : <Alert kind="warn">Connect your Facebook Pixel in <Link to="/app/settings" className="font-semibold underline">Settings</Link> before running ads, so Facebook can learn who actually buys.</Alert>}
        </Step>
        <Step n={6} title="Instagram bio" bn="ইনস্টাগ্রাম বায়োতে লিংক দিন">
          <p>Instagram → <b>Edit profile → Links → Add external link</b> → paste your <b>Instagram bio</b> link.</p>
        </Step>
      </div>
    </>
  );
}
