"use client";

import { type ReactNode, useState } from "react";

type TabItem = {
  id: string;
  label: string;
};

type TabNavigationProps = {
  children: ReactNode;
  requestCount: number;
  tabs: TabItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
};

export default function TabNavigation({
  children,
  requestCount,
  tabs,
  activeTab,
  onTabChange,
}: TabNavigationProps) {
  const [lastSelectedTab, setLastSelectedTab] = useState(activeTab);

  function handleTabChange(tabId: string) {
    setLastSelectedTab(tabId);
    onTabChange(tabId);
  }

  return (
    <div>
      <div className="mb-6 flex gap-1 rounded-full border border-line bg-surface2 p-1">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const showBadge =
            requestCount > 0 &&
            (tab.id === "incoming-requests" ||
              tab.label.toLowerCase() === "incoming requests");

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              aria-pressed={isActive}
              className={`flex flex-1 items-center justify-center whitespace-nowrap rounded-full px-2 py-2.5 text-[13px] font-semibold transition-colors ${
                isActive
                  ? "bg-ink text-onink shadow-sm"
                  : "text-muted hover:text-primary"
              }`}
              data-last-selected={lastSelectedTab === tab.id ? "true" : "false"}
            >
              <span>{tab.label}</span>
              {showBadge ? (
                <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-onaccent">
                  {requestCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div>{children}</div>
    </div>
  );
}
