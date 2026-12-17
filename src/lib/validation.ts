import { z } from "zod";

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "Benutzername muss mindestens 3 Zeichen lang sein")
  .max(32, "Benutzername darf maximal 32 Zeichen lang sein")
  .regex(
    /^[a-zA-Z0-9_.-]+$/,
    "Benutzername darf nur Buchstaben, Zahlen, _, . und - enthalten"
  );

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, "Anzeigename muss mindestens 2 Zeichen lang sein")
  .max(64, "Anzeigename darf maximal 64 Zeichen lang sein");

export const passwordSchema = z
  .string()
  .min(10, "Passwort muss mindestens 10 Zeichen lang sein")
  .max(128, "Passwort darf maximal 128 Zeichen lang sein");

export const roleLevelSchema = z.number().int().min(1).max(3);

export const uuidSchema = z.string().uuid("Ungültige UUID");

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Benutzername erforderlich").max(64),
  password: z.string().min(1, "Passwort erforderlich").max(128),
});

export const updateProfileSchema = z.object({
  display_name: displayNameSchema,
});

export const changePasswordSchema = z.object({
  current_password: z.string().min(1, "Aktuelles Passwort erforderlich").max(128),
  new_password: passwordSchema,
});

export const requiredDiscordIdSchema = z
  .string()
  .trim()
  .regex(/^\d{17,22}$/, "Discord-ID muss aus 17 bis 22 Ziffern bestehen");

export const discordIdSchema = z
  .string()
  .trim()
  .max(32)
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine(
    (v) => !v || /^\d{17,22}$/.test(v),
    "Discord-ID muss aus 17 bis 22 Ziffern bestehen"
  );

export const createUserSchema = z.object({
  username: usernameSchema,
  display_name: displayNameSchema,
  role_level: roleLevelSchema,
  discord_id: requiredDiscordIdSchema,
});

export const updateDiscordIdSchema = z.object({
  discord_id: discordIdSchema,
});

export const updateRoleSchema = z.object({
  role_level: roleLevelSchema,
});

export const resetPasswordSchema = z.object({
  new_password: passwordSchema,
});

export const updateStatusSchema = z.object({
  is_active: z.boolean(),
});

export const conceptStatusSchema = z.enum([
  "ACCEPTED",
  "REJECTED",
  "WAITLIST",
  "INTERVIEW",
]);

const httpUrlSchema = z
  .string()
  .trim()
  .url("Bitte eine gültige URL (inkl. https://) eingeben")
  .max(512)
  .refine(
    (val) => val.startsWith("http://") || val.startsWith("https://"),
    "URL muss mit http:// oder https:// beginnen"
  );

const optionalHttpUrlSchema = z
  .string()
  .trim()
  .max(512)
  .optional()
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : null))
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    "Bitte eine gültige URL (inkl. https://) eingeben"
  );

const optionalConceptFileSchema = z
  .string()
  .trim()
  .max(512)
  .optional()
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : null))
  .refine(
    (val) => !val || /^\/uploads\/concepts\/[a-zA-Z0-9-]+\.(pdf|webp|html)$/.test(val),
    "Ungültiger Dateipfad"
  );

export const createConceptSchema = z.object({
  faction_name: z
    .string()
    .trim()
    .min(2, "Fraktionsname muss mindestens 2 Zeichen lang sein")
    .max(120, "Fraktionsname darf maximal 120 Zeichen lang sein"),
  concept_url: optionalHttpUrlSchema,
  concept_file_url: optionalConceptFileSchema,
  ticket_url: httpUrlSchema,
  invited_period: z
    .string()
    .trim()
    .max(160, "Zeitraum darf maximal 160 Zeichen lang sein")
    .optional()
    .default(""),
  scheduled_at: z
    .string()
    .datetime()
    .optional()
    .nullable(),
  member_list_url: optionalHttpUrlSchema,
  member_list_file_url: optionalConceptFileSchema,
  status: conceptStatusSchema,
});

export const updateConceptStatusSchema = z.object({
  status: conceptStatusSchema,
});

export const updateConceptSchema = z.object({
  faction_name: z.string().trim().min(2).max(120).optional(),
  concept_url: optionalHttpUrlSchema,
  concept_file_url: optionalConceptFileSchema,
  ticket_url: httpUrlSchema.optional(),
  invited_period: z.string().trim().max(160).optional(),
  scheduled_at: z.string().datetime().optional().nullable(),
  member_list_url: optionalHttpUrlSchema,
  member_list_file_url: optionalConceptFileSchema,
  status: conceptStatusSchema.optional(),
});

export const topicLinkSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Link-Bezeichnung erforderlich")
    .max(80, "Link-Bezeichnung darf maximal 80 Zeichen lang sein"),
  url: httpUrlSchema,
});

export const topicImageSchema = z
  .string()
  .trim()
  .regex(/^\/uploads\/topics\/[a-zA-Z0-9-]+\.webp$/, "Ungültiger Bildpfad");

export const createTopicSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Thema muss mindestens 2 Zeichen lang sein")
    .max(180, "Thema darf maximal 180 Zeichen lang sein"),
  description: z
    .string()
    .trim()
    .min(1, "Beschreibung ist erforderlich")
    .max(5000, "Beschreibung darf maximal 5000 Zeichen lang sein"),
  assigned_to_id: uuidSchema.nullable().optional(),
  image_urls: z.array(topicImageSchema).max(8).optional().default([]),
  links: z.array(topicLinkSchema).max(10).optional().default([]),
});

export const updateTopicSchema = z.object({
  is_completed: z.boolean().optional(),
  assigned_to_id: uuidSchema.nullable().optional(),
  title: z.string().trim().min(2).max(180).optional(),
  description: z.string().trim().min(1).max(5000).optional(),
  image_urls: z.array(topicImageSchema).max(8).optional(),
  links: z.array(topicLinkSchema).max(10).optional(),
});

export const createAppointmentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Titel muss mindestens 2 Zeichen lang sein")
    .max(180, "Titel darf maximal 180 Zeichen lang sein"),
  description: z
    .string()
    .trim()
    .max(2000, "Beschreibung darf maximal 2000 Zeichen lang sein")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  starts_at: z.string().datetime({ message: "Ungültiges Datum/Uhrzeit-Format" }),
  is_global: z.boolean().default(false),
});

export const updateAppointmentSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  description: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .nullable()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
  starts_at: z.string().datetime().optional(),
  is_global: z.boolean().optional(),
});

export const createPollSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Thema muss mindestens 2 Zeichen lang sein")
    .max(180, "Thema darf maximal 180 Zeichen lang sein"),
  description: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  expires_at: z.string().datetime().optional().nullable(),
});

export const votePollSchema = z.object({
  choice: z.enum(["YES", "NO"]),
});

export const protocolImageSchema = z
  .string()
  .trim()
  .regex(/^\/uploads\/protocols\/[a-zA-Z0-9-]+\.webp$/, "Ungültiger Bildpfad");

export const protocolTopicEntrySchema = z.object({
  id: z.string().trim().min(1).max(64),
  title: z
    .string()
    .trim()
    .min(1, "Jedes Thema benötigt einen Titel")
    .max(180),
  description: z.string().trim().max(5000).default(""),
  assigned_to_id: uuidSchema.nullable().optional(),
  assigned_to_name: z.string().trim().max(100).nullable().optional(),
  image_urls: z.array(protocolImageSchema).max(8).default([]),
  links: z.array(topicLinkSchema).max(10).default([]),
});

export const createProtocolSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Protokoll-Titel muss mindestens 2 Zeichen lang sein")
    .max(180),
  attendees: z.array(z.string().trim().min(1).max(100)).max(50).default([]),
  topics: z
    .array(protocolTopicEntrySchema)
    .min(1, "Mindestens ein Thema ist erforderlich")
    .max(30),
});

export const updateProtocolSchema = createProtocolSchema.partial();

export const leaderBanImageSchema = z
  .string()
  .trim()
  .max(512)
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine(
    (v) => !v || /^\/uploads\/leader-bans\/[a-zA-Z0-9-]+\.webp$/.test(v),
    "Ungültiger Bildpfad"
  );

export const createLeaderBanSchema = z.object({
  player_name: z
    .string()
    .trim()
    .min(2, "Name muss mindestens 2 Zeichen lang sein")
    .max(120),
  discord_tag: z
    .string()
    .trim()
    .min(2, "Discord-Angabe erforderlich")
    .max(120),
  faction: z
    .string()
    .trim()
    .min(2, "Fraktion erforderlich")
    .max(120),
  duration: z
    .string()
    .trim()
    .min(1, "Dauer erforderlich")
    .max(120),
  expires_at: z.string().datetime().optional().nullable(),
  reason: z
    .string()
    .trim()
    .min(2, "Grund erforderlich")
    .max(3000),
  link_url: optionalHttpUrlSchema,
  image_url: leaderBanImageSchema,
});

export const updateLeaderBanSchema = createLeaderBanSchema.partial();

export const factionTypeSchema = z.enum(["BAD", "NEUTRAL", "STATE"]);

export const factionLogoSchema = z
  .string()
  .trim()
  .max(512)
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine(
    (v) => !v || /^\/uploads\/factions\/[a-zA-Z0-9-]+\.webp$/.test(v),
    "Ungültiger Logo-Pfad"
  );

export const factionLeaderSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Leader-Name darf nicht leer sein")
    .max(100),
  rank: z.enum(["Rang 10", "Rang 11", "Rang 12"]).default("Rang 12"),
});

export const createFactionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Fraktionsname muss mindestens 2 Zeichen lang sein")
    .max(120),
  short_code: z
    .string()
    .trim()
    .min(1, "Kürzel erforderlich")
    .max(24, "Kürzel darf maximal 24 Zeichen lang sein"),
  faction_type: factionTypeSchema.default("BAD"),
  is_active: z.boolean().optional().default(true),
  logo_url: factionLogoSchema,
  leaders: z
    .array(factionLeaderSchema)
    .min(1, "Mindestens ein Leader ist erforderlich")
    .max(20),
  color_hex: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Ungültige RGB-Farbe"),
  color_id: z
    .string()
    .trim()
    .max(32)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine(
      (v) => !v || /^\d+$/.test(v),
      "Farben-ID darf nur aus Zahlen bestehen"
    ),
  radio_freq: z
    .string()
    .trim()
    .min(1, "Fraktionsfunk erforderlich")
    .max(64),
  location: z
    .string()
    .trim()
    .min(1, "Fraktionsort erforderlich")
    .max(180),
});

export const updateFactionSchema = createFactionSchema.partial();

export const creditPresetSchema = z.object({
  amount: z.number().positive("Betrag muss positiv sein").max(1_000_000_000),
  interestRate: z.number().min(0).max(500),
});

export const updateCreditSettingsSchema = z.object({
  first_payment_weeks: z.number().int().min(1).max(52),
  recurring_payment_weeks: z.number().int().min(1).max(52),
  min_rate_percent: z.number().min(1).max(100),
  extra_credit_interest_step: z.number().min(0).max(100),
  presets: z.array(creditPresetSchema).min(1).max(10),
});

export const createCreditSchema = z.object({
  faction_id: uuidSchema,
  principal: z.number().positive("Kreditsumme muss größer als 0 sein").max(1_000_000_000),
  interest_rate: z.number().min(0).max(500),
  first_payment_weeks: z.number().int().min(1).max(52).optional(),
  recurring_payment_weeks: z.number().int().min(1).max(52).optional(),
});

export const creditPaymentSchema = z.object({
  payment_amount: z.number().positive("Zahlungsbetrag muss größer als 0 sein").max(1_000_000_000),
});

export const capCategorySchema = z.enum(["HEIST", "CONVOY", "FIB"]);

export const upsertFactionCapSchema = z.object({
  category: capCategorySchema,
  faction_id: uuidSchema,
  factor: z.number().min(0.1).max(10),
  bad_cap: z.number().int().min(1).max(200),
});

export const upsertFactionMatrixCapSchema = z.object({
  row_faction_id: uuidSchema,
  col_faction_id: uuidSchema,
  cap_value: z.number().int().min(1).max(200),
});

export const updateCapCategorySchema = z.object({
  key: z.enum(["HEIST", "CONVOY", "FIB", "MATRIX"]),
  tab_label: z.string().trim().min(1, "Reiter-Name erforderlich").max(80),
  title: z.string().trim().min(1, "Titel erforderlich").max(180),
  description: z.string().trim().max(400),
  state_label: z.string().trim().min(1).max(40).optional().default("LSPD/FIB"),
});

export const factionEntryItemSchema = z.object({
  category: z
    .string()
    .trim()
    .min(1, "Kategorie erforderlich")
    .max(80, "Kategorie maximal 80 Zeichen"),
  description: z
    .string()
    .trim()
    .max(500, "Beschreibung maximal 500 Zeichen")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  amount: z
    .number()
    .min(0, "Summe darf nicht negativ sein")
    .max(1_000_000_000)
    .default(0),
});

export const createFactionEntriesSchema = z.object({
  faction_id: uuidSchema,
  entries: z
    .array(factionEntryItemSchema)
    .min(1, "Mindestens ein Eintrag erforderlich")
    .max(30, "Maximal 30 Einträge gleichzeitig"),
});

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Ungültiger Hex-Farbcode");

export const updateThemeConfigSchema = z.object({
  reset: z.boolean().optional(),
  theme_config: z
    .object({
      accentColor: hexColorSchema,
      textColor: hexColorSchema,
      mutedTextColor: hexColorSchema,
      sidebarBg: hexColorSchema,
      sidebarOpacity: z.number().int().min(40).max(100),
      sidebarTextColor: hexColorSchema,
      topbarBg: hexColorSchema,
      cardBg: hexColorSchema,
      borderColor: hexColorSchema,
      fontFamily: z.enum(["inter", "modern", "mono", "serif"]),
      borderRadius: z.enum(["sharp", "medium", "rounded"]),
    })
    .optional(),
});

export const createFactionStrikeSchema = z.object({
  faction_id: uuidSchema,
  reason: z
    .string()
    .trim()
    .min(3, "Begründung muss mindestens 3 Zeichen lang sein")
    .max(2000, "Begründung darf maximal 2000 Zeichen lang sein"),
  penalty_text: z
    .string()
    .trim()
    .max(255, "Zusatzsanktion darf maximal 255 Zeichen lang sein")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  evidence_url: optionalHttpUrlSchema,
  issued_at: z
    .string()
    .datetime({ message: "Ungültiges Ausstellungsdatum" })
    .optional()
    .nullable(),
  create_appointment: z.boolean().optional().default(false),
  appointment_at: z
    .string()
    .datetime({ message: "Ungültiger Gesprächstermin" })
    .optional()
    .nullable(),
});

export const updateFactionStrikeSchema = z.object({
  action: z.enum(["REVOKE", "RESTORE"]),
  revoke_reason: z
    .string()
    .trim()
    .max(255, "Aufhebungsgrund darf maximal 255 Zeichen lang sein")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const updateFactionProtectionSchema = z.object({
  faction_id: uuidSchema,
  build_protection_until: z
    .string()
    .datetime({ message: "Ungültiges Datum für Aufbauschutz" })
    .nullable()
    .optional(),
  camper_protection_until: z
    .string()
    .datetime({ message: "Ungültiges Datum für Camperschutz" })
    .nullable()
    .optional(),
});

export const startkapitalCategorySchema = z.enum([
  "GANG",
  "MAFIA",
  "MC",
  "REDNECK",
  "TUNER",
]);

const vehicleModelSchema = z
  .string()
  .trim()
  .min(1, "Fahrzeugname erforderlich")
  .max(48, "Fahrzeugname maximal 48 Zeichen")
  .regex(
    /^[a-zA-Z0-9_-]+$/,
    "Fahrzeugname darf nur Buchstaben, Zahlen, _ und - enthalten"
  )
  .transform((v) => v.toLowerCase());

export const startkapitalExtraVehicleSchema = z.object({
  id: z.string().trim().min(1).max(64),
  model: vehicleModelSchema,
  label: z
    .string()
    .trim()
    .max(64)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  count: z.number().int().min(1, "Mindestens 1").max(50, "Maximal 50"),
  enabled: z.boolean().default(true),
});

export const startkapitalRpVehicleEntrySchema = z.object({
  model: vehicleModelSchema,
  count: z.number().int().min(1, "Mindestens 1").max(50, "Maximal 50"),
});

export const updateStartkapitalConfigSchema = z.object({
  rp_vehicle_count: z.number().int().min(0).max(50),
  extra_vehicles: z.array(startkapitalExtraVehicleSchema).max(30),
  vehicle_pools: z
    .object({
      GANG: z.array(vehicleModelSchema).min(1).max(40),
      MAFIA: z.array(vehicleModelSchema).min(1).max(40),
      MC: z.array(vehicleModelSchema).min(1).max(40),
      REDNECK: z.array(vehicleModelSchema).min(1).max(40),
      TUNER: z.array(vehicleModelSchema).min(1).max(40),
    })
    .optional(),
  include_slash: z.boolean().optional(),
  reshuffle_open: z.boolean().optional().default(false),
});

export const updateFactionStartkapitalSchema = z.object({
  category: startkapitalCategorySchema.optional(),
  reshuffle: z.boolean().optional(),
  rp_vehicles: z.array(startkapitalRpVehicleEntrySchema).max(40).optional(),
  command_code: z
    .string()
    .trim()
    .max(32, "Kürzel maximal 32 Zeichen")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v.toLowerCase() : null)),
  assigned_to_id: uuidSchema.nullable().optional(),
  is_completed: z.boolean().optional(),
});

export const reshuffleAllStartkapitalSchema = z.object({
  only_open: z.boolean().optional().default(true),
});

export const updateMemberListSchema = z.object({
  members: z
    .array(z.string().trim().min(1).max(200))
    .max(1000, "Maximal 1000 Member pro Fraktion"),
});
