import { supabase } from "../../lib/supabase";

export interface Seller {
  id: string; email: string; full_name: string; phone: string | null; business_name: string | null; created_at: string;
  trial_ends_at: string; paid_until: string | null; suspended: boolean; is_admin: boolean; pages: number; orders: number;
}
export interface Pay { id: string; seller_id: string; months: number; amount: number; sender_number: string; trxid: string; status: string; admin_note: string | null; created_at: string; reviewed_at: string | null }

export type PlanState = "paid" | "trial" | "expired" | "suspended";
export function sellerState(s: Pick<Seller, "trial_ends_at" | "paid_until" | "suspended">): { state: PlanState; end: Date } {
  const end = new Date(Math.max(new Date(s.trial_ends_at).getTime(), s.paid_until ? new Date(s.paid_until).getTime() : 0));
  if (s.suspended) return { state: "suspended", end };
  if (end.getTime() < Date.now()) return { state: "expired", end };
  return { state: s.paid_until && new Date(s.paid_until).getTime() > Date.now() ? "paid" : "trial", end };
}
export const STATE_STYLE: Record<PlanState, string> = {
  paid: "bg-emerald-100 text-emerald-800", trial: "bg-tile text-wine-700", expired: "bg-red-100 text-red-700", suspended: "bg-gray-200 text-gray-700",
};
export const STATE_LABEL: Record<PlanState, string> = { paid: "Paid", trial: "On trial", expired: "Not paid (expired)", suspended: "Suspended" };

export async function loadSellers(): Promise<Seller[]> {
  const { data } = await supabase.rpc("admin_list_sellers");
  return (data as Seller[]) ?? [];
}
