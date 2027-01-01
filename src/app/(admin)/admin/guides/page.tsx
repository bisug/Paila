"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, AlertCircle, Loader2, Check, X, ArrowLeft, ExternalLink } from "lucide-react";
import { toast } from "@/lib/toast";
import { supabase } from "@/integrations/supabase/client";
import {
  listGuideVerificationReviewData,
  reviewGuideVerification,
  saveAdminNotificationEmail,
  type GuideVerificationSubmission as Submission,
} from "@/lib/actions/admin-guide-verifications";

export default function AdminGuidesPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [subs, setSubs] = useState<Submission[]>([]);
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const [adminEmail, setAdminEmail] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [savingEmail, setSavingEmail] = useState(false);
  const [error, setError] = useState("");

  const loadReviewData = useCallback(async () => {
    const data = await listGuideVerificationReviewData();
    setSubs(data.submissions);
    setImageUrls(data.imageUrls);
    setAdminEmail(data.adminEmail);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.user) {
        router.push("/login");
        return;
      }
      if (cancelled) return;

      try {
        await loadReviewData();
        if (cancelled) return;
        setIsAdmin(true);
      } catch (err) {
        if (cancelled) return;
        setIsAdmin(false);
        if (err instanceof Error && err.message !== "Forbidden") {
          setError(err.message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadReviewData, router]);

  async function saveAdminEmail() {
    setSavingEmail(true);
    setError("");
    try {
      await saveAdminNotificationEmail({ data: { adminEmail } });
      toast.success("Admin notification email saved");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save admin email";
      setError(message);
      toast.error(message);
    } finally {
      setSavingEmail(false);
    }
  }

  async function decide(sub: Submission, status: "approved" | "rejected") {
    const action = status === "approved" ? "Approve" : "Reject";
    if (
      !window.confirm(
        `${action} the guide verification for ${sub.full_name} (${sub.place})? This decision is final from the review list.`,
      )
    ) {
      return;
    }
    setBusy(sub.id);
    setError("");
    try {
      await reviewGuideVerification({
        data: {
          id: sub.id,
          status,
          reviewNote: notes[sub.id] ?? sub.review_note ?? null,
        },
      });
      await loadReviewData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to review submission");
    } finally {
      setBusy(null);
    }
  }

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <Loader2 className="animate-spin" />
      </div>
    );
  }
  if (!isAdmin) {
    const loadFailed = Boolean(error);
    return (
      <div className="min-h-dvh flex items-center justify-center px-4 bg-background">
        <div className="max-w-sm text-center">
          {loadFailed ? (
            <AlertCircle size={40} className="mx-auto text-red-500" />
          ) : (
            <ShieldCheck size={40} className="mx-auto text-stone-300" />
          )}
          <h1 className="mt-3 text-lg font-bold text-foreground">
            {loadFailed ? "Could not load admin tools" : "Admins only"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {loadFailed ? error : "You don't have access to this page."}
          </p>
          <Link
            href="/"
            className="mt-4 inline-block text-sm font-semibold text-terracotta hover:underline"
          >
            Go home
          </Link>
        </div>
      </div>
    );
  }

  const pending = subs.filter((s) => s.status === "pending");
  const reviewed = subs.filter((s) => s.status !== "pending");

  return (
    <main className="min-h-dvh bg-background pb-12">
      <div className="mx-auto max-w-5xl space-y-4 px-4 pt-6">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            aria-label="Back to home"
            className="grid h-11 w-11 place-items-center rounded-lg text-muted-foreground hover:bg-muted transition-colors"
          >
            <ArrowLeft size={20} />
          </Link>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
              Admin
            </p>
            <h1 className="text-h2 font-bold text-foreground">Guide verifications</h1>
          </div>
        </div>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-red-50 p-3 border border-red-100 text-red-700 text-sm"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        <section className="rounded-2xl bg-white p-4 border border-stone-100 shadow-card">
          <label
            htmlFor="admin-email"
            className="block text-xs font-semibold text-stone-600 mb-1.5"
          >
            Admin notification email
          </label>
          <div className="flex gap-2">
            <input
              id="admin-email"
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="admin@example.com"
              className="min-w-0 flex-1 rounded-xl border border-stone-200 px-3 py-2 text-base"
            />
            <button
              onClick={saveAdminEmail}
              disabled={savingEmail}
              className="min-h-11 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
            >
              {savingEmail ? "Saving…" : "Save"}
            </button>
          </div>
          <p className="mt-2 text-xs text-stone-600">
            Address shown alongside in-app alerts. Email delivery requires a verified domain to be
            configured by the workspace admin.
          </p>
        </section>

        <section>
          <h2 className="px-1 mb-2 text-xs font-bold uppercase tracking-wider text-stone-600">
            Pending ({pending.length})
          </h2>
          {pending.length === 0 ? (
            <p className="px-1 text-sm text-stone-600">No pending submissions.</p>
          ) : (
            <div className="space-y-3">
              {pending.map((s) => (
                <SubCard
                  key={s.id}
                  sub={s}
                  url={imageUrls[s.id]}
                  note={notes[s.id] ?? ""}
                  onNote={(v) => setNotes({ ...notes, [s.id]: v })}
                  onDecide={decide}
                  busy={busy === s.id}
                />
              ))}
            </div>
          )}
        </section>

        {reviewed.length > 0 && (
          <section>
            <h2 className="px-1 mb-2 text-xs font-bold uppercase tracking-wider text-stone-600">
              Reviewed
            </h2>
            <div className="space-y-3">
              {reviewed.map((s) => (
                <SubCard
                  key={s.id}
                  sub={s}
                  url={imageUrls[s.id]}
                  note={notes[s.id] ?? ""}
                  onNote={(v) => setNotes({ ...notes, [s.id]: v })}
                  onDecide={decide}
                  busy={busy === s.id}
                  compact
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function maskTail(value: string, visible = 4) {
  if (value.length <= visible) return "••••";
  return `${"•".repeat(Math.min(8, value.length - visible))}${value.slice(-visible)}`;
}

function SubCard({
  sub,
  url,
  note,
  onNote,
  onDecide,
  busy,
  compact,
}: {
  sub: Submission;
  url?: string;
  note: string;
  onNote: (v: string) => void;
  onDecide: (s: Submission, status: "approved" | "rejected") => void;
  busy: boolean;
  compact?: boolean;
}) {
  const statusColor =
    sub.status === "approved"
      ? "bg-pine-tint text-pine border-pine/20"
      : sub.status === "rejected"
        ? "bg-red-50 text-red-700 border-red-100"
        : "bg-amber-50 text-amber-800 border-amber-100";
  return (
    <article className="rounded-2xl bg-white border border-stone-100 shadow-card overflow-hidden">
      {url && !compact && (
        <img
          src={url}
          alt="Guide ID card upload"
          className="max-h-72 w-full rounded-lg border border-border bg-muted object-contain"
        />
      )}
      <div className="p-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-bold text-stone-900">{sub.full_name}</h3>
            <p className="text-xs text-stone-600">
              {sub.place} · {maskTail(sub.phone)}
            </p>
            <p className="text-xs text-stone-600 mt-0.5">ID: {maskTail(sub.guide_id_number)}</p>
          </div>
          <span
            className={`text-xs font-bold uppercase tracking-wider rounded-full border px-2 py-0.5 ${statusColor}`}
          >
            {sub.status}
          </span>
        </div>
        {compact && url && (
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1 px-2 text-xs font-semibold text-terracotta hover:underline"
          >
            <span>View ID card</span>
            <ExternalLink size={12} />
          </a>
        )}
        {sub.review_note && (
          <p className="text-xs text-stone-600 rounded-lg bg-stone-50 p-2">
            Note: {sub.review_note}
          </p>
        )}
        {sub.status === "pending" && (
          <>
            <textarea
              aria-label="Review note for this guide"
              value={note}
              onChange={(e) => onNote(e.target.value)}
              placeholder="Optional note (shown to guide on rejection)"
              rows={2}
              className="w-full rounded-xl border border-stone-200 px-3 py-2 text-base"
            />
            <div className="flex gap-2">
              <button
                disabled={busy}
                onClick={() => onDecide(sub, "approved")}
                className="flex-1 flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-pine px-3 py-2 text-xs font-bold text-white disabled:opacity-60"
              >
                <Check size={14} /> Approve
              </button>
              <button
                disabled={busy}
                onClick={() => onDecide(sub, "rejected")}
                className="flex-1 flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-60"
              >
                <X size={14} /> Reject
              </button>
            </div>
          </>
        )}
      </div>
    </article>
  );
}
