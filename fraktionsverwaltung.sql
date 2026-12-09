-- --------------------------------------------------------
-- Host:                         127.0.0.1
-- Server-Version:               13.0.2-MariaDB - MariaDB Server
-- Server-Betriebssystem:        Win64
-- HeidiSQL Version:             12.20.0.7320
-- --------------------------------------------------------

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET NAMES utf8 */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;


-- Exportiere Datenbank-Struktur für fraktionsverwaltung
CREATE DATABASE IF NOT EXISTS `fraktionsverwaltung` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */;
USE `fraktionsverwaltung`;

-- Exportiere Struktur von Tabelle fraktionsverwaltung.appointments
CREATE TABLE IF NOT EXISTS `appointments` (
  `id` varchar(36) NOT NULL,
  `title` varchar(180) NOT NULL,
  `description` text DEFAULT NULL,
  `starts_at` datetime(3) NOT NULL,
  `is_global` tinyint(1) NOT NULL DEFAULT 0,
  `link_url` varchar(512) DEFAULT NULL,
  `created_by_id` varchar(36) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `appointments_starts_at_idx` (`starts_at`),
  KEY `appointments_is_global_idx` (`is_global`),
  KEY `appointments_created_by_id_idx` (`created_by_id`),
  CONSTRAINT `appointments_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Exportiere Daten aus Tabelle fraktionsverwaltung.appointments: ~7 rows (ungefähr)
INSERT INTO `appointments` (`id`, `title`, `description`, `starts_at`, `is_global`, `link_url`, `created_by_id`, `created_at`, `updated_at`) VALUES
	('0dc19bcd-592c-4c5a-83d8-878a5f55060b', 'Konzept: Los Santos Vagos', 'Zeitraum: 10.11.2026 · Ticket: https://discord.com/channels/1384212300118098011/1579651265380487228', '2026-12-10 17:00:00.000', 1, NULL, 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '2026-12-09 15:53:27.487', '2026-12-09 15:53:27.487'),
	('1c5795e2-2eef-44e1-bbd2-4a5acbbc5df6', '1. Kredit-Rate: Los Santos Vagos', 'Gesamtschuld: $3.999.900 · Mindest-Rate (25%): $999.975', '2027-01-06 16:35:55.082', 1, '/dashboard/credits', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '2026-12-09 16:35:55.156', '2026-12-09 16:35:55.156'),
	('2748a3bc-c2ab-418b-8bf6-8a37686b7859', 'test', 'test23', '2026-12-09 17:00:00.000', 1, NULL, 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '2026-12-09 15:48:08.038', '2026-12-09 15:48:08.038'),
	('2c94b98f-4cc4-48bc-8b7d-f5ba401742f1', 'test', 'Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est Lorem ipsum dolor sit amet. Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est Lorem ipsum dolor sit amet. Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est Lorem ipsum dolor sit amet.  \n\nDuis autem vel eum iriure dolor in hendrerit in vulputate velit esse molestie consequat, vel illum dolore eu feugiat nulla facilisis at vero eros et accumsan et iusto odio dignissim qui blandit praesent luptatum zzril delenit augue duis dolore te feugait nulla facilisi. Lorem ipsum dolor sit amet, consectetuer adipiscing elit, sed diam nonummy nibh euismod tincidunt ut laoreet dolore magna aliquam erat volutpat.  \n\nUt wisi enim ad minim veniam, quis nostrud exerci tation ullamcorper suscipit lobortis nisl ut aliquip ex ea commodo consequat. Duis autem vel eum iriure dolor in hendrerit in vulputate velit esse molestie consequat,', '2026-12-11 17:00:00.000', 1, NULL, 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '2026-12-09 15:47:22.854', '2026-12-09 15:47:58.738'),
	('5ff3f5be-14db-4ea6-b7a3-b0ad57617f0a', '1. Kredit-Rate: Los Santos Vagos', 'Gesamtschuld: $1.250.000 · Mindest-Rate (25%): $312.500', '2027-01-06 16:36:57.575', 1, '/dashboard/credits', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '2026-12-09 16:36:57.649', '2026-12-09 16:36:57.649'),
	('7f4f60e7-3678-4c1b-bad9-857a6afbfbd9', '2. Kredit-Rate: Los Santos Vagos', 'Restschuld: $1.000.000', '2026-12-23 16:37:14.160', 1, '/dashboard/credits', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '2026-12-09 16:37:14.235', '2026-12-09 16:37:14.235'),
	('9824694f-e813-4e98-969d-125cef1acc61', '2. Kredit-Rate: Los Santos Vagos', 'Restschuld: $3.749.900', '2026-12-23 16:36:11.619', 1, '/dashboard/credits', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '2026-12-09 16:36:11.697', '2026-12-09 16:36:11.697');

-- Exportiere Struktur von Tabelle fraktionsverwaltung.audit_logs
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` varchar(36) NOT NULL,
  `actor_id` varchar(36) NOT NULL,
  `action` varchar(64) NOT NULL,
  `target_user_id` varchar(36) DEFAULT NULL,
  `details` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`details`)),
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `audit_logs_actor_id_idx` (`actor_id`),
  KEY `audit_logs_action_idx` (`action`),
  KEY `audit_logs_target_user_id_idx` (`target_user_id`),
  KEY `audit_logs_created_at_idx` (`created_at`),
  CONSTRAINT `audit_logs_actor_id_fkey` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Exportiere Daten aus Tabelle fraktionsverwaltung.audit_logs: ~56 rows (ungefähr)
INSERT INTO `audit_logs` (`id`, `actor_id`, `action`, `target_user_id`, `details`, `created_at`) VALUES
	('05bc7e2f-13cc-4a34-ae3f-8c2ba4232f02', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'APPOINTMENT_UPDATED', NULL, '{"appointment_id":"2c94b98f-4cc4-48bc-8b7d-f5ba401742f1","title":"test","is_global":true}', '2026-12-09 15:47:58.799'),
	('05f1b4e8-8555-42db-8da4-be82d83c7a71', '23ac3145-8d7b-4bf9-bf97-1d9f32347cae', 'FACTION_UPDATED', NULL, '{"faction_id":"1f31b561-881e-40c1-bf83-770d8561e13b","name":"Los Santos Vagost"}', '2026-12-09 17:19:46.205'),
	('08eb434f-4c55-4bb6-b319-20bc8ff1e661', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'USER_CREATED', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '{"source":"initial_seed","role_level":3,"username":"leitung"}', '2026-12-09 15:15:43.280'),
	('1281abee-bf28-4c72-a3ba-4a9bfd5fd53a', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'FACTION_UPDATED', NULL, '{"faction_id":"1f31b561-881e-40c1-bf83-770d8561e13b","name":"Los Santos Vagos"}', '2026-12-09 16:28:05.080'),
	('1fd3df10-e49d-4f1e-8554-27b168610c1f', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'CREDIT_PAYMENT', NULL, '{"credit_id":"5c351acf-1ac7-4263-9b2a-2a1340edb924","faction_name":"Los Santos Vagos","payment_amount":250000,"paid_amount":250000,"remaining":3749900,"status":"OPEN"}', '2026-12-09 16:36:11.656'),
	('23b788aa-a2f5-45fe-a025-062ce96e457f', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'BACKGROUND_CHANGED', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '{"preset_id":"preset:crimson-ops"}', '2026-12-09 17:15:51.408'),
	('25308679-b7dc-4b44-9033-8e07edeb69d8', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'TOPIC_REOPENED', NULL, '{"topic_id":"a289c376-44cb-489c-8f78-b7bb97b177f1","title":"MD Themen"}', '2026-12-09 15:42:15.858'),
	('26f96472-d1cb-4078-b58c-9fd5075a5d92', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'FACTION_UPDATED', NULL, '{"faction_id":"1f31b561-881e-40c1-bf83-770d8561e13b","name":"Los Santos Vagos"}', '2026-12-09 16:37:43.661'),
	('2802e558-4cc7-471a-b996-8a428b2a6a0f', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'APPOINTMENT_CREATED', NULL, '{"appointment_id":"0dc19bcd-592c-4c5a-83d8-878a5f55060b","title":"Konzept: Los Santos Vagos","is_global":true,"starts_at":"2026-12-10T17:00:00.000Z","source":"concepts"}', '2026-12-09 15:53:27.598'),
	('2ca3c3e2-6dfb-43dd-9372-4c14c5ad8e64', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'CREDIT_PAYMENT', NULL, '{"credit_id":"5c351acf-1ac7-4263-9b2a-2a1340edb924","faction_name":"Los Santos Vagos","payment_amount":3749900,"paid_amount":3999900,"remaining":0,"status":"PAID"}', '2026-12-09 16:36:25.795'),
	('3b43ef36-505d-4a98-9cc6-5f38f1f29a2f', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'TOPIC_COMPLETED', NULL, '{"topic_id":"a289c376-44cb-489c-8f78-b7bb97b177f1","title":"MD Themen"}', '2026-12-09 15:42:17.364'),
	('3b7d3f8f-914f-412f-8be8-938cb78795a8', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'APPOINTMENT_CREATED', NULL, '{"appointment_id":"1c5795e2-2eef-44e1-bbd2-4a5acbbc5df6","title":"1. Kredit-Rate: Los Santos Vagos","is_global":true,"starts_at":"2027-01-06T16:35:55.082Z","source":"credits"}', '2026-12-09 16:35:55.169'),
	('3baa68fd-3072-4432-a10d-31ec78e20e51', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'TOPIC_REOPENED', NULL, '{"topic_id":"a289c376-44cb-489c-8f78-b7bb97b177f1","title":"MD Themen"}', '2026-12-09 15:39:37.700'),
	('3f821209-6813-417e-a371-db694b4c36b0', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'CREDIT_PAYMENT', NULL, '{"credit_id":"61529f90-b11f-4932-9fe5-1fc78483186f","faction_name":"Los Santos Vagos","payment_amount":250000,"paid_amount":250000,"remaining":1000000,"status":"OPEN"}', '2026-12-09 16:37:14.209'),
	('46ac887e-77c9-459f-afc3-0e25ff543f25', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'AVATAR_CHANGED', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '{"mime":"image/webp","new_avatar_url":"/uploads/avatars/e900f142-ccc3-448b-8c82-11b8ce0e4a48.webp"}', '2026-12-09 17:02:37.836'),
	('47805501-c9c7-461c-b30e-e612b932c1f6', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'PROFILE_UPDATED', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '{"previous_display_name":"Fraktionsverwaltungs-Leitung","new_display_name":"Ali"}', '2026-12-09 15:20:38.879'),
	('480a8ef3-a685-4b0f-a1f5-0ed6137eaf67', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'FACTION_CREATED', NULL, '{"faction_id":"1f31b561-881e-40c1-bf83-770d8561e13b","name":"Los Santos Vagos","short_code":"LSV"}', '2026-12-09 16:27:25.991'),
	('4a92445d-9ad4-428d-8f97-21825463362a', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'APPOINTMENT_CREATED', NULL, '{"appointment_id":"2748a3bc-c2ab-418b-8bf6-8a37686b7859","title":"test","is_global":true,"starts_at":"2026-12-09T17:00:00.000Z"}', '2026-12-09 15:48:08.059'),
	('4b5471c3-d1a3-41ff-a84a-05b8c98aa504', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'CAP_UPDATED', NULL, '{"category":"HEIST","faction_name":"Los Santos Vagos","factor":1,"bad_cap":15,"state_cap":15}', '2026-12-09 16:42:14.286'),
	('4c6ab29a-7890-4d81-a910-24716a02bdef', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'TOPIC_COMPLETED', NULL, '{"topic_id":"a289c376-44cb-489c-8f78-b7bb97b177f1","title":"MD Themen"}', '2026-12-09 15:39:39.025'),
	('5201fe94-0c27-449a-bb77-d9f53b0c2c5b', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'BACKGROUND_CHANGED', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '{"custom_url":"/uploads/backgrounds/1373195d-05b1-42af-86cd-e0adf47e90e2.webp"}', '2026-12-09 17:15:55.743'),
	('55d8c148-e9f6-4617-b78d-923687786d13', '23ac3145-8d7b-4bf9-bf97-1d9f32347cae', 'LOGIN_SUCCESS', '23ac3145-8d7b-4bf9-bf97-1d9f32347cae', '{"method":"discord","discord_id":"415123690426990602","ip":"::1"}', '2026-12-09 17:19:30.104'),
	('5609782e-637a-4b36-b285-735629b686a5', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'FACTION_UPDATED', NULL, '{"faction_id":"1f31b561-881e-40c1-bf83-770d8561e13b","name":"Los Santos Vagos"}', '2026-12-09 16:28:07.926'),
	('58ff836a-5e8a-47a1-8ea9-cb30eaaa7966', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'CONCEPT_CREATED', NULL, '{"concept_id":"c63457f0-e10c-4b8e-8675-d54c458af226","faction_name":"Los Santos Vagos","status":"WAITLIST"}', '2026-12-09 15:27:50.057'),
	('628c276d-bd56-49de-9864-b2d912302a91', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'LEADER_BAN_UPDATED', NULL, '{"ban_id":"3031ba60-485e-4ae0-bccb-06e8f9bb3e7f","player_name":"TestUser","faction":"Los Santos Vagos"}', '2026-12-09 16:16:49.981'),
	('681f11fa-f12b-4482-a4bd-000c549cf366', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'BACKGROUND_CHANGED', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '{"preset_id":"preset:arctic-blue"}', '2026-12-09 17:15:49.809'),
	('687cc67b-06b5-4d96-94b1-d6b16b7092b0', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'USER_CREATED', '23ac3145-8d7b-4bf9-bf97-1d9f32347cae', '{"username":"Ali_Test2","display_name":"Test","discord_id":"415123690426990602","role_level":2}', '2026-12-09 17:19:19.738'),
	('691c290e-d275-488b-96e4-71525768f1ce', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'CREDIT_CREATED', NULL, '{"credit_id":"61529f90-b11f-4932-9fe5-1fc78483186f","faction_name":"Los Santos Vagos","principal":1000000,"interest_rate":25,"total_debt":1250000}', '2026-12-09 16:36:57.608'),
	('74e7b199-6a6b-40e8-a913-1057a226461d', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'TOPIC_CREATED', NULL, '{"topic_id":"a289c376-44cb-489c-8f78-b7bb97b177f1","title":"MD Themen"}', '2026-12-09 15:39:05.315'),
	('761e25e9-dbb8-40d7-af1a-6606d6019d30', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'CREDIT_CREATED', NULL, '{"credit_id":"5c351acf-1ac7-4263-9b2a-2a1340edb924","faction_name":"Los Santos Vagos","principal":3000000,"interest_rate":33.33,"total_debt":3999900}', '2026-12-09 16:35:55.107'),
	('7f2f68be-d8be-495a-82f6-e0d864314508', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'TOPIC_COMPLETED', NULL, '{"topic_id":"a289c376-44cb-489c-8f78-b7bb97b177f1","title":"MD Themen"}', '2026-12-09 15:40:54.963'),
	('86320fee-2615-4c6e-8527-b31a65d4ecde', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'CREDIT_SETTINGS_UPDATED', NULL, '{"first_payment_weeks":4,"recurring_payment_weeks":2,"min_rate_percent":25}', '2026-12-09 16:35:30.450'),
	('86fa2079-a64c-446c-9262-874cbe7c9501', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'LOGIN_SUCCESS', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '{"method":"discord","discord_id":"696196468327055521","ip":"::1"}', '2026-12-09 17:00:31.489'),
	('88966583-4e91-4b97-99be-2c0befc9358a', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'LOGIN_SUCCESS', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '{"method":"discord","discord_id":"696196468327055521","ip":"::1"}', '2026-12-09 17:00:05.684'),
	('8a68faee-ce42-4d0c-b832-211a8ea08bac', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'APPOINTMENT_CREATED', NULL, '{"appointment_id":"9824694f-e813-4e98-969d-125cef1acc61","title":"2. Kredit-Rate: Los Santos Vagos","is_global":true,"starts_at":"2026-12-23T16:36:11.619Z","source":"credits"}', '2026-12-09 16:36:11.709'),
	('8ea87323-fc12-4885-9baa-7f3b142baba7', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'DISCORD_UPDATED', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '{"username":"leitung","previous_discord_id":null,"new_discord_id":"696196468327055521"}', '2026-12-09 16:55:50.250'),
	('95a277b4-3fb6-4c2c-9790-fc7bae8cc693', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'POLL_CREATED', NULL, '{"poll_id":"893cf9c2-b023-4e1e-b2be-38e96c8883ec","title":"test","expires_at":null}', '2026-12-09 16:02:28.016'),
	('9716c969-57b6-4dcf-8819-dfbd90bc6b61', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'PROTOCOL_CREATED', NULL, '{"protocol_id":"a194a173-4cd0-4a29-8b3d-63ebb66b200f","title":"test","attendee_count":1,"topic_count":1}', '2026-12-09 16:09:49.898'),
	('9b794fee-5d12-4a30-9f8a-2e8ce325bfa8', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'LOGIN_SUCCESS', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '{"ip":"::1"}', '2026-12-09 15:18:03.092'),
	('aa7bb896-5e25-4c43-bf34-830d192fb8a0', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'CREDIT_DELETED', NULL, '{"credit_id":"5c351acf-1ac7-4263-9b2a-2a1340edb924","faction_name":"Los Santos Vagos"}', '2026-12-09 16:37:06.044'),
	('ae5cb887-c041-4bfa-af57-9dbc67c5a111', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'APPOINTMENT_CREATED', NULL, '{"appointment_id":"2c94b98f-4cc4-48bc-8b7d-f5ba401742f1","title":"test","is_global":false,"starts_at":"2026-12-11T17:00:00.000Z"}', '2026-12-09 15:47:22.896'),
	('b9d4b131-c1ea-463e-bf72-19e14c22d797', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'TOPIC_COMPLETED', NULL, '{"topic_id":"00b87b64-1875-44e5-b9ae-bdfce58de900","title":"test"}', '2026-12-09 15:40:56.954'),
	('b9ff200d-86aa-46a6-b0c8-e7293c1f4656', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'TOPIC_REOPENED', NULL, '{"topic_id":"a289c376-44cb-489c-8f78-b7bb97b177f1","title":"MD Themen"}', '2026-12-09 15:39:42.611'),
	('c6348977-1379-4242-93fd-302680170459', '23ac3145-8d7b-4bf9-bf97-1d9f32347cae', 'FACTION_UPDATED', NULL, '{"faction_id":"1f31b561-881e-40c1-bf83-770d8561e13b","name":"Los Santos Vagos"}', '2026-12-09 17:19:52.117'),
	('cb6f8a2b-761e-4b53-b9c8-b6172f6ea49b', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'LEADER_BAN_UPDATED', NULL, '{"ban_id":"3031ba60-485e-4ae0-bccb-06e8f9bb3e7f","player_name":"TestUser","faction":"Los Santos Vagos"}', '2026-12-09 16:16:56.617'),
	('d7e4197d-c981-4d2e-a7da-37e1b13a42e6', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'APPOINTMENT_CREATED', NULL, '{"appointment_id":"7f4f60e7-3678-4c1b-bad9-857a6afbfbd9","title":"2. Kredit-Rate: Los Santos Vagos","is_global":true,"starts_at":"2026-12-23T16:37:14.160Z","source":"credits"}', '2026-12-09 16:37:14.247'),
	('d9173584-cdcc-4082-bcc2-c25365c8667c', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'TOPIC_CREATED', NULL, '{"topic_id":"00b87b64-1875-44e5-b9ae-bdfce58de900","title":"test"}', '2026-12-09 15:40:27.928'),
	('dc64ef05-c0a4-44cc-8b98-616b146a3e8b', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'LEADER_BAN_CREATED', NULL, '{"ban_id":"3031ba60-485e-4ae0-bccb-06e8f9bb3e7f","player_name":"TestUser","faction":"Los Santos Vagos","duration":"Bis 08.12.2026, 18:00"}', '2026-12-09 16:16:38.965'),
	('de0f9c0d-13fa-402f-a91b-c7d560e42fef', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'PROTOCOL_CREATED', NULL, '{"protocol_id":"51f7147e-59ee-47e9-b733-4d270b65b5b9","title":"test","attendee_count":1,"topic_count":3}', '2026-12-09 16:09:35.681'),
	('e9be2983-b4b7-47c8-8bbc-8dd8e212eab2', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'APPOINTMENT_CREATED', NULL, '{"appointment_id":"5ff3f5be-14db-4ea6-b7a3-b0ad57617f0a","title":"1. Kredit-Rate: Los Santos Vagos","is_global":true,"starts_at":"2027-01-06T16:36:57.575Z","source":"credits"}', '2026-12-09 16:36:57.678'),
	('efa3f4dd-1133-4398-92ee-6de75b0d7c01', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'CAP_UPDATED', NULL, '{"category":"HEIST","faction_name":"Los Santos Vagos","factor":1.15,"bad_cap":15,"state_cap":17}', '2026-12-09 16:43:02.888'),
	('f0d1063e-c956-445b-9e8c-b278c6062ce0', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'CREDIT_SETTINGS_UPDATED', NULL, '{"first_payment_weeks":4,"recurring_payment_weeks":2,"min_rate_percent":25}', '2026-12-09 16:35:24.729'),
	('f0e2459e-24d4-4401-bfd0-737fc1f83bd8', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'LOGIN_SUCCESS', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '{"method":"discord","discord_id":"696196468327055521","ip":"::1"}', '2026-12-09 17:14:32.681'),
	('f10e01cf-fd51-4b0b-8114-594990a0b039', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'CONCEPT_UPDATED', NULL, '{"concept_id":"c63457f0-e10c-4b8e-8675-d54c458af226","faction_name":"Los Santos Vagos","status":"WAITLIST"}', '2026-12-09 15:53:27.691'),
	('f3ddba46-a631-4409-97c0-68fc2f0d4752', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'FACTION_UPDATED', NULL, '{"faction_id":"1f31b561-881e-40c1-bf83-770d8561e13b","name":"Los Santos Vagost"}', '2026-12-09 16:37:24.078'),
	('fe6717fd-407b-40b4-abd3-37f9aece569c', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'TOPIC_COMPLETED', NULL, '{"topic_id":"a289c376-44cb-489c-8f78-b7bb97b177f1","title":"MD Themen"}', '2026-12-09 15:39:36.151');

-- Exportiere Struktur von Tabelle fraktionsverwaltung.cap_category_configs
CREATE TABLE IF NOT EXISTS `cap_category_configs` (
  `key` varchar(32) NOT NULL,
  `tab_label` varchar(80) NOT NULL,
  `title` varchar(180) NOT NULL,
  `description` varchar(400) NOT NULL,
  `state_label` varchar(40) NOT NULL DEFAULT 'LSPD/FIB',
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Exportiere Daten aus Tabelle fraktionsverwaltung.cap_category_configs: ~4 rows (ungefähr)
INSERT INTO `cap_category_configs` (`key`, `tab_label`, `title`, `description`, `state_label`, `updated_at`) VALUES
	('CONVOY', 'Mini Waffenkonvoi', 'Mini Waffenkonvoi', 'Faktor-Berechnung für Mini Waffenkonvois', 'LSPD/FIB', '2026-12-09 16:45:26.116'),
	('FIB', 'Camper, Human Labs (FIB)', 'Camper, Human Labs (FIB)', 'Faktor-Berechnung speziell für FIB-Einsätze', 'FIB', '2026-12-09 16:45:26.168'),
	('HEIST', 'Juwelier / Staatsbank / Camper / HL', 'Juwelier, Staatsbank, Camper, Human Labs', 'Faktor-Berechnung für Überfälle & Heists', 'LSPD/FIB', '2026-12-09 16:45:25.887'),
	('MATRIX', 'Badfraktion vs Badfraktion Camper', 'Badfraktion vs Badfraktion Camper — Fraktions Caps', 'Jedes Cap wird ohne Frau berechnet', 'Cap', '2026-12-09 16:45:26.202');

-- Exportiere Struktur von Tabelle fraktionsverwaltung.concepts
CREATE TABLE IF NOT EXISTS `concepts` (
  `id` varchar(36) NOT NULL,
  `faction_name` varchar(120) NOT NULL,
  `concept_url` varchar(512) DEFAULT NULL,
  `concept_file_url` varchar(512) DEFAULT NULL,
  `ticket_url` varchar(512) NOT NULL,
  `invited_period` varchar(160) NOT NULL,
  `scheduled_at` datetime(3) DEFAULT NULL,
  `member_list_url` varchar(512) DEFAULT NULL,
  `member_list_file_url` varchar(512) DEFAULT NULL,
  `status` varchar(24) NOT NULL DEFAULT 'WAITLIST',
  `created_by_id` varchar(36) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `concepts_status_idx` (`status`),
  KEY `concepts_created_by_id_idx` (`created_by_id`),
  KEY `concepts_created_at_idx` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Exportiere Daten aus Tabelle fraktionsverwaltung.concepts: ~1 rows (ungefähr)
INSERT INTO `concepts` (`id`, `faction_name`, `concept_url`, `concept_file_url`, `ticket_url`, `invited_period`, `scheduled_at`, `member_list_url`, `member_list_file_url`, `status`, `created_by_id`, `created_at`, `updated_at`) VALUES
	('c63457f0-e10c-4b8e-8675-d54c458af226', 'Los Santos Vagos', 'https://docs.google.com/document/d/1E-_Qm--DkplLZyQf0nVvP-Gx5DKLLtQUA-pRbUs8F1g/edit?tab=t.0', NULL, 'https://discord.com/channels/1384212300118098011/1579651265380487228', '10.11.2026', '2026-12-10 17:00:00.000', NULL, NULL, 'WAITLIST', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '2026-12-09 15:27:49.749', '2026-12-09 15:53:26.326');

-- Exportiere Struktur von Tabelle fraktionsverwaltung.credit_settings
CREATE TABLE IF NOT EXISTS `credit_settings` (
  `id` varchar(32) NOT NULL DEFAULT 'default',
  `first_payment_weeks` int(11) NOT NULL DEFAULT 4,
  `recurring_payment_weeks` int(11) NOT NULL DEFAULT 2,
  `min_rate_percent` double NOT NULL DEFAULT 25,
  `extra_credit_interest_step` double NOT NULL DEFAULT 5,
  `presets` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`presets`)),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Exportiere Daten aus Tabelle fraktionsverwaltung.credit_settings: ~1 rows (ungefähr)
INSERT INTO `credit_settings` (`id`, `first_payment_weeks`, `recurring_payment_weeks`, `min_rate_percent`, `extra_credit_interest_step`, `presets`, `updated_at`) VALUES
	('default', 4, 2, 25, 5, '[{"amount":5000000,"interestRate":40},{"amount":3000000,"interestRate":33.33},{"amount":1000000,"interestRate":25}]', '2026-12-09 16:35:30.436');

-- Exportiere Struktur von Tabelle fraktionsverwaltung.credits
CREATE TABLE IF NOT EXISTS `credits` (
  `id` varchar(36) NOT NULL,
  `faction_id` varchar(36) NOT NULL,
  `principal` double NOT NULL,
  `interest_rate` double NOT NULL,
  `interest_amount` double NOT NULL,
  `total_debt` double NOT NULL,
  `paid_amount` double NOT NULL DEFAULT 0,
  `first_payment_weeks` int(11) NOT NULL DEFAULT 4,
  `recurring_payment_weeks` int(11) NOT NULL DEFAULT 2,
  `next_due_at` datetime(3) NOT NULL,
  `payments_count` int(11) NOT NULL DEFAULT 0,
  `status` varchar(16) NOT NULL DEFAULT 'OPEN',
  `created_by_id` varchar(36) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `credits_faction_id_idx` (`faction_id`),
  KEY `credits_status_idx` (`status`),
  KEY `credits_next_due_at_idx` (`next_due_at`),
  KEY `credits_created_by_id_fkey` (`created_by_id`),
  CONSTRAINT `credits_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `credits_faction_id_fkey` FOREIGN KEY (`faction_id`) REFERENCES `factions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Exportiere Daten aus Tabelle fraktionsverwaltung.credits: ~1 rows (ungefähr)
INSERT INTO `credits` (`id`, `faction_id`, `principal`, `interest_rate`, `interest_amount`, `total_debt`, `paid_amount`, `first_payment_weeks`, `recurring_payment_weeks`, `next_due_at`, `payments_count`, `status`, `created_by_id`, `created_at`, `updated_at`) VALUES
	('61529f90-b11f-4932-9fe5-1fc78483186f', '1f31b561-881e-40c1-bf83-770d8561e13b', 1000000, 25, 250000, 1250000, 250000, 4, 2, '2026-12-23 16:37:14.160', 1, 'OPEN', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '2026-12-09 16:36:57.576', '2026-12-09 16:37:14.161');

-- Exportiere Struktur von Tabelle fraktionsverwaltung.faction_caps
CREATE TABLE IF NOT EXISTS `faction_caps` (
  `id` varchar(36) NOT NULL,
  `category` varchar(32) NOT NULL,
  `faction_id` varchar(36) NOT NULL,
  `factor` double NOT NULL DEFAULT 1,
  `bad_cap` int(11) NOT NULL DEFAULT 15,
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `faction_caps_category_faction_id_key` (`category`,`faction_id`),
  KEY `faction_caps_category_idx` (`category`),
  KEY `faction_caps_faction_id_idx` (`faction_id`),
  CONSTRAINT `faction_caps_faction_id_fkey` FOREIGN KEY (`faction_id`) REFERENCES `factions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Exportiere Daten aus Tabelle fraktionsverwaltung.faction_caps: ~1 rows (ungefähr)
INSERT INTO `faction_caps` (`id`, `category`, `faction_id`, `factor`, `bad_cap`, `updated_at`) VALUES
	('a4217452-07b1-4811-8ba7-bd745e47ffc7', 'HEIST', '1f31b561-881e-40c1-bf83-770d8561e13b', 1.15, 15, '2026-12-09 16:43:02.865');

-- Exportiere Struktur von Tabelle fraktionsverwaltung.faction_matrix_caps
CREATE TABLE IF NOT EXISTS `faction_matrix_caps` (
  `id` varchar(36) NOT NULL,
  `row_faction_id` varchar(36) NOT NULL,
  `col_faction_id` varchar(36) NOT NULL,
  `cap_value` int(11) NOT NULL DEFAULT 15,
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `faction_matrix_caps_row_faction_id_col_faction_id_key` (`row_faction_id`,`col_faction_id`),
  KEY `faction_matrix_caps_row_faction_id_idx` (`row_faction_id`),
  KEY `faction_matrix_caps_col_faction_id_idx` (`col_faction_id`),
  CONSTRAINT `faction_matrix_caps_col_fkey` FOREIGN KEY (`col_faction_id`) REFERENCES `factions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `faction_matrix_caps_row_fkey` FOREIGN KEY (`row_faction_id`) REFERENCES `factions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Exportiere Daten aus Tabelle fraktionsverwaltung.faction_matrix_caps: ~0 rows (ungefähr)

-- Exportiere Struktur von Tabelle fraktionsverwaltung.factions
CREATE TABLE IF NOT EXISTS `factions` (
  `id` varchar(36) NOT NULL,
  `name` varchar(120) NOT NULL,
  `short_code` varchar(24) NOT NULL,
  `faction_type` varchar(24) NOT NULL DEFAULT 'BAD',
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `logo_url` varchar(512) DEFAULT NULL,
  `leaders` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`leaders`)),
  `color_hex` varchar(16) NOT NULL DEFAULT '#3b82f6',
  `color_id` varchar(32) DEFAULT NULL,
  `radio_freq` varchar(64) NOT NULL,
  `location` varchar(180) NOT NULL,
  `created_by_id` varchar(36) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `factions_created_by_id_idx` (`created_by_id`),
  KEY `factions_name_idx` (`name`),
  CONSTRAINT `factions_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Exportiere Daten aus Tabelle fraktionsverwaltung.factions: ~1 rows (ungefähr)
INSERT INTO `factions` (`id`, `name`, `short_code`, `faction_type`, `is_active`, `logo_url`, `leaders`, `color_hex`, `color_id`, `radio_freq`, `location`, `created_by_id`, `created_at`, `updated_at`) VALUES
	('1f31b561-881e-40c1-bf83-770d8561e13b', 'Los Santos Vagos', 'LSV', 'BAD', 1, '/uploads/factions/e5b8f2b5-7f79-4512-b2b0-c483d877b47f.webp', '[{"name":"Ali","rank":"Rang 12"},{"name":"Tammo","rank":"Rang 12"},{"name":"Ary","rank":"Rang 12"}]', '#5674a4', NULL, '3', 'test', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '2026-12-09 16:27:25.860', '2026-12-09 17:19:51.419');

-- Exportiere Struktur von Tabelle fraktionsverwaltung.leader_bans
CREATE TABLE IF NOT EXISTS `leader_bans` (
  `id` varchar(36) NOT NULL,
  `player_name` varchar(120) NOT NULL,
  `discord_tag` varchar(120) NOT NULL,
  `faction` varchar(120) NOT NULL,
  `duration` varchar(120) NOT NULL,
  `expires_at` datetime(3) DEFAULT NULL,
  `reason` text NOT NULL,
  `link_url` varchar(512) DEFAULT NULL,
  `image_url` varchar(512) DEFAULT NULL,
  `created_by_id` varchar(36) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `leader_bans_created_by_id_idx` (`created_by_id`),
  KEY `leader_bans_created_at_idx` (`created_at`),
  CONSTRAINT `leader_bans_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Exportiere Daten aus Tabelle fraktionsverwaltung.leader_bans: ~1 rows (ungefähr)
INSERT INTO `leader_bans` (`id`, `player_name`, `discord_tag`, `faction`, `duration`, `expires_at`, `reason`, `link_url`, `image_url`, `created_by_id`, `created_at`, `updated_at`) VALUES
	('3031ba60-485e-4ae0-bccb-06e8f9bb3e7f', 'TestUser', '12312312', 'Los Santos Vagos', 'Permanent', NULL, 'asdasd', NULL, '/uploads/leader-bans/299c691b-1cbc-4a69-bb25-560202b7650d.webp', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '2026-12-09 16:16:38.503', '2026-12-09 16:16:56.438');

-- Exportiere Struktur von Tabelle fraktionsverwaltung.poll_votes
CREATE TABLE IF NOT EXISTS `poll_votes` (
  `id` varchar(36) NOT NULL,
  `poll_id` varchar(36) NOT NULL,
  `user_id` varchar(36) NOT NULL,
  `choice` varchar(12) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `poll_votes_poll_id_user_id_key` (`poll_id`,`user_id`),
  KEY `poll_votes_poll_id_idx` (`poll_id`),
  KEY `poll_votes_user_id_idx` (`user_id`),
  CONSTRAINT `poll_votes_poll_id_fkey` FOREIGN KEY (`poll_id`) REFERENCES `polls` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `poll_votes_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Exportiere Daten aus Tabelle fraktionsverwaltung.poll_votes: ~1 rows (ungefähr)
INSERT INTO `poll_votes` (`id`, `poll_id`, `user_id`, `choice`, `created_at`) VALUES
	('5bea8af2-0083-4c5e-9490-21d03c172c39', '893cf9c2-b023-4e1e-b2be-38e96c8883ec', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'YES', '2026-12-09 16:02:32.274');

-- Exportiere Struktur von Tabelle fraktionsverwaltung.polls
CREATE TABLE IF NOT EXISTS `polls` (
  `id` varchar(36) NOT NULL,
  `title` varchar(180) NOT NULL,
  `description` text DEFAULT NULL,
  `expires_at` datetime(3) DEFAULT NULL,
  `created_by_id` varchar(36) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `polls_expires_at_idx` (`expires_at`),
  KEY `polls_created_by_id_idx` (`created_by_id`),
  CONSTRAINT `polls_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Exportiere Daten aus Tabelle fraktionsverwaltung.polls: ~1 rows (ungefähr)
INSERT INTO `polls` (`id`, `title`, `description`, `expires_at`, `created_by_id`, `created_at`, `updated_at`) VALUES
	('893cf9c2-b023-4e1e-b2be-38e96c8883ec', 'test', 'Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est Lorem ipsum dolor sit amet. Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est Lorem ipsum dolor sit amet. Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est Lorem ipsum dolor sit amet.', NULL, 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '2026-12-09 16:02:26.765', '2026-12-09 16:02:26.765');

-- Exportiere Struktur von Tabelle fraktionsverwaltung.protocols
CREATE TABLE IF NOT EXISTS `protocols` (
  `id` varchar(36) NOT NULL,
  `title` varchar(180) NOT NULL,
  `attendees` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`attendees`)),
  `topics` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`topics`)),
  `created_by_id` varchar(36) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `protocols_created_by_id_idx` (`created_by_id`),
  KEY `protocols_created_at_idx` (`created_at`),
  CONSTRAINT `protocols_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Exportiere Daten aus Tabelle fraktionsverwaltung.protocols: ~2 rows (ungefähr)
INSERT INTO `protocols` (`id`, `title`, `attendees`, `topics`, `created_by_id`, `created_at`, `updated_at`) VALUES
	('51f7147e-59ee-47e9-b733-4d270b65b5b9', 'test', '["max"]', '[{"id":"b7f4d7ae-d217-48ab-8abc-d3250c472ee9","title":"thema 1","description":"Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est Lorem ipsum dolor sit amet. Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At","assigned_to_id":null,"assigned_to_name":null,"image_urls":[],"links":[]},{"id":"f77657c9-7021-467a-a19b-daf4b460d76c","title":"thema 2","description":"Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est Lorem ipsum dolor sit amet. Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est Lorem ipsum dolor sit amet. Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est Lorem ipsum dolor sit amet.","assigned_to_id":"dee8f4dc-877d-43ee-8948-348ba7e0dc54","assigned_to_name":"Ali","image_urls":["/uploads/protocols/648ad15f-d699-462c-9d0c-2d46593f50a8.webp"],"links":[]},{"id":"99d2ec09-846c-429a-af56-d44c52710114","title":"thema 3","description":"**hi wie geht es dir***Text*\\n- test","assigned_to_id":null,"assigned_to_name":null,"image_urls":["/uploads/protocols/19da8718-30b7-4fb6-a3de-6e0999ba724e.webp"],"links":[]}]', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '2026-12-09 16:09:35.648', '2026-12-09 16:09:35.648'),
	('a194a173-4cd0-4a29-8b3d-63ebb66b200f', 'test', '["test"]', '[{"id":"783cc19d-4fee-4738-ab0f-00f9216da8ad","title":"test","description":"test","assigned_to_id":null,"assigned_to_name":null,"image_urls":["/uploads/protocols/f3ef6d6f-2551-477a-af9f-fba7d4200871.webp"],"links":[]}]', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '2026-12-09 16:09:49.841', '2026-12-09 16:09:49.841');

-- Exportiere Struktur von Tabelle fraktionsverwaltung.sessions
CREATE TABLE IF NOT EXISTS `sessions` (
  `id` varchar(36) NOT NULL,
  `user_id` varchar(36) NOT NULL,
  `token_hash` varchar(128) NOT NULL,
  `user_agent` varchar(512) DEFAULT NULL,
  `expires_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `sessions_token_hash_key` (`token_hash`),
  KEY `sessions_user_id_idx` (`user_id`),
  KEY `sessions_expires_at_idx` (`expires_at`),
  CONSTRAINT `sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Exportiere Daten aus Tabelle fraktionsverwaltung.sessions: ~3 rows (ungefähr)
INSERT INTO `sessions` (`id`, `user_id`, `token_hash`, `user_agent`, `expires_at`) VALUES
	('52971877-60b2-434f-b752-2430bce27da8', '23ac3145-8d7b-4bf9-bf97-1d9f32347cae', 'c53b9ab7965b01fb1b965a56748c3512d2f1451a2d21bc1b94974a7d2b2f64f9', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0', '2026-12-16 17:19:30.088'),
	('69e1979d-4a00-4747-9475-a20ca99ef3bf', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'b75c32896030f439816eac9bb11d5834d461db1fb6d047d547585d6ef5773ed4', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-16 17:00:31.448'),
	('de2541cc-3ecb-44be-828e-173b329e752c', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '904f9477470ee11e69a0a2cd5aa48ab2b5e01152dd63d90ca0950a0d73279947', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-16 17:14:32.639');

-- Exportiere Struktur von Tabelle fraktionsverwaltung.topics
CREATE TABLE IF NOT EXISTS `topics` (
  `id` varchar(36) NOT NULL,
  `title` varchar(180) NOT NULL,
  `description` text NOT NULL,
  `image_urls` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`image_urls`)),
  `links` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`links`)),
  `is_completed` tinyint(1) NOT NULL DEFAULT 0,
  `completed_at` datetime(3) DEFAULT NULL,
  `assigned_to_id` varchar(36) DEFAULT NULL,
  `created_by_id` varchar(36) NOT NULL,
  `completed_by_id` varchar(36) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `topics_is_completed_idx` (`is_completed`),
  KEY `topics_assigned_to_id_idx` (`assigned_to_id`),
  KEY `topics_created_by_id_idx` (`created_by_id`),
  KEY `topics_completed_at_idx` (`completed_at`),
  KEY `topics_completed_by_id_fkey` (`completed_by_id`),
  CONSTRAINT `topics_assigned_to_id_fkey` FOREIGN KEY (`assigned_to_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `topics_completed_by_id_fkey` FOREIGN KEY (`completed_by_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `topics_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Exportiere Daten aus Tabelle fraktionsverwaltung.topics: ~2 rows (ungefähr)
INSERT INTO `topics` (`id`, `title`, `description`, `image_urls`, `links`, `is_completed`, `completed_at`, `assigned_to_id`, `created_by_id`, `completed_by_id`, `created_at`, `updated_at`) VALUES
	('00b87b64-1875-44e5-b9ae-bdfce58de900', 'test', 'Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est Lorem ipsum dolor sit amet. Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est Lorem ipsum dolor sit amet. Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est Lorem ipsum dolor sit amet.  \n\nDuis autem vel eum iriure dolor in hendrerit in vulputate velit esse molestie consequat, vel illum dolore eu feugiat nulla facilisis at vero eros et accumsan et iusto odio dignissim qui blandit praesent luptatum zzril delenit augue duis dolore te feugait nulla facilisi. Lorem ipsum dolor sit amet, consectetuer adipiscing elit, sed diam nonummy nibh euismod tincidunt ut laoreet dolore magna aliquam erat volutpat.  \n\nUt wisi enim ad minim veniam, quis nostrud exerci tation ullamcorper suscipit lobortis nisl ut aliquip ex ea commodo consequat. Duis autem vel eum iriure dolor in hendrerit in vulputate velit esse molestie consequat,', '["/uploads/topics/4733bcf9-be61-4f1c-9c09-1b6afcd577b9.webp"]', '[]', 1, '2026-12-09 15:40:56.923', NULL, 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '2026-12-09 15:40:27.897', '2026-12-09 15:40:56.925'),
	('a289c376-44cb-489c-8f78-b7bb97b177f1', 'MD Themen', '- Schönheitsklinik ins MD mit einbinden ( RP ) \n- Einlieferungspunkte nochmal kontrollieren waren zum Ende verbuggt.\n- Frakmedics nur einsetzbar machen wenn keine Medics da sind bzw eine gewisse anzahl an medics - nichts zu tun durch die Frakmedics\n- Klare Regelung zum Aufheben in Fights \n- Fraksperren absitzen im MD ( z.B Aktive Stunden im MD haben müssen um Fsperre abzusitzen ) \n- MD Autos - ab bestimmten Rang ausparken können wenn möglich.', '[]', '[]', 1, '2026-12-09 15:42:17.346', NULL, 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'dee8f4dc-877d-43ee-8948-348ba7e0dc54', '2026-12-09 15:39:05.286', '2026-12-09 15:42:17.348');

-- Exportiere Struktur von Tabelle fraktionsverwaltung.users
CREATE TABLE IF NOT EXISTS `users` (
  `id` varchar(36) NOT NULL,
  `username` varchar(64) NOT NULL,
  `display_name` varchar(100) NOT NULL,
  `discord_id` varchar(32) DEFAULT NULL,
  `password_hash` varchar(255) NOT NULL,
  `avatar_url` varchar(255) DEFAULT '/default-avatar.svg',
  `background_url` varchar(255) DEFAULT 'preset:cold-midnight',
  `role_level` int(11) NOT NULL DEFAULT 1,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_username_key` (`username`),
  UNIQUE KEY `users_discord_id_key` (`discord_id`),
  KEY `users_role_level_idx` (`role_level`),
  KEY `users_is_active_idx` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Exportiere Daten aus Tabelle fraktionsverwaltung.users: ~2 rows (ungefähr)
INSERT INTO `users` (`id`, `username`, `display_name`, `discord_id`, `password_hash`, `avatar_url`, `background_url`, `role_level`, `is_active`, `created_at`, `updated_at`) VALUES
	('23ac3145-8d7b-4bf9-bf97-1d9f32347cae', 'Ali_Test2', 'Test', '415123690426990602', 'DISCORD_ONLY_b68427b331803a12629297d01471250d8523989036360f8886f8cfcf2c214486', 'https://cdn.discordapp.com/avatars/415123690426990602/841e78c20c3c3484382eead764a85ca4.png?size=256', 'preset:cold-midnight', 2, 1, '2026-12-09 17:19:19.720', '2026-12-09 17:19:29.957'),
	('dee8f4dc-877d-43ee-8948-348ba7e0dc54', 'leitung', 'Ali', '696196468327055521', '$argon2id$v=19$m=65536,t=3,p=4$pzUI37U1NQoFwqbdLkyvyA$Fn+Sj0qLVW2XSI8heKR2POnFMwEwbhd6EqWlmDpvn2I', '/uploads/avatars/e900f142-ccc3-448b-8c82-11b8ce0e4a48.webp', '/uploads/backgrounds/1373195d-05b1-42af-86cd-e0adf47e90e2.webp', 3, 1, '2026-12-09 15:15:43.259', '2026-12-09 17:15:55.510');

/*!40103 SET TIME_ZONE=IFNULL(@OLD_TIME_ZONE, 'system') */;
/*!40101 SET SQL_MODE=IFNULL(@OLD_SQL_MODE, '') */;
/*!40014 SET FOREIGN_KEY_CHECKS=IFNULL(@OLD_FOREIGN_KEY_CHECKS, 1) */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40111 SET SQL_NOTES=IFNULL(@OLD_SQL_NOTES, 1) */;
