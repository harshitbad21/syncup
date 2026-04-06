"use client";

import { useState } from "react";

import { approveRequest, declineRequest } from "@/app/plans/actions";

import RequestCard from "./RequestCard";

type RequestListItem = {
  id: string;
  requester: {
    name: string | null;
    avatar_url: string | null;
    bio: string | null;
  };
  activity: {
    title: string;
  };
  created_at: string;
};

type RequestsListProps = {
  requests: RequestListItem[];
};

export default function RequestsList({ requests }: RequestsListProps) {
  const [localRequests, setLocalRequests] = useState<RequestListItem[]>(requests);

  async function handleRequestAction(
    requestId: string,
    action: "approve" | "decline"
  ): Promise<void> {
    const requestIndex = localRequests.findIndex((request) => request.id === requestId);

    if (requestIndex === -1) {
      return;
    }

    const requestToRestore = localRequests[requestIndex];

    setLocalRequests((currentRequests) =>
      currentRequests.filter((request) => request.id !== requestId)
    );

    const result =
      action === "approve"
        ? await approveRequest(requestId)
        : await declineRequest(requestId);

    if (!result.success) {
      console.error(result.error ?? `Failed to ${action} request`);

      setLocalRequests((currentRequests) => {
        const alreadyRestored = currentRequests.some((request) => request.id === requestId);

        if (alreadyRestored) {
          return currentRequests;
        }

        const updatedRequests = [...currentRequests];
        updatedRequests.splice(requestIndex, 0, requestToRestore);
        return updatedRequests;
      });

      return;
    }

    console.log(`Request ${action}d successfully`);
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
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {localRequests.map((request) => (
        <RequestCard
          key={request.id}
          request={request}
          onApprove={(requestId) => handleRequestAction(requestId, "approve")}
          onDecline={(requestId) => handleRequestAction(requestId, "decline")}
        />
      ))}
    </div>
  );
}
