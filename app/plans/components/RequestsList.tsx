"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { PendingJoinRequest } from "@/app/lib/queries/join-requests";
import { approveRequest, declineRequest } from "@/app/plans/actions";

import RequestCard from "./RequestCard";

type StatusBanner = {
  text: string;
  tone: "success" | "warning" | "error";
  chatHref?: string;
};

function Banner({ banner, onDismiss }: { banner: StatusBanner; onDismiss: () => void }) {
  const palette =
    banner.tone === "success"
      ? { bg: "var(--sage-soft)", fg: "var(--sage)" }
      : banner.tone === "warning"
        ? { bg: "var(--sun-soft)", fg: "var(--warning)" }
        : { bg: "var(--danger-soft)", fg: "var(--danger)" };

  return (
    <div
      role={banner.tone === "error" ? "alert" : "status"}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "10px",
        background: palette.bg,
        color: palette.fg,
        borderRadius: "18px",
        padding: "12px 14px",
        fontSize: "13.5px",
        fontWeight: 600,
      }}
    >
      <span style={{ flex: 1 }}>{banner.text}</span>
      {banner.chatHref ? (
        <Link
          href={banner.chatHref}
          style={{
            flexShrink: 0,
            background: "var(--ink)",
            color: "var(--on-ink)",
            borderRadius: "999px",
            padding: "7px 13px",
            fontSize: "12.5px",
            fontWeight: 700,
            textDecoration: "none",
          }}
        >
          Open chat →
        </Link>
      ) : null}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        style={{ flexShrink: 0, background: "transparent", border: "none", color: "inherit", fontSize: "18px", lineHeight: 1, cursor: "pointer", padding: "0 2px" }}
      >
        ×
      </button>
    </div>
  );
}

type RequestsListProps = {
  requests: PendingJoinRequest[];
};

export default function RequestsList({ requests }: RequestsListProps) {
  const router = useRouter();
  const [localRequests, setLocalRequests] = useState<PendingJoinRequest[]>(requests);
  const [banner, setBanner] = useState<StatusBanner | null>(null);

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

    setBanner(null);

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
      setBanner({ text: result.error ?? `Failed to ${action} request`, tone: "error" });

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

    const chatHref = action === "approve" ? `/groups/${request.activity.id}` : undefined;
    const who = request.requester.name?.split(" ")[0];

    if (result.warning) {
      setBanner({ text: result.warning, tone: "warning", chatHref });
    } else if (action === "approve") {
      setBanner({
        text: `${who ?? "They"} joined “${request.activity.title}”. The group chat is ready.`,
        tone: "success",
        chatHref,
      });
    } else {
      setBanner({ text: "Request declined", tone: "success" });
    }

    router.refresh();
  }

  if (localRequests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <span aria-hidden="true" className="text-4xl">
          📭
        </span>
        <p className="mt-4 font-heading text-xl font-bold text-primary">No pending requests</p>
        <p className="mt-2 max-w-sm text-sm text-muted">
          You&apos;ll see join requests here when someone wants to join your activities
        </p>
        {banner ? (
          <div className="mt-5 w-full text-left">
            <Banner banner={banner} onDismiss={() => setBanner(null)} />
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {banner ? <Banner banner={banner} onDismiss={() => setBanner(null)} /> : null}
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
