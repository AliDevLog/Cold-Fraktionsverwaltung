export interface ClientUser {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  role_level: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuditLogActor {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  role_level: number;
}

export interface AuditLogItem {
  id: string;
  actor_id: string;
  action: string;
  target_user_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
  actor: AuditLogActor;
}
