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

export type ConceptStatus = "ACCEPTED" | "REJECTED" | "WAITLIST";

export interface ConceptItem {
  id: string;
  faction_name: string;
  concept_url: string | null;
  concept_file_url: string | null;
  ticket_url: string;
  invited_period: string;
  member_list_url: string | null;
  member_list_file_url: string | null;
  status: ConceptStatus;
  created_by_id: string;
  created_at: string;
  updated_at: string;
  created_by: {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
  };
}
