"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";

import ProtectedPage from "../components/ProtectedPage";
import { useAuth } from "../lib/auth-context";
import {
  fetchProfileByUserId,
  getProfileDisplayName,
  type ProfileRecord,
} from "../lib/profile";
import { createClient } from "../lib/supabase";

const PAGE_BG = "var(--bg)";
const CTA_PINK = "var(--accent)";
const BIO_MIN_LENGTH = 10;
const BIO_MAX_LENGTH = 150;
const FIRST_NAME_MIN_LENGTH = 2;
const LAST_NAME_MIN_LENGTH = 2;
const PHONE_MIN_LENGTH = 7;

type SaveProfileError = {
  code?: string | null;
  message?: string | null;
  details?: string | null;
};

function getSaveProfileErrorMessage(error: SaveProfileError): string {
  const isUniqueViolation = error.code === "23505";
  const rawMessage = `${error.message ?? ""} ${error.details ?? ""}`.toLowerCase();
  const isPhoneUniqueViolation = rawMessage.includes("phone") || rawMessage.includes("profiles_phone_key");

  if (isUniqueViolation && isPhoneUniqueViolation) {
    return "This phone number is already used by another account.";
  }

  return error.message ?? "Could not save your profile. Please try again.";
}

export default function ProfilePage() {
  const { user, refreshProfile } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const router = useRouter();
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [mounted, setMounted] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarStatus, setAvatarStatus] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      if (!user) {
        setProfileLoading(false);
        return;
      }

      setProfileLoading(true);

      try {
        const existingProfile = await fetchProfileByUserId(supabase, user.id);

        if (!cancelled) {
          applyProfileToForm(existingProfile);
        }
      } catch (error) {
        if (!cancelled) {
          setFormError(error instanceof Error ? error.message : "Could not load profile.");
        }
      } finally {
        if (!cancelled) {
          setProfileLoading(false);
        }
      }
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [supabase, user]);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
    };
  }, [avatarPreviewUrl]);

  function applyProfileToForm(profile: ProfileRecord | null) {
    setFirstName(profile?.first_name ?? "");
    setLastName(profile?.last_name ?? "");
    setPhone(profile?.phone ?? "");
    setAge(profile?.age ? String(profile.age) : "");
    setGender(profile?.gender ?? "");
    setBio(profile?.bio ?? "");
    setAvatarUrl(profile?.avatar_url ?? "");
    setAvatarPreviewUrl(profile?.avatar_url ?? null);
  }

  const isDark = resolvedTheme === "dark";
  const bioLength = bio.length;
  const trimmedPhone = phone.trim();
  const parsedAge = Number(age);
  const isFirstNameValid = firstName.trim().length >= FIRST_NAME_MIN_LENGTH;
  const isLastNameValid = lastName.trim().length >= LAST_NAME_MIN_LENGTH;
  const isPhoneValid = trimmedPhone.length >= PHONE_MIN_LENGTH;
  const isAgeValid = Number.isFinite(parsedAge) && parsedAge >= 18;
  const isGenderValid = !!gender;
  const isBioValid = bio.trim().length >= BIO_MIN_LENGTH && bio.trim().length <= BIO_MAX_LENGTH;
  const isAvatarValid = !!avatarUrl && !uploadingAvatar;
  const isFormValid =
    isFirstNameValid &&
    isLastNameValid &&
    isPhoneValid &&
    isAgeValid &&
    isGenderValid &&
    isBioValid &&
    isAvatarValid;

  const initials = useMemo(() => {
    const fullName = [firstName, lastName].filter(Boolean).join(" ").trim();
    if (!fullName) {
      return "👤";
    }

    return fullName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("");
  }, [firstName, lastName]);

  async function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file || !user) {
      return;
    }

    if (avatarPreviewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(avatarPreviewUrl);
    }

    const localPreviewUrl = URL.createObjectURL(file);
    setAvatarPreviewUrl(localPreviewUrl);
    setUploadingAvatar(true);
    setAvatarError(null);
    setAvatarStatus("Uploading...");
    setFormError(null);
    setSuccessMessage(null);

    try {
      const objectPath = `${user.id}/avatar.jpg`;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(objectPath, file, {
        upsert: true,
        contentType: file.type || "image/jpeg",
      });

      if (uploadError) {
        throw uploadError;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(objectPath);

      const nextAvatarUrl = `${publicUrl}?v=${Date.now()}`;
      setAvatarUrl(nextAvatarUrl);
      setAvatarPreviewUrl(nextAvatarUrl);
      setAvatarStatus("Photo uploaded");
    } catch (error) {
      setAvatarUrl("");
      setAvatarError(error instanceof Error ? error.message : "Could not upload photo.");
      setAvatarStatus(null);
    } finally {
      setUploadingAvatar(false);
      event.target.value = "";
    }
  }

  async function handleSaveProfile(event: React.FormEvent) {
    event.preventDefault();

    if (!user) {
      router.replace("/login");
      return;
    }

    if (!isFormValid) {
      setFormError(
        !isPhoneValid
          ? "Please enter a valid phone number before saving."
          : "Please complete all required fields before saving."
      );
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setSuccessMessage(null);

    const fullName = [firstName.trim(), lastName.trim()].filter(Boolean).join(" ");

    const { error } = await supabase.from("profiles").upsert(
      {
        id: user.id,
        name: fullName,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: trimmedPhone,
        age: parsedAge,
        gender,
        bio: bio.trim(),
        avatar_url: avatarUrl,
      },
      { onConflict: "id" }
    );

    setSubmitting(false);

    if (error) {
      setFormError(getSaveProfileErrorMessage(error));
      return;
    }

    await refreshProfile();
    setSuccessMessage("Profile updated successfully.");
  }

  async function handleSignOut() {
    setSigningOut(true);
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <ProtectedPage>
      <div
        className="app-shell"
        style={{
          minHeight: "100vh",
          background: PAGE_BG,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            flex: 1,
            width: "100%",
            maxWidth: "520px",
            margin: "0 auto",
            padding: "28px 20px 110px",
            overflowY: "auto",
          }}
        >
          <div style={{ marginBottom: "24px" }}>
            <p
              style={{
                color: "var(--accent)",
                fontSize: "12px",
                fontWeight: 700,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
              }}
            >
              Your Profile
            </p>
            <h1
              style={{
                marginTop: "10px",
                color: "var(--text-primary)",
                fontSize: "32px",
                lineHeight: 1.05,
                fontWeight: 800,
                fontFamily: "var(--font-heading)",
              }}
            >
              Edit your details
            </h1>
            <p
              style={{
                marginTop: "10px",
                color: "var(--text-muted)",
                fontSize: "14px",
                lineHeight: 1.6,
              }}
            >
              Keep your profile fresh so people know who they&apos;re meeting.
            </p>
          </div>

          <form
            onSubmit={handleSaveProfile}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "18px",
            }}
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={profileLoading}
              style={{
                border: "1px solid var(--border)",
                borderRadius: "28px",
                background: "var(--surface)",
                padding: "20px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "12px",
                cursor: profileLoading ? "not-allowed" : "pointer",
                boxShadow: "0 12px 30px rgba(134, 92, 75, 0.08)",
                opacity: profileLoading ? 0.75 : 1,
              }}
            >
              {avatarPreviewUrl ? (
                <img
                  src={avatarPreviewUrl}
                  alt={getProfileDisplayName({
                    first_name: firstName,
                    last_name: lastName,
                  }) ?? "Avatar preview"}
                  style={{
                    width: "96px",
                    height: "96px",
                    borderRadius: "50%",
                    objectFit: "cover",
                    border: "4px solid var(--surface-2)",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: "96px",
                    height: "96px",
                    borderRadius: "50%",
                    background: "var(--accent-soft)",
                    color: "var(--accent-ink)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "28px",
                    fontWeight: 700,
                  }}
                >
                  {initials}
                </div>
              )}
              <div style={{ textAlign: "center" }}>
                <p style={{ color: "var(--text-primary)", fontSize: "15px", fontWeight: 700 }}>
                  {avatarPreviewUrl ? "Change profile photo" : "Upload profile photo"}
                </p>
                <p style={{ marginTop: "4px", color: "var(--text-muted)", fontSize: "13px" }}>
                  Tap to choose an image
                </p>
                {uploadingAvatar ? (
                  <p style={{ marginTop: "8px", color: CTA_PINK, fontSize: "12px", fontWeight: 600 }}>
                    {avatarStatus}
                  </p>
                ) : avatarStatus ? (
                  <p style={{ marginTop: "8px", color: "var(--sage)", fontSize: "12px", fontWeight: 600 }}>
                    {avatarStatus}
                  </p>
                ) : null}
                {avatarError ? (
                  <p style={{ marginTop: "8px", color: "var(--danger)", fontSize: "12px" }}>{avatarError}</p>
                ) : null}
                {!avatarUrl && !uploadingAvatar && !avatarError ? (
                  <p style={{ marginTop: "8px", color: "var(--danger)", fontSize: "12px" }}>
                    Profile photo is required
                  </p>
                ) : null}
              </div>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarChange}
              style={{ display: "none" }}
            />

            <FieldShell
              label="First name"
              hint={!isFirstNameValid && firstName.length > 0 ? "First name must be at least 2 characters." : null}
            >
              <input
                type="text"
                value={firstName}
                onChange={(event) => {
                  setFirstName(event.target.value);
                  setFormError(null);
                }}
                placeholder="First name"
                style={inputStyle}
              />
            </FieldShell>

            <FieldShell
              label="Last name"
              hint={!isLastNameValid && lastName.length > 0 ? "Last name must be at least 2 characters." : null}
            >
              <input
                type="text"
                value={lastName}
                onChange={(event) => {
                  setLastName(event.target.value);
                  setFormError(null);
                }}
                placeholder="Last name"
                style={inputStyle}
              />
            </FieldShell>

            <FieldShell
              label="Phone"
              hint={!isPhoneValid && phone.length > 0 ? "Phone number must be at least 7 characters." : null}
            >
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  setFormError(null);
                }}
                placeholder="Phone number"
                style={inputStyle}
              />
            </FieldShell>

            <FieldShell label="Age" hint={!isAgeValid && age.length > 0 ? "You must be 18 or older" : null}>
              <input
                type="number"
                inputMode="numeric"
                min={18}
                value={age}
                onChange={(event) => {
                  setAge(event.target.value);
                  setFormError(null);
                }}
                placeholder="18+"
                style={inputStyle}
              />
            </FieldShell>

            <FieldShell label="Gender">
              <select
                value={gender}
                onChange={(event) => {
                  setGender(event.target.value);
                  setFormError(null);
                }}
                style={inputStyle}
              >
                <option value="">Select gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </FieldShell>

            <FieldShell
              label="Bio"
              hint={!isBioValid && bio.length > 0 ? "Bio must be 10-150 characters." : null}
              rightNote={
                <span
                  style={{
                    color: bioLength > BIO_MAX_LENGTH - 15 ? "var(--warning)" : "var(--text-faint)",
                    fontSize: "12px",
                  }}
                >
                  {bioLength}/{BIO_MAX_LENGTH}
                </span>
              }
            >
              <textarea
                rows={5}
                value={bio}
                onChange={(event) => {
                  setBio(event.target.value.slice(0, BIO_MAX_LENGTH));
                  setFormError(null);
                }}
                placeholder="Tell people a little about yourself"
                style={{
                  ...inputStyle,
                  minHeight: "132px",
                  resize: "none",
                  borderRadius: "24px",
                }}
              />
            </FieldShell>

            {formError ? (
              <StatusBox tone="error">{formError}</StatusBox>
            ) : null}

            {successMessage ? (
              <StatusBox tone="success">{successMessage}</StatusBox>
            ) : null}

            <button
              type="submit"
              disabled={!isFormValid || submitting || uploadingAvatar || profileLoading}
              style={{
                width: "100%",
                minHeight: "56px",
                borderRadius: "999px",
                border: "none",
                background:
                  !isFormValid || submitting || uploadingAvatar || profileLoading ? "var(--accent-disabled)" : CTA_PINK,
                color: "var(--on-accent)",
                fontSize: "16px",
                fontWeight: 700,
                fontFamily: "var(--font-heading)",
                cursor:
                  !isFormValid || submitting || uploadingAvatar || profileLoading
                    ? "not-allowed"
                    : "pointer",
                boxShadow:
                  !isFormValid || submitting || uploadingAvatar || profileLoading
                    ? "none"
                    : "0 14px 24px rgba(231, 127, 162, 0.28)",
              }}
            >
              {profileLoading
                ? "Loading profile..."
                : submitting
                  ? "Saving changes..."
                  : uploadingAvatar
                    ? "Uploading photo..."
                    : "Save profile"}
            </button>
          </form>

          <div
            style={{
              marginTop: "26px",
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "28px",
              padding: "20px",
              boxShadow: "0 12px 30px rgba(134, 92, 75, 0.08)",
            }}
          >
            <p
              style={{
                color: "var(--text-muted)",
                fontSize: "12px",
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                marginBottom: "16px",
              }}
            >
              Appearance
            </p>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", gap: "10px" }}>
                <ThemeOption
                  emoji="🌙"
                  label="Dark"
                  active={mounted && isDark}
                  onClick={() => setTheme("dark")}
                />
                <ThemeOption
                  emoji="☀️"
                  label="Light"
                  active={mounted && !isDark}
                  onClick={() => setTheme("light")}
                />
              </div>

              {mounted ? (
                <button
                  type="button"
                  onClick={() => setTheme(isDark ? "light" : "dark")}
                  aria-label="Toggle theme"
                  style={{
                    position: "relative",
                    width: "52px",
                    height: "28px",
                    borderRadius: "999px",
                    background: isDark ? CTA_PINK : "var(--border-strong)",
                    border: "none",
                    cursor: "pointer",
                    transition: "background 0.25s ease",
                    flexShrink: 0,
                  }}
                >
                  <span
                    style={{
                      position: "absolute",
                      top: "3px",
                      left: isDark ? "26px" : "3px",
                      width: "22px",
                      height: "22px",
                      borderRadius: "50%",
                      background: "var(--on-accent)",
                      boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
                      transition: "left 0.25s ease",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "11px",
                    }}
                  >
                    {isDark ? "🌙" : "☀️"}
                  </span>
                </button>
              ) : null}
            </div>
          </div>

          <div
            style={{
              marginTop: "18px",
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "28px",
              padding: "20px",
              boxShadow: "0 12px 30px rgba(134, 92, 75, 0.08)",
            }}
          >
            <p
              style={{
                color: "var(--text-muted)",
                fontSize: "12px",
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                marginBottom: "14px",
              }}
            >
              Account
            </p>
            <div
              style={{
                padding: "12px 0 16px",
                borderBottom: "1px solid var(--border)",
                marginBottom: "16px",
              }}
            >
              <p style={{ fontSize: "11px", color: "var(--text-muted)", letterSpacing: "0.06em", textTransform: "uppercase" }}>
                Email
              </p>
              <p style={{ marginTop: "4px", fontSize: "14px", color: "var(--text-primary)", fontWeight: 500 }}>
                {user?.email ?? "—"}
              </p>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              style={{
                width: "100%",
                minHeight: "52px",
                padding: "13px 16px",
                background: "transparent",
                color: signingOut ? "var(--text-faint)" : "var(--danger)",
                border: "1px solid",
                borderColor: signingOut ? "var(--border)" : "var(--danger)",
                borderRadius: "999px",
                fontSize: "14px",
                fontWeight: 600,
                fontFamily: "var(--font-body)",
                cursor: signingOut ? "not-allowed" : "pointer",
              }}
            >
              {signingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </div>

      </div>
    </ProtectedPage>
  );
}

function FieldShell({
  label,
  children,
  hint,
  rightNote,
}: {
  label: string;
  children: ReactNode;
  hint?: string | null;
  rightNote?: ReactNode;
}) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
        <span
          style={{
            color: "var(--text-muted)",
            fontSize: "12px",
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          }}
        >
          {label}
        </span>
        {rightNote}
      </div>
      {children}
      {hint ? <span style={{ color: "var(--danger)", fontSize: "12px" }}>{hint}</span> : null}
    </label>
  );
}

function StatusBox({
  children,
  tone,
}: {
  children: ReactNode;
  tone: "success" | "error";
}) {
  const isSuccess = tone === "success";

  return (
    <div
      style={{
        borderRadius: "20px",
        background: isSuccess ? "var(--sage-soft)" : "var(--accent-soft)",
        border: `1px solid ${isSuccess ? "var(--sage-line)" : "var(--accent-line)"}`,
        color: isSuccess ? "var(--sage)" : "var(--accent-ink)",
        padding: "14px 16px",
        fontSize: "13px",
        lineHeight: 1.5,
      }}
    >
      {children}
    </div>
  );
}

function ThemeOption({
  emoji,
  label,
  active,
  onClick,
}: {
  emoji: string;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "6px",
        padding: "10px 16px",
        borderRadius: "999px",
        border: "1.5px solid",
        borderColor: active ? CTA_PINK : "var(--border)",
        background: active ? "var(--accent-soft)" : "transparent",
        color: active ? "var(--accent-ink)" : "var(--text-muted)",
        fontSize: "13px",
        fontWeight: 600,
        cursor: "pointer",
        fontFamily: "var(--font-body)",
      }}
    >
      <span>{emoji}</span>
      <span>{label}</span>
    </button>
  );
}

const inputStyle: CSSProperties = {
  width: "100%",
  minHeight: "56px",
  padding: "16px 18px",
  borderRadius: "999px",
  border: "1px solid var(--border)",
  background: "var(--surface)",
  color: "var(--text-primary)",
  fontSize: "15px",
  fontFamily: "var(--font-body)",
  outline: "none",
  boxShadow: "0 8px 18px rgba(134, 92, 75, 0.05)",
};
