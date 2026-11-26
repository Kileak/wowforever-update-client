import React, { useState } from "react";

interface AddonIconProps {
  iconUrl: string;
  name: string;
}

export const AddonIcon: React.FC<AddonIconProps> = ({ iconUrl, name }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const isRemote =
    (iconUrl.startsWith("http://") || iconUrl.startsWith("https://")) &&
    !imgFailed;

  const builtinType = iconUrl.startsWith("builtin://")
    ? iconUrl.replace("builtin://", "")
    : inferBuiltinIcon(name);

  return (
    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#3e4c66]/90 bg-gradient-to-b from-[#232e42] to-[#111723] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_8px_rgba(0,0,0,0.45)]">
      {isRemote ? (
        <img
          src={iconUrl}
          alt={name}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <BuiltinRpgIcon kind={builtinType} />
      )}
      <div className="pointer-events-none absolute inset-0 rounded-lg ring-1 ring-inset ring-gold-400/15" />
    </div>
  );
};

function inferBuiltinIcon(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes("combat") || lower.includes("damage")) return "swords";
  if (lower.includes("quest") || lower.includes("map")) return "scroll";
  if (lower.includes("ui") && !lower.includes("inventory")) return "ui";
  if (lower.includes("inventory ui") || lower.includes("bag")) return "bag";
  if (lower.includes("inventory") || lower.includes("bank")) return "chest";
  if (lower.includes("raid") || lower.includes("frame")) return "shield";
  return "emblem";
}

const BuiltinRpgIcon: React.FC<{ kind: string }> = ({ kind }) => {
  switch (kind) {
    case "swords":
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9">
          <defs>
            <linearGradient id="blade" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
          </defs>
          <path
            d="M11 11l6 2 18 18-4 4-18-18-2-6z"
            fill="url(#blade)"
            stroke="#334155"
            strokeWidth="1.2"
          />
          <path
            d="M37 11l-6 2-18 18 4 4 18-18 2-6z"
            fill="url(#blade)"
            stroke="#334155"
            strokeWidth="1.2"
          />
          <path
            d="M11 33l4 4M37 33l-4 4"
            stroke="#f5c852"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <circle cx="10" cy="38" r="2.2" fill="#e4ad2d" />
          <circle cx="38" cy="38" r="2.2" fill="#e4ad2d" />
        </svg>
      );
    case "scroll":
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9">
          <path
            d="M14 10h18c2 0 4 2 4 4v20c0 2-2 4-4 4H14c-2 0-4-2-4-4V14c0-2 2-4 4-4z"
            fill="#d9b46e"
            stroke="#785322"
            strokeWidth="1.8"
          />
          <path
            d="M16 16h14M16 21h10M16 26h12"
            stroke="#6e4b1f"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M27 25v7"
            stroke="#f5c852"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="27" cy="35" r="1.8" fill="#f5c852" />
        </svg>
      );
    case "ui":
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9">
          <rect
            x="7"
            y="10"
            width="34"
            height="28"
            rx="4"
            fill="#0f1726"
            stroke="#516485"
            strokeWidth="1.8"
          />
          <rect x="11" y="14" width="26" height="4" rx="1.5" fill="#e4ad2d" />
          <rect x="11" y="21" width="10" height="13" rx="1.5" fill="#25344d" />
          <rect x="23" y="21" width="14" height="6" rx="1.5" fill="#2c3e5c" />
          <rect x="23" y="29" width="14" height="5" rx="1.5" fill="#1e2d45" />
        </svg>
      );
    case "bag":
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9">
          <path
            d="M18 12h12l-2 5h-8l-2-5z"
            fill="#a4743c"
            stroke="#5b3b18"
            strokeWidth="1.5"
          />
          <path
            d="M14 19c-2 4-3 10-2 15 1 3 5 5 12 5s11-2 12-5c1-5 0-11-2-15-3-2-17-2-20 0z"
            fill="#b78343"
            stroke="#5b3b18"
            strokeWidth="1.8"
          />
          <path
            d="M16 19h16"
            stroke="#f5c852"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <rect x="21" y="21" width="6" height="5" rx="1" fill="#f5c852" />
        </svg>
      );
    case "chest":
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9">
          <rect
            x="9"
            y="15"
            width="30"
            height="22"
            rx="3"
            fill="#8c5a2b"
            stroke="#4d2e12"
            strokeWidth="1.8"
          />
          <path d="M9 23h30" stroke="#f5c852" strokeWidth="2.4" />
          <rect
            x="20"
            y="20"
            width="8"
            height="7"
            rx="1.5"
            fill="#f5c852"
            stroke="#6e4b10"
            strokeWidth="1.2"
          />
          <circle cx="24" cy="23.5" r="1.4" fill="#3b2608" />
        </svg>
      );
    case "shield":
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9">
          <path
            d="M24 7l14 5v11c0 9-6 15-14 18-8-3-14-9-14-18V12l14-5z"
            fill="#1e3a5f"
            stroke="#f5c852"
            strokeWidth="2.2"
          />
          <path
            d="M24 13l8 3v7c0 5-3.5 9-8 11-4.5-2-8-6-8-11v-7l8-3z"
            fill="#2c5282"
          />
          <circle cx="24" cy="23" r="4" fill="#f5c852" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9">
          <polygon
            points="24,8 37,16 37,32 24,40 11,32 11,16"
            fill="#1f2d45"
            stroke="#f5c852"
            strokeWidth="2"
          />
          <circle cx="24" cy="24" r="5" fill="#f5c852" />
        </svg>
      );
  }
};
