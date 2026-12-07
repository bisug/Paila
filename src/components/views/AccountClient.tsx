import { useEffect, useState } from "react";
import { toast } from "@/lib/toast";
import { supabase } from "@/integrations/supabase/client";
import { BadgeCheck, Mail, Mountain, Trophy, ArrowLeft, Edit2, Check, X } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { useUserRoles } from "@/hooks/use-user-roles";
import { RoleBadge } from "@/components/layout/RoleBadge";

export function AccountClient({ user }: { user: User }) {
  const { roles } = useUserRoles();
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const meta = user.user_metadata || {};

  const [firstName, setFirstName] = useState(meta.first_name || "");
  const [middleName, setMiddleName] = useState(meta.middle_name || "");
  const [lastName, setLastName] = useState(meta.last_name || "");
  const [age, setAge] = useState(meta.age?.toString() || "");
  const [avatarUrl, setAvatarUrl] = useState(meta.avatar_url || "");
  const [gender, setGender] = useState<"male" | "female">(
    meta.gender === "female" ? "female" : "male",
  );

  // Saved values update immediately after save; meta only seeds the first paint.
  const [savedName, setSavedName] = useState(meta.full_name || "");
  const [savedAge, setSavedAge] = useState<number | null>(meta.age ?? null);
  const [savedAvatarUrl, setSavedAvatarUrl] = useState(meta.avatar_url || "");

  const displayName = savedName || user.email || user.phone || "Traveller";

  // Use email initials as fallback avatar
  const initials = displayName.slice(0, 2).toUpperCase();

  useEffect(() => {
    supabase
      .from("profiles")
      .select("gender")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }: { data: { gender: string | null } | null }) => {
        if (data?.gender === "male" || data?.gender === "female") {
          setGender(data.gender);
        }
      });
  }, [user.id]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const updatedFullName =
      `${firstName.trim()} ${middleName.trim() ? middleName.trim() + " " : ""}${lastName.trim()}`.trim();

    try {
      const { error } = await supabase.auth.updateUser({
        data: {
          first_name: firstName.trim(),
          middle_name: middleName.trim(),
          last_name: lastName.trim(),
          age: parseInt(age) || null,
          full_name: updatedFullName || meta.full_name, // keep old if empty
          avatar_url: avatarUrl.trim(),
          gender,
        },
      });

      if (error) throw error;

      const { error: profileErr } = await supabase
        .from("profiles")
        .update({ gender })
        .eq("user_id", user.id);
      if (profileErr) throw profileErr;

      setSavedName(updatedFullName || savedName);
      setSavedAge(parseInt(age) || null);
      setSavedAvatarUrl(avatarUrl.trim());
      setIsEditing(false);
      toast.success("Profile saved");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-dvh bg-background px-4 pt-5 pb-32 md:px-8 md:py-8">
      {/* Back button */}
      <Link
        href="/profile"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground mb-6 transition-colors"
      >
        <ArrowLeft size={16} />
        Back to Menu
      </Link>

      {/* ── Avatar + name ─────────────────────────────────────────────── */}
      <div className="flex flex-col items-center text-center mb-8 relative">
        <div className="relative h-24 w-24 rounded-full bg-terracotta grid place-items-center shadow-card-md mb-3 overflow-hidden border-2 border-white">
          {savedAvatarUrl ? (
            <img
              src={savedAvatarUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <span className="text-3xl font-bold text-white tracking-widest">{initials}</span>
          )}
        </div>
        {!isEditing && (
          <button
            onClick={() => setIsEditing(true)}
            className="absolute top-0 right-4 h-11 w-11 bg-card rounded-full shadow-sm border border-border grid place-items-center text-muted-foreground hover:text-terracotta transition-colors"
            aria-label="Edit profile"
          >
            <Edit2 size={16} />
          </button>
        )}

        <h1 className="text-h1 font-bold text-foreground">{displayName}</h1>
        <p className="text-sm text-muted-foreground mt-0.5 break-all">{user.email || user.phone}</p>
        {!isEditing && (
          <div className="flex flex-wrap items-center justify-center gap-2 mt-1.5">
            <span className="text-xs font-semibold text-foreground bg-muted px-2.5 py-0.5 rounded-full capitalize">
              {gender}
            </span>
            {savedAge && (
              <span className="text-xs font-semibold text-pine bg-pine/10 px-2.5 py-0.5 rounded-full">
                {savedAge} years old
              </span>
            )}
          </div>
        )}
        {!isEditing && roles.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 mt-2">
            {roles.map((r) => (
              <RoleBadge key={r} role={r} size="sm" />
            ))}
          </div>
        )}
      </div>

      <div className="w-full md:max-w-xl md:mx-auto">
        {isEditing ? (
          <form
            onSubmit={handleSave}
            className="mb-8 rounded-card bg-card p-5 shadow-card border border-border animate-in fade-in"
          >
            <h2 className="text-sm font-bold text-foreground mb-4">Edit Profile</h2>

            {error && <p className="text-xs text-red-500 mb-3 font-medium">{error}</p>}

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="avatarUrl"
                  className="text-xs font-semibold text-muted-foreground mb-1 block"
                >
                  Profile Picture URL
                </label>
                <input
                  id="avatarUrl"
                  type="url"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  className="input"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="firstName"
                    className="text-xs font-semibold text-muted-foreground mb-1 block"
                  >
                    First Name
                  </label>
                  <input
                    id="firstName"
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="input"
                  />
                </div>
                <div>
                  <label
                    htmlFor="lastName"
                    className="text-xs font-semibold text-muted-foreground mb-1 block"
                  >
                    Last Name
                  </label>
                  <input
                    id="lastName"
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="middleName"
                    className="text-xs font-semibold text-muted-foreground mb-1 block"
                  >
                    Middle Name
                  </label>
                  <input
                    id="middleName"
                    type="text"
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value)}
                    className="input"
                  />
                </div>
                <div>
                  <label
                    htmlFor="age"
                    className="text-xs font-semibold text-muted-foreground mb-1 block"
                  >
                    Age
                  </label>
                  <input
                    id="age"
                    type="number"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="input"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">
                  Gender
                </label>
                <div
                  role="radiogroup"
                  aria-label="Gender"
                  className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-1"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={gender === "male"}
                    onClick={() => setGender("male")}
                    className={`min-h-11 rounded-md py-2 text-xs font-bold transition ${gender === "male" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
                  >
                    Male
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={gender === "female"}
                    onClick={() => setGender("female")}
                    className={`min-h-11 rounded-md py-2 text-xs font-bold transition ${gender === "female" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
                  >
                    Female
                  </button>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="flex min-h-11 flex-1 items-center justify-center gap-2 py-2.5 rounded-lg border border-border text-sm font-semibold text-muted-foreground"
                >
                  <X size={16} /> Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex min-h-11 flex-1 items-center justify-center gap-2 py-2.5 rounded-lg bg-terracotta text-white text-sm font-semibold hover:bg-terracotta/90 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Check size={16} /> {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </form>
        ) : (
          <>
            {/* ── Account card ──────────────────────────────────────────────── */}
            <div className="rounded-card bg-card border border-border shadow-card overflow-hidden mb-4">
              <div className="px-4 py-3 border-b border-border flex items-center gap-3">
                <div className="h-9 w-9 grid place-items-center rounded-xl bg-muted">
                  <Mail size={16} className="text-muted-foreground" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground font-medium">Contact info</p>
                  <p className="text-sm font-semibold text-foreground break-all">
                    {user.email || user.phone}
                  </p>
                </div>
                <BadgeCheck size={16} className="text-pine ml-auto shrink-0" />
              </div>

              <div className="px-4 py-3 flex items-center gap-3">
                <div className="h-9 w-9 grid place-items-center rounded-xl bg-muted">
                  <Mountain size={16} className="text-muted-foreground" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground font-medium">Traveller since</p>
                  <p className="text-sm font-semibold text-foreground">
                    {new Date(user.created_at).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                    })}
                  </p>
                </div>
              </div>
            </div>

            {/* ── Quick stats ────────────────────────────────────────────────── */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="rounded-card bg-card border border-border shadow-card px-3 py-4 text-center">
                <p className="text-xl font-bold text-pine truncate">4</p>
                <p className="text-xs text-muted-foreground mt-0.5">Stamps earned</p>
              </div>
              <div className="rounded-card bg-card border border-border shadow-card px-3 py-4 text-center">
                <p className="text-xl font-bold text-terracotta truncate">Rs 14,500</p>
                <p className="text-xs text-muted-foreground mt-0.5">Sent to hosts</p>
              </div>
            </div>

            {/* ── System Roles & Access ────────────────────────────────────── */}
            <div className="rounded-card bg-card border border-border p-4 shadow-card mb-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
                Assigned Roles & Permissions
              </h3>
              <div className="flex flex-wrap gap-2">
                {roles.length > 0 ? (
                  roles.map((r) => <RoleBadge key={r} role={r} size="md" />)
                ) : (
                  <RoleBadge role="traveller" size="md" />
                )}
              </div>
            </div>

            {/* ── Impact badge ─────────────────────────────────────────────── */}
            <div className="rounded-card bg-pine border border-pine/30 px-4 py-4 flex items-center gap-4 shadow-card">
              <div className="h-12 w-12 grid place-items-center rounded-xl bg-white/15 shrink-0">
                <Trophy size={24} className="text-white" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-white/85 mb-0.5">
                  Highest Achievement
                </p>
                <p className="text-base font-bold text-white">Annapurna Guardian</p>
                <p className="text-xs text-white/70 mt-0.5">You've funded 3 community-led trails</p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
