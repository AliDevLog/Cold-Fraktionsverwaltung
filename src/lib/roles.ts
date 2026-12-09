export type RoleLevel = 1 | 2 | 3;

export interface RoleMeta {
  level: RoleLevel;
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
}

export const ROLES: Record<RoleLevel, RoleMeta> = {
  1: {
    level: 1,
    label: "Junior Fraktionsverwaltung",
    shortLabel: "Junior FV",
    badgeClass:
      "bg-sky-500/15 text-sky-300 border border-sky-500/30 shadow-sky-500/10",
    dotClass: "bg-sky-400",
  },
  2: {
    level: 2,
    label: "Fraktionsverwaltung",
    shortLabel: "Fraktionsverwaltung",
    badgeClass:
      "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 shadow-indigo-500/10",
    dotClass: "bg-indigo-400",
  },
  3: {
    level: 3,
    label: "Fraktionsverwaltungs-Leitung",
    shortLabel: "Leitung",
    badgeClass:
      "bg-amber-500/15 text-amber-300 border border-amber-500/30 shadow-amber-500/10",
    dotClass: "bg-amber-400",
  },
};

export function isValidRoleLevel(level: number): level is RoleLevel {
  return level === 1 || level === 2 || level === 3;
}

export function getRoleMeta(level: number): RoleMeta {
  if (isValidRoleLevel(level)) {
    return ROLES[level];
  }
  return ROLES[1];
}
