import React from "react";
import { Box, LayoutGrid, Settings } from "lucide-react";
import { NavTab } from "../types";

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  updateCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  updateCount,
}) => {
  const navItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    {
      id: "my_addons",
      label: "My Addons",
      icon: <LayoutGrid className="h-4 w-4" />,
    },
    {
      id: "browse",
      label: "Browse Addons",
      icon: <Box className="h-4 w-4" />,
    },
    {
      id: "settings",
      label: "Settings",
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  return (
    <aside className="flex w-52 shrink-0 flex-col border-r border-[#263042] bg-[#171c26] pt-2">
      <nav className="flex flex-col gap-0.5">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`group relative flex items-center justify-between px-4 py-3 text-left text-sm font-medium transition ${
                isActive
                  ? "bg-gradient-to-r from-[#272f40] to-[#1d2433] text-gold-400"
                  : "text-slate-300 hover:bg-[#1f2634] hover:text-slate-100"
              }`}
            >
              {isActive && (
                <span className="absolute inset-y-0 left-0 w-[3px] rounded-r bg-gold-400 shadow-[0_0_8px_rgba(245,200,82,0.65)]" />
              )}
              <span className="flex items-center gap-3">
                <span
                  className={
                    isActive
                      ? "text-gold-400"
                      : "text-slate-400 group-hover:text-slate-200"
                  }
                >
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </span>
              {item.id === "my_addons" && updateCount > 0 && (
                <span className="rounded-full border border-gold-400/50 bg-gold-500/15 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-gold-300">
                  {updateCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </aside>
  );
};
