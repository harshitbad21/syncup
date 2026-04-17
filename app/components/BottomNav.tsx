"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/",        icon: "🗺",  label: "Map" },
  { href: "/groups",  icon: "💬",  label: "Groups" },
  { href: "/post",    icon: "＋",  label: "Post" },
  { href: "/plans",   icon: "📋",  label: "Plans" },
  { href: "/profile", icon: "👤",  label: "Profile" },
];

export default function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      style={{
        position: "fixed",
        bottom: 0,
        left: "50%",
        transform: "translateX(-50%)",
        width: "100%",
        maxWidth: "430px",
        background: "var(--bg)",
        borderTop: "1px solid var(--border)",
        display: "flex",
        zIndex: 50,
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      {tabs.map((tab) => {
        const active =
          tab.href === "/"
            ? pathname === tab.href
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              padding: "10px 0 12px",
              gap: "3px",
              textDecoration: "none",
              color: active ? "var(--accent)" : "#444",
              fontSize: "11px",
              fontWeight: 500,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              position: "relative",
            }}
          >
            <span style={{ fontSize: "22px", lineHeight: 1 }}>{tab.icon}</span>
            <span>{tab.label}</span>

            {/* Blue dot indicator under the active tab */}
            {active && (
              <span
                style={{
                  position: "absolute",
                  bottom: "6px",
                  width: "4px",
                  height: "4px",
                  borderRadius: "50%",
                  background: "var(--accent)",
                }}
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
