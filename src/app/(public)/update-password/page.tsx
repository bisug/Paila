"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Footprints, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export default function UpdatePasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (event: string, session: unknown) => {
        if (cancelled) return;
        if (event === "PASSWORD_RECOVERY" || session) {
          setHasSession(true);
        }
        setReady(true);
      },
    );

    supabase.auth.getSession().then(({ data }: { data: { session: unknown } }) => {
      if (cancelled) return;
      if (data.session) setHasSession(true);
      setReady(true);
    });

    return () => {
      cancelled = true;
      subscription.subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSaving(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="min-h-dvh bg-stone-50 px-4 py-8 xs:px-6">
      <div className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-md flex-col justify-center">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-card bg-terracotta shadow-float">
            <Footprints size={28} className="text-white" />
          </div>
          <h1 className="text-h1 font-bold tracking-tight text-stone-900">Set a new password</h1>
          <p className="mt-2 text-sm font-medium text-stone-600">
            Choose a new password for your Paila account.
          </p>
        </div>

        <div className="rounded-card border border-stone-200/80 bg-white p-5 shadow-card md:p-6">
          {!ready ? (
            <p
              role="status"
              className="flex min-h-11 items-center justify-center gap-2 text-sm font-medium text-stone-600"
            >
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              Checking your reset link…
            </p>
          ) : !hasSession ? (
            <div className="space-y-4 text-center">
              <p role="alert" className="text-sm leading-relaxed text-stone-600">
                This reset link is invalid or has expired. Request a new one from the login page.
              </p>
              <Link
                href="/login"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-terracotta px-5 text-sm font-bold text-white transition-colors hover:bg-terracotta/90"
              >
                Go to login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="new-password"
                  className="mb-1 block text-xs font-bold uppercase tracking-wide text-stone-600"
                >
                  New password
                </label>
                <input
                  id="new-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Minimum 8 characters"
                  autoComplete="new-password"
                  className="input"
                />
              </div>
              <div>
                <label
                  htmlFor="confirm-password"
                  className="mb-1 block text-xs font-bold uppercase tracking-wide text-stone-600"
                >
                  Confirm new password
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Repeat password"
                  autoComplete="new-password"
                  className="input"
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-100 bg-red-50 p-3 text-xs font-semibold text-red-700"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-terracotta px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-terracotta/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Saving new password…" : "Save new password"}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
