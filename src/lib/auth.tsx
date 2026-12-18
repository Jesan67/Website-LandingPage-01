import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { me, supabase } from "./supabase";
import type { Profile, SellerSettings } from "./types";

interface AuthState {
  session: Session | null; profile: Profile | null; settings: SellerSettings | null; loading: boolean;
  refresh: () => Promise<void>; signOut: () => Promise<void>;
}
const Ctx = createContext<AuthState>(null as unknown as AuthState);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<SellerSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (s: Session | null) => {
    me.id = s?.user.id ?? "";
    if (!s) { setProfile(null); setSettings(null); return; }
    const [p, st] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", s.user.id).maybeSingle(),
      supabase.from("seller_settings").select("*").eq("seller_id", s.user.id).maybeSingle(),
    ]);
    setProfile((p.data as Profile) ?? null);
    setSettings((st.data as SellerSettings) ?? null);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => { setSession(data.session); await load(data.session); setLoading(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); load(s); });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const value: AuthState = {
    session, profile, settings, loading,
    refresh: () => load(session),
    signOut: async () => { await supabase.auth.signOut(); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);

/** Trial / paid status in one place */
export function planStatus(p: Profile | null) {
  if (!p) return { active: false, label: "", daysLeft: 0, onTrial: false };
  const trial = new Date(p.trial_ends_at).getTime();
  const paid = p.paid_until ? new Date(p.paid_until).getTime() : 0;
  const end = Math.max(trial, paid);
  const daysLeft = Math.max(0, Math.ceil((end - Date.now()) / 86400e3));
  const active = !p.suspended && end > Date.now();
  const onTrial = paid < Date.now() && trial > Date.now();
  return { active, daysLeft, onTrial, label: p.suspended ? "Suspended" : !active ? "Expired" : onTrial ? "Free trial" : "Active" };
}
