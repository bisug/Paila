"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import {
  ArrowLeft,
  Bell,
  Camera,
  Check,
  ChevronRight,
  CreditCard,
  Download,
  Loader2,
  LogOut,
  Mail,
  Palette,
  ReceiptText,
  Shield,
  Trash2,
  UserRound,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { deleteMyAccount } from "@/lib/actions/settings";
import { toast } from "@/lib/toast";
import i18n, { LANGUAGES, setLanguage, type LangCode } from "@/lib/i18n";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Section = "profile" | "preferences" | "billing" | "account";
type BookingRow = {
  id: string;
  hotel_name: string;
  hotel_location: string;
  check_in: string;
  check_out: string;
  nights: number;
  guests: number;
  total_npr: number;
  currency: string;
  status: string;
  created_at: string;
};

const APP_VERSION = "0.1.0";
const SUPPORT_EMAIL = "support@paila.app";
const SETTINGS_KEY = "paila_settings";

type LocalSettings = {
  notifications: boolean;
  timezone: string;
};

function loadLocalSettings(): LocalSettings {
  const fallback: LocalSettings = {
    notifications: true,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  };
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<LocalSettings>;
    return {
      notifications:
        typeof parsed.notifications === "boolean" ? parsed.notifications : fallback.notifications,
      timezone:
        typeof parsed.timezone === "string" && parsed.timezone
          ? parsed.timezone
          : fallback.timezone,
    };
  } catch {
    return fallback;
  }
}

function saveLocalSettings(next: LocalSettings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
}

function initialsFor(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "P"
  );
}

function formatMoneyNpr(amount: number) {
  return `Rs ${amount.toLocaleString("en-NP")}`;
}

async function resizeImageFile(file: File, maxSize = 256): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read image"));
      el.src = url;
    });
    const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not process image");
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.86),
    );
    if (!blob) throw new Error("Could not process image");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.readAsDataURL(blob);
  });
}

function statusTone(status: string) {
  switch (status) {
    case "confirmed":
      return "bg-pine/10 text-pine border-pine/30";
    case "pending":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "cancelled":
      return "bg-muted text-muted-foreground border-border";
    case "failed":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

const SECTIONS: { id: Section; label: string; icon: typeof UserRound }[] = [
  { id: "profile", label: "Profile", icon: UserRound },
  { id: "preferences", label: "Preferences", icon: Palette },
  { id: "billing", label: "Billing", icon: CreditCard },
  { id: "account", label: "Account", icon: Shield },
];

export function SettingsView() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [section, setSection] = useState<Section>("profile");
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // profile
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // email
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);

  // password
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  // preferences
  const [localSettings, setLocalSettings] = useState<LocalSettings>(() => loadLocalSettings());
  const [timezoneQuery, setTimezoneQuery] = useState("");

  // billing
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);

  // account
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [signingOutAll, setSigningOutAll] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);

  const timezones = useMemo(() => {
    try {
      const names =
        typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
      return names.length ? names : [localSettings.timezone || "UTC"];
    } catch {
      return [localSettings.timezone || "UTC"];
    }
  }, [localSettings.timezone]);

  const filteredTimezones = useMemo(() => {
    const q = timezoneQuery.trim().toLowerCase();
    if (!q) return timezones.slice(0, 60);
    return timezones.filter((tz) => tz.toLowerCase().includes(q)).slice(0, 60);
  }, [timezones, timezoneQuery]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!mounted) return;
      if (!data.user) {
        router.push("/login?next=%2Fprofile%2Fsettings");
        return;
      }
      const u = data.user;
      setUser(u);
      const meta = (u.user_metadata || {}) as Record<string, unknown>;
      setFirstName(String(meta.first_name || ""));
      setMiddleName(String(meta.middle_name || ""));
      setLastName(String(meta.last_name || ""));
      setAge(meta.age != null ? String(meta.age) : "");
      setGender(meta.gender === "female" ? "female" : "male");
      setAvatarUrl(String(meta.avatar_url || ""));
      setNewEmail(u.email || "");
      const metaSettings = (meta.settings as Partial<LocalSettings> | undefined) || {};
      setLocalSettings((prev) => {
        const next = {
          notifications:
            typeof metaSettings.notifications === "boolean"
              ? metaSettings.notifications
              : prev.notifications,
          timezone:
            typeof metaSettings.timezone === "string" && metaSettings.timezone
              ? metaSettings.timezone
              : prev.timezone,
        };
        saveLocalSettings(next);
        return next;
      });

      const { data: profile } = await supabase
        .from("profiles")
        .select("gender,first_name,last_name,full_name")
        .eq("user_id", u.id)
        .maybeSingle();
      if (!mounted) return;
      if (profile?.gender === "male" || profile?.gender === "female") setGender(profile.gender);
      if (profile?.first_name) setFirstName(String(profile.first_name));
      if (profile?.last_name) setLastName(String(profile.last_name));
      setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [router]);

  useEffect(() => {
    if (section !== "billing" || bookingsLoading || bookings.length > 0) return;
    let mounted = true;
    (async () => {
      setBookingsLoading(true);
      const { data, error } = await supabase
        .from("bookings")
        .select(
          "id,hotel_name,hotel_location,check_in,check_out,nights,guests,total_npr,currency,status,created_at",
        )
        .order("created_at", { ascending: false });
      if (!mounted) return;
      if (error) {
        toast.error("Could not load billing history.");
      } else {
        setBookings((data as BookingRow[]) || []);
      }
      setBookingsLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [section, bookingsLoading, bookings.length]);

  const displayName = useMemo(() => {
    const full = `${firstName} ${middleName ? middleName + " " : ""}${lastName}`.trim();
    return full || (user?.user_metadata?.full_name as string) || user?.email || "Traveller";
  }, [firstName, middleName, lastName, user]);

  async function refreshUser() {
    const { data } = await supabase.auth.getUser();
    if (data.user) setUser(data.user);
  }

  async function persistSettings(next: LocalSettings) {
    setLocalSettings(next);
    saveLocalSettings(next);
    const { error } = await supabase.auth.updateUser({ data: { settings: next } });
    if (error) throw error;
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      const fullName =
        `${firstName.trim()} ${middleName.trim() ? middleName.trim() + " " : ""}${lastName.trim()}`.trim();
      const { error } = await supabase.auth.updateUser({
        data: {
          first_name: firstName.trim(),
          middle_name: middleName.trim(),
          last_name: lastName.trim(),
          age: age ? parseInt(age, 10) || null : null,
          full_name: fullName || (user.user_metadata?.full_name as string) || "",
          avatar_url: avatarUrl.trim(),
          gender,
        },
      });
      if (error) throw error;

      const { error: profileErr } = await supabase
        .from("profiles")
        .update({
          gender,
          first_name: firstName.trim() || null,
          last_name: lastName.trim() || null,
          full_name: fullName || null,
        })
        .eq("user_id", user.id);
      if (profileErr) throw profileErr;

      await refreshUser();
      toast.success("Profile updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePhotoUpload(file: File) {
    if (!user) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image is too large. Use a file under 5 MB.");
      return;
    }
    setUploadingPhoto(true);
    try {
      const resized = await resizeImageFile(file);
      let nextUrl = "";
      const path = `${user.id}/avatar-${Date.now()}.jpg`;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(path, resized, {
        upsert: true,
        contentType: "image/jpeg",
      } as any);
      if (!uploadError) {
        const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
        nextUrl = pub.publicUrl;
      } else {
        // Fallback for environments without a storage bucket: persist a small data URL.
        nextUrl = await blobToDataUrl(resized);
      }

      if (!nextUrl) throw new Error("Could not save profile photo.");

      const { error } = await supabase.auth.updateUser({ data: { avatar_url: nextUrl } });
      if (error) throw error;
      setAvatarUrl(nextUrl);
      await refreshUser();
      toast.success("Profile photo updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not upload photo.");
    } finally {
      setUploadingPhoto(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleRemovePhoto() {
    if (!user) return;
    setUploadingPhoto(true);
    try {
      const { error } = await supabase.auth.updateUser({ data: { avatar_url: "" } });
      if (error) throw error;
      setAvatarUrl("");
      await refreshUser();
      toast.success("Profile photo removed.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove photo.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleEmailChange(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const email = newEmail.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error("Enter a valid email address.");
      return;
    }
    if (!emailPassword) {
      toast.error("Enter your current password to confirm this change.");
      return;
    }
    if (email === (user.email || "")) {
      toast.info("That is already your current email address.");
      return;
    }
    if (!user.email) {
      toast.error("Email changes require an email/password account.");
      return;
    }
    setSavingEmail(true);
    try {
      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: emailPassword,
      });
      if (reauthError) throw new Error("Current password is incorrect.");
      const { error } = await supabase.auth.updateUser({ email });
      if (error) throw error;
      setEmailPassword("");
      await refreshUser();
      toast.success("Email update requested. Check your inbox to confirm the new address.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update email.");
    } finally {
      setSavingEmail(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!currentPassword) {
      toast.error("Enter your current password.");
      return;
    }
    if (nextPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (nextPassword !== confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }
    if (!user.email) {
      toast.error("Password changes require an email/password account.");
      return;
    }
    setSavingPassword(true);
    try {
      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
      if (reauthError) throw new Error("Current password is incorrect.");
      const { error } = await supabase.auth.updateUser({ password: nextPassword });
      if (error) throw error;
      setCurrentPassword("");
      setNextPassword("");
      setConfirmPassword("");
      toast.success("Password updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update password.");
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleNotificationsChange(enabled: boolean) {
    const next = { ...localSettings, notifications: enabled };
    try {
      await persistSettings(next);
      toast.success(enabled ? "Notifications enabled." : "Notifications disabled.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save notification preference.");
    }
  }

  async function handleTimezoneChange(timezone: string) {
    const next = { ...localSettings, timezone };
    try {
      await persistSettings(next);
      toast.success("Time zone updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save time zone.");
    }
  }

  async function handleExportData() {
    if (!user) return;
    setExporting(true);
    try {
      const [profile, interests, bookingsRes, notifications, checkpoints, verifications, roles] =
        await Promise.all([
          supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
          supabase.from("user_interests").select("*").eq("user_id", user.id).maybeSingle(),
          supabase
            .from("bookings")
            .select("*")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false }),
          supabase
            .from("notifications")
            .select("*")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false }),
          supabase
            .from("checkpoints")
            .select("*")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false }),
          supabase.from("guide_verifications").select("*").eq("user_id", user.id),
          supabase.from("user_roles").select("*").eq("user_id", user.id),
        ]);

      const payload = {
        exported_at: new Date().toISOString(),
        app: { name: "Paila", version: APP_VERSION },
        account: {
          id: user.id,
          email: user.email ?? null,
          phone: user.phone ?? null,
          created_at: user.created_at,
          user_metadata: user.user_metadata ?? {},
        },
        profile: profile.data ?? null,
        interests: interests.data ?? null,
        roles: roles.data ?? [],
        bookings: bookingsRes.data ?? [],
        notifications: notifications.data ?? [],
        checkpoints: checkpoints.data ?? [],
        guide_verifications: verifications.data ?? [],
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `paila-account-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Your account data was downloaded.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not export your data.");
    } finally {
      setExporting(false);
    }
  }

  async function handleSignOutAll() {
    setSigningOutAll(true);
    try {
      const { error } = await supabase.auth.signOut({ scope: "global" });
      if (error) throw error;
      toast.success("Signed out from all devices.");
      router.push("/login");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not sign out from all devices.");
      setSigningOutAll(false);
    }
  }

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (deleteConfirm !== "DELETE") {
      toast.error("Type DELETE to confirm account deletion.");
      return;
    }
    if (!deletePassword) {
      toast.error("Enter your current password to confirm.");
      return;
    }
    if (!user.email) {
      toast.error("Account deletion requires an email/password account.");
      return;
    }
    setDeleting(true);
    try {
      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: deletePassword,
      });
      if (reauthError) throw new Error("Current password is incorrect.");

      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      await deleteMyAccount({ data: { token } });

      await supabase.auth.signOut({ scope: "local" });
      toast.success("Your account has been deleted.");
      setDeleteOpen(false);
      router.push("/login");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete account.");
      setDeleting(false);
    }
  }

  const accountEmail = user?.email || user?.phone || "No email";
  const avatarInitials = initialsFor(displayName);

  if (loading) {
    return (
      <div className="min-h-dvh grid place-items-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-background px-4 py-5 pb-28 md:px-6 md:py-8">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/profile"
          className="mb-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft size={16} />
          Back to Profile
        </Link>

        <div className="mb-6 flex flex-col gap-4 rounded-card border border-border bg-card p-5 shadow-card sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-terracotta text-white shadow-card">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                />
              ) : (
                <span className="text-lg font-bold tracking-wide">{avatarInitials}</span>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
                Account settings
              </p>
              <h1 className="truncate text-h2 font-bold text-foreground">{displayName}</h1>
              <p className="truncate text-sm text-muted-foreground">{accountEmail}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 font-medium">
              <Shield size={13} />
              Signed in
            </span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
          <nav aria-label="Settings sections" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
            <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:rounded-card lg:border lg:border-border lg:bg-card lg:p-2 lg:shadow-card">
              {SECTIONS.map(({ id, label, icon: Icon }) => {
                const active = section === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSection(id)}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                      active
                        ? "bg-terracotta/10 text-terracotta"
                        : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground lg:bg-transparent"
                    }`}
                  >
                    <Icon size={16} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="min-w-0 space-y-6">
            {section === "profile" && (
              <section className="space-y-6">
                <Card
                  title="Profile photo"
                  description="Upload a clear photo so your account is easy to recognize."
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="relative grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-foreground">
                      {avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={avatarUrl}
                          alt=""
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      ) : (
                        <span className="text-xl font-bold">{avatarInitials}</span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        ref={fileRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handlePhotoUpload(file);
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        disabled={uploadingPhoto}
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-terracotta px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-terracotta/90 disabled:opacity-50"
                      >
                        {uploadingPhoto ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <Camera size={16} />
                        )}
                        {avatarUrl ? "Update photo" : "Upload photo"}
                      </button>
                      {avatarUrl && (
                        <button
                          type="button"
                          onClick={() => void handleRemovePhoto()}
                          disabled={uploadingPhoto}
                          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50"
                        >
                          <Trash2 size={16} />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">JPG, PNG or WebP. Max 5 MB.</p>
                </Card>

                <Card
                  title="Personal details"
                  description="Keep your profile information up to date."
                >
                  <form onSubmit={handleSaveProfile} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="First name" htmlFor="firstName">
                        <input
                          id="firstName"
                          className="input"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          autoComplete="given-name"
                        />
                      </Field>
                      <Field label="Last name" htmlFor="lastName">
                        <input
                          id="lastName"
                          className="input"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          autoComplete="family-name"
                        />
                      </Field>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Middle name" htmlFor="middleName" optional>
                        <input
                          id="middleName"
                          className="input"
                          value={middleName}
                          onChange={(e) => setMiddleName(e.target.value)}
                          autoComplete="additional-name"
                        />
                      </Field>
                      <Field label="Age" htmlFor="age" optional>
                        <input
                          id="age"
                          className="input"
                          type="number"
                          min={1}
                          max={120}
                          value={age}
                          onChange={(e) => setAge(e.target.value)}
                        />
                      </Field>
                    </div>
                    <div>
                      <span className="mb-1 block text-xs font-semibold text-muted-foreground">
                        Gender
                      </span>
                      <div
                        role="radiogroup"
                        aria-label="Gender"
                        className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-1 sm:max-w-xs"
                      >
                        {(["male", "female"] as const).map((value) => (
                          <button
                            key={value}
                            type="button"
                            role="radio"
                            aria-checked={gender === value}
                            onClick={() => setGender(value)}
                            className={`min-h-11 rounded-md px-3 py-2 text-sm font-semibold capitalize transition ${gender === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                          >
                            {value}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-terracotta px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-terracotta/90 disabled:opacity-50"
                      >
                        {savingProfile ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <Check size={16} />
                        )}
                        {savingProfile ? "Saving..." : "Save profile"}
                      </button>
                    </div>
                  </form>
                </Card>

                <Card
                  title="Email address"
                  description="Changing your email requires your current password. A confirmation link will be sent to the new address."
                >
                  <form onSubmit={handleEmailChange} className="space-y-4">
                    <Field label="Email" htmlFor="settingsEmail">
                      <input
                        id="settingsEmail"
                        className="input"
                        type="email"
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        autoComplete="email"
                      />
                    </Field>
                    <Field label="Current password" htmlFor="emailPassword">
                      <input
                        id="emailPassword"
                        className="input"
                        type="password"
                        value={emailPassword}
                        onChange={(e) => setEmailPassword(e.target.value)}
                        autoComplete="current-password"
                        placeholder="Enter current password to confirm"
                      />
                    </Field>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingEmail}
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50"
                      >
                        {savingEmail ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <Mail size={16} />
                        )}
                        {savingEmail ? "Updating..." : "Update email"}
                      </button>
                    </div>
                  </form>
                </Card>

                <Card title="Password" description="Use your current password to set a new one.">
                  <form onSubmit={handlePasswordChange} className="space-y-4">
                    <Field label="Current password" htmlFor="currentPassword">
                      <input
                        id="currentPassword"
                        className="input"
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        autoComplete="current-password"
                      />
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="New password" htmlFor="nextPassword">
                        <input
                          id="nextPassword"
                          className="input"
                          type="password"
                          value={nextPassword}
                          onChange={(e) => setNextPassword(e.target.value)}
                          autoComplete="new-password"
                          minLength={8}
                        />
                      </Field>
                      <Field label="Confirm new password" htmlFor="confirmPassword">
                        <input
                          id="confirmPassword"
                          className="input"
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          autoComplete="new-password"
                          minLength={8}
                        />
                      </Field>
                    </div>
                    <p className="text-xs text-muted-foreground">Minimum 8 characters.</p>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingPassword}
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50"
                      >
                        {savingPassword ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <Shield size={16} />
                        )}
                        {savingPassword ? "Updating..." : "Update password"}
                      </button>
                    </div>
                  </form>
                </Card>
              </section>
            )}

            {section === "preferences" && (
              <section className="space-y-6">
                <Card title="Notifications" description="Control how Paila keeps you informed.">
                  <ToggleRow
                    icon={Bell}
                    label="In-app notifications"
                    description="Receive booking and account updates in Paila."
                    checked={localSettings.notifications}
                    onChange={(v) => void handleNotificationsChange(v)}
                  />
                </Card>

                <Card
                  title="Time zone"
                  description="Used to show dates and times in a way that makes sense to you."
                >
                  <div className="space-y-3">
                    <Field label="Current time zone" htmlFor="timezone">
                      <select
                        id="timezone"
                        className="input"
                        value={localSettings.timezone}
                        onChange={(e) => void handleTimezoneChange(e.target.value)}
                      >
                        {!timezones.includes(localSettings.timezone) && (
                          <option value={localSettings.timezone}>{localSettings.timezone}</option>
                        )}
                        {(timezoneQuery
                          ? filteredTimezones
                          : [
                              localSettings.timezone,
                              ...filteredTimezones.filter((tz) => tz !== localSettings.timezone),
                            ]
                        ).map((tz) => (
                          <option key={tz} value={tz}>
                            {tz}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Find a time zone" htmlFor="timezoneQuery" optional>
                      <input
                        id="timezoneQuery"
                        className="input"
                        value={timezoneQuery}
                        onChange={(e) => setTimezoneQuery(e.target.value)}
                        placeholder="Search cities or regions"
                      />
                    </Field>
                  </div>
                </Card>

                <Card title="Language" description="Choose the language used across Paila.">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {LANGUAGES.map((lang) => {
                      const active = lang.code === (i18n.language || "en-US");
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => {
                            setLanguage(lang.code as LangCode);
                            toast.success(`Language set to ${lang.label}.`);
                          }}
                          aria-pressed={active}
                          className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ${
                            active
                              ? "border-terracotta bg-terracotta/10 font-bold text-terracotta"
                              : "border-border bg-card font-medium text-foreground hover:bg-muted"
                          }`}
                        >
                          <span className="min-w-0 flex-1 break-words">{lang.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </Card>

                <Card title="About" description="App information.">
                  <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/40 px-4 py-3">
                    <div>
                      <p className="text-sm font-semibold text-foreground">Paila</p>
                      <p className="text-xs text-muted-foreground">
                        Offline-first travel for Nepal
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-medium text-muted-foreground">Version</p>
                      <p className="text-sm font-semibold text-foreground">{APP_VERSION}</p>
                    </div>
                  </div>
                </Card>
              </section>
            )}

            {section === "billing" && (
              <section className="space-y-6">
                <Card title="Current plan" description="Your Paila plan and billing status.">
                  <div className="flex flex-col gap-4 rounded-xl border border-border bg-muted/30 p-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-base font-bold text-foreground">Free Traveler</p>
                        <span className="rounded-full bg-pine/10 px-2.5 py-0.5 text-xs font-semibold text-pine">
                          Active
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Explore Nepal, save places, and book local stays with no subscription fee.
                      </p>
                      <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                        <li className="flex items-center gap-2">
                          <Check size={14} className="text-pine" /> Book local stays and experiences
                        </li>
                        <li className="flex items-center gap-2">
                          <Check size={14} className="text-pine" /> Save checkpoints and travel
                          preferences
                        </li>
                        <li className="flex items-center gap-2">
                          <Check size={14} className="text-pine" /> Access community travel tools
                        </li>
                      </ul>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPlanOpen(true)}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
                    >
                      Manage plan
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </Card>

                <Card
                  title="Billing history and receipts"
                  description="Payments and receipts from your Paila bookings."
                >
                  {bookingsLoading ? (
                    <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                      <Loader2 size={16} className="animate-spin" /> Loading billing history...
                    </div>
                  ) : bookings.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
                      <ReceiptText size={24} className="mx-auto mb-2 text-muted-foreground" />
                      <p className="text-sm font-semibold text-foreground">
                        No billing history yet
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        When you book a stay, your receipts will appear here.
                      </p>
                      <Link
                        href="/hotels"
                        className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-terracotta px-4 py-2.5 text-sm font-semibold text-white hover:bg-terracotta/90"
                      >
                        Explore stays
                      </Link>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[560px] text-left text-sm">
                        <thead>
                          <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                            <th className="px-2 py-3 font-semibold">Date</th>
                            <th className="px-2 py-3 font-semibold">Booking</th>
                            <th className="px-2 py-3 font-semibold">Amount</th>
                            <th className="px-2 py-3 font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {bookings.map((b) => (
                            <tr key={b.id} className="border-b border-border last:border-0">
                              <td className="px-2 py-3 text-muted-foreground">
                                {new Date(b.created_at).toLocaleDateString("en-US", {
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                })}
                              </td>
                              <td className="px-2 py-3">
                                <p className="font-medium text-foreground">{b.hotel_name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {b.hotel_location} Â· {b.nights} night{b.nights === 1 ? "" : "s"}
                                </p>
                              </td>
                              <td className="px-2 py-3 font-medium text-foreground">
                                {formatMoneyNpr(b.total_npr)}
                              </td>
                              <td className="px-2 py-3">
                                <span
                                  className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${statusTone(b.status)}`}
                                >
                                  {b.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <div className="mt-4">
                    <Link
                      href="/profile/bookings"
                      className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-terracotta hover:underline"
                    >
                      View all bookings
                      <ChevronRight size={15} />
                    </Link>
                  </div>
                </Card>

                <Card
                  title="Payment and subscription information"
                  description="How payments work on Paila."
                >
                  <div className="space-y-3 text-sm text-muted-foreground">
                    <div className="flex items-start gap-3 rounded-xl border border-border bg-background px-4 py-3">
                      <CreditCard size={16} className="mt-0.5 shrink-0 text-foreground" />
                      <div>
                        <p className="font-medium text-foreground">No paid subscription</p>
                        <p className="mt-0.5">
                          Paila does not currently charge a subscription fee. Booking payments are
                          handled per booking.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 rounded-xl border border-border bg-background px-4 py-3">
                      <ReceiptText size={16} className="mt-0.5 shrink-0 text-foreground" />
                      <div>
                        <p className="font-medium text-foreground">Receipts</p>
                        <p className="mt-0.5">
                          Your booking receipts are listed above and in your bookings page.
                        </p>
                      </div>
                    </div>
                  </div>
                </Card>
              </section>
            )}

            {section === "account" && (
              <section className="space-y-6">
                <Card
                  title="Your data"
                  description="Download a copy of your personal data stored in Paila."
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-muted-foreground">
                      Includes your profile, settings, bookings, notifications, checkpoints, and
                      guide verification data.
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleExportData()}
                      disabled={exporting}
                      className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50"
                    >
                      {exporting ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Download size={16} />
                      )}
                      {exporting ? "Preparing..." : "Download my data"}
                    </button>
                  </div>
                </Card>

                <Card
                  title="Sessions"
                  description="Sign out everywhere if you lost a device or want to secure your account."
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-muted-foreground">
                      This signs you out of Paila on this device and other devices.
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleSignOutAll()}
                      disabled={signingOutAll}
                      className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50"
                    >
                      {signingOutAll ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <LogOut size={16} />
                      )}
                      {signingOutAll ? "Signing out..." : "Log out from all devices"}
                    </button>
                  </div>
                </Card>

                <Card title="Support" description="Need help with your account or bookings?">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="text-sm text-muted-foreground">
                      <p>Contact the Paila support team.</p>
                      <p className="mt-1 font-medium text-foreground">{SUPPORT_EMAIL}</p>
                    </div>
                    <a
                      href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Paila support request")}`}
                      className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
                    >
                      <Mail size={16} />
                      Contact support
                    </a>
                  </div>
                </Card>

                <Card
                  title="Delete account"
                  description="Permanently delete your account and personal data. This cannot be undone."
                  danger
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-muted-foreground">
                      You will be asked for your password and explicit confirmation before deletion.
                    </p>
                    <button
                      type="button"
                      onClick={() => setDeleteOpen(true)}
                      className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-destructive px-4 py-2.5 text-sm font-semibold text-destructive-foreground transition-colors hover:bg-destructive/90"
                    >
                      <Trash2 size={16} />
                      Delete account
                    </button>
                  </div>
                </Card>
              </section>
            )}
          </div>
        </div>
      </div>

      <Dialog open={planOpen} onOpenChange={setPlanOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manage plan</DialogTitle>
            <DialogDescription>Review or manage your current Paila plan.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div className="rounded-xl border border-border bg-muted/30 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="font-semibold text-foreground">Free Traveler</p>
                <span className="rounded-full bg-pine/10 px-2.5 py-0.5 text-xs font-semibold text-pine">
                  Active
                </span>
              </div>
              <p className="mt-2 text-muted-foreground">
                No paid subscription is active on this account.
              </p>
            </div>
            <p className="text-muted-foreground">
              Paila is currently free to use. If a paid subscription is added in the future, you
              will be able to manage or cancel it here without contacting support.
            </p>
          </div>
          <DialogFooter>
            <button
              type="button"
              onClick={() => {
                toast.info("No active paid subscription to cancel.");
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted"
            >
              Cancel subscription
            </button>
            <button
              type="button"
              onClick={() => setPlanOpen(false)}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-terracotta px-4 py-2.5 text-sm font-semibold text-white hover:bg-terracotta/90"
            >
              Done
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteOpen}
        onOpenChange={(open) => {
          setDeleteOpen(open);
          if (!open) {
            setDeletePassword("");
            setDeleteConfirm("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete account permanently</DialogTitle>
            <DialogDescription>
              This will permanently delete your account and personal data. This action cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleDeleteAccount} className="space-y-4">
            <Field label="Current password" htmlFor="deletePassword">
              <input
                id="deletePassword"
                className="input"
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </Field>
            <Field label="Type DELETE to confirm" htmlFor="deleteConfirm">
              <input
                id="deleteConfirm"
                className="input"
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder="DELETE"
                autoCapitalize="characters"
                spellCheck={false}
                required
              />
            </Field>
            <DialogFooter>
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deleting || deleteConfirm !== "DELETE" || !deletePassword}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-destructive px-4 py-2.5 text-sm font-semibold text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
              >
                {deleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                {deleting ? "Deleting..." : "Delete account"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Card({
  title,
  description,
  danger,
  children,
}: {
  title: string;
  description: string;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-card border bg-card p-5 shadow-card ${danger ? "border-red-200" : "border-border"}`}
    >
      <div className="mb-4">
        <h2 className={`text-base font-bold ${danger ? "text-red-700" : "text-foreground"}`}>
          {title}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}

function Field({
  label,
  htmlFor,
  optional,
  children,
}: {
  label: string;
  htmlFor: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-xs font-semibold text-muted-foreground">
        {label} {optional ? <span className="font-normal">(optional)</span> : null}
      </label>
      {children}
    </div>
  );
}

function ToggleRow({
  icon: Icon,
  label,
  description,
  checked,
  onChange,
}: {
  icon: typeof Bell;
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 gap-3">
        <div className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
          <Icon size={16} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">{label}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative mt-1 inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
          checked ? "border-terracotta bg-terracotta" : "border-border bg-muted"
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}
