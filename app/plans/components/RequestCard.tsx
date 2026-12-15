"use client";

import Image from "next/image";
import { useState } from "react";

import type { PendingJoinRequest } from "@/app/lib/queries/join-requests";

type RequestCardProps = {
  request: PendingJoinRequest;
  onApprove: () => Promise<void> | void;
  onDecline: () => Promise<void> | void;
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
  const isFinished = request.activity.is_finished;

  async function handleApprove() {
    if (loadingAction || isFinished) return;

    setLoadingAction("approve");

    try {
      await onApprove();
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleDecline() {
    if (loadingAction || isFinished) return;

    setLoadingAction("decline");

    try {
      await onDecline();
    } finally {
      setLoadingAction(null);
    }
  }

  return (
    <article
      className={`rounded-3xl border p-5 shadow-card transition-shadow ${
        isFinished
          ? "border-line bg-surface2 opacity-75"
          : "border-line bg-surface hover:shadow-pop"
      }`}
    >
      <div className="flex items-start gap-4">
        <div className="flex-shrink-0">
          {request.requester.avatar_url ? (
            <Image
              src={request.requester.avatar_url}
              alt={`${request.requester.name ?? "Requester"} avatar`}
              width={56}
              height={56}
              className={`h-14 w-14 rounded-full object-cover ${isFinished ? "grayscale" : ""}`}
            />
          ) : (
            <div
              className={`flex h-14 w-14 items-center justify-center rounded-full text-base font-semibold text-onaccent ${
                isFinished ? "bg-faint" : "bg-accent"
              }`}
            >
              {initials}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className={isFinished ? "font-semibold text-muted" : "font-semibold text-primary"}>
            {request.requester.name ?? "Unknown user"}
          </p>
          <p className={"mt-1 text-sm text-muted"}>
            wants to join: {request.activity.title}
          </p>

          {isFinished ? (
            <p className="mt-1 text-xs font-medium text-muted">
              This activity has finished and this request is now read-only.
            </p>
          ) : null}

          {!isFinished && request.activity.is_full ? (
            <p className="mt-1 text-xs font-medium text-warn">
              Activity currently full ({request.activity.approved_requests_count}/
              {request.activity.max_participants}). Accepting will overbook.
            </p>
          ) : null}

          {bio ? (
            <p className={"mt-1 text-sm text-muted"}>
              {bio}
            </p>
          ) : null}

          <p className={"mt-2 text-xs text-faint"}>
            Requested {formatTimeAgo(request.created_at)}
          </p>

          {!isFinished ? (
            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={handleApprove}
                disabled={loadingAction !== null}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-ink px-4 py-2.5 font-semibold text-onink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loadingAction === "approve" ? (
                  <>
                    <LoadingSpinner />
                    <span>Creating group...</span>
                  </>
                ) : (
                  "Accept"
                )}
              </button>

              <button
                type="button"
                onClick={handleDecline}
                disabled={loadingAction !== null}
                className="flex flex-1 items-center justify-center gap-2 rounded-full border border-line bg-surface2 px-4 py-2.5 font-semibold text-primary transition-colors hover:bg-line disabled:cursor-not-allowed disabled:opacity-50"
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
          ) : null}
        </div>
      </div>
    </article>
  );
}
