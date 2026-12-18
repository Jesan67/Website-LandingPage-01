import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import type { PublicPage as PP } from "../../lib/types";
import { PageView } from "../../builder/render";
import { ensureOrderForm } from "../../builder/sections";
import { initPixel, track } from "../../lib/pixel";
import { PageLoader } from "../../components/ui";

export default function PublicPage() {
  const { slug = "" } = useParams();
  const [page, setPage] = useState<PP | null | undefined>(undefined);

  useEffect(() => {
    supabase.rpc("get_public_page", { p_slug: slug }).then(({ data }) => {
      const p = data as PP | null;
      if (p) p.sections = ensureOrderForm(p.sections ?? []);
      setPage(p ?? null);
      if (p) {
        document.title = p.title;
        initPixel(p.settings.pixel_id);
        if (p.product) track("ViewContent", { content_ids: [p.product.id], content_name: p.product.name, content_type: "product", value: p.product.price, currency: "BDT" });
      }
    });
  }, [slug]);

  if (page === undefined) return <PageLoader />;
  if (page === null) return (
    <div className="grid min-h-screen place-items-center bg-cream px-6 text-center">
      <div><p className="text-5xl font-bold tracking-tight text-wine-700">404</p><p className="mt-3 text-lg font-semibold">This page is not available.</p>
        <p className="mt-1 font-bn text-ink/60">পেজটি এখন পাওয়া যাচ্ছে না।</p></div>
    </div>
  );
  return <PageView page={page} mode="live" />;
}
