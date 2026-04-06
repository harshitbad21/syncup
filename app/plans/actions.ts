"use server";

import { revalidatePath } from "next/cache";

import { createServerSupabaseClient } from "@/app/lib/supabase";

export type RequestActionResult = {
  success: boolean;
  error?: string;
};

type JoinRequestStatusRow = {
  status: string;
};

async function updateJoinRequestStatus(
  requestId: string,
  status: "approved" | "declined"
): Promise<RequestActionResult> {
  if (!requestId) {
    return { success: false, error: "Request ID is required" };
  }

  try {
    const supabase = await createServerSupabaseClient();

    const { data: existingRequest, error: fetchError } = await supabase
      .from("join_requests")
      .select("status")
      .eq("id", requestId)
      .maybeSingle<JoinRequestStatusRow>();

    if (fetchError) {
      return {
        success: false,
        error: `Failed to check request status: ${fetchError.message}`,
      };
    }

    if (!existingRequest) {
      return { success: false, error: "Join request not found" };
    }

    if (existingRequest.status !== "pending") {
      return { success: false, error: "Request already processed" };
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

    revalidatePath("/plans");

    return { success: true };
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
