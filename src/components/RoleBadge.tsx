"use client";

import { getRoleMeta } from "@/lib/roles";

interface RoleBadgeProps {
  roleLevel: number;
  compact?: boolean;
}

export function RoleBadge({ roleLevel, compact = false }: RoleBadgeProps) {
  const meta = getRoleMeta(roleLevel);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium backdrop-blur-sm ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
      <span>{compact ? meta.shortLabel : `${meta.level}: ${meta.label}`}</span>
    </span>
  );
}
