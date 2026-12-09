import type { RoleLevel } from "@/lib/roles";

export interface RegisteredModule {
  id: string;
  name: string;
  href: string;
  minRole: RoleLevel;
  badge?: string;
}

/**
 * Zentrale Modul-Registrierung für zukünftige Erweiterungen
 * (z. B. Fraktionsliste, Sanktionssystem, Beschwerdemanagement).
 * Neue Module hier eintragen, um sie automatisch in der Sidebar anzuzeigen.
 */
export const REGISTERED_MODULES: RegisteredModule[] = [
  {
    id: "_template",
    name: "Modul-Vorlage",
    href: "/dashboard/modules/template",
    minRole: 1,
    badge: "Template",
  },
];
