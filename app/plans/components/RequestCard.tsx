"use client";

import Image from "next/image";
import { useState } from "react";

type RequestCardRequest = {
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

type RequestCardProps = {
  request: RequestCardRequest;
  onApprove: (requestId: string) => Promise<void> | void;
  onDecline: (requestId: string) => Promise<void> | void;
};

function formatTimeAgo(createdAt: string): string {
  const timestamp = new Date(createdAt).getTime();

  if (Number.isNaN(timestamp)) {
    return "Recently";
  }

  const diffMs = Date.now() - timestamp;
  const diffSeconds = Math.max(0, Math.floor(diffMs / 1000));

  if (diffSeconds < 45) return "Just now";

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 5) return `${diffWeeks}w ago`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths}mo ago`;

  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears}y ago`;
}

function getInitials(name: string | null): string {
  if (!name) return "?";

  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (parts.length === 0) return "?";

  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
}

function truncateBio(bio: string | null, maxLength = 100): string | null {
  if (!bio) return null;
  if (bio.length <= maxLength) return bio;
  return `${bio.slice(0, maxLength).trimEnd()}...`;
}

function LoadingSpinner() {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
    />
  );
}

export default function RequestCard({
  request,
  onApprove,
  onDecline,
}: RequestCardProps) {
  const [loadingAction, setLoadingAction] = useState<"approve" | "decline" | null>(null);

  const initials = getInitials(request.requester.name);
  const bio = truncateBio(request.requester.bio);

  async function handleApprove() {
    if (loadingAction) return;

    setLoadingAction("approve");

    try {
      await onApprove(request.id);
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleDecline() {
    if (loadingAction) return;

    setLoadingAction("decline");

    try {
      await onDecline(request.id);
    } finally {
      setLoadingAction(null);
    }
  }

  return (
    <article className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex-shrink-0">
          {request.requester.avatar_url ? (
            <Image
              src={request.requester.avatar_url}
              alt={`${request.requester.name ?? "Requester"} avatar`}
              width={56}
              height={56}
              className="h-14 w-14 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-500 text-base font-semibold text-white">
              {initials}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="font-semibold text-gray-900">
            {request.requester.name ?? "Unknown user"}
          </p>
          <p className="mt-1 text-sm text-gray-600">
            wants to join: {request.activity.title}
          </p>

          {bio ? <p className="mt-1 text-sm text-gray-500">{bio}</p> : null}

          <p className="mt-2 text-xs text-gray-400">
            Requested {formatTimeAgo(request.created_at)}
          </p>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleApprove}
              disabled={loadingAction !== null}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2.5 font-medium text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loadingAction === "approve" ? (
                <>
                  <LoadingSpinner />
                  <span>Processing...</span>
                </>
              ) : (
                "Accept"
              )}
            </button>

            <button
              type="button"
              onClick={handleDecline}
              disabled={loadingAction !== null}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-gray-200 px-4 py-2.5 font-medium text-gray-700 transition-colors hover:bg-gray-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loadingAction === "decline" ? (
                <>
                  <LoadingSpinner />
                  <span>Processing...</span>
                </>
              ) : (
                "Decline"
              )}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
