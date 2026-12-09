import type { RoleLevel } from "@/lib/roles";

export interface RegisteredModule {
  id: string;
  name: string;
  href: string;
  minRole: RoleLevel;
  badge?: string;
}

/**
 * Zentrale Modul-Registrierung für zukünftige Erweiterungen.
 */
export const REGISTERED_MODULES: RegisteredModule[] = [];
