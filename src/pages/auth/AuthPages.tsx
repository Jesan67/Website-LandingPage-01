import { useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { CheckCircle2, MailCheck } from "lucide-react";
import { friendlyError, supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/auth";
import { Alert, Field, Logo, PageLoader } from "../../components/ui";

function Shell({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1fr_1.05fr]">
      <div className="relative m-4 hidden overflow-hidden rounded-[32px] p-12 text-white lg:flex lg:flex-col" style={{ background: "radial-gradient(ellipse at 80% 90%, #8d1a2d66 0%, transparent 45%), linear-gradient(155deg, #1c0307 5%, #3a0710 55%, #4a0611)" }}>
                <a href="/" className="relative"><Logo light /></a>
        <div className="relative mt-auto max-w-md">
          <p className="text-[44px] font-semibold leading-[1.02] tracking-[-0.03em]">One product.<br />One page.<br /><em className="font-serif font-normal text-rose-200">real orders.</em></p>
          <ul className="mt-8 space-y-3 text-white/80">
            {["Ready Bangla templates for any product", "Cash on Delivery order form with delivery charge", "Incomplete-order capture, fraud check & courier booking", "Facebook Pixel + Conversions API built in"].map((t) => (
              <li key={t} className="flex gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 flex-none text-rose-200" />{t}</li>
            ))}
          </ul>
          <p className="mt-8 font-bn text-rose-100">৭ দিন ফ্রি — কোনো কার্ড লাগবে না।</p>
        </div>
      </div>
      <div className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-md">
          <a href="/" className="mb-8 inline-block lg:hidden"><Logo /></a>
          <h1 className="text-[34px] font-bold leading-tight tracking-tight">{title}</h1>
          {sub && <p className="mt-1.5 text-ink/60">{sub}</p>}
          <div className="mt-7">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function Login() {
  const { session, loading } = useAuth();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  if (loading) return <PageLoader />;
  if (session) return <Navigate to={loc.state?.from || "/app"} replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setErr(friendlyError(error)); else nav(loc.state?.from || "/app", { replace: true });
  };
  return (
    <Shell title="Welcome back" sub="Log in to manage your landing pages and orders.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email"><input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password"><input className="input" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <div className="text-right text-sm"><Link to="/app/forgot" className="font-medium text-wine-600 hover:underline">Forgot password?</Link></div>
        {err && <Alert>{err}</Alert>}
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
        <p className="text-center text-sm text-ink/60">New here? <Link to="/app/signup" className="font-semibold text-wine-700 hover:underline">Start your free trial</Link></p>
      </form>
    </Shell>
  );
}

export function Signup() {
  const { session, loading } = useAuth();
  const [f, setF] = useState({ full_name: "", business_name: "", phone: "", email: "", password: "", agree: false });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [sent, setSent] = useState(false);
  if (loading) return <PageLoader />;
  if (session) return <Navigate to="/app" replace />;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    const phone = f.phone.replace(/\D/g, "").replace(/^88(?=01)/, "");
    if (f.full_name.trim().length < 2) return setErr("Please write your name.");
    if (!/^01[3-9]\d{8}$/.test(phone)) return setErr("Please write a correct mobile number (01XXXXXXXXX).");
    if (f.password.length < 8) return setErr("Password must be at least 8 characters.");
    if (!f.agree) return setErr("Please agree to the terms to continue.");
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: f.email.trim(), password: f.password,
      options: { emailRedirectTo: `${location.origin}/app`, data: { full_name: f.full_name.trim(), business_name: f.business_name.trim(), phone } },
    });
    setBusy(false);
    if (error) return setErr(friendlyError(error));
    if (data.user && data.user.identities?.length === 0) return setErr("An account with this email already exists. Please log in.");
    if (!data.session) setSent(true);
  };
  if (sent) return (
    <Shell title="Check your email" sub="One last step to start your free trial.">
      <div className="card p-6 text-center">
        <MailCheck className="mx-auto h-12 w-12 text-wine-600" />
        <p className="mt-3">We sent a confirmation link to <b>{f.email}</b>.</p>
        <p className="mt-1 text-sm text-ink/60">Open it to activate your account. Can't find it? Check your Spam folder.</p>
        <Link to="/app/login" className="btn-ghost mt-5">Back to log in</Link>
      </div>
    </Shell>
  );
  return (
    <Shell title="Start your 7-day free trial" sub="Build your first product page in minutes. No card needed.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your name"><input className="input" required autoComplete="name" value={f.full_name} onChange={set("full_name")} /></Field>
          <Field label="Business / page name"><input className="input" value={f.business_name} onChange={set("business_name")} /></Field>
        </div>
        <Field label="Mobile number" hint="We'll use this to contact you about your account."><input className="input" inputMode="tel" placeholder="01XXXXXXXXX" value={f.phone} onChange={set("phone")} /></Field>
        <Field label="Email"><input className="input" type="email" required autoComplete="email" value={f.email} onChange={set("email")} /></Field>
        <Field label="Password" hint="At least 8 characters."><input className="input" type="password" autoComplete="new-password" value={f.password} onChange={set("password")} /></Field>
        <label className="flex items-start gap-2.5 text-sm text-ink/70">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-wine-600" checked={f.agree} onChange={set("agree")} />
          <span>I agree to the <a href="/terms" target="_blank" rel="noopener" className="font-semibold text-wine-700 underline">terms of service</a> and <a href="/privacy" target="_blank" rel="noopener" className="font-semibold text-wine-700 underline">privacy policy</a>, and I will only sell legal products.</span>
        </label>
        {err && <Alert>{err}</Alert>}
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? "Creating account…" : "Create free account"}</button>
        <p className="text-center text-sm text-ink/60">Already have an account? <Link to="/app/login" className="font-semibold text-wine-700 hover:underline">Log in</Link></p>
      </form>
    </Shell>
  );
}

export function Forgot() {
  const [email, setEmail] = useState(""); const [done, setDone] = useState(false);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/app/reset` });
    setBusy(false);
    if (error) setErr(friendlyError(error)); else setDone(true);
  };
  return (
    <Shell title="Reset your password" sub="We'll email you a link to set a new password.">
      {done ? <Alert kind="ok">If an account exists for <b>{email}</b>, a reset link is on its way. Check your inbox and Spam.</Alert> : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email"><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          {err && <Alert>{err}</Alert>}
          <button className="btn-primary w-full py-3" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
        </form>
      )}
      <p className="mt-5 text-center text-sm"><Link to="/app/login" className="font-semibold text-wine-700 hover:underline">Back to log in</Link></p>
    </Shell>
  );
}

export function Reset() {
  const { session, loading } = useAuth();
  const nav = useNavigate();
  const [pw, setPw] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  if (loading) return <PageLoader />;
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    if (pw.length < 8) return setErr("Password must be at least 8 characters.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) setErr(friendlyError(error)); else nav("/app", { replace: true });
  };
  return (
    <Shell title="Set a new password">
      {!session ? <Alert kind="warn">This reset link has expired or was already used. <Link to="/app/forgot" className="font-semibold underline">Ask for a new one</Link>.</Alert> : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="New password" hint="At least 8 characters."><input className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          {err && <Alert>{err}</Alert>}
          <button className="btn-primary w-full py-3" disabled={busy}>{busy ? "Saving…" : "Save password"}</button>
        </form>
      )}
    </Shell>
  );
}
