import { createServerSupabaseClient } from "@/app/lib/supabase";

const REQUEST_EXPIRY_DAYS = 6;

type JoinRequestRow = {
  id: string;
  status: string;
  created_at: string;
  activity_id: string;
  profiles:
    | {
        name: string | null;
        avatar_url: string | null;
        bio: string | null;
      }
    | {
        name: string | null;
        avatar_url: string | null;
        bio: string | null;
      }[]
    | null;
  activities:
    | {
        id: string;
        title: string;
        host_id: string;
        expires_at: string;
        is_active: boolean;
        max_participants: number;
      }
    | {
        id: string;
        title: string;
        host_id: string;
        expires_at: string;
        is_active: boolean;
        max_participants: number;
      }[]
    | null;
};

type ApprovedCountRow = {
  activity_id: string;
};

export type PendingJoinRequest = {
  id: string;
  status: string;
  created_at: string;
  requester: {
    name: string | null;
    avatar_url: string | null;
    bio: string | null;
  };
  activity: {
    id: string;
    title: string;
    expires_at: string;
    is_active: boolean;
    is_finished: boolean;
    max_participants: number;
    approved_requests_count: number;
    is_full: boolean;
  };
};

function getSingleRelation<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return value;
}

export async function getPendingJoinRequests(
  userId: string
): Promise<PendingJoinRequest[]> {
  if (!userId) {
    throw new Error("A userId is required to fetch pending join requests.");
  }

  const supabase = await createServerSupabaseClient();
  const expiryCutoffIso = new Date(
    Date.now() - REQUEST_EXPIRY_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();

  const { data, error } = await supabase
    .from("join_requests")
    .select(
      "id, status, created_at, activity_id, profiles!join_requests_requester_id_profiles_fkey(name, avatar_url, bio), activities!join_requests_activity_id_activities_fkey!inner(id, title, host_id, expires_at, is_active, max_participants)"
    )
    .eq("activities.host_id", userId)
    .eq("status", "pending")
    .gte("created_at", expiryCutoffIso)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch pending join requests: ${error.message}`);
  }

  const pendingRequests = (data ?? []) as JoinRequestRow[];
  const activityIds = Array.from(
    new Set(pendingRequests.map((request) => request.activity_id).filter(Boolean))
  );

  let approvedCountByActivity: Record<string, number> = {};

  if (activityIds.length > 0) {
    const { data: approvedRows, error: approvedError } = await supabase
      .from("join_requests")
      .select("activity_id")
      .eq("status", "approved")
      .in("activity_id", activityIds);

    if (approvedError) {
      throw new Error(
        `Failed to fetch approved request counts: ${approvedError.message}`
      );
    }

    approvedCountByActivity = ((approvedRows ?? []) as ApprovedCountRow[]).reduce<
      Record<string, number>
    >((acc, row) => {
      acc[row.activity_id] = (acc[row.activity_id] ?? 0) + 1;
      return acc;
    }, {});
  }

  const result: PendingJoinRequest[] = [];

  for (const request of pendingRequests) {
    const requester = getSingleRelation(request.profiles);
    const activity = getSingleRelation(request.activities);

    // One orphaned row (e.g. a requester without a profile) must not hide every other request.
    if (!requester || !activity) {
      console.warn("Skipping join request with missing profile or activity:", request.id);
      continue;
    }

    const activityExpiresAtMs = new Date(activity.expires_at).getTime();
    const isFinished =
      !activity.is_active ||
      (!Number.isNaN(activityExpiresAtMs) && activityExpiresAtMs <= Date.now());
    const approvedCount = approvedCountByActivity[activity.id] ?? 0;

    result.push({
      id: request.id,
      status: request.status,
      created_at: request.created_at,
      requester: {
        name: requester.name,
        avatar_url: requester.avatar_url,
        bio: requester.bio,
      },
      activity: {
        id: activity.id,
        title: activity.title,
        expires_at: activity.expires_at,
        is_active: activity.is_active,
        is_finished: isFinished,
        max_participants: activity.max_participants,
        approved_requests_count: approvedCount,
        is_full: approvedCount >= activity.max_participants,
      },
    });
  }

  return result;
}
