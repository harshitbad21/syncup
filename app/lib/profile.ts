import type { SupabaseClient } from "@supabase/supabase-js";

export type ProfileRecord = {
  id: string;
  name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  phone?: string | null;
  age?: number | null;
  gender?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
};

type DisplayNameProfile = Pick<ProfileRecord, "name" | "first_name" | "last_name">;

export function getProfileDisplayName(profile: DisplayNameProfile | null | undefined): string | null {
  if (!profile) {
    return null;
  }

  const fullName = [profile.first_name, profile.last_name].filter(Boolean).join(" ").trim();

  if (fullName) {
    return fullName;
  }

  return profile.name?.trim() || null;
}

export function isProfileComplete(profile: ProfileRecord | null | undefined): boolean {
  if (!profile) {
    return false;
  }

  const firstName = profile.first_name?.trim() ?? "";
  const lastName = profile.last_name?.trim() ?? "";
  const phone = profile.phone?.trim() ?? "";
  const bio = profile.bio?.trim() ?? "";
  const age = typeof profile.age === "number" ? profile.age : Number(profile.age);

  return (
    firstName.length >= 2 &&
    lastName.length >= 2 &&
    phone.length >= 7 &&
    Number.isFinite(age) &&
    age >= 18 &&
    !!profile.gender?.trim() &&
    bio.length >= 10 &&
    bio.length <= 150 &&
    !!profile.avatar_url?.trim()
  );
}

export async function fetchProfileByUserId(
  supabase: SupabaseClient,
  userId: string
): Promise<ProfileRecord | null> {
  if (!userId) {
    return null;
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id, name, first_name, last_name, phone, age, gender, bio, avatar_url")
    .eq("id", userId)
    .maybeSingle<ProfileRecord>();

  if (error) {
    throw error;
  }

  return data ?? null;
}
