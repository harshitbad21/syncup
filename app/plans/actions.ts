"use server";

import { revalidatePath } from "next/cache";

import { createServerSupabaseClient } from "@/app/lib/supabase";

export type RequestActionResult = {
  success: boolean;
  error?: string;
  warning?: string;
  message?: string;
};

const REQUEST_EXPIRY_DAYS = 6;

type JoinRequestForActionRow = {
  id: string;
  status: string;
  created_at: string;
  activity_id: string;
  requester_id: string;
  activities:
    | {
        host_id: string;
        title: string;
        max_participants: number;
      }
    | {
        host_id: string;
        title: string;
        max_participants: number;
      }[]
    | null;
};

type ApprovedCountRow = {
  activity_id: string;
};

function getSingleRelation<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return value;
}

async function updateJoinRequestStatus(
  requestId: string,
  status: "approved" | "declined"
): Promise<RequestActionResult> {
  if (!requestId) {
    return { success: false, error: "Request ID is required" };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "You must be signed in to manage requests" };
    }

    const { data: existingRequest, error: fetchError } = await supabase
      .from("join_requests")
      .select(
        "id, status, created_at, activity_id, requester_id, activities!join_requests_activity_id_activities_fkey(host_id, title, max_participants)"
      )
      .eq("id", requestId)
      .maybeSingle<JoinRequestForActionRow>();

    if (fetchError) {
      return {
        success: false,
        error: `Failed to check request status: ${fetchError.message}`,
      };
    }

    if (!existingRequest) {
      return { success: false, error: "Join request not found" };
    }

    const activity = getSingleRelation(existingRequest.activities);

    if (!activity) {
      return { success: false, error: "Request activity not found" };
    }

    if (activity.host_id !== user.id) {
      return { success: false, error: "You are not allowed to manage this request" };
    }

    if (existingRequest.status !== "pending") {
      return { success: false, error: "Request already processed" };
    }

    const requestCreatedAt = new Date(existingRequest.created_at).getTime();
    const expiryCutoffMs = Date.now() - REQUEST_EXPIRY_DAYS * 24 * 60 * 60 * 1000;

    if (!Number.isNaN(requestCreatedAt) && requestCreatedAt < expiryCutoffMs) {
      const { error: expireError } = await supabase
        .from("join_requests")
        .update({ status: "declined" })
        .eq("id", requestId)
        .eq("status", "pending");

      if (expireError) {
        return {
          success: false,
          error: `Request expired and could not be auto-declined: ${expireError.message}`,
        };
      }

      revalidatePath("/plans");

      return {
        success: false,
        error: "Request expired (older than 6 days) and was auto-declined",
      };
    }

    let warning: string | undefined;

    if (status === "approved") {
      const { data: approvedRows, error: approvedError } = await supabase
        .from("join_requests")
        .select("activity_id")
        .eq("activity_id", existingRequest.activity_id)
        .eq("status", "approved");

      if (approvedError) {
        return {
          success: false,
          error: `Failed to validate activity capacity: ${approvedError.message}`,
        };
      }

      const approvedCount = ((approvedRows ?? []) as ApprovedCountRow[]).length;
      if (approvedCount >= activity.max_participants) {
        warning = "Activity is already at capacity. Request was accepted anyway.";
      }
    }

    const { data: updatedRequest, error: updateError } = await supabase
      .from("join_requests")
      .update({ status })
      .eq("id", requestId)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();

    if (updateError) {
      return {
        success: false,
        error: `Failed to update request: ${updateError.message}`,
      };
    }

    if (!updatedRequest) {
      return { success: false, error: "Request already processed" };
    }

    if (status === "approved") {
      const { error: chatError } = await ensureActivityChatMembership({
        supabase,
        activityId: existingRequest.activity_id,
        hostId: activity.host_id,
        participantId: existingRequest.requester_id,
      });

      if (chatError) {
        await supabase
          .from("join_requests")
          .update({ status: "pending" })
          .eq("id", requestId)
          .eq("status", "approved");

        return {
          success: false,
          error: `Could not create the activity group chat: ${chatError}`,
        };
      }
    }

    revalidatePath("/plans");
    revalidatePath("/");
    revalidatePath("/groups");
    revalidatePath(`/groups/${existingRequest.activity_id}`);

    return {
      success: true,
      warning,
      message: status === "approved" ? "Request accepted" : "Request declined",
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unexpected error",
    };
  }
}

export async function approveRequest(
  requestId: string
): Promise<RequestActionResult> {
  return updateJoinRequestStatus(requestId, "approved");
}

export async function declineRequest(
  requestId: string
): Promise<RequestActionResult> {
  return updateJoinRequestStatus(requestId, "declined");
}

async function ensureActivityChatMembership({
  supabase,
  activityId,
  hostId,
  participantId,
}: {
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
  activityId: string;
  hostId: string;
  participantId: string;
}): Promise<{ error: string | null }> {
  const { error: chatUpsertError } = await supabase
    .from("activity_chats")
    .upsert(
      {
        activity_id: activityId,
      },
      {
        onConflict: "activity_id",
        ignoreDuplicates: true,
      }
    );

  if (chatUpsertError) {
    return { error: chatUpsertError.message };
  }

  const participants = [
    { activity_id: activityId, user_id: hostId },
    { activity_id: activityId, user_id: participantId },
  ];

  const { error: participantInsertError } = await supabase
    .from("chat_participants")
    .upsert(participants, {
      onConflict: "activity_id,user_id",
      ignoreDuplicates: true,
    });

  if (participantInsertError) {
    return { error: participantInsertError.message };
  }

  return { error: null };
}
