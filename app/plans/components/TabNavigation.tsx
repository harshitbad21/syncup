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
      <div className="mb-6 flex flex-wrap border-b border-gray-200">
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
              className={`flex items-center px-4 py-3 text-sm font-medium transition-colors sm:px-6 sm:text-base ${
                isActive
                  ? "border-b-2 border-teal-600 text-teal-600"
                  : "text-gray-600 hover:text-gray-900"
              }`}
              data-last-selected={lastSelectedTab === tab.id ? "true" : "false"}
            >
              <span>{tab.label}</span>
              {showBadge ? (
                <span className="ml-2 rounded-full bg-red-500 px-2 py-0.5 text-xs font-semibold text-white">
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
