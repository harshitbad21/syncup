"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactElement } from "react";

type Tab = {
  href: string;
  label: string;
  icon: (active: boolean) => ReactElement;
  primary?: boolean;
};

const stroke = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const tabs: Tab[] = [
  {
    href: "/",
    label: "Map",
    icon: (active) => (
      <svg {...stroke} fill={active ? "currentColor" : "none"} fillOpacity={active ? 0.16 : 0}>
        <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0c0 5.4-6.5 11-6.5 11Z" />
        <circle cx="12" cy="10" r="2.3" />
      </svg>
    ),
  },
  {
    href: "/groups",
    label: "Groups",
    icon: (active) => (
      <svg {...stroke} fill={active ? "currentColor" : "none"} fillOpacity={active ? 0.16 : 0}>
        <path d="M20 12a8 8 0 0 1-11.7 7.1L4 20l1-4.1A8 8 0 1 1 20 12Z" />
        <path d="M9 11.5h6M9 14.5h3.5" />
      </svg>
    ),
  },
  {
    href: "/post",
    label: "Post",
    primary: true,
    icon: () => (
      <svg {...stroke} strokeWidth={2.4} width={24} height={24}>
        <path d="M12 5v14M5 12h14" />
      </svg>
    ),
  },
  {
    href: "/plans",
    label: "Plans",
    icon: (active) => (
      <svg {...stroke} fill={active ? "currentColor" : "none"} fillOpacity={active ? 0.16 : 0}>
        <rect x="4" y="5" width="16" height="15" rx="3" />
        <path d="M8 3v4M16 3v4M4 10h16" />
      </svg>
    ),
  },
  {
    href: "/profile",
    label: "Profile",
    icon: (active) => (
      <svg {...stroke} fill={active ? "currentColor" : "none"} fillOpacity={active ? 0.16 : 0}>
        <circle cx="12" cy="8.5" r="3.6" />
        <path d="M5 20c.6-3.6 3.3-5.5 7-5.5s6.4 1.9 7 5.5" />
      </svg>
    ),
  },
];

export default function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      style={{
        position: "fixed",
        bottom: 0,
        left: "50%",
        transform: "translateX(-50%)",
        width: "100%",
        maxWidth: "430px",
        zIndex: 50,
        padding: "0 12px calc(10px + env(safe-area-inset-bottom, 0px))",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          pointerEvents: "auto",
          display: "flex",
          alignItems: "center",
          background: "var(--nav-bg)",
          backdropFilter: "saturate(1.4) blur(14px)",
          WebkitBackdropFilter: "saturate(1.4) blur(14px)",
          border: "1px solid var(--border)",
          borderRadius: "28px",
          boxShadow: "var(--shadow-pop)",
          padding: "6px",
        }}
      >
        {tabs.map((tab) => {
          const active =
            tab.href === "/"
              ? pathname === tab.href
              : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

          if (tab.primary) {
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-label="Post an activity"
                aria-current={active ? "page" : undefined}
                style={{
                  flex: "0 0 auto",
                  width: "52px",
                  height: "52px",
                  margin: "0 6px",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  textDecoration: "none",
                  background: active ? "var(--accent)" : "var(--ink)",
                  color: active ? "var(--on-accent)" : "var(--on-ink)",
                  boxShadow: "0 6px 16px rgba(43, 32, 24, 0.28)",
                }}
              >
                {tab.icon(active)}
              </Link>
            );
          }

          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "3px",
                padding: "8px 0 7px",
                borderRadius: "22px",
                textDecoration: "none",
                color: active ? "var(--accent-ink)" : "var(--text-muted)",
                background: active ? "var(--accent-soft)" : "transparent",
                fontSize: "10.5px",
                fontWeight: active ? 700 : 600,
                letterSpacing: "0.02em",
              }}
            >
              {tab.icon(active)}
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
