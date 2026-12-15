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

import ProtectedPage from "@/app/components/ProtectedPage";
import { useAuth } from "@/app/lib/auth-context";
import { getProfileDisplayName } from "@/app/lib/profile";
import { createClient } from "@/app/lib/supabase";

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

export default function OnboardingProfilePage() {
  const router = useRouter();
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { user, profile, profileLoading, refreshProfile } = useAuth();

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
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) {
      return;
    }

    setFirstName(profile.first_name ?? "");
    setLastName(profile.last_name ?? "");
    setPhone(profile.phone ?? "");
    setAge(profile.age ? String(profile.age) : "");
    setGender(profile.gender ?? "");
    setBio(profile.bio ?? "");
    setAvatarUrl(profile.avatar_url ?? "");
    setAvatarPreviewUrl(profile.avatar_url ?? null);
  }, [profile]);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
    };
  }, [avatarPreviewUrl]);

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

    const nextPreviewUrl = URL.createObjectURL(file);
    setAvatarPreviewUrl(nextPreviewUrl);
    setAvatarError(null);
    setAvatarStatus("Uploading photo...");
    setUploadingAvatar(true);
    setSubmitError(null);

    try {
      const objectPath = `${user.id}/avatar.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(objectPath, file, {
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

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (!user) {
      router.replace("/login");
      return;
    }

    if (!isFormValid) {
      setSubmitError(
        !isPhoneValid
          ? "Please enter a valid phone number before continuing."
          : "Please complete all required fields before continuing."
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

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
      setSubmitError(getSaveProfileErrorMessage(error));
      return;
    }

    await refreshProfile();
    router.replace("/");
  }

  return (
    <ProtectedPage allowIncompleteProfile>
      <div
        className="app-shell"
        style={{
          minHeight: "100vh",
          background: PAGE_BG,
          overflowY: "auto",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "480px",
            margin: "0 auto",
            padding: "28px 20px 40px",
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
              Welcome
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
              Finish your profile
            </h1>
            <p
              style={{
                marginTop: "10px",
                color: "var(--text-muted)",
                fontSize: "14px",
                lineHeight: 1.6,
              }}
            >
              Add the basics so people know who they&apos;re meeting before you start posting
              and joining plans.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "18px",
            }}
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{
                border: "1px solid var(--border)",
                borderRadius: "28px",
                background: "var(--surface)",
                padding: "20px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "12px",
                cursor: "pointer",
                boxShadow: "0 12px 30px rgba(134, 92, 75, 0.08)",
              }}
            >
              {avatarPreviewUrl ? (
                <img
                  src={avatarPreviewUrl}
                  alt={getProfileDisplayName(profile) ?? "Avatar preview"}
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
                onChange={(event) => setFirstName(event.target.value)}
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
                onChange={(event) => setLastName(event.target.value)}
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
                  setSubmitError(null);
                }}
                placeholder="Phone number"
                style={inputStyle}
              />
            </FieldShell>

            <FieldShell
              label="Age"
              hint={!isAgeValid && age.length > 0 ? "You must be 18 or older" : null}
            >
              <input
                type="number"
                inputMode="numeric"
                min={18}
                value={age}
                onChange={(event) => {
                  setAge(event.target.value);
                  setSubmitError(null);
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
                  setSubmitError(null);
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
                  setSubmitError(null);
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

            {submitError ? (
              <div
                style={{
                  borderRadius: "20px",
                  background: "var(--accent-soft)",
                  border: "1px solid var(--accent-line)",
                  color: "var(--accent-ink)",
                  padding: "14px 16px",
                  fontSize: "13px",
                  lineHeight: 1.5,
                }}
              >
                {submitError}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={!isFormValid || submitting || uploadingAvatar || profileLoading}
              style={{
                width: "100%",
                minHeight: "56px",
                borderRadius: "999px",
                border: "none",
                background: !isFormValid || submitting || uploadingAvatar ? "var(--accent-disabled)" : CTA_PINK,
                color: "var(--on-accent)",
                fontSize: "16px",
                fontWeight: 700,
                fontFamily: "var(--font-heading)",
                cursor: !isFormValid || submitting || uploadingAvatar ? "not-allowed" : "pointer",
                boxShadow: !isFormValid || submitting || uploadingAvatar
                  ? "none"
                  : "0 14px 24px rgba(231, 127, 162, 0.28)",
              }}
            >
              {submitting ? "Saving profile..." : uploadingAvatar ? "Uploading photo..." : "Continue"}
            </button>
          </form>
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
