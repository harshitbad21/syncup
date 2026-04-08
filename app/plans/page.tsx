import { redirect } from "next/navigation";

import PlansPageClient, {
  type PlansActivity,
} from "@/app/plans/components/PlansPageClient";
import { getPendingJoinRequests } from "@/app/lib/queries/join-requests";
import { createServerSupabaseClient } from "@/app/lib/supabase";

async function getHostedActivities(userId: string): Promise<PlansActivity[]> {
  const supabase = await createServerSupabaseClient();
  const cutoffIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await supabase
    .from("activities")
    .select(
      "id,mode,activity_type,title,description,location_name,scheduled_at,expires_at,max_participants,is_active"
    )
    .eq("host_id", userId)
    .eq("is_active", true)
    .gt("scheduled_at", cutoffIso)
    .order("scheduled_at", { ascending: false })
    .limit(50);

  if (error) {
    console.error("Failed to fetch hosted activities:", error.message);
    return [];
  }

  return (data ?? []) as PlansActivity[];
}

export default async function PlansPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    console.error("Failed to fetch current user:", authError.message);
    redirect("/login");
  }

  if (!user) {
    redirect("/login");
  }

  const [activities, requests] = await Promise.all([
    getHostedActivities(user.id),
    getPendingJoinRequests(user.id).catch((error) => {
      console.error("Failed to fetch pending join requests:", error);
      return [];
    }),
  ]);

  return (
    <PlansPageClient
      activities={activities}
      requests={requests}
      userId={user.id}
    />
  );
}
