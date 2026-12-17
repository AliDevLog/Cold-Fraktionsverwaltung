import type { UserThemeConfig } from "@/lib/theme";

export interface ClientUser {
  id: string;
  username: string;
  display_name: string;
  discord_id: string | null;
  avatar_url: string | null;
  background_url: string | null;
  theme_config?: UserThemeConfig | null;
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

export type ConceptStatus = "ACCEPTED" | "REJECTED" | "WAITLIST" | "INTERVIEW";

export interface ConceptItem {
  id: string;
  faction_name: string;
  concept_url: string | null;
  concept_file_url: string | null;
  ticket_url: string;
  invited_period: string;
  scheduled_at: string | null;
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

export interface TopicLinkItem {
  label: string;
  url: string;
}

export interface TopicUserRef {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
}

export interface TopicItem {
  id: string;
  title: string;
  description: string;
  image_urls: string[];
  links: TopicLinkItem[];
  is_completed: boolean;
  completed_at: string | null;
  assigned_to_id: string | null;
  created_by_id: string;
  completed_by_id: string | null;
  created_at: string;
  updated_at: string;
  assigned_to: TopicUserRef | null;
  created_by: TopicUserRef;
  completed_by: TopicUserRef | null;
}

export interface AppointmentItem {
  id: string;
  title: string;
  description: string | null;
  starts_at: string;
  is_global: boolean;
  link_url: string | null;
  created_by_id: string;
  created_at: string;
  updated_at: string;
  created_by: TopicUserRef;
}

export type PollChoice = "YES" | "NO";

export interface PollVoteItem {
  id: string;
  user_id: string;
  choice: PollChoice;
  user: TopicUserRef;
}

export interface PollItem {
  id: string;
  title: string;
  description: string | null;
  expires_at: string | null;
  created_by_id: string;
  created_at: string;
  updated_at: string;
  created_by: TopicUserRef;
  votes: PollVoteItem[];
}

export interface ProtocolTopicEntry {
  id: string;
  title: string;
  description: string;
  assigned_to_id: string | null;
  assigned_to_name?: string | null;
  image_urls: string[];
  links: TopicLinkItem[];
}

export interface ProtocolItem {
  id: string;
  title: string;
  attendees: string[];
  topics: ProtocolTopicEntry[];
  created_by_id: string;
  created_at: string;
  updated_at: string;
  created_by: TopicUserRef;
}

export interface LeaderBanItem {
  id: string;
  player_name: string;
  discord_tag: string;
  faction: string;
  duration: string;
  expires_at: string | null;
  reason: string;
  link_url: string | null;
  image_url: string | null;
  created_by_id: string;
  created_at: string;
  updated_at: string;
  created_by: TopicUserRef;
}

export type FactionType = "BAD" | "NEUTRAL" | "STATE";

export interface FactionLeaderEntry {
  name: string;
  rank: string;
}

export interface FactionItem {
  id: string;
  name: string;
  short_code: string;
  faction_type: FactionType;
  is_active: boolean;
  logo_url: string | null;
  leaders: Array<FactionLeaderEntry | string>;
  color_hex: string;
  color_id: string | null;
  radio_freq: string;
  location: string;
  created_by_id: string;
  created_at: string;
  updated_at: string;
  created_by: TopicUserRef;
}

export interface CreditPreset {
  amount: number;
  interestRate: number;
}

export interface CreditSettingsData {
  id: string;
  first_payment_weeks: number;
  recurring_payment_weeks: number;
  min_rate_percent: number;
  extra_credit_interest_step: number;
  presets: CreditPreset[];
}

export interface CreditFactionRef {
  id: string;
  name: string;
  short_code: string;
  color_hex: string;
  faction_type: FactionType;
  is_active: boolean;
}

export interface CreditItem {
  id: string;
  faction_id: string;
  principal: number;
  interest_rate: number;
  interest_amount: number;
  total_debt: number;
  paid_amount: number;
  first_payment_weeks: number;
  recurring_payment_weeks: number;
  next_due_at: string;
  payments_count: number;
  status: "OPEN" | "PAID";
  created_by_id: string;
  created_at: string;
  updated_at: string;
  faction: CreditFactionRef;
  created_by: TopicUserRef;
}

export type CapCategory = "HEIST" | "CONVOY" | "FIB";

export interface FactionCapEntry {
  id?: string;
  category: CapCategory;
  faction_id: string;
  factor: number;
  bad_cap: number;
}

export interface FactionMatrixCapEntry {
  id?: string;
  row_faction_id: string;
  col_faction_id: string;
  cap_value: number;
}

export type CapsTabKey = CapCategory | "MATRIX";

export interface CapCategoryConfigItem {
  key: CapsTabKey;
  tab_label: string;
  title: string;
  description: string;
  state_label: string;
}

export interface FactionEntryFactionRef {
  id: string;
  name: string;
  short_code: string;
  color_hex: string;
  faction_type: FactionType;
}

export interface FactionEntryItem {
  id: string;
  faction_id: string;
  category: string;
  description: string | null;
  amount: number;
  created_by_id: string;
  created_at: string;
  faction: FactionEntryFactionRef;
  created_by: TopicUserRef;
}

export interface FactionStrikeItem {
  id: string;
  faction_id: string;
  reason: string;
  penalty_text: string | null;
  evidence_url: string | null;
  issued_at: string;
  expires_at: string;
  revoked_at: string | null;
  revoked_by_id: string | null;
  revoke_reason: string | null;
  created_by_id: string;
  created_at: string;
  updated_at: string;
  faction: FactionEntryFactionRef & {
    is_active: boolean;
    logo_url: string | null;
  };
  created_by: TopicUserRef;
  revoked_by: TopicUserRef | null;
}

export interface FactionProtectionItem {
  id: string;
  name: string;
  short_code: string;
  faction_type: FactionType;
  is_active: boolean;
  color_hex: string;
  logo_url: string | null;
  build_protection_until: string | null;
  camper_protection_until: string | null;
}

export type StartkapitalCategory =
  | "GANG"
  | "MAFIA"
  | "MC"
  | "REDNECK"
  | "TUNER";

export interface StartkapitalVehicleEntry {
  model: string;
  count: number;
}

export interface StartkapitalExtraVehicle {
  id: string;
  model: string;
  label?: string;
  count: number;
  enabled: boolean;
}

export type StartkapitalVehiclePools = Record<StartkapitalCategory, string[]>;

export interface StartkapitalConfigData {
  id: string;
  rp_vehicle_count: number;
  extra_vehicles: StartkapitalExtraVehicle[];
  vehicle_pools: StartkapitalVehiclePools;
  include_slash: boolean;
  updated_at?: string;
}

export interface FactionStartkapitalEntry {
  id: string;
  faction_id: string;
  category: StartkapitalCategory;
  rp_vehicles: StartkapitalVehicleEntry[];
  command_code: string | null;
  assigned_to_id: string | null;
  is_completed: boolean;
  completed_at: string | null;
  completed_by_id: string | null;
  updated_at: string;
  faction: {
    id: string;
    name: string;
    short_code: string;
    color_hex: string;
    logo_url: string | null;
    faction_type: FactionType;
    is_active: boolean;
  };
  assigned_to: TopicUserRef | null;
  completed_by: TopicUserRef | null;
}

export interface FactionMemberListItem {
  id: string;
  name: string;
  short_code: string;
  faction_type: FactionType;
  is_active: boolean;
  logo_url: string | null;
  color_hex: string;
  members: string[];
  updated_at: string | null;
  updated_by: TopicUserRef | null;
}
