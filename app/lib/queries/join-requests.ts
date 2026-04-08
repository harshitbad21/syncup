import { createServerSupabaseClient } from "@/app/lib/supabase";

type JoinRequestRow = {
  id: string;
  status: string;
  created_at: string;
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
        title: string;
        host_id: string;
      }
    | {
        title: string;
        host_id: string;
      }[]
    | null;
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
    title: string;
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

  const { data, error } = await supabase
    .from("join_requests")
    .select(
      "id, status, created_at, profiles!join_requests_requester_id_profiles_fkey(name, avatar_url, bio), activities!join_requests_activity_id_activities_fkey!inner(title, host_id)"
    )
    .eq("activities.host_id", userId)
    .eq("status", "pending");

  if (error) {
    throw new Error(`Failed to fetch pending join requests: ${error.message}`);
  }

  return ((data ?? []) as JoinRequestRow[]).map((request) => {
    const requester = getSingleRelation(request.profiles);
    const activity = getSingleRelation(request.activities);

    if (!requester || !activity) {
      throw new Error("Pending join request is missing related profile or activity data.");
    }

    return {
      id: request.id,
      status: request.status,
      created_at: request.created_at,
      requester: {
        name: requester.name,
        avatar_url: requester.avatar_url,
        bio: requester.bio,
      },
      activity: {
        title: activity.title,
      },
    };
  });
}
