import type { RegisteredModule } from "@/modules/registry";

/**
 * Sidebar-Registrierung für dieses Modul.
 * Um das Modul zu aktivieren, dieses Objekt in `src/modules/registry.ts`
 * in `REGISTERED_MODULES` importieren.
 */
export const templateModuleConfig: RegisteredModule = {
  id: "_template",
  name: "Modul-Vorlage",
  href: "/dashboard/modules/template",
  minRole: 1,
  badge: "Template",
};
