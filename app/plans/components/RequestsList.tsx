"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type { PendingJoinRequest } from "@/app/lib/queries/join-requests";
import { approveRequest, declineRequest } from "@/app/plans/actions";

import RequestCard from "./RequestCard";

type RequestsListProps = {
  requests: PendingJoinRequest[];
};

export default function RequestsList({ requests }: RequestsListProps) {
  const router = useRouter();
  const [localRequests, setLocalRequests] = useState<PendingJoinRequest[]>(requests);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  async function handleRequestAction(
    request: PendingJoinRequest,
    action: "approve" | "decline"
  ): Promise<void> {
    if (request.activity.is_finished) {
      return;
    }

    if (
      action === "approve" &&
      request.activity.is_full &&
      typeof window !== "undefined"
    ) {
      const overbookBy = request.activity.approved_requests_count + 1 - request.activity.max_participants;
      const proceed = window.confirm(
        `This activity appears full (${request.activity.approved_requests_count}/${request.activity.max_participants}). Accept anyway?${
          overbookBy > 0 ? ` This will overbook by ${overbookBy}.` : ""
        }`
      );

      if (!proceed) {
        return;
      }
    }

    setStatusMessage(null);

    const requestIndex = localRequests.findIndex((item) => item.id === request.id);

    if (requestIndex === -1) {
      return;
    }

    const requestToRestore = localRequests[requestIndex];

    setLocalRequests((currentRequests) =>
      currentRequests.filter((item) => item.id !== request.id)
    );

    const result =
      action === "approve"
        ? await approveRequest(request.id)
        : await declineRequest(request.id);

    if (!result.success) {
      console.error(result.error ?? `Failed to ${action} request`);
      setStatusMessage(result.error ?? `Failed to ${action} request`);

      setLocalRequests((currentRequests) => {
        const alreadyRestored = currentRequests.some((item) => item.id === request.id);

        if (alreadyRestored) {
          return currentRequests;
        }

        const updatedRequests = [...currentRequests];
        updatedRequests.splice(requestIndex, 0, requestToRestore);
        return updatedRequests;
      });

      return;
    }

    if (result.warning) {
      setStatusMessage(result.warning);
    } else {
      setStatusMessage(result.message ?? `Request ${action}d successfully`);
    }

    router.refresh();
  }

  if (localRequests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <span aria-hidden="true" className="text-4xl">
          📭
        </span>
        <p className="mt-4 font-medium text-gray-500">No pending requests</p>
        <p className="mt-2 max-w-sm text-sm text-gray-400">
          You&apos;ll see join requests here when someone wants to join your activities
        </p>
        {statusMessage ? (
          <p className="mt-3 max-w-sm text-sm text-amber-600">{statusMessage}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {statusMessage ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
          {statusMessage}
        </div>
      ) : null}
      {localRequests.map((request) => (
        <RequestCard
          key={request.id}
          request={request}
          onApprove={() => handleRequestAction(request, "approve")}
          onDecline={() => handleRequestAction(request, "decline")}
        />
      ))}
    </div>
  );
}
