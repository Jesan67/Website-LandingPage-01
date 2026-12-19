import { createClient } from "@supabase/supabase-js";

// Public (publishable) values: safe in the browser. Access is controlled by database rules.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://babszbsxmslzawccyhkw.supabase.co";
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY || "sb_publishable_4TF6vHMyWXDTFxnU99uhgg_CjIOHg6q";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

/** Turn database / auth error codes into plain English */
export function friendlyError(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e ?? "");
  const map: Record<string, string> = {
    page_unavailable: "This page is not available right now.",
    product_unavailable: "This product is not available right now.",
    bad_name: "Please write your name.",
    bad_phone: "Please write a correct mobile number (01XXXXXXXXX).",
    bad_address: "Please write your full address.",
    bad_area: "Please choose a delivery area.",
    bad_qty: "Please choose a quantity between 1 and 20.",
    too_many: "Too many orders from this number. Please wait a few minutes.",
    blocked: "Sorry, we can't take orders from this number. Please call us.",
    not_your_customer: "You can only check numbers that ordered from you.",
    admins_only: "Only the platform admin can do this.",
    not_pending: "This payment was already reviewed.",
    page_limit_trial: "The free trial includes 1 landing page. Pay for the plan to add up to 5 product pages.",
    delete_needs_plan: "Deleting pages is available after you pay for the plan. On the free trial you can edit your page.",
    too_many_tickets: "You sent 5 messages today. Please wait for our reply, or contact us on WhatsApp.",
    page_limit_paid: "Your plan includes up to 5 landing pages. Delete a page you don't use to add a new one.",
    "Invalid login credentials": "Wrong email or password.",
    "Email not confirmed": "Please confirm your email first. Check your inbox (and spam).",
    "User already registered": "An account with this email already exists. Please log in.",
  };
  for (const [k, v] of Object.entries(map)) if (m.includes(k)) return v;
  if (m.includes("duplicate key") && m.includes("slug")) return "This page link is already taken. Try another.";
  if (m.includes("duplicate key") && m.includes("trxid")) return "This TrxID was already submitted.";
  if (/rate limit/i.test(m)) return "Too many tries. Please wait a few minutes and try again.";
  return m || "Something went wrong. Please try again.";
}

/** The signed-in user id, kept in sync by AuthProvider. Seller screens filter by it so an admin only sees their own shop there. */
export const me = { id: "" };
