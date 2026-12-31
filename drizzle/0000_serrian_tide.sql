-- The complete Serrian Tide database: every table, rule and starting row.
-- Later changes go in new files made with `npm run db:generate`. Never edit this one once a real site has used it.
SET LOCAL check_function_bodies = off;
--> statement-breakpoint
-- Fixed choices
CREATE TYPE "public"."serrian_role" AS ENUM('admin', 'god', 'player');
--> statement-breakpoint
CREATE TYPE "public"."campaign_currency_system" AS ENUM('Credits', 'Derived Currency');
--> statement-breakpoint
CREATE TYPE "public"."campaign_fate_point_method" AS ENUM('Assigned', 'Rolled');
--> statement-breakpoint
CREATE TYPE "public"."campaign_system" AS ENUM('Tier 1', 'Tier 2', 'Tier 3', 'Spellcraft', 'Talismanism', 'Faith', 'Psyonics', 'Special Abilities', 'Bardic Resonance', 'Derived Abilities');
--> statement-breakpoint
CREATE TYPE "public"."chat_message_status" AS ENUM('active', 'deleted');
--> statement-breakpoint
CREATE TYPE "public"."chat_room_scope" AS ENUM('global', 'campaign', 'direct');
--> statement-breakpoint
CREATE TYPE "public"."character_derived_ability_acquisition_method" AS ENUM('learned', 'awarded');
--> statement-breakpoint
CREATE TYPE "public"."derived_ability_acquisition_type" AS ENUM('automatic', 'learned', 'awarded');
--> statement-breakpoint
CREATE TYPE "public"."derived_ability_activation_type" AS ENUM('passive', 'activated', 'reaction', 'triggered');
--> statement-breakpoint
CREATE TYPE "public"."derived_ability_requirement_scope" AS ENUM('acquisition', 'live');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_called_check_source_kind" AS ENUM('attribute', 'skill');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_called_check_status" AS ENUM('pending', 'answered', 'requires-god-ruling', 'resolved', 'cancelled', 'superseded');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_effect_duration_binding_status" AS ENUM('active', 'expired', 'closed');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_encounter_action_declaration_status" AS ENUM('draft', 'locked', 'committed', 'rolling-ready', 'rolling', 'awaiting-god-ruling', 'resolved', 'cancelled', 'interrupted', 'abandoned');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_encounter_action_resolution_status" AS ENUM('pending', 'resolved', 'cancelled', 'needs-ruling');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_encounter_action_source_kind" AS ENUM('weapon', 'creature-attack', 'race-natural-attack', 'spell', 'item', 'creature-ability', 'derived-ability', 'skill', 'attribute', 'no-roll', 'manual');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_encounter_effect_plan_status" AS ENUM('calculated', 'requires-god-ruling', 'approved', 'applied', 'partially-applied', 'declined', 'cancelled', 'superseded', 'application-failed');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_encounter_effect_status" AS ENUM('calculated', 'requires-god-ruling', 'approved', 'applied', 'declined', 'manual-resolved', 'application-failed');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_encounter_initiative_participant_status" AS ENUM('active', 'holding', 'passed', 'suspended');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_encounter_initiative_status" AS ENUM('active', 'closed');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_encounter_pending_action_status" AS ENUM('active', 'interrupted', 'completed', 'abandoned', 'ended');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_encounter_reaction_status" AS ENUM('declared', 'resolved', 'cancelled', 'needs-ruling');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_encounter_reaction_type" AS ENUM('dodge', 'block', 'parry', 'no-reaction', 'tackle', 'intervention');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_encounter_responder_opportunity_source" AS ENUM('initiative', 'god-exception');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_encounter_responder_opportunity_status" AS ENUM('pending', 'response-declared', 'declined', 'ineligible', 'cancelled');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_encounter_reward_kind" AS ENUM('experience');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_encounter_status" AS ENUM('planned', 'active', 'completed');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_encounter_type" AS ENUM('combat', 'social', 'exploration', 'chase', 'hazard', 'other');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_high_low_mode" AS ENUM('neutral', 'player-calls-rolls', 'player-calls-god-rolls');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_high_low_side" AS ENUM('low', 'high');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_player_ruling_request_status" AS ENUM('pending', 'clarification-requested', 'approved', 'rejected', 'cancelled');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_player_ruling_request_type" AS ENUM('manual-action', 'called-shot', 'weapon-distance', 'ally-defense', 'tackle', 'intervention', 'firearm-preparation');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_roll_amendment_kind" AS ENUM('correction', 'void', 'ruling');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_roll_method" AS ENUM('random', 'entered');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_roll_purpose" AS ENUM('free', 'attribute', 'skill', 'attack', 'defense', 'ability', 'other');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_roll_status" AS ENUM('recorded', 'voided');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_roll_visibility" AS ENUM('table', 'private', 'god-only');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_scene_status" AS ENUM('planned', 'active', 'completed');
--> statement-breakpoint
CREATE TYPE "public"."campaign_session_status" AS ENUM('planned', 'active', 'completed');
--> statement-breakpoint
CREATE TYPE "public"."shop_commerce_operation_kind" AS ENUM('submit-purchase', 'submit-sale', 'god-purchase', 'approve-request', 'reject-request', 'accept-terms', 'cancel-request', 'give-money', 'character-balance-correction', 'shop-balance-correction');
--> statement-breakpoint
CREATE TYPE "public"."shop_money_event_kind" AS ENUM('purchase-character-debit', 'purchase-shop-credit', 'sale-shop-debit', 'sale-character-credit', 'grant-character-credit', 'character-balance-correction', 'shop-balance-correction');
--> statement-breakpoint
CREATE TYPE "public"."shop_resale_instance_status" AS ENUM('in-stock', 'sold');
--> statement-breakpoint
CREATE TYPE "public"."shop_transaction_kind" AS ENUM('purchase', 'sale');
--> statement-breakpoint
CREATE TYPE "public"."shop_transaction_request_kind" AS ENUM('purchase', 'sale');
--> statement-breakpoint
CREATE TYPE "public"."shop_transaction_request_status" AS ENUM('pending', 'owner-review', 'completed', 'rejected', 'cancelled');
--> statement-breakpoint
CREATE TYPE "public"."shop_visit_member_exit_kind" AS ENUM('player-left', 'god-removed', 'visit-ended', 'lifecycle-ended', 'permission-lost');
--> statement-breakpoint
CREATE TYPE "public"."shop_visit_member_status" AS ENUM('active', 'ended');
--> statement-breakpoint
CREATE TYPE "public"."shop_visit_mode" AS ENUM('roleplay', 'shopping');
--> statement-breakpoint
CREATE TYPE "public"."shop_visit_placement_kind" AS ENUM('town', 'independent');
--> statement-breakpoint
CREATE TYPE "public"."shop_visit_status" AS ENUM('active', 'ended');
--> statement-breakpoint
CREATE TYPE "public"."tabletop_source_use_status" AS ENUM('pending', 'approved', 'rejected', 'cancelled', 'completed');
--> statement-breakpoint
-- Functions
CREATE OR REPLACE FUNCTION public.artwork_construction_version_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE d jsonb; old_definition jsonb;
BEGIN
 IF NEW.manifest->>'version'='2' THEN
  IF jsonb_typeof(NEW.manifest->'constructions') IS DISTINCT FROM 'array' OR jsonb_array_length(NEW.manifest->'constructions') NOT BETWEEN 1 AND 32 THEN RAISE EXCEPTION 'A version-two collection needs bounded construction definitions';END IF;
  FOR d IN SELECT value FROM jsonb_array_elements(NEW.manifest->'constructions') LOOP
   IF d->>'id' !~ '^[a-f0-9-]{36}$' OR (d->>'version')::int<1 OR d->>'kind' NOT IN ('kit','template') THEN RAISE EXCEPTION 'Construction identity, version and kind are explicit';END IF;
   SELECT prior INTO old_definition FROM artwork_collection_version v CROSS JOIN LATERAL jsonb_array_elements(coalesce(v.manifest->'constructions','[]')) prior WHERE v.collection_id=NEW.collection_id AND prior->>'id'=d->>'id' ORDER BY (prior->>'version')::int DESC LIMIT 1;
   IF old_definition IS NOT NULL AND ((d->>'version')::int<(old_definition->>'version')::int OR (d->>'version')::int>(old_definition->>'version')::int+1 OR d->>'version'=old_definition->>'version' AND d<>old_definition) THEN RAISE EXCEPTION 'Construction versions are immutable and advance explicitly by one';END IF;
  END LOOP;
 END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.assert_character_special_ability_scores(character_key integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
DECLARE invalid_name text;
BEGIN
  PERFORM id FROM campaign_character WHERE id = character_key FOR UPDATE;
  WITH allocation_scores AS (
    SELECT skill_id, max(points) AS points, bool_or(special_ability_granted) AS assigned
    FROM campaign_character_skill_allocation WHERE character_id = character_key GROUP BY skill_id
  ), race_scores AS (
    SELECT l.skill_id, sum(greatest(l.value, 0)) AS points
    FROM campaign_character_profile p JOIN race_skill_links l ON l.race_id = p.race_id
    WHERE p.character_id = character_key GROUP BY l.skill_id
  )
  SELECT s.name INTO invalid_name
  FROM allocation_scores a FULL JOIN race_scores r USING (skill_id)
  JOIN skill s ON s.id = coalesce(a.skill_id, r.skill_id)
  WHERE (lower(trim(s.classification)) IN ('special ability', 'special abilities')
    AND NOT (coalesce(a.points, 0) + coalesce(r.points, 0) BETWEEN 0 AND 100))
    OR (a.assigned AND coalesce(lower(trim(s.classification)), '') NOT IN ('special ability', 'special abilities'))
  LIMIT 1;
  IF invalid_name IS NOT NULL THEN
    RAISE EXCEPTION 'Special Ability % must have a score from 0 to 100 and an assignment must reference a Special Ability.', invalid_name USING ERRCODE = '23514';
  END IF;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.atlas_source_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN RAISE EXCEPTION 'Source evidence, uses and review history are append-only; append a new review instead.'; END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.campaign_inventory_item_shop_dependency_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "shop_offering" AS "offering"
    INNER JOIN "shop" AS "owning_shop" ON "owning_shop"."id" = "offering"."shop_id"
    WHERE "offering"."campaign_id" = OLD."campaign_id"
      AND "offering"."item_id" = OLD."item_id"
      AND "offering"."enabled" = true
      AND "owning_shop"."archived_at" IS NULL
  ) THEN
    RAISE EXCEPTION 'Campaign Item authorization cannot be removed while the Item is enabled in an active Shop. Disable or remove the Shop offering first.'
      USING ERRCODE = '23503';
  END IF;
  RETURN OLD;
END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.check_artwork_collection_heads()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE c artwork_collection; m jsonb;
BEGIN
 SELECT * INTO c FROM artwork_collection WHERE id=NEW.id;
 SELECT manifest INTO m FROM artwork_collection_version WHERE collection_id=c.id AND version=c.head_version;
 IF m IS NULL OR m->>'format' IS DISTINCT FROM 'serrian-artwork-package' OR coalesce((m->>'version')::integer,0) NOT IN (1,2,3) OR m->'collection'->>'id' IS DISTINCT FROM c.id OR (m->'collection'->>'version')::integer IS DISTINCT FROM c.head_version OR jsonb_array_length(m->'assets') NOT BETWEEN (CASE WHEN m->>'version'='2' THEN 0 ELSE 1 END) AND 64 OR m->>'version'='2' AND (jsonb_typeof(m->'constructions') IS DISTINCT FROM 'array' OR jsonb_array_length(m->'constructions') NOT BETWEEN 1 AND 32) OR m->>'version'='3' AND NOT valid_sprite_collection_manifest(m) THEN RAISE EXCEPTION 'Artwork head requires its complete immutable package manifest'; END IF;
 IF (SELECT count(*) FROM artwork_collection_asset WHERE collection_id=c.id AND collection_version=c.head_version)<>jsonb_array_length(m->'assets') OR EXISTS(SELECT 1 FROM jsonb_array_elements(m->'assets') a LEFT JOIN artwork_collection_asset u ON u.collection_id=c.id AND u.collection_version=c.head_version AND u.asset_id=a->>'id' AND u.asset_version=(a->>'version')::integer LEFT JOIN atlas_pixel_artwork p ON p.asset_id=u.asset_id AND p.version=u.asset_version WHERE p.asset_id IS NULL OR p.manifest<>a) THEN RAISE EXCEPTION 'Artwork collection membership must match every exact asset version'; END IF;
 IF c.published_version IS NOT NULL AND NOT EXISTS(SELECT 1 FROM artwork_publication WHERE collection_id=c.id AND version=c.published_version) THEN RAISE EXCEPTION 'Publication requires an exact immutable receipt'; END IF;
 RETURN NULL;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.check_artwork_collection_version()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE m jsonb;
BEGIN
 SELECT manifest INTO m FROM artwork_collection_version WHERE collection_id=NEW.collection_id AND version=NEW.version;
 IF m IS NULL OR m->>'format' IS DISTINCT FROM 'serrian-artwork-package' OR coalesce((m->>'version')::integer,0) NOT IN (1,2,3) OR m->'collection'->>'id' IS DISTINCT FROM NEW.collection_id OR (m->'collection'->>'version')::integer IS DISTINCT FROM NEW.version OR jsonb_array_length(m->'assets') NOT BETWEEN (CASE WHEN m->>'version'='2' THEN 0 ELSE 1 END) AND 64 OR m->>'version'='2' AND (jsonb_typeof(m->'constructions') IS DISTINCT FROM 'array' OR jsonb_array_length(m->'constructions') NOT BETWEEN 1 AND 32) OR m->>'version'='3' AND NOT valid_sprite_collection_manifest(m) THEN RAISE EXCEPTION 'Every artwork version requires its complete immutable package manifest'; END IF;
 IF (SELECT count(*) FROM artwork_collection_asset WHERE collection_id=NEW.collection_id AND collection_version=NEW.version)<>jsonb_array_length(m->'assets') OR EXISTS(SELECT 1 FROM jsonb_array_elements(m->'assets') a LEFT JOIN artwork_collection_asset u ON u.collection_id=NEW.collection_id AND u.collection_version=NEW.version AND u.asset_id=a->>'id' AND u.asset_version=(a->>'version')::integer LEFT JOIN atlas_pixel_artwork p ON p.asset_id=u.asset_id AND p.version=u.asset_version WHERE p.asset_id IS NULL OR p.manifest<>a) THEN RAISE EXCEPTION 'Every artwork version requires exact complete asset membership'; END IF;
 RETURN NULL;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_artwork_collection_head()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Archive artwork collections; preserve historical versions'; END IF;
 IF ROW(NEW.id,NEW.owner_id,NEW.official,NEW.created_at) IS DISTINCT FROM ROW(OLD.id,OLD.owner_id,OLD.official,OLD.created_at) OR NEW.revision<>OLD.revision+1 OR NEW.head_version<OLD.head_version THEN RAISE EXCEPTION 'Artwork identity is immutable and revisions advance exactly once'; END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_artwork_library_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN RAISE EXCEPTION 'Artwork collection history, membership, publication and license receipts are immutable'; END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_artwork_operation()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Artwork operation receipts are retained'; END IF;
 IF ROW(NEW.id,NEW.actor_id,NEW.input_hash,NEW.reserved_bytes,NEW.created_at) IS DISTINCT FROM ROW(OLD.id,OLD.actor_id,OLD.input_hash,OLD.reserved_bytes,OLD.created_at) OR OLD.result IS NOT NULL OR NOT ((OLD.stage IS NULL AND NEW.stage IS NOT NULL AND NEW.result IS NULL) OR (NEW.stage IS NOT DISTINCT FROM OLD.stage AND NEW.result IS NOT NULL)) THEN RAISE EXCEPTION 'Artwork requests retain their exact original details and finish once'; END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_attached_magazine_copies()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF TG_OP = 'DELETE' OR NEW.retired_at IS DISTINCT FROM OLD.retired_at OR NEW.character_id <> OLD.character_id OR NEW.item_id <> OLD.item_id OR NEW.id <> OLD.id THEN
    IF EXISTS (SELECT 1 FROM firearm_magazine_attachment WHERE weapon_instance_id = OLD.id OR magazine_instance_id = OLD.id)
      OR EXISTS (SELECT 1 FROM magazine_inventory_operation WHERE instance_id = OLD.id AND request->>'operation' = 'combat-fill' AND result->>'status' IN ('pending','interrupted')) THEN
      RAISE EXCEPTION 'Detach the magazine or resolve its unfinished filling action before removing or transferring this copy.';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_bound_creature_identity()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE prior owned_creature_disposition%ROWTYPE; next_revision integer;
BEGIN
  SELECT * INTO prior FROM owned_creature_disposition WHERE character_id = OLD.id;
  IF FOUND THEN
    IF NEW.owner_character_id IS DISTINCT FROM OLD.owner_character_id AND prior.vessel_instance_id IS NOT NULL THEN
      RAISE EXCEPTION 'Unbind this Creature and change its travel disposition before transferring, selling, or removing ownership. Its Vessel will not move automatically.';
    END IF;
    IF NEW.campaign_id <> OLD.campaign_id OR NOT NEW.is_npc OR NEW.npc_kind <> 'creature' THEN
      RAISE EXCEPTION 'Preserve the persistent Creature identity and Campaign of its travel disposition.';
    END IF;
    IF NEW.owner_character_id IS NULL THEN
      SELECT greatest(prior.revision, coalesce(max(revision), 0)) + 1 INTO next_revision FROM companion_disposition_event WHERE character_id = OLD.id;
      INSERT INTO companion_disposition_event(campaign_id, character_id, request_key, revision, command, "before", "after")
        VALUES(OLD.campaign_id, OLD.id, 'ownership-removed:' || next_revision, next_revision,
          jsonb_build_object('operation','ownership-removed','previousOwnerCharacterId',OLD.owner_character_id), to_jsonb(prior), NULL);
      DELETE FROM owned_creature_disposition WHERE character_id = OLD.id;
    END IF;
  END IF;
  IF (NEW.campaign_id <> OLD.campaign_id OR (NEW.is_npc AND NEW.npc_kind <> 'race')) AND EXISTS (
    SELECT 1 FROM owned_creature_disposition d JOIN campaign_character c ON c.id = d.character_id WHERE c.owner_character_id = OLD.id
  ) THEN RAISE EXCEPTION 'Preserve the Character owner identity and Campaign of configured companions.'; END IF;
  IF NEW.campaign_id <> OLD.campaign_id AND EXISTS (
    SELECT 1 FROM owned_creature_disposition d JOIN campaign_character_item_instance i ON i.id = d.vessel_instance_id WHERE i.character_id = OLD.id
  ) THEN RAISE EXCEPTION 'A bound Creature Vessel must remain in its Campaign.'; END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_bound_vessel_copy()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE binding_campaign integer; next_campaign integer;
BEGIN
  SELECT campaign_id INTO binding_campaign FROM owned_creature_disposition WHERE vessel_instance_id = OLD.id;
  IF FOUND THEN
    IF TG_OP = 'DELETE' OR NEW.id <> OLD.id OR NEW.item_id <> OLD.item_id OR NEW.retired_at IS NOT NULL THEN
      RAISE EXCEPTION 'Unbind the Creature before deleting, retiring, destroying, or selling its exact Creature Vessel copy.';
    END IF;
    SELECT campaign_id INTO next_campaign FROM campaign_character WHERE id = NEW.character_id;
    IF next_campaign IS DISTINCT FROM binding_campaign THEN RAISE EXCEPTION 'A bound Creature Vessel must remain in its Campaign.'; END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_character_special_ability_scores()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  PERFORM assert_character_special_ability_scores(NEW.character_id);
  RETURN NULL;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_companion_character_identity()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF (NEW.campaign_id <> OLD.campaign_id OR NOT NEW.is_npc OR NEW.npc_kind <> 'creature') AND EXISTS (SELECT 1 FROM companion_profile WHERE character_id=OLD.id) THEN
    RAISE EXCEPTION 'Preserve the persistent Creature identity and Campaign of its Companion Profile.';
  END IF;
  IF (NEW.campaign_id <> OLD.campaign_id OR (NEW.is_npc AND NEW.npc_kind <> 'race')) AND EXISTS (
    SELECT 1 FROM companion_profile p JOIN campaign_character c ON c.id=p.character_id WHERE c.owner_character_id=OLD.id
  ) THEN RAISE EXCEPTION 'Preserve the Character owner identity and Campaign of configured companions.'; END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_companion_event_update()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN RAISE EXCEPTION 'Companion disposition history is immutable.'; END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_companion_profile_event_update()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN RAISE EXCEPTION 'Companion Profile history is immutable.'; END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_companion_profile_identity()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE individual campaign_character%ROWTYPE; owning campaign_character%ROWTYPE;
BEGIN
  IF TG_OP='UPDATE' AND (NEW.character_id <> OLD.character_id OR NEW.campaign_id <> OLD.campaign_id) THEN
    RAISE EXCEPTION 'Companion Profile individual and Campaign identity cannot change.';
  END IF;
  SELECT * INTO individual FROM campaign_character WHERE id=NEW.character_id FOR UPDATE;
  IF NOT FOUND OR NOT individual.is_npc OR individual.npc_kind <> 'creature' OR individual.campaign_id <> NEW.campaign_id THEN
    RAISE EXCEPTION 'Companion Profiles require an exact persistent Creature NPC in this Campaign.';
  END IF;
  IF individual.owner_character_id IS NULL THEN
    -- Only the nested ownership trigger may retain an unowned profile for later review.
    IF TG_OP <> 'UPDATE' OR pg_trigger_depth() < 2 OR NOT NEW.requires_owner_review OR
      (to_jsonb(NEW) - ARRAY['requires_owner_review','revision','updated_at','updated_by_user_id']) IS DISTINCT FROM
      (to_jsonb(OLD) - ARRAY['requires_owner_review','revision','updated_at','updated_by_user_id']) THEN
      RAISE EXCEPTION 'Assign a current owner before editing this Companion Profile.';
    END IF;
  ELSE
    SELECT * INTO owning FROM campaign_character WHERE id=individual.owner_character_id FOR SHARE;
    IF NOT FOUND OR owning.campaign_id <> NEW.campaign_id OR (owning.is_npc AND owning.npc_kind <> 'race') THEN
      RAISE EXCEPTION 'Companion Profile owner must be a Player Character or Race NPC in the same Campaign.';
    END IF;
  END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_companion_role_configuration()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE individual_id integer;
BEGIN
  individual_id := CASE WHEN TG_OP='DELETE' THEN OLD.character_id ELSE NEW.character_id END;
  IF EXISTS (SELECT 1 FROM companion_profile p JOIN companion_profile_role r ON r.character_id=p.character_id WHERE p.character_id=individual_id AND p.control_model IS NULL) THEN
    RAISE EXCEPTION 'Configure Control Model and Combat Preference before assigning companion roles.';
  END IF;
  RETURN NULL;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_container_profile()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE model_id integer;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.item_id <> OLD.item_id THEN RAISE EXCEPTION 'A container profile cannot change Item identity.'; END IF;
  model_id := CASE WHEN TG_OP='DELETE' THEN OLD.item_id ELSE NEW.item_id END;
  UPDATE items SET updated_at=updated_at WHERE id=model_id;
  IF TG_OP='INSERT' AND EXISTS (SELECT 1 FROM campaign_character_item WHERE item_id=model_id) THEN
    RAISE EXCEPTION 'Existing stack ownership cannot be converted automatically. Resolve it before defining this Item as a container.';
  END IF;
  IF TG_OP='DELETE' AND EXISTS (SELECT 1 FROM campaign_character_item_instance WHERE item_id=model_id) THEN
    RAISE EXCEPTION 'Keep the container profile while owned copy records exist.';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_containment_equipment()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  PERFORM lock_inventory_containment(NEW.character_id);
  IF EXISTS (SELECT 1 FROM inventory_instance_custody c JOIN campaign_character_item_instance i ON i.id=c.instance_id WHERE c.character_id=NEW.character_id AND i.equipment_state IN ('worn','wielded')) THEN RAISE EXCEPTION 'Recover this Item before marking it Worn or Wielded.'; END IF;
  IF EXISTS (SELECT 1 FROM inventory_instance_location l JOIN campaign_character_item_instance i ON i.id=l.instance_id
    WHERE l.character_id=NEW.character_id AND i.equipment_state IN ('worn','wielded')) THEN
    RAISE EXCEPTION 'Move this Item to loose before marking it Worn or Wielded; change Worn or Wielded Items to Equipped or Inactive before storing them.';
  END IF;
  IF EXISTS (SELECT 1 FROM campaign_character_item o WHERE o.character_id=NEW.character_id AND o.quantity <
    coalesce((SELECT sum(l.quantity) FROM inventory_stack_location l WHERE l.character_id=o.character_id AND l.item_id=o.item_id),0) +
    coalesce((SELECT sum(c.quantity) FROM inventory_stack_custody c WHERE c.character_id=o.character_id AND c.item_id=o.item_id),0) +
    coalesce((SELECT sum(e.quantity) FROM campaign_character_item_equipment_state e WHERE e.character_id=o.character_id AND e.item_id=o.item_id AND e.state IN ('worn','wielded')),0)) THEN
    RAISE EXCEPTION 'Worn and Wielded stack copies must stay loose. Reduce those equipment quantities before storing more copies.';
  END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_containment_instance_ownership()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE items SET updated_at=updated_at WHERE id=NEW.item_id;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' OR NEW.id <> OLD.id OR NEW.character_id <> OLD.character_id
    OR NEW.item_id <> OLD.item_id OR (OLD.retired_at IS NULL AND NEW.retired_at IS NOT NULL) THEN
    PERFORM lock_inventory_containment(OLD.character_id);
    IF EXISTS (SELECT 1 FROM inventory_instance_custody WHERE instance_id=OLD.id) THEN RAISE EXCEPTION 'Recover unavailable inventory before removing or retiring it.'; END IF;
    IF EXISTS (SELECT 1 FROM inventory_instance_location WHERE container_instance_id=OLD.id)
      OR EXISTS (SELECT 1 FROM inventory_stack_location WHERE container_instance_id=OLD.id)
      OR EXISTS (SELECT 1 FROM inventory_container_substance WHERE instance_id=OLD.id) THEN
      RAISE EXCEPTION 'Empty the container before removing or retiring its owned copy.';
    END IF;
    IF EXISTS (SELECT 1 FROM inventory_instance_location WHERE instance_id=OLD.id) THEN
      RAISE EXCEPTION 'Move this owned copy to loose before removing or retiring it.';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF NEW.item_id <> OLD.item_id THEN UPDATE items SET updated_at=updated_at WHERE id=NEW.item_id; END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_containment_stack_ownership()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE allocated_quantity bigint;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    PERFORM lock_inventory_containment(OLD.character_id);
    SELECT coalesce(sum(quantity),0) INTO allocated_quantity FROM inventory_stack_location
      WHERE character_id=OLD.character_id AND item_id=OLD.item_id;
    SELECT allocated_quantity + coalesce(sum(quantity),0) INTO allocated_quantity FROM inventory_stack_custody WHERE character_id=OLD.character_id AND item_id=OLD.item_id;
    IF allocated_quantity > 0 AND (TG_OP = 'DELETE' OR NEW.character_id <> OLD.character_id
      OR NEW.item_id <> OLD.item_id OR NEW.quantity < allocated_quantity) THEN
      RAISE EXCEPTION 'Move the allocated stack quantity to loose before removing or consuming it.';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF TG_OP = 'INSERT' OR NEW.character_id <> OLD.character_id OR NEW.item_id <> OLD.item_id THEN
    PERFORM lock_inventory_containment(NEW.character_id);
    -- Serializes catalog activation with new ownership, including stale snapshots.
    UPDATE items SET updated_at=updated_at WHERE id=NEW.item_id;
    IF EXISTS (SELECT 1 FROM container_profiles WHERE item_id=NEW.item_id) THEN
      RAISE EXCEPTION 'Containers require exact owned copies; they cannot be stack-owned.';
    END IF;
  END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_creature_vessel_profile()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE model_id integer;
BEGIN
  model_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.item_id ELSE NEW.item_id END;
  UPDATE items SET updated_at = updated_at WHERE id = model_id;
  IF TG_OP = 'UPDATE' AND NEW.item_id <> OLD.item_id THEN
    RAISE EXCEPTION 'Creature Vessel profile identity cannot change.';
  END IF;
  IF TG_OP <> 'DELETE' AND EXISTS (SELECT 1 FROM campaign_character_item WHERE item_id = model_id) THEN
    RAISE EXCEPTION 'Resolve existing quantity stacks before enabling Creature Vessel exact-copy tracking; no automatic conversion is performed.';
  END IF;
  IF (TG_OP = 'DELETE' OR NOT NEW.enabled) AND EXISTS (SELECT 1 FROM owned_creature_disposition WHERE vessel_item_id = model_id) THEN
    RAISE EXCEPTION 'Unbind owned Creatures before removing or disabling Creature Vessel capability.';
  END IF;
  IF TG_OP = 'DELETE' AND EXISTS (SELECT 1 FROM campaign_character_item_instance WHERE item_id = model_id) THEN
    RAISE EXCEPTION 'Disable Creature Vessel capability instead; retain exact-copy tracking while owned copy records exist.';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_creature_vessel_stack()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  UPDATE items SET updated_at = updated_at WHERE id = NEW.item_id;
  IF EXISTS (SELECT 1 FROM creature_vessel_profile WHERE item_id = NEW.item_id) THEN
    RAISE EXCEPTION 'Creature Vessel Items require exact owned copies, not quantity stacks.';
  END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_firearm_internal_rounds()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NEW.loaded_rounds <> 0 AND EXISTS (SELECT 1 FROM firearm_magazine_attachment WHERE weapon_instance_id = NEW.item_instance_id) THEN
    RAISE EXCEPTION 'Attached ammunition belongs to the magazine copy; the firearm cannot store a duplicate load.';
  END IF;
  RETURN NEW;
END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_firearm_magazine_attachment()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF EXISTS (SELECT 1 FROM campaign_character_item_instance WHERE id IN (NEW.weapon_instance_id, NEW.magazine_instance_id) AND retired_at IS NOT NULL)
    OR EXISTS (SELECT 1 FROM campaign_character_firearm_state WHERE item_instance_id = NEW.weapon_instance_id AND loaded_rounds <> 0) THEN
    RAISE EXCEPTION 'A magazine attachment requires active owned copies and no duplicate internal firearm load.';
  END IF;
  RETURN NEW;
END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_inventory_custody()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE allocated bigint; owned integer;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    PERFORM lock_inventory_containment(OLD.character_id);
    IF TG_OP='UPDATE' AND (NEW.character_id<>OLD.character_id OR NEW.item_id<>OLD.item_id) THEN RAISE EXCEPTION 'Custody cannot change ownership identity.'; END IF;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  PERFORM lock_inventory_containment(NEW.character_id);
  IF TG_TABLE_NAME='inventory_instance_custody' THEN
    IF TG_OP='UPDATE' AND NEW.instance_id<>OLD.instance_id THEN RAISE EXCEPTION 'Custody cannot change copy identity.'; END IF;
    IF NOT EXISTS (SELECT 1 FROM campaign_character_item_instance WHERE id=NEW.instance_id AND character_id=NEW.character_id AND item_id=NEW.item_id AND retired_at IS NULL) THEN RAISE EXCEPTION 'Choose an active owned root copy.'; END IF;
    IF EXISTS (SELECT 1 FROM inventory_instance_location WHERE instance_id=NEW.instance_id) OR EXISTS (SELECT 1 FROM firearm_magazine_attachment WHERE magazine_instance_id=NEW.instance_id) THEN RAISE EXCEPTION 'Only Loose root copies can receive custody.'; END IF;
  ELSE
    SELECT quantity INTO owned FROM campaign_character_item WHERE character_id=NEW.character_id AND item_id=NEW.item_id;
    SELECT coalesce(sum(quantity),0) INTO allocated FROM inventory_stack_location WHERE character_id=NEW.character_id AND item_id=NEW.item_id;
    SELECT allocated+coalesce(sum(quantity),0) INTO allocated FROM inventory_stack_custody WHERE character_id=NEW.character_id AND item_id=NEW.item_id AND (TG_OP='INSERT' OR id<>OLD.id);
    IF owned IS NULL OR allocated+NEW.quantity>owned THEN RAISE EXCEPTION 'Contained and unavailable quantities cannot exceed ownership.'; END IF;
  END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_inventory_location()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE owned_quantity integer; allocated_quantity bigint; parent_id integer; visited integer[] := '{}';
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM lock_inventory_containment(OLD.character_id);
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.character_id <> OLD.character_id OR NEW.item_id <> OLD.item_id) THEN
    RAISE EXCEPTION 'Location ownership cannot be transferred. Move contents to loose first.';
  END IF;
  PERFORM lock_inventory_containment(NEW.character_id);
  IF NOT EXISTS (
    SELECT 1 FROM campaign_character_item_instance c JOIN container_profiles p ON p.item_id=c.item_id
    WHERE c.id=NEW.container_instance_id AND c.character_id=NEW.character_id
      AND c.item_id=NEW.container_item_id AND c.retired_at IS NULL
  ) THEN RAISE EXCEPTION 'Choose an active, owned container copy belonging to this Character.'; END IF;

  IF TG_TABLE_NAME = 'inventory_instance_location' THEN
    IF EXISTS (SELECT 1 FROM inventory_instance_custody WHERE instance_id=NEW.instance_id) THEN RAISE EXCEPTION 'Recover this root before containing it.'; END IF;
    IF TG_OP = 'UPDATE' AND NEW.instance_id <> OLD.instance_id THEN
      RAISE EXCEPTION 'An exact location cannot change its owned copy identity.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM campaign_character_item_instance WHERE id=NEW.instance_id
      AND character_id=NEW.character_id AND item_id=NEW.item_id AND retired_at IS NULL) THEN
      RAISE EXCEPTION 'Choose an active exact copy owned by this Character.';
    END IF;
    parent_id := NEW.container_instance_id;
    WHILE parent_id IS NOT NULL LOOP
      IF parent_id = NEW.instance_id OR parent_id = ANY(visited) THEN
        RAISE EXCEPTION 'Circular containment and self-containment are not allowed.';
      END IF;
      visited := array_append(visited, parent_id);
      -- Validate every ancestor, not just the destination, and fail closed.
      IF NOT EXISTS (SELECT 1 FROM campaign_character_item_instance c JOIN container_profiles p ON p.item_id=c.item_id
        WHERE c.id=parent_id AND c.character_id=NEW.character_id AND c.retired_at IS NULL) THEN
        RAISE EXCEPTION 'Invalid containment ancestry.';
      END IF;
      SELECT container_instance_id INTO parent_id FROM inventory_instance_location
        WHERE instance_id=parent_id AND character_id=NEW.character_id;
    END LOOP;
  ELSE
    IF NEW.quantity <= 0 THEN RAISE EXCEPTION 'Contained stack quantity must be positive.'; END IF;
    SELECT quantity INTO owned_quantity FROM campaign_character_item
      WHERE character_id=NEW.character_id AND item_id=NEW.item_id;
    IF owned_quantity IS NULL THEN RAISE EXCEPTION 'This Character does not own that stack.'; END IF;
    SELECT coalesce(sum(quantity),0) INTO allocated_quantity FROM inventory_stack_location
      WHERE character_id=NEW.character_id AND item_id=NEW.item_id
        AND (TG_OP = 'INSERT' OR container_instance_id <> OLD.container_instance_id);
    SELECT allocated_quantity + coalesce(sum(quantity),0) INTO allocated_quantity FROM inventory_stack_custody WHERE character_id=NEW.character_id AND item_id=NEW.item_id;
    IF allocated_quantity + NEW.quantity > owned_quantity THEN
      RAISE EXCEPTION 'Contained quantity cannot exceed the Character''s owned stack quantity.';
    END IF;
  END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_inventory_substance()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    PERFORM lock_inventory_containment(OLD.character_id);
    IF TG_OP = 'UPDATE' AND (NEW.instance_id <> OLD.instance_id OR NEW.character_id <> OLD.character_id OR NEW.item_id <> OLD.item_id) THEN
      RAISE EXCEPTION 'Stored substance cannot change its owned container identity.';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  PERFORM lock_inventory_containment(NEW.character_id);
  IF NOT EXISTS (SELECT 1 FROM campaign_character_item_instance WHERE id=NEW.instance_id AND character_id=NEW.character_id AND item_id=NEW.item_id AND retired_at IS NULL) THEN
    RAISE EXCEPTION 'Choose an active owned container for substance storage.';
  END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_owned_creature_disposition()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE individual campaign_character%ROWTYPE; owning campaign_character%ROWTYPE; holder_campaign integer; model_enabled boolean;
BEGIN
  SELECT * INTO individual FROM campaign_character WHERE id = NEW.character_id FOR UPDATE;
  IF NOT FOUND OR NOT individual.is_npc OR individual.npc_kind <> 'creature' OR individual.owner_character_id IS NULL OR individual.campaign_id <> NEW.campaign_id THEN
    RAISE EXCEPTION 'Travel disposition requires an owned persistent Creature NPC in this Campaign.';
  END IF;
  SELECT * INTO owning FROM campaign_character WHERE id = individual.owner_character_id FOR SHARE;
  IF NOT FOUND OR owning.campaign_id <> NEW.campaign_id OR (owning.is_npc AND owning.npc_kind <> 'race') THEN
    RAISE EXCEPTION 'The Creature owner must be a Character or Race NPC in the same Campaign.';
  END IF;
  IF NEW.vessel_instance_id IS NOT NULL THEN
    SELECT enabled INTO model_enabled FROM creature_vessel_profile WHERE item_id = NEW.vessel_item_id FOR SHARE;
    IF NOT FOUND OR NOT model_enabled THEN RAISE EXCEPTION 'Choose an enabled Creature Vessel Item definition.'; END IF;
    SELECT c.campaign_id INTO holder_campaign FROM campaign_character_item_instance i
      JOIN campaign_character c ON c.id = i.character_id
      WHERE i.id = NEW.vessel_instance_id AND i.item_id = NEW.vessel_item_id AND i.retired_at IS NULL FOR UPDATE OF i;
    IF NOT FOUND OR holder_campaign <> NEW.campaign_id THEN
      RAISE EXCEPTION 'Choose an active exact Creature Vessel copy in the same Campaign.';
    END IF;
  END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_special_ability_grant_scores()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE character_key integer; ability_key integer; invalid_name text;
BEGIN
  IF TG_TABLE_NAME = 'skill' THEN ability_key := NEW.id; ELSE ability_key := NEW.skill_id; END IF;
  SELECT s.name INTO invalid_name FROM skill s
  WHERE s.id = ability_key AND lower(trim(s.classification)) IN ('special ability', 'special abilities')
    AND EXISTS (SELECT 1 FROM race_skill_links l WHERE l.skill_id = s.id GROUP BY l.race_id HAVING sum(greatest(l.value, 0)) > 100);
  IF invalid_name IS NOT NULL THEN
    RAISE EXCEPTION 'Race-granted Special Ability % must have a score from 0 to 100.', invalid_name USING ERRCODE = '23514';
  END IF;
  FOR character_key IN
    SELECT character_id FROM campaign_character_skill_allocation WHERE skill_id = ability_key
    UNION
    SELECT p.character_id FROM campaign_character_profile p JOIN race_skill_links l ON l.race_id = p.race_id WHERE l.skill_id = ability_key
    ORDER BY character_id
  LOOP
    PERFORM assert_character_special_ability_scores(character_key);
  END LOOP;
  RETURN NULL;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.guard_verification_deleted_user_reference()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  -- A live User value gets a row-key lock. Account deletion therefore either
  -- waits for this verification write and removes it, or wins first and makes
  -- this write continue through the permanent-deletion audit check below.
  PERFORM 1
  FROM public."user"
  WHERE "id" = NEW."value"
  FOR KEY SHARE;

  IF NOT FOUND AND EXISTS (
    SELECT 1
    FROM public."lifecycle_audit_event"
    WHERE "entity_kind" = 'user-account'
      AND "action" = 'delete'
      AND "target_id" = NEW."value"
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23503',
      MESSAGE = 'verification value references a permanently deleted User account',
      CONSTRAINT = 'verification_value_deleted_user_guard';
  END IF;

  RETURN NEW;
END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.lock_inventory_containment(owner_id integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
  UPDATE campaign_character SET updated_at = updated_at WHERE id = owner_id;
  -- Parent deletion may already have removed the root during an ordinary cascade.
  -- Ownership/location foreign keys and removal guards still protect contents.
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.mark_companion_profile_owner_review()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE prior companion_profile%ROWTYPE; changed companion_profile%ROWTYPE; role_data jsonb;
BEGIN
  IF NEW.owner_character_id IS NOT DISTINCT FROM OLD.owner_character_id THEN RETURN NEW; END IF;
  SELECT * INTO prior FROM companion_profile WHERE character_id=NEW.id FOR UPDATE;
  IF NOT FOUND THEN RETURN NEW; END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(r) - 'character_id' ORDER BY r.role),'[]'::jsonb) INTO role_data FROM companion_profile_role r WHERE r.character_id=NEW.id;
  UPDATE companion_profile SET requires_owner_review=true, revision=revision+1, updated_by_user_id=NULL, updated_at=now() WHERE character_id=NEW.id RETURNING * INTO changed;
  INSERT INTO companion_profile_event(campaign_id,character_id,request_key,revision,command,"before","after") VALUES(
    NEW.campaign_id,NEW.id,'ownership-review:' || changed.revision,changed.revision,
    jsonb_build_object('operation','ownership-review','previousOwnerCharacterId',OLD.owner_character_id,'ownerCharacterId',NEW.owner_character_id),
    to_jsonb(prior) || jsonb_build_object('roles',role_data),to_jsonb(changed) || jsonb_build_object('roles',role_data));
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.prevent_evolution_event_update()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  RAISE EXCEPTION 'Evolution history is immutable. Author a new transition instead.';
END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.prevent_form_event_update()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$ BEGIN RAISE EXCEPTION 'Form transition history is immutable.'; END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.protect_magazine_ammunition()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF EXISTS(SELECT 1 FROM campaign_character_item_instance WHERE item_id=OLD.magazine_item_id AND loaded_ammunition_item_id=OLD.ammunition_item_id AND loaded_rounds>0) THEN
    RAISE EXCEPTION 'Empty the affected magazines before removing ammunition compatibility.';
  END IF;
  IF TG_OP = 'UPDATE' THEN RETURN NEW; END IF;
  RETURN OLD;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.protect_magazine_catalog_item()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF TG_OP = 'DELETE' OR (NEW.archived_at IS NOT NULL AND OLD.archived_at IS NULL) THEN
    IF EXISTS(SELECT 1 FROM campaign_character_item_instance WHERE loaded_rounds>0 AND (item_id=OLD.id OR loaded_ammunition_item_id=OLD.id)) THEN RAISE EXCEPTION 'Empty the affected magazines before archiving or deleting their model or ammunition.'; END IF;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.record_type <> OLD.record_type AND lower(trim(OLD.record_type))='ammunition' AND EXISTS(SELECT 1 FROM magazine_ammunition WHERE ammunition_item_id=OLD.id) THEN
    RAISE EXCEPTION 'Remove magazine ammunition links before changing this ammunition definition into another item type.';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.protect_magazine_profile()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF EXISTS(SELECT 1 FROM campaign_character_item_instance WHERE item_id=OLD.item_id) THEN RAISE EXCEPTION 'Remove owned magazine copies before removing their profile.'; END IF;
    RETURN OLD;
  END IF;
  IF EXISTS(SELECT 1 FROM campaign_character_item_instance WHERE item_id=NEW.item_id AND loaded_rounds>NEW.capacity_rounds) THEN RAISE EXCEPTION 'Empty the affected magazines before reducing capacity.'; END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.protect_owned_magazine()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE capacity integer;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.loaded_rounds > 0 THEN RAISE EXCEPTION 'Empty the magazine before deleting its copy.'; END IF;
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.loaded_rounds > 0 AND (NEW.item_id <> OLD.item_id OR NEW.character_id <> OLD.character_id OR NEW.retired_at IS NOT NULL) THEN
    RAISE EXCEPTION 'Empty the magazine before selling, transferring, or retiring its copy.';
  END IF;
  IF NEW.loaded_rounds > 0 THEN
    SELECT capacity_rounds INTO capacity FROM magazine_profiles WHERE item_id = NEW.item_id;
    IF capacity IS NULL OR NEW.loaded_rounds > capacity OR NOT EXISTS(SELECT 1 FROM magazine_ammunition WHERE magazine_item_id=NEW.item_id AND ammunition_item_id=NEW.loaded_ammunition_item_id) THEN
      RAISE EXCEPTION 'Magazine contents exceed capacity or use incompatible ammunition.';
    END IF;
  END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.shop_assert_offering_item_eligible()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  "must_validate" boolean := false;
BEGIN
  IF TG_OP = 'INSERT' THEN
    "must_validate" := true;
  ELSE
    "must_validate" := NEW."item_id" IS DISTINCT FROM OLD."item_id"
      OR NEW."campaign_id" IS DISTINCT FROM OLD."campaign_id"
      OR (NEW."enabled" = true AND OLD."enabled" = false);
  END IF;

  IF "must_validate" AND NOT EXISTS (
    SELECT 1
    FROM "campaign_inventory_item" AS "authorization"
    INNER JOIN "items" AS "catalog_item"
      ON "catalog_item"."id" = "authorization"."item_id"
    WHERE "authorization"."campaign_id" = NEW."campaign_id"
      AND "authorization"."item_id" = NEW."item_id"
      AND "catalog_item"."archived_at" IS NULL
      AND "catalog_item"."catalog_scope" IN ('equipment', 'inventory')
  ) THEN
    RAISE EXCEPTION 'Shop offerings must use an active Equipment or Inventory Item authorized by the same Campaign.'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.shop_assert_staff_npc_eligible()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM "campaign_character" AS "candidate"
    WHERE "candidate"."id" = NEW."npc_character_id"
      AND "candidate"."campaign_id" = NEW."campaign_id"
      AND "candidate"."is_npc" = true
      AND "candidate"."npc_kind" IN ('race', 'creature')
      AND "candidate"."npc_build_mode" IN ('simple', 'detailed')
      AND "candidate"."archived_at" IS NULL
  ) THEN
    RAISE EXCEPTION 'Shop staff must be an active persistent Race or Creature NPC from the same Campaign.'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.shop_restore_offering_eligibility_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF OLD."archived_at" IS NOT NULL AND NEW."archived_at" IS NULL AND EXISTS (
    SELECT 1
    FROM "shop_offering" AS "offering"
    LEFT JOIN "campaign_inventory_item" AS "authorization"
      ON "authorization"."campaign_id" = NEW."campaign_id"
      AND "authorization"."item_id" = "offering"."item_id"
    INNER JOIN "items" AS "catalog_item" ON "catalog_item"."id" = "offering"."item_id"
    WHERE "offering"."shop_id" = NEW."id"
      AND "offering"."enabled" = true
      AND ("authorization"."item_id" IS NULL OR "catalog_item"."archived_at" IS NOT NULL)
  ) THEN
    RAISE EXCEPTION 'This Shop cannot be restored until every enabled offering is active and Campaign-authorized.'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.town_assert_npc_association_eligible()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM "town" AS "candidate_town"
    INNER JOIN "campaign_character" AS "candidate_npc"
      ON "candidate_npc"."id" = NEW."npc_character_id"
      AND "candidate_npc"."campaign_id" = NEW."campaign_id"
    WHERE "candidate_town"."id" = NEW."town_id"
      AND "candidate_town"."campaign_id" = NEW."campaign_id"
      AND "candidate_town"."archived_at" IS NULL
      AND "candidate_npc"."is_npc" = true
      AND "candidate_npc"."npc_kind" IN ('race', 'creature')
      AND "candidate_npc"."npc_build_mode" IN ('simple', 'detailed')
      AND "candidate_npc"."archived_at" IS NULL
  ) THEN
    RAISE EXCEPTION 'Town NPC associations require an active persistent Race or Creature NPC from the same Campaign.'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.town_assert_place_parent_editable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM "town" AS "candidate_town"
    WHERE "candidate_town"."id" = NEW."town_id"
      AND "candidate_town"."campaign_id" = NEW."campaign_id"
      AND "candidate_town"."archived_at" IS NULL
  ) THEN
    RAISE EXCEPTION 'Town places require an active parent Town in the same Campaign.'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.town_assert_shop_membership_eligible()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM "town" AS "candidate_town"
    INNER JOIN "shop" AS "candidate_shop"
      ON "candidate_shop"."id" = NEW."shop_id"
      AND "candidate_shop"."campaign_id" = NEW."campaign_id"
    WHERE "candidate_town"."id" = NEW."town_id"
      AND "candidate_town"."campaign_id" = NEW."campaign_id"
      AND "candidate_town"."archived_at" IS NULL
      AND "candidate_shop"."archived_at" IS NULL
  ) THEN
    RAISE EXCEPTION 'Town Shop membership requires an active Town and active Shop from the same Campaign.'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.valid_sprite_collection_manifest(manifest jsonb)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE STRICT
AS $function$
 SELECT CASE WHEN jsonb_typeof(manifest->'assets')='array' THEN
   jsonb_array_length(manifest->'assets') BETWEEN 1 AND 64
   AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(manifest->'assets') asset
                  WHERE jsonb_typeof(asset->'sprite') IS DISTINCT FROM 'object')
 ELSE false END
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.verify_active_form_entry()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM form_transition_event WHERE id=NEW.entry_event_id AND character_id=NEW.character_id AND operation='enter') OR EXISTS(SELECT 1 FROM form_transition_event WHERE entered_event_id=NEW.entry_event_id) THEN
    RAISE EXCEPTION 'Active Form must reference an unreturned entry for this exact individual.';
  END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.verify_evolution_return_provenance()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  original RECORD;
  original_source integer;
  original_destination integer;
  return_source integer;
  return_destination integer;
BEGIN
  IF NEW.operation <> 'return' THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'race_evolution_events' THEN
    SELECT * INTO original FROM race_evolution_events WHERE id = NEW.reverses_event_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Original Race Evolution event is missing.'; END IF;
    original_source := original.source_race_id; original_destination := original.destination_race_id;
    return_source := NEW.source_race_id; return_destination := NEW.destination_race_id;
  ELSE
    SELECT * INTO original FROM creature_evolution_events WHERE id = NEW.reverses_event_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Original Creature Evolution event is missing.'; END IF;
    original_source := original.source_creature_id; original_destination := original.destination_creature_id;
    return_source := NEW.source_creature_id; return_destination := NEW.destination_creature_id;
  END IF;
  IF original.operation <> 'evolution' OR original.character_id <> NEW.character_id
    OR original.campaign_id <> NEW.campaign_id OR original.path_id <> NEW.path_id
    OR original.path_version <> NEW.path_version OR original_source <> return_destination
    OR original_destination <> return_source THEN
    RAISE EXCEPTION 'Return must reverse the exact forward Evolution for the same individual and Campaign.';
  END IF;
  RETURN NEW;
END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.verify_form_transition_event()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE r form_transition_request%ROWTYPE; original form_transition_event%ROWTYPE; individual campaign_character%ROWTYPE;
BEGIN
  SELECT * INTO r FROM form_transition_request WHERE id=NEW.request_id;
  SELECT * INTO individual FROM campaign_character WHERE id=NEW.character_id;
  IF r.id IS NULL OR individual.id IS NULL OR r.character_id<>NEW.character_id OR r.campaign_id<>NEW.campaign_id OR individual.campaign_id<>NEW.campaign_id OR r.operation<>NEW.operation OR r.status<>'pending' THEN
    RAISE EXCEPTION 'Form event must complete the exact pending request and individual.';
  END IF;
  IF (NEW.owner_kind='creature') <> (individual.is_npc AND individual.npc_kind='creature') THEN RAISE EXCEPTION 'Form owner type does not match the individual.'; END IF;
  IF NEW.operation='return' THEN
    SELECT * INTO original FROM form_transition_event WHERE id=NEW.entered_event_id;
    IF original.id IS NULL OR original.operation<>'enter' OR original.character_id<>NEW.character_id OR original.campaign_id<>NEW.campaign_id OR original.owner_kind<>NEW.owner_kind OR original.form_key<>NEW.form_key OR original.source_hash<>NEW.source_hash OR original.source_race_id IS DISTINCT FROM NEW.source_race_id OR original.race_form_id IS DISTINCT FROM NEW.race_form_id OR original.source_creature_id IS DISTINCT FROM NEW.source_creature_id OR original.creature_form_id IS DISTINCT FROM NEW.creature_form_id OR NOT EXISTS(SELECT 1 FROM campaign_character_active_form WHERE character_id=NEW.character_id AND entry_event_id=original.id) THEN
      RAISE EXCEPTION 'Return to Normal must end the exact current Form entry.';
    END IF;
  ELSIF EXISTS(SELECT 1 FROM campaign_character_active_form WHERE character_id=NEW.character_id) THEN RAISE EXCEPTION 'Return to Normal before entering another Form.';
  END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.verify_form_use_reset_event()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM campaign_character c WHERE c.id=NEW.character_id AND c.campaign_id=NEW.campaign_id)
    OR (NEW.after_entry_event_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM form_transition_event e WHERE e.id=NEW.after_entry_event_id AND e.character_id=NEW.character_id AND e.operation='enter')) THEN
    RAISE EXCEPTION 'Form refresh must retain its exact individual and Campaign provenance.';
  END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_access_audit_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  RAISE EXCEPTION 'World access audit records are immutable';
END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_campaign_audit_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$ BEGIN RAISE EXCEPTION 'Association audit history is immutable'; END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_campaign_context_available(target_context_id text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
 SELECT exists(
   select 1 from world_campaign_context c join campaign p on p.id=c.campaign_id
   join world w on w.id=c.world_id join world_timeline t on t.id=c.timeline_id and t.world_id=w.id
   left join world_campaign_continuity x on x.context_id=c.id left join world local_world on local_world.id=x.world_id
   where c.id=$1 and c.removed_at is null and p.archived_at is null and p.created_by_user_id=c.creator_id
     and ((x.context_id is null and w.owner_id=c.creator_id and w.archived_at is null and t.archived_at is null)
       or (x.context_id is not null and local_world.owner_id=c.creator_id and local_world.archived_at is null))
 );
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_campaign_context_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Remove associations without deleting retained context history'; END IF;
  IF TG_OP='UPDATE' THEN
    IF NEW.id<>OLD.id OR NEW.world_id<>OLD.world_id OR NEW.campaign_id<>OLD.campaign_id OR NEW.timeline_id<>OLD.timeline_id OR NEW.creator_id<>OLD.creator_id OR NEW.created_at<>OLD.created_at THEN RAISE EXCEPTION 'Association identity is immutable'; END IF;
    IF NEW.revision<>OLD.revision+1 THEN RAISE EXCEPTION 'Association revision must advance exactly once'; END IF;
    IF OLD.removed_at IS NULL AND NEW.removed_at IS NOT NULL AND EXISTS(select 1 from world_campaign_home where context_id=OLD.id) THEN RAISE EXCEPTION 'Explicitly clear or replace the home before removing its association'; END IF;
  END IF;
  IF TG_OP='INSERT' THEN
    IF NOT EXISTS(
      select 1 from world w join campaign c on c.id=NEW.campaign_id join world_timeline t on t.id=NEW.timeline_id and t.world_id=w.id
      where w.id=NEW.world_id and c.created_by_user_id=NEW.creator_id and w.archived_at is null and c.archived_at is null and t.archived_at is null
        and exists(select 1 from user_role ur where ur.user_id=NEW.creator_id and ur.role in ('god','admin'))
        and (w.owner_id=NEW.creator_id or coalesce((select (a.after_state->>'isCanon')::boolean from world_access_audit a where a.world_id=w.id and a.action='world-canon' and a.outcome='accepted' order by (a.after_state->>'revision')::integer desc limit 1),false)
          or exists(select 1 from world_usage_grant g where g.world_id=w.id and g.recipient_id=NEW.creator_id and g.state='active'))
    ) THEN RAISE EXCEPTION 'An active owned Campaign, same-World timeline and independent World usage entitlement are required'; END IF;
  ELSIF OLD.removed_at IS NOT NULL AND NEW.removed_at IS NULL THEN
    IF EXISTS(select 1 from world_campaign_continuity where context_id=NEW.id) THEN
      IF NOT EXISTS(select 1 from campaign c join world_campaign_continuity x on x.context_id=NEW.id join world w on w.id=x.world_id where c.id=NEW.campaign_id and c.created_by_user_id=NEW.creator_id and c.archived_at is null and w.owner_id=NEW.creator_id and w.archived_at is null) THEN RAISE EXCEPTION 'Restore the owned Campaign and its independent World before restoring this context'; END IF;
    ELSE
      IF NOT EXISTS(select 1 from world w join campaign c on c.id=NEW.campaign_id join world_timeline t on t.id=NEW.timeline_id and t.world_id=w.id where w.id=NEW.world_id and w.owner_id=NEW.creator_id and c.created_by_user_id=NEW.creator_id and w.archived_at is null and c.archived_at is null and t.archived_at is null) THEN RAISE EXCEPTION 'An active same-owner legacy context is required'; END IF;
    END IF;
  END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_campaign_pointer_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE context_row world_campaign_context;
BEGIN
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Clear authoring designations without deleting their revision history'; END IF;
  IF TG_OP='UPDATE' AND NEW.revision<>OLD.revision+1 THEN RAISE EXCEPTION 'Context designation revision must advance exactly once'; END IF;
  IF TG_OP='UPDATE' THEN
    IF TG_TABLE_NAME='world_campaign_home' THEN
      IF NEW.campaign_id<>OLD.campaign_id THEN RAISE EXCEPTION 'Home Campaign identity is immutable'; END IF;
    ELSE
      IF NEW.user_id<>OLD.user_id THEN RAISE EXCEPTION 'Authoring creator identity is immutable'; END IF;
    END IF;
  END IF;
  IF NEW.context_id IS NOT NULL THEN
    SELECT * INTO context_row FROM world_campaign_context WHERE id=NEW.context_id;
    IF NOT FOUND OR context_row.removed_at IS NOT NULL THEN RAISE EXCEPTION 'Choose an available association'; END IF;
    IF TG_TABLE_NAME='world_campaign_home' THEN
      IF context_row.campaign_id<>NEW.campaign_id THEN RAISE EXCEPTION 'Home must belong to this Campaign'; END IF;
    ELSE
      IF context_row.creator_id<>NEW.user_id THEN RAISE EXCEPTION 'Authoring selection must belong to this creator'; END IF;
    END IF;
    IF NOT world_campaign_context_available(NEW.context_id) THEN RAISE EXCEPTION 'Choose an active authorized context'; END IF;
  END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_collaboration_author(world_identity text, author_identity text, required_scopes text[])
 RETURNS boolean
 LANGUAGE sql
AS $function$
 SELECT EXISTS(SELECT 1 FROM world w WHERE w.id=world_identity AND w.archived_at IS NULL AND (
   w.owner_id=author_identity OR EXISTS(
     SELECT 1 FROM world_access_participant p JOIN world_editor_lease l ON l.world_id=p.world_id AND l.holder_id=p.user_id
     JOIN "session" s ON s.id=l.session_id AND s.user_id=l.holder_id
     WHERE p.world_id=w.id AND p.user_id=author_identity AND p.state='active' AND p.role='editor' AND p.scopes ?& required_scopes
       AND l.expires_at>clock_timestamp() AND s.expires_at AT TIME ZONE 'UTC'>clock_timestamp()
       AND EXISTS(SELECT 1 FROM user_role r WHERE r.user_id=author_identity AND r.role IN ('god','admin','player'))
   )
 ));
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_collaboration_lore_scope(family text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
 SELECT CASE WHEN family='individual' THEN 'individuals' WHEN family='story' THEN 'stories'
 WHEN family IN ('polity','government','institution','office','appointment','claim','agreement','conflict') THEN 'politics'
 WHEN family IN ('organization','organizationRole','membership','assignment','network') THEN 'organizations'
 WHEN family IN ('cosmicFramework','realm','celestial','cosmicPrinciple','cosmicConnection','skyCycle','skyObservation','skyCalendarLink') THEN 'cosmology'
 WHEN family IN ('species','people','origin','relationship','culture','civilization','language','population','belief','tradition') THEN 'peoples' ELSE 'unreviewed' END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_continuity_content_revision()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
 UPDATE world_campaign_continuity SET revision=revision+1,name=NEW.name,description=NEW.description WHERE world_id=NEW.id;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_continuity_entrance_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
 IF NEW.continuity_entrance THEN
  IF NOT EXISTS(SELECT 1 FROM world_gameplay_mapping m JOIN world_campaign_context c ON c.id=m.context_id JOIN campaign p ON p.id=c.campaign_id WHERE m.family='shop' AND m.shop_id=NEW.shop_id AND m.campaign_id=NEW.campaign_id AND c.removed_at IS NULL AND p.archived_at IS NULL) OR EXISTS(SELECT 1 FROM town_shop_membership e WHERE e.shop_id=NEW.shop_id AND NOT e.continuity_entrance AND e.id<>NEW.id) THEN RAISE EXCEPTION 'Multiple entrances require one explicitly mapped continuity Shop'; END IF;
 ELSIF EXISTS(SELECT 1 FROM town_shop_membership e WHERE e.shop_id=NEW.shop_id AND e.id<>NEW.id AND e.continuity_entrance) THEN RAISE EXCEPTION 'Legacy Shop membership remains exclusive; use reviewed continuity entrances'; END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_continuity_initialization_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NOT EXISTS(
    select 1 from world_campaign_continuity x join world_source_release r on r.id=x.release_id join world w on w.id=NEW.world_id
    join world local_world on local_world.id=x.world_id join campaign c on c.id=NEW.campaign_id
    where x.context_id=NEW.id and r.world_id=NEW.world_id and r.timeline_id=NEW.timeline_id
      and x.world_id<>NEW.world_id and local_world.owner_id=NEW.creator_id and c.created_by_user_id=NEW.creator_id
      and (w.owner_id=NEW.creator_id or r.published and (
        r.scope='ordinary' and coalesce((select (a.after_state->>'isCanon')::boolean from world_access_audit a where a.world_id=w.id and a.action='world-canon' and a.outcome='accepted' order by (a.after_state->>'revision')::integer desc limit 1),false)
        or exists(select 1 from world_usage_grant g where g.world_id=w.id and g.recipient_id=NEW.creator_id and g.state='active' and (r.scope='ordinary' or g.protected_content) and (g.release_ids='[]'::jsonb or g.release_ids ? r.id))))
      and not exists(select 1 from world_source_record sr where sr.release_id=r.id and not exists(select 1 from world_continuity_record cr where cr.context_id=x.context_id and cr.release_id=r.id and cr.source_key=sr.key and cr.source_hash=sr.hash))
  ) THEN RAISE EXCEPTION 'A complete, entitled, independently initialized World is required; bare associations cannot bypass inheritance'; END IF;
  RETURN NULL;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_continuity_unit_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Retain accepted unit checkpoints and their import history'; END IF;
 IF TG_OP='UPDATE' AND (NEW.context_id,NEW.unit_key) IS DISTINCT FROM (OLD.context_id,OLD.unit_key) THEN RAISE EXCEPTION 'Retain accepted unit identity'; END IF;
 IF NOT EXISTS(SELECT 1 FROM world_campaign_continuity x JOIN world_campaign_context c ON c.id=x.context_id JOIN world_source_release r ON r.world_id=c.world_id AND r.timeline_id=c.timeline_id WHERE x.context_id=NEW.context_id AND r.id=NEW.release_id AND EXISTS(SELECT 1 FROM world_source_record s WHERE s.release_id=r.id AND s.unit_key=NEW.unit_key)) THEN RAISE EXCEPTION 'Accepted source unit must belong to this continuity source'; END IF;
 IF NOT EXISTS(SELECT 1 FROM world_source_blob b WHERE b.hash=NEW.local_hash AND jsonb_typeof(b.payload->'rows')='object') THEN RAISE EXCEPTION 'Accepted unit requires a reproducible local comparison'; END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_gameplay_mapping_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM world_campaign_continuity x JOIN world_campaign_context c ON c.id=x.context_id JOIN campaign p ON p.id=c.campaign_id JOIN world w ON w.id=x.world_id WHERE x.context_id=NEW.context_id AND x.world_id=NEW.world_id AND c.campaign_id=NEW.campaign_id AND c.removed_at IS NULL AND p.archived_at IS NULL AND w.archived_at IS NULL AND p.created_by_user_id=NEW.actor_id AND w.owner_id=NEW.actor_id AND EXISTS(SELECT 1 FROM user_role r WHERE r.user_id=NEW.actor_id AND r.role IN ('god','admin'))) THEN RAISE EXCEPTION 'Gameplay mapping requires the active owned Campaign continuity'; END IF;
 IF NEW.family='town' AND NOT EXISTS(SELECT 1 FROM world_settlement_profile s JOIN world_geography g ON g.id=s.geography_id WHERE s.world_id=NEW.world_id AND s.geography_id=NEW.definition_id AND g.archived_at IS NULL) THEN RAISE EXCEPTION 'Town definition is outside this continuity'; END IF;
 IF NEW.family='shop' AND NOT EXISTS(SELECT 1 FROM world_shop s JOIN world_geography g ON g.id=s.geography_id WHERE s.world_id=NEW.world_id AND s.geography_id=NEW.definition_id AND g.archived_at IS NULL) THEN RAISE EXCEPTION 'Shop definition is outside this continuity'; END IF;
 IF NEW.family='place' AND (NOT EXISTS(SELECT 1 FROM world_town_place s JOIN world_geography g ON g.id=s.geography_id WHERE s.world_id=NEW.world_id AND s.geography_id=NEW.definition_id AND g.archived_at IS NULL) OR NOT EXISTS(SELECT 1 FROM town_place t WHERE t.id=NEW.place_id AND t.campaign_id=NEW.campaign_id)) THEN RAISE EXCEPTION 'Place mapping is outside this Campaign continuity'; END IF;
 IF NEW.family='offering' AND (NOT EXISTS(SELECT 1 FROM world_shop_offering s WHERE s.world_id=NEW.world_id AND s.id=NEW.definition_id AND s.removed_at IS NULL) OR NOT EXISTS(SELECT 1 FROM shop_offering t WHERE t.id=NEW.offering_id AND t.campaign_id=NEW.campaign_id)) THEN RAISE EXCEPTION 'Offering mapping is outside this Campaign continuity'; END IF;
 IF NEW.family='npc' AND (NOT EXISTS(SELECT 1 FROM world_lore_identity s JOIN world_lore_head h ON h.entity_id=s.id JOIN world_lore_version v ON v.id=h.version_id JOIN world_timeline t ON t.id=h.timeline_id WHERE s.world_id=NEW.world_id AND s.id=NEW.definition_id AND s.family='individual' AND t.is_primary AND h.mode IN ('authored','inherited','interpretation') AND NOT v.archived) OR NOT EXISTS(SELECT 1 FROM campaign_character n WHERE n.id=NEW.npc_id AND n.campaign_id=NEW.campaign_id AND n.is_npc AND n.archived_at IS NULL)) THEN RAISE EXCEPTION 'NPC mapping requires an active Individual and actual Campaign NPC'; END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_geography_acyclic()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  PERFORM id FROM world WHERE id=NEW.world_id FOR UPDATE;
  IF NEW.parent_id IS NOT NULL AND EXISTS (
    WITH RECURSIVE ancestors AS (
      SELECT id,parent_id FROM world_geography WHERE id=NEW.parent_id AND world_id=NEW.world_id
      UNION
      SELECT g.id,g.parent_id FROM world_geography g JOIN ancestors a ON g.id=a.parent_id WHERE g.world_id=NEW.world_id
    ) SELECT 1 FROM ancestors WHERE id=NEW.id
  ) THEN RAISE EXCEPTION 'Geography parent cycle is not allowed' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_history_head_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE timeline_row world_timeline; version_timeline text;
BEGIN
  SELECT * INTO timeline_row FROM world_timeline WHERE id=NEW.timeline_id AND world_id=NEW.world_id;
  IF NEW.source_timeline_id IS NOT NULL AND NEW.source_timeline_id IS DISTINCT FROM timeline_row.parent_id THEN RAISE EXCEPTION 'Inherited source must be the direct parent timeline'; END IF;
  SELECT timeline_id INTO version_timeline FROM world_history_version WHERE id=NEW.version_id;
  IF NEW.mode IN ('authored','interpretation') AND version_timeline<>NEW.timeline_id THEN RAISE EXCEPTION 'Authored version must belong to selected timeline'; END IF;
  IF TG_OP='UPDATE' AND (NEW.timeline_id<>OLD.timeline_id OR NEW.world_id<>OLD.world_id OR NEW.entity_id<>OLD.entity_id OR NEW.source_timeline_id IS DISTINCT FROM OLD.source_timeline_id OR NEW.revision<>OLD.revision+1) THEN RAISE EXCEPTION 'Historical identity, ancestry and revisions must be preserved'; END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_history_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$ BEGIN RAISE EXCEPTION 'Historical source versions are immutable'; END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_history_link_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM world_history_version WHERE id=NEW.version_id AND world_id=NEW.world_id AND entry_id=NEW.entry_id) THEN RAISE EXCEPTION 'Era relationships require a same-world entry source version'; END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_history_origin_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF TG_OP='UPDATE' AND (NEW.timeline_id IS DISTINCT FROM OLD.timeline_id OR NEW.world_id<>OLD.world_id OR NEW.id<>OLD.id) THEN RAISE EXCEPTION 'Historical identity and origin are immutable'; END IF;
  IF NEW.timeline_id IS NULL THEN SELECT id INTO NEW.timeline_id FROM world_timeline WHERE world_id=NEW.world_id AND is_primary; END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_history_version_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF num_nonnulls(NEW.entry_id,NEW.era_id)<>1 OR NEW.entity_id IS DISTINCT FROM coalesce(NEW.entry_id,NEW.era_id) THEN RAISE EXCEPTION 'A historical version requires exactly one matching entry or era identity'; END IF;
  IF NEW.payload->>'datingSystemId' IS DISTINCT FROM NEW.dating_system_id OR NEW.payload->'calendarSource'->'start'->>'versionId' IS DISTINCT FROM NEW.start_version_id OR NEW.payload->'calendarSource'->'end'->>'versionId' IS DISTINCT FROM NEW.end_version_id THEN RAISE EXCEPTION 'Historical source references must match their same-world protected columns'; END IF;
  IF NEW.entry_id IS NOT NULL AND NOT coalesce(NEW.payload->'time'->>'version'='1' AND NEW.payload->'time'->>'scale'='world-year' AND NEW.payload->'time'->>'kind' IN ('known','approximate','window','duration','undated') AND NEW.payload->>'accuracy' IN ('established','disputed','unverified','disproven') AND NEW.payload->>'narrative' IN ('recorded','planned') AND jsonb_typeof(NEW.payload->'eraIds')='array',false) THEN RAISE EXCEPTION 'Historical entry versions must retain valid chronology and classifications'; END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_individual_fields_valid(fields jsonb)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
 SELECT CASE WHEN jsonb_typeof(fields)='array' THEN jsonb_array_length(fields)<=40
 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(fields) e WHERE jsonb_typeof(e)<>'string' OR e #>> '{}' NOT IN ('description','aliases','titles','identity','classification','reputation','form','existence','distinctions','transformations','aging','personality','values','beliefs','motivations','goals','fears','habits','strengths','weaknesses','education','experience','communication','discoveries','talents','skills','affiliations','citizenship','occupations','community','privateReputation','origins','development','experiences','achievements','failures','returns','accounts'))
 AND (SELECT count(DISTINCT e) FROM jsonb_array_elements(fields) e)=jsonb_array_length(fields)
 ELSE false END
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_link_content_valid(d jsonb, s jsonb, l text, lv text, c text, cv text, y text, a text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
 SELECT coalesce(jsonb_typeof(d)='object' AND jsonb_typeof(s)='object'
  AND d->>'loreId'=l AND s->'lore'->>'id'=l AND s->'lore'->>'versionId'=lv
  AND (s->'lore'->>'revision')::numeric>0 AND (s->'target'->>'revision')::numeric>0
  AND length(trim(d->>'label')) BETWEEN 1 AND 160
  AND length(d->>'interpretation')<=50000 AND length(d->>'perspective')<=4000
  AND d->>'visibility' IN ('ordinary','protected')
  AND (d->'beginning'='null'::jsonb OR world_lore_time_valid(d->'beginning'))
  AND (d->'ending'='null'::jsonb OR world_lore_time_valid(d->'ending'))
  AND d->>'kind'='society-time' AND ((c IS NOT NULL AND y IS NULL) OR (y IS NOT NULL AND c IS NULL))
  AND (d->>'calendarId') IS NOT DISTINCT FROM c AND (d->>'calendarVersionId') IS NOT DISTINCT FROM cv
  AND (d->>'datingSystemId') IS NOT DISTINCT FROM y AND (d->>'adoptionId') IS NOT DISTINCT FROM a
  AND s->'target'->>'id'=coalesce(c,y) AND (cv IS NULL OR (c IS NOT NULL AND s->'target'->>'calendarVersionId'=cv AND (s->'target'->>'rulesRevision')::numeric>0))
  AND (a IS NULL OR (cv IS NOT NULL AND d->'beginning'='null'::jsonb AND d->'ending'='null'::jsonb))
  AND s->'lore'->>'family' IN ('species','people','population','culture','civilization','polity','government','institution','organization','belief','tradition'),false)
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_link_head_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE source_timeline text;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Exclude a connection instead of deleting its history'; END IF;
 IF TG_OP='UPDATE' AND (NEW.revision<>OLD.revision+1 OR NEW.world_id<>OLD.world_id OR NEW.timeline_id<>OLD.timeline_id OR NEW.link_id<>OLD.link_id) THEN RAISE EXCEPTION 'Invalid bridge head revision'; END IF;
 SELECT v.timeline_id INTO source_timeline FROM world_link_version v WHERE v.id=NEW.version_id AND v.world_id=NEW.world_id AND v.link_id=NEW.link_id;
 IF source_timeline<>NEW.timeline_id AND (NEW.mode NOT IN ('inherited','excluded') OR NOT EXISTS(
  WITH RECURSIVE ancestors(id,parent_id) AS (SELECT id,parent_id FROM world_timeline WHERE id=NEW.timeline_id AND world_id=NEW.world_id UNION ALL SELECT t.id,t.parent_id FROM world_timeline t JOIN ancestors a ON t.id=a.parent_id WHERE t.world_id=NEW.world_id)
  SELECT 1 FROM ancestors WHERE id=source_timeline)) THEN RAISE EXCEPTION 'Bridge source is not from this timeline or its explicitly retained ancestry'; END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_link_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$ BEGIN RAISE EXCEPTION 'Saved bridge identities and source versions are immutable'; END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_link_source_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE family text; kind text; rules_calendar text; adoption_version text;
BEGIN
 SELECT i.kind INTO kind FROM world_link_identity i WHERE i.id=NEW.link_id AND i.world_id=NEW.world_id;
 SELECT v.family INTO family FROM world_lore_version v WHERE v.id=NEW.lore_version_id AND v.entity_id=NEW.lore_id AND v.world_id=NEW.world_id;
 IF kind IS DISTINCT FROM NEW.draft->>'kind' OR family IS DISTINCT FROM NEW.source->'lore'->>'family' THEN RAISE EXCEPTION 'Bridge source kind mismatch'; END IF;
 IF NEW.calendar_version_id IS NOT NULL THEN
  SELECT v.calendar_id INTO rules_calendar FROM world_calendar_version v WHERE v.id=NEW.calendar_version_id AND v.world_id=NEW.world_id;
  IF rules_calendar IS DISTINCT FROM NEW.calendar_id THEN RAISE EXCEPTION 'Bridge rules belong to another calendar'; END IF;
 END IF;
 IF NEW.adoption_id IS NOT NULL THEN
  SELECT a.version_id INTO adoption_version FROM world_calendar_adoption a WHERE a.id=NEW.adoption_id AND a.world_id=NEW.world_id;
  IF adoption_version IS DISTINCT FROM NEW.calendar_version_id OR NOT EXISTS(SELECT 1 FROM world_timeline t WHERE t.id=NEW.timeline_id AND t.is_primary) THEN RAISE EXCEPTION 'Bridge adoption source mismatch'; END IF;
 END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_lore_author_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE owner_id text; actor text;
BEGIN
 SELECT w.owner_id INTO owner_id FROM world w WHERE w.id=NEW.world_id;
 IF TG_TABLE_NAME='world_lore_identity' THEN actor:=NEW.creator_id; ELSIF TG_TABLE_NAME='world_lore_version' THEN actor:=NEW.author_id; ELSE actor:=NEW.actor_id; END IF;
 IF TG_TABLE_NAME IN ('world_lore_identity','world_lore_version') THEN
    IF NOT world_collaboration_author(NEW.world_id,actor,ARRAY[world_collaboration_lore_scope(NEW.family)]) THEN RAISE EXCEPTION 'World authorship requires current scoped editing authority'; END IF;
  ELSE
    IF NOT EXISTS(SELECT 1 FROM world_lore_identity i WHERE i.id=NEW.entity_id AND i.world_id=NEW.world_id AND world_collaboration_author(NEW.world_id,actor,ARRAY[world_collaboration_lore_scope(i.family)])) THEN RAISE EXCEPTION 'World authorship requires current scoped editing authority'; END IF;
  END IF;
 IF TG_TABLE_NAME='world_lore_change' THEN
 IF NOT EXISTS (SELECT 1 FROM world_lore_head h WHERE h.world_id=NEW.world_id AND h.timeline_id=NEW.timeline_id AND h.entity_id=NEW.entity_id AND h.version_id=NEW.version_id AND h.revision=NEW.revision) THEN RAISE EXCEPTION 'Audit must record the current entity head'; END IF;
 END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_lore_child_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE source_id text; own_transaction boolean;
BEGIN
 source_id:=CASE WHEN TG_OP='DELETE' THEN OLD.version_id ELSE NEW.version_id END;
 IF TG_TABLE_NAME='world_history_version_entity' THEN
  SELECT xmin::text=(txid_current()%4294967296)::text INTO own_transaction FROM world_history_version WHERE id=source_id;
 ELSE SELECT xmin::text=(txid_current()%4294967296)::text INTO own_transaction FROM world_lore_version WHERE id=source_id; END IF;
 IF own_transaction IS DISTINCT FROM true THEN RAISE EXCEPTION 'Committed historical source components are immutable'; END IF;
 IF TG_TABLE_NAME='world_history_version_entity' AND TG_OP<>'DELETE' THEN
  IF NOT EXISTS (SELECT 1 FROM world_history_version WHERE id=NEW.version_id AND entry_id=NEW.entry_id) THEN RAISE EXCEPTION 'Entity milestones reference an event source'; END IF;
  IF NEW.lore_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM world_lore_identity WHERE id=NEW.lore_id AND world_id=NEW.world_id AND family=NEW.entity_category) THEN RAISE EXCEPTION 'Milestone category must match its entity'; END IF;
  IF NEW.geography_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM world_geography WHERE id=NEW.geography_id AND world_id=NEW.world_id AND (CASE WHEN context='place' THEN kind ELSE context END)=NEW.entity_category) AND NOT EXISTS (SELECT 1 FROM world_history_version_entity WHERE world_id=NEW.world_id AND entry_id=NEW.entry_id AND target_id=NEW.target_id AND entity_category=NEW.entity_category) THEN RAISE EXCEPTION 'Milestone category must match its geography'; END IF;
 END IF;
 IF TG_OP='UPDATE' AND OLD.version_id<>NEW.version_id THEN RAISE EXCEPTION 'Source identity is immutable'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_lore_fields_valid(fields jsonb, allowed text[])
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
 SELECT CASE WHEN jsonb_typeof(fields)='array' THEN jsonb_array_length(fields)<=40
 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(fields) e WHERE jsonb_typeof(e)<>'string' OR NOT (e #>> '{}' = ANY(allowed)))
 AND (SELECT count(DISTINCT e) FROM jsonb_array_elements(fields) e)=jsonb_array_length(fields)
 ELSE false END
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_lore_head_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE source_parent text; source_timeline text;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Retain entity history; archive or exclude its account instead'; END IF;
 IF TG_OP='UPDATE' AND (NEW.world_id<>OLD.world_id OR NEW.timeline_id<>OLD.timeline_id OR NEW.entity_id<>OLD.entity_id OR NEW.revision<>OLD.revision+1) THEN RAISE EXCEPTION 'Immutable entity head or stale revision'; END IF;
 IF TG_OP='INSERT' AND NEW.revision<>1 THEN RAISE EXCEPTION 'New entity heads begin at revision one'; END IF;
 SELECT t.parent_id INTO source_parent FROM world_timeline t WHERE t.id=NEW.timeline_id;
 SELECT timeline_id INTO source_timeline FROM world_lore_version WHERE id=NEW.version_id;
 IF NEW.mode IN ('authored','interpretation') AND source_timeline<>NEW.timeline_id THEN RAISE EXCEPTION 'A local interpretation requires a local source'; END IF;
 IF NEW.mode<>'interpretation' AND source_timeline<>NEW.timeline_id AND NEW.version_id IS DISTINCT FROM NEW.source_version_id THEN RAISE EXCEPTION 'Inherited account must use the pinned parent source'; END IF;
 IF NEW.source_timeline_id IS NOT NULL THEN
  IF source_parent IS DISTINCT FROM NEW.source_timeline_id THEN RAISE EXCEPTION 'Only direct-parent sources can be pinned'; END IF;
  IF TG_OP='INSERT' OR NEW.source_version_id IS DISTINCT FROM OLD.source_version_id OR NEW.source_revision IS DISTINCT FROM OLD.source_revision THEN
   IF NOT EXISTS (SELECT 1 FROM world_lore_head h WHERE h.timeline_id=source_parent AND h.entity_id=NEW.entity_id AND h.version_id=NEW.source_version_id AND h.revision=NEW.source_revision) THEN RAISE EXCEPTION 'Parent source changed; reconcile explicitly'; END IF;
  END IF;
 END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_lore_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN RAISE EXCEPTION 'Retained World identity, source or audit rows cannot be changed or deleted'; END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_lore_time_valid(t jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
DECLARE lo numeric; hi numeric;
BEGIN
 IF jsonb_typeof(t) IS DISTINCT FROM 'object' OR t->>'version' IS DISTINCT FROM '1' OR t->>'scale' IS DISTINCT FROM 'world-year' THEN RETURN false; END IF;
 IF t->>'kind'='undated' THEN RETURN true; END IF;
 IF t->>'kind' IN ('known','approximate') THEN lo:=(t->>'year')::numeric;hi:=lo;
 ELSIF t->>'kind' IN ('window','duration') THEN lo:=(t->>'startYear')::numeric;hi:=(t->>'endYear')::numeric;
 ELSE RETURN false; END IF;
 RETURN coalesce(lo=trunc(lo) AND hi=trunc(hi) AND abs(lo)<=1000000000000 AND abs(hi)<=1000000000000 AND lo<=hi,false);
EXCEPTION WHEN OTHERS THEN RETURN false;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_lore_version_complete()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE populated boolean;
BEGIN
 IF NEW.family='species' THEN SELECT EXISTS(SELECT 1 FROM world_species_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='people' THEN SELECT EXISTS(SELECT 1 FROM world_people_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='origin' THEN SELECT EXISTS(SELECT 1 FROM world_origin_version WHERE version_id=NEW.id AND length(trim(description))>0) AND EXISTS(SELECT 1 FROM world_lore_participant WHERE version_id=NEW.id AND role='subject' AND target_id IS NOT NULL) INTO populated;
 ELSIF NEW.family='relationship' THEN SELECT EXISTS(SELECT 1 FROM world_relationship_version WHERE version_id=NEW.id AND length(trim(relationship_type))>0) AND (SELECT count(*) FROM world_lore_participant WHERE version_id=NEW.id)>=2 INTO populated;
 ELSIF NEW.family='culture' THEN SELECT EXISTS(SELECT 1 FROM world_culture_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='civilization' THEN SELECT EXISTS(SELECT 1 FROM world_civilization_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='language' THEN SELECT EXISTS(SELECT 1 FROM world_language_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='population' THEN SELECT EXISTS(SELECT 1 FROM world_population_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='belief' THEN SELECT EXISTS(SELECT 1 FROM world_belief_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='individual' THEN SELECT EXISTS(SELECT 1 FROM world_individual_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='tradition' THEN SELECT EXISTS(SELECT 1 FROM world_tradition_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='polity' THEN SELECT EXISTS(SELECT 1 FROM world_polity_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='government' THEN SELECT EXISTS(SELECT 1 FROM world_government_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='institution' THEN SELECT EXISTS(SELECT 1 FROM world_institution_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='office' THEN SELECT EXISTS(SELECT 1 FROM world_office_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='appointment' THEN SELECT EXISTS(SELECT 1 FROM world_appointment_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='claim' THEN SELECT EXISTS(SELECT 1 FROM world_claim_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='agreement' THEN SELECT EXISTS(SELECT 1 FROM world_agreement_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='conflict' THEN SELECT EXISTS(SELECT 1 FROM world_conflict_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='organization' THEN SELECT EXISTS(SELECT 1 FROM world_organization_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='organizationRole' THEN SELECT EXISTS(SELECT 1 FROM world_organization_role_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='membership' THEN SELECT EXISTS(SELECT 1 FROM world_membership_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='assignment' THEN SELECT EXISTS(SELECT 1 FROM world_assignment_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='network' THEN SELECT EXISTS(SELECT 1 FROM world_network_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='cosmicFramework' THEN SELECT EXISTS(SELECT 1 FROM world_cosmic_framework_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='realm' THEN SELECT EXISTS(SELECT 1 FROM world_realm_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='celestial' THEN SELECT EXISTS(SELECT 1 FROM world_celestial_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='cosmicPrinciple' THEN SELECT EXISTS(SELECT 1 FROM world_cosmic_principle_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='cosmicConnection' THEN SELECT EXISTS(SELECT 1 FROM world_cosmic_connection_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='skyCycle' THEN SELECT EXISTS(SELECT 1 FROM world_sky_cycle_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='skyObservation' THEN SELECT EXISTS(SELECT 1 FROM world_sky_observation_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='skyCalendarLink' THEN SELECT EXISTS(SELECT 1 FROM world_sky_calendar_link_version WHERE version_id=NEW.id) INTO populated;
 ELSIF NEW.family='story' THEN SELECT EXISTS(SELECT 1 FROM world_story_version WHERE version_id=NEW.id) AND EXISTS(SELECT 1 FROM world_story_context WHERE version_id=NEW.id) INTO populated;
 END IF;
 IF populated IS DISTINCT FROM true THEN RAISE EXCEPTION 'An entity source requires complete typed content and valid participants'; END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_anchor_valid(d jsonb, a jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
DECLARE b jsonb; x0 numeric; y0 numeric; x1 numeric; y1 numeric; dx numeric; dy numeric; ox numeric; oy numeric; w numeric; h numeric; t int;
BEGIN
 IF jsonb_typeof(a)<>'object' THEN RETURN false; END IF;
 IF a->>'kind' IN ('point','area') THEN
  x0=(a->>'x')::numeric;y0=(a->>'y')::numeric;x1=x0;y1=y0;
  IF a->>'kind'='area' THEN IF (a->>'width')::numeric<=0 OR (a->>'height')::numeric<=0 THEN RETURN false; END IF;x1=x0+(a->>'width')::numeric;y1=y0+(a->>'height')::numeric;END IF;
  IF x0<0 OR x0>=(d->>'width')::numeric OR y0<0 OR y0>=(d->>'height')::numeric THEN RETURN false;END IF;
 ELSIF a->>'kind'='feature' THEN
  SELECT f INTO b FROM jsonb_array_elements(coalesce(d->'geography','[]')) f WHERE f->>'id'=a->>'id';IF b IS NULL THEN RETURN false;END IF;
  IF b ? 'point' THEN x0=(b->'point'->>'x')::numeric;x1=x0;y0=(b->'point'->>'y')::numeric;y1=y0;
  ELSE SELECT min((p->>'x')::numeric),max((p->>'x')::numeric),min((p->>'y')::numeric),max((p->>'y')::numeric) INTO x0,x1,y0,y1 FROM jsonb_array_elements(b->'points') p;
   IF b->>'kind'='route' THEN x0=x0-(b->>'width')::numeric/2;x1=x1+(b->>'width')::numeric/2;y0=y0-(b->>'width')::numeric/2;y1=y1+(b->>'width')::numeric/2;END IF;
  END IF;
 ELSIF a->>'kind'='object' THEN
  SELECT o INTO b FROM jsonb_array_elements(d->'objects') o WHERE o->>'id'=a->>'id';IF b IS NULL THEN RETURN false;END IF;
  w=(b->>'width')::numeric;h=(b->>'height')::numeric;t=(b->>'turn')::int;dx=(.5-(b->>'anchorX')::numeric)*w;dy=(.5-(b->>'anchorY')::numeric)*h;
  ox=CASE t WHEN 1 THEN -dy WHEN 2 THEN -dx WHEN 3 THEN dy ELSE dx END;oy=CASE t WHEN 1 THEN dx WHEN 2 THEN -dy WHEN 3 THEN -dx ELSE dy END;
  IF t%2=1 THEN dx=w;w=h;h=dx;END IF;
  x0=(b->>'x')::numeric+ox-w/2;x1=x0+w;y0=(b->>'y')::numeric+oy-h/2;y1=y0+h;
 ELSE RETURN false;END IF;
 RETURN coalesce(y0>=0 AND y1<=(d->>'height')::numeric AND x1-x0<=(d->>'width')::numeric AND (coalesce((d->>'wrapEastWest')::boolean,false) OR x0>=0 AND x1<=(d->>'width')::numeric),false);
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN false;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_appearance_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
 IF TG_OP<>'INSERT' THEN
  RAISE EXCEPTION 'Retain appearance identities and their timeline associations';
 END IF;
 IF EXISTS(SELECT 1 FROM world_pixel_appearance WHERE map_id=NEW.location_id OR location_id=NEW.map_id)
   OR EXISTS(SELECT 1 FROM world_pixel_map WHERE id=NEW.map_id AND
     (geography_id IS NOT NULL OR document ?| array['parent','level']))
   OR EXISTS(SELECT 1 FROM world_pixel_map WHERE document->'parent'->>'mapId'=NEW.map_id)
   OR EXISTS(SELECT 1 FROM world_pixel_transition WHERE source_map_id=NEW.map_id OR target_map_id=NEW.map_id)
 THEN RAISE EXCEPTION 'Appearances require a stable location and share its relationships'; END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_appearance_links_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
 IF TG_TABLE_NAME='world_pixel_map' THEN
  IF (NEW.geography_id IS NOT NULL OR NEW.document ?| array['parent','level'])
   AND EXISTS(SELECT 1 FROM world_pixel_appearance WHERE map_id=NEW.id)
  THEN RAISE EXCEPTION 'Edit shared relationships on the stable map location'; END IF;
  IF NEW.document ? 'parent' AND EXISTS(
   SELECT 1 FROM world_pixel_appearance WHERE map_id=NEW.document->'parent'->>'mapId'
  ) THEN RAISE EXCEPTION 'Connected maps require a stable parent location'; END IF;
 ELSE
  IF EXISTS(SELECT 1 FROM world_pixel_appearance WHERE map_id IN (NEW.source_map_id,NEW.target_map_id))
  THEN RAISE EXCEPTION 'Entrances require stable map locations'; END IF;
 END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_canonical_visual_json(v jsonb)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE STRICT
AS $function$
DECLARE result text;
BEGIN
 CASE jsonb_typeof(v)
 WHEN 'object' THEN SELECT '{'||COALESCE(string_agg(to_jsonb(key)::text||':'||world_pixel_canonical_visual_json(value),',' ORDER BY key COLLATE "C"),'')||'}' INTO result FROM jsonb_each(v);
 WHEN 'array' THEN SELECT '['||COALESCE(string_agg(world_pixel_canonical_visual_json(value),',' ORDER BY n),'')||']' INTO result FROM jsonb_array_elements(v) WITH ORDINALITY AS e(value,n);
 ELSE result:=v::text;
 END CASE;
 RETURN result;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_celestial_scale_valid(scale jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
BEGIN
 IF scale = 'null'::jsonb THEN RETURN true; END IF;
 IF jsonb_typeof(scale) IS DISTINCT FROM 'object' OR scale-'unit'-'x'-'y' <> '{}'::jsonb
   OR jsonb_typeof(scale->'x') IS DISTINCT FROM 'number' OR jsonb_typeof(scale->'y') IS DISTINCT FROM 'number' THEN RETURN false; END IF;
 RETURN coalesce(scale->>'unit' IN ('au','ly') AND (scale->>'x')::numeric>0 AND (scale->>'y')::numeric>0
  AND (scale->>'x')::numeric<=1000000000 AND (scale->>'y')::numeric<=1000000000,false);
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_chunk_index_overview()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN INSERT INTO world_pixel_chunk_overview(hash,visual_hash,summary) VALUES(NEW.hash,world_pixel_visual_hash(NEW.body),world_pixel_chunk_summary(NEW.body)); RETURN NEW; END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_chunk_summary(b jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE STRICT
AS $function$
 SELECT jsonb_build_object('tile',COALESCE((SELECT r->2 FROM jsonb_array_elements(b->'runs') WITH ORDINALITY AS x(r,n) ORDER BY (r->>1)::integer DESC,n LIMIT 1),'null'::jsonb),'coverage',COALESCE((SELECT sum((r->>1)::integer)::numeric/1024 FROM jsonb_array_elements(b->'runs') r),0),'artwork',COALESCE((SELECT jsonb_agg(id ORDER BY id) FROM (SELECT DISTINCT r->2->>'artwork' id FROM jsonb_array_elements(b->'runs') r) a),'[]'::jsonb)) || CASE WHEN b->>'version'='2' THEN jsonb_build_object('version',2,'maskCoverage',COALESCE((SELECT sum((r->>1)::integer)::numeric/1024 FROM jsonb_array_elements(b->'mask') r),0)) ELSE '{}'::jsonb END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_connection_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE p jsonb; parent_doc jsonb; cursor_id text; seen text[]; depth int:=0; child_count int;
BEGIN
 -- One World row serializes even direct SQL links and concurrent two-map cycles.
 PERFORM 1 FROM world WHERE id=NEW.world_id FOR UPDATE;
 p=NEW.document->'parent';seen=ARRAY[NEW.id];
 IF p IS NOT NULL THEN
  IF jsonb_typeof(p)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(p))<>2 OR p->>'mapId' !~ '^[a-f0-9-]{36}$' THEN RAISE EXCEPTION 'Choose an explicit parent map and anchor';END IF;
  cursor_id=p->>'mapId';
  WHILE cursor_id IS NOT NULL LOOP
   IF cursor_id=ANY(seen) OR depth>=64 THEN RAISE EXCEPTION 'Connected maps must be acyclic and at most 64 parent levels';END IF;
   SELECT document INTO parent_doc FROM world_pixel_map WHERE id=cursor_id AND world_id=NEW.world_id AND archived_at IS NULL;
   IF parent_doc IS NULL THEN RAISE EXCEPTION 'Parent map must be active in this World';END IF;
   IF depth=0 AND NOT world_pixel_anchor_valid(parent_doc,p->'anchor') THEN RAISE EXCEPTION 'Relink the missing or out-of-bounds parent anchor';END IF;
   seen=array_append(seen,cursor_id);cursor_id=parent_doc->'parent'->>'mapId';depth=depth+1;
  END LOOP;
 END IF;
 SELECT count(*) INTO child_count FROM (SELECT 1 FROM world_pixel_map WHERE world_id=NEW.world_id AND document->'parent'->>'mapId'=NEW.id AND archived_at IS NULL LIMIT 4097) q;
 IF child_count>4096 THEN RAISE EXCEPTION 'Active child validation exceeds 4096; relink children before editing';END IF;
 IF child_count>0 AND NEW.archived_at IS NOT NULL THEN RAISE EXCEPTION 'Relink or remove active child links before archiving a parent';END IF;
 IF EXISTS(SELECT 1 FROM world_pixel_map WHERE world_id=NEW.world_id AND document->'parent'->>'mapId'=NEW.id AND archived_at IS NULL AND NOT world_pixel_anchor_valid(NEW.document,document->'parent'->'anchor')) THEN RAISE EXCEPTION 'Relink child maps before removing or cropping their parent anchors';END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_construction_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE d jsonb:=NEW.document; f jsonb; p jsonb; points jsonb; n integer:=0; a jsonb; t jsonb; edge record; area numeric; first_x numeric; first_y numeric; prior_x numeric; prior_y numeric; w numeric:=(d->>'width')::numeric; h numeric:=(d->>'height')::numeric;
BEGIN
 IF d ? 'constructionVersion' AND d->>'constructionVersion' IS DISTINCT FROM '2' THEN RAISE EXCEPTION 'Unsupported map construction version'; END IF;
 IF d ? 'geography' THEN
  IF d->>'constructionVersion' IS DISTINCT FROM '2' OR jsonb_typeof(d->'geography') IS DISTINCT FROM 'array' OR jsonb_array_length(d->'geography')>512 THEN RAISE EXCEPTION 'Geographic construction requires its reviewed bounded format'; END IF;
  IF (SELECT count(DISTINCT value->>'id') FROM jsonb_array_elements(d->'geography'))<>jsonb_array_length(d->'geography') THEN RAISE EXCEPTION 'Geographic feature IDs must be unique'; END IF;
  FOR f IN SELECT value FROM jsonb_array_elements(d->'geography') LOOP
   IF f->>'kind' NOT IN ('terrain','route','boundary','label','marker') OR f->>'kind' IS NULL OR f->>'id' IS NULL OR f->>'id' !~ '^[a-f0-9-]{36}$' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(d->'layers') l WHERE l->>'id'=f->>'layer') OR jsonb_typeof(f->'visible') IS DISTINCT FROM 'boolean' OR jsonb_typeof(f->'protected') IS DISTINCT FROM 'boolean' OR length(f->>'name')>160 OR length(f->>'classification')>80 OR (f->>'minZoom')::numeric NOT BETWEEN .00001 AND 8 OR (f->>'maxZoom')::numeric NOT BETWEEN .00001 AND 8 OR (f->>'minZoom')::numeric>(f->>'maxZoom')::numeric THEN RAISE EXCEPTION 'Invalid geographic feature'; END IF;
   IF jsonb_typeof(f->'name') IS DISTINCT FROM 'string' OR jsonb_typeof(f->'classification') IS DISTINCT FROM 'string' OR jsonb_typeof(f->'minZoom') IS DISTINCT FROM 'number' OR jsonb_typeof(f->'maxZoom') IS DISTINCT FROM 'number' OR NOT (f ? 'geographyId') OR (f->>'kind'='label' AND length(trim(f->>'name'))<1) THEN RAISE EXCEPTION 'A geographic feature requires its complete typed fields'; END IF;
   IF f->>'kind' IN ('label','marker') AND ((f->>'size') !~ '^[0-9]+$' OR (f->>'size')::integer NOT BETWEEN 8 AND (CASE WHEN f->>'kind'='label' THEN 48 ELSE 64 END) OR f->>'size' IS NULL) THEN RAISE EXCEPTION 'Invalid geographic symbol size'; END IF;
   IF f->>'kind' IN ('label','boundary') AND (f->>'color' IS NULL OR f->>'color' !~ '^#[a-fA-F0-9]{6}$') THEN RAISE EXCEPTION 'Invalid geographic colour'; END IF;
   IF f->>'kind'='boundary' AND (jsonb_typeof(f->'closed') IS DISTINCT FROM 'boolean' OR jsonb_typeof(f->'width') IS DISTINCT FROM 'number' OR (f->>'width')::numeric NOT BETWEEN 1 AND 12) THEN RAISE EXCEPTION 'Invalid boundary style'; END IF;
   IF f->>'kind'='route' AND (f->>'width' IS NULL OR f->>'width' !~ '^[0-9]+$' OR (f->>'width')::integer NOT BETWEEN 1 AND 256) THEN RAISE EXCEPTION 'Invalid route width'; END IF;
   IF f->>'kind' IN ('terrain','route','marker') THEN
    t:=f->'tile';SELECT value INTO a FROM jsonb_array_elements(d->'artwork') WHERE value->>'id'=t->>'artwork';
    IF a IS NULL OR t->>'frame' IS NULL OR t->>'frame' !~ '^[0-9]+$' OR (t->>'frame')::integer >= (a->>'columns')::integer*(a->>'rows')::integer THEN RAISE EXCEPTION 'Geographic artwork requires exact pinned frames'; END IF;
    IF f ? 'transition' THEN
     IF f->>'kind'='marker' OR jsonb_typeof(f->'transition'->'frames') IS DISTINCT FROM 'array' OR jsonb_array_length(f->'transition'->'frames')<>16 THEN RAISE EXCEPTION 'A terrain transition has sixteen frames'; END IF;
     FOR t IN SELECT value FROM jsonb_array_elements(f->'transition'->'frames') LOOP IF t::text !~ '^[0-9]+$' OR t::text::integer >= (a->>'columns')::integer*(a->>'rows')::integer THEN RAISE EXCEPTION 'Invalid transition frame'; END IF; END LOOP;
    END IF;
   END IF;
   IF f ? 'smooth' AND (f->>'kind'<>'terrain' OR jsonb_typeof(f->'smooth') IS DISTINCT FROM 'boolean') THEN RAISE EXCEPTION 'Only terrain outlines support rounded corners'; END IF;
   IF f->>'geographyId' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM world_geography g WHERE g.id=f->>'geographyId' AND g.world_id=NEW.world_id) THEN RAISE EXCEPTION 'Geographic associations must belong to this World'; END IF;
   IF f->>'kind' IN ('label','marker') THEN points:=jsonb_build_array(f->'point'); ELSE points:=f->'points'; END IF;
   IF jsonb_typeof(points) IS DISTINCT FROM 'array' OR jsonb_array_length(points) NOT BETWEEN (CASE WHEN f->>'kind'='terrain' THEN 3 WHEN f->>'kind' IN ('route','boundary') THEN 2 ELSE 1 END) AND (CASE WHEN f->>'kind'='route' THEN 256 WHEN f->>'kind' IN ('label','marker') THEN 1 ELSE 128 END) THEN RAISE EXCEPTION 'Invalid geographic point budget'; END IF;
   IF d->>'wrapEastWest'='true' THEN SELECT min((value->>'x')::numeric) x0,max((value->>'x')::numeric) x1 INTO edge FROM jsonb_array_elements(points);IF edge.x1-edge.x0>w THEN RAISE EXCEPTION 'Wrapped outlines must span at most one world'; END IF; END IF;
   IF f->>'kind'='terrain' THEN
    area:=0;first_x:=(points->0->>'x')::numeric;first_y:=(points->0->>'y')::numeric;prior_x:=first_x;prior_y:=first_y;
    FOR p IN SELECT value FROM jsonb_array_elements(points) LOOP area:=area+prior_x*(p->>'y')::numeric-(p->>'x')::numeric*prior_y;prior_x:=(p->>'x')::numeric;prior_y:=(p->>'y')::numeric; END LOOP;
    area:=area+prior_x*first_y-first_x*prior_y;IF area IS NULL OR abs(area)<.000002 THEN RAISE EXCEPTION 'Terrain outlines require an area'; END IF;
   END IF;
   n:=n+jsonb_array_length(points); IF n>32768 THEN RAISE EXCEPTION 'Geographic vertex budget exceeded'; END IF;
   FOR p IN SELECT value FROM jsonb_array_elements(points) LOOP
    IF jsonb_typeof(p->'x') IS DISTINCT FROM 'number' OR jsonb_typeof(p->'y') IS DISTINCT FROM 'number' OR (p->>'y')::numeric NOT BETWEEN 0 AND h OR (p->>'x')::numeric NOT BETWEEN (CASE WHEN d->>'wrapEastWest'='true' THEN -w ELSE 0 END) AND (CASE WHEN d->>'wrapEastWest'='true' THEN w*2 ELSE w END) THEN RAISE EXCEPTION 'A geographic feature must fit the logical map'; END IF;
   END LOOP;
  END LOOP;
 END IF;
 IF d->>'constructionVersion' IS DISTINCT FROM '2' AND EXISTS(SELECT 1 FROM jsonb_each_text(d->'chunks') r JOIN world_pixel_chunk c ON c.hash=r.value WHERE c.body->>'version'='2') THEN RAISE EXCEPTION 'Overlay bodies require the map construction format'; END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_construction_pin_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE p jsonb; m jsonb; definition jsonb;
BEGIN
 IF NEW.document ? 'constructionSources' THEN
  IF jsonb_typeof(NEW.document->'constructionSources')<>'array' OR jsonb_array_length(NEW.document->'constructionSources')>256 THEN RAISE EXCEPTION 'Construction instances exceed their bound';END IF;
  FOR p IN SELECT value FROM jsonb_array_elements(NEW.document->'constructionSources') LOOP
   SELECT manifest INTO m FROM artwork_collection_version WHERE collection_id=p->>'collectionId' AND version=(p->>'collectionVersion')::int;
   SELECT d INTO definition FROM jsonb_array_elements(coalesce(m->'constructions','[]')) d WHERE d->>'id'=p->>'definitionId' AND (d->>'version')::int=(p->>'definitionVersion')::int AND d->>'kind'=p->>'kind';
   IF definition IS NULL OR NOT coalesce((definition->>'display')::boolean,false) OR NOT coalesce((definition->>'modify')::boolean,false) THEN RAISE EXCEPTION 'Construction pins require an exact usable definition';END IF;
   IF EXISTS(SELECT 1 FROM jsonb_array_elements(definition->'document'->'artwork') a WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(NEW.document->'artwork') pin WHERE pin=a)) THEN RAISE EXCEPTION 'Keep the exact artwork dependencies of placed construction';END IF;
  END LOOP;
 END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_floor_plan_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE feature jsonb; detail jsonb; role_name text;
BEGIN
 IF TG_OP = 'UPDATE' THEN
  IF NEW.document->'geography' IS NOT DISTINCT FROM OLD.document->'geography'
   AND NEW.document->'family' IS NOT DISTINCT FROM OLD.document->'family' THEN RETURN NEW; END IF;
 END IF;
 FOR feature IN SELECT value FROM jsonb_array_elements(coalesce(NEW.document->'geography','[]'::jsonb)) WHERE value ? 'floorPlan' LOOP
  detail := feature->'floorPlan';
  role_name := detail->>'role';
  IF NEW.document->>'family' NOT IN ('building','interior','underground','mobile','local','tactical','settlement')
   OR jsonb_typeof(detail) IS DISTINCT FROM 'object'
   OR role_name IS NULL OR role_name NOT IN ('room','corridor','wall','door','window','opening','stairs')
   OR (detail-'role'-'description'-'refereeNotes') <> '{}'::jsonb
   OR (detail ? 'description' AND (jsonb_typeof(detail->'description') IS DISTINCT FROM 'string' OR length(detail->>'description') > 2000))
   OR (detail ? 'refereeNotes' AND (jsonb_typeof(detail->'refereeNotes') IS DISTINCT FROM 'string' OR length(detail->>'refereeNotes') > 4000))
   OR feature->>'kind' IS DISTINCT FROM (CASE WHEN role_name IN ('corridor','wall') THEN 'route' ELSE 'terrain' END)
  THEN RAISE EXCEPTION 'Invalid floor plan geometry or metadata'; END IF;
 END LOOP;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN RAISE EXCEPTION 'Retain immutable map chunks, versions, checkpoints and artwork pins'; END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_level_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE detail jsonb; reference_point jsonb; root_id text; member_count int;
BEGIN
 detail := NEW.document->'level';
 IF TG_OP='UPDATE' THEN
  IF detail IS NOT DISTINCT FROM OLD.document->'level'
   AND NEW.document->'parent' IS NOT DISTINCT FROM OLD.document->'parent'
   AND NEW.document->'family' IS NOT DISTINCT FROM OLD.document->'family'
   AND NEW.document->'width' IS NOT DISTINCT FROM OLD.document->'width'
   AND NEW.document->'height' IS NOT DISTINCT FROM OLD.document->'height'
   AND NEW.archived_at IS NOT DISTINCT FROM OLD.archived_at THEN RETURN NEW; END IF;
 END IF;
 IF detail IS NULL THEN
  IF TG_OP='UPDATE' AND OLD.document->'level'->>'rootId'=OLD.id AND EXISTS(
    SELECT 1 FROM world_pixel_map WHERE world_id=NEW.world_id AND archived_at IS NULL AND id<>NEW.id
     AND document ? 'level' AND document->'level'->>'rootId'=NEW.id
  ) THEN RAISE EXCEPTION 'Remove the active level memberships before detaching their structure'; END IF;
  RETURN NEW;
 END IF;

 root_id := detail->>'rootId';
 reference_point := detail->'reference';
 IF NEW.document->>'family' NOT IN ('building','interior','underground','mobile')
  OR jsonb_typeof(detail) IS DISTINCT FROM 'object' OR detail-'rootId'-'order'-'reference' <> '{}'::jsonb
  OR root_id IS NULL OR root_id !~ '^[a-f0-9-]{36}$'
  OR jsonb_typeof(detail->'order') IS DISTINCT FROM 'number' OR detail->>'order' !~ '^-?[0-9]+$'
  OR (detail->>'order')::numeric NOT BETWEEN -10000 AND 10000
  OR jsonb_typeof(reference_point) IS DISTINCT FROM 'object' OR reference_point-'x'-'y'<>'{}'::jsonb
  OR jsonb_typeof(reference_point->'x') IS DISTINCT FROM 'number' OR reference_point->>'x' !~ '^[0-9]+$'
  OR jsonb_typeof(reference_point->'y') IS DISTINCT FROM 'number' OR reference_point->>'y' !~ '^[0-9]+$'
  OR (reference_point->>'x')::numeric >= (NEW.document->>'width')::numeric
  OR (reference_point->>'y')::numeric >= (NEW.document->>'height')::numeric
 THEN RAISE EXCEPTION 'Invalid level order or alignment point'; END IF;

 IF root_id<>NEW.id THEN
  IF NEW.document->'parent'->>'mapId' IS DISTINCT FROM root_id OR NOT EXISTS(
   SELECT 1 FROM world_pixel_map WHERE id=root_id AND world_id=NEW.world_id
    AND (archived_at IS NULL OR NEW.archived_at IS NOT NULL) AND document->'level'->>'rootId'=root_id
  ) THEN RAISE EXCEPTION 'A level needs its original structure in the same World'; END IF;
  IF TG_OP='UPDATE' AND OLD.document->'level'->>'rootId'=OLD.id AND EXISTS(
   SELECT 1 FROM world_pixel_map WHERE world_id=NEW.world_id AND archived_at IS NULL AND id<>NEW.id
    AND document ? 'level' AND document->'level'->>'rootId'=NEW.id
  ) THEN RAISE EXCEPTION 'Remove the active level memberships before relinking their structure'; END IF;
 END IF;
 IF NEW.archived_at IS NULL AND (TG_OP='INSERT' OR OLD.archived_at IS NOT NULL OR OLD.document->'level'->>'rootId' IS DISTINCT FROM root_id) THEN
  SELECT count(*) INTO member_count FROM (SELECT 1 FROM world_pixel_map WHERE world_id=NEW.world_id AND archived_at IS NULL
   AND document ? 'level' AND document->'level'->>'rootId'=root_id AND id<>NEW.id LIMIT 128) levels;
  IF member_count>=128 THEN RAISE EXCEPTION 'A structure can hold up to 128 active levels'; END IF;
 END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_map_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE d jsonb; c record; a jsonb; w integer; h integer;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Archive maps; retain their identity, relationships and history'; END IF;
 IF TG_OP='UPDATE' AND ((NEW.id,NEW.world_id,NEW.creator_id,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.world_id,OLD.creator_id,OLD.created_at) OR NEW.revision<>OLD.revision+1) THEN RAISE EXCEPTION 'Retain map ownership and advance exactly one revision'; END IF;
 d:=NEW.document; w:=(d->>'width')::integer; h:=(d->>'height')::integer;
 IF d->>'version' IS DISTINCT FROM '1' OR w IS NULL OR h IS NULL OR w NOT BETWEEN 1 AND 32768 OR h NOT BETWEEN 1 AND 16384 OR d->>'family' NOT IN ('world','continental','regional','settlement','building','interior','underground','mobile','local','tactical','galaxy','star-system','constellation','sky-chart') OR d->>'family' IS NULL OR d->>'artworkPixels' NOT IN ('32','64','128') OR d->>'artworkPixels' IS NULL OR jsonb_typeof(d->'layers') IS DISTINCT FROM 'array' OR jsonb_array_length(d->'layers') NOT BETWEEN 1 AND 8 OR jsonb_typeof(d->'objects') IS DISTINCT FROM 'array' OR jsonb_array_length(d->'objects')>4096 OR jsonb_typeof(d->'artwork') IS DISTINCT FROM 'array' OR jsonb_array_length(d->'artwork') NOT BETWEEN 1 AND 16 OR jsonb_typeof(d->'chunks') IS DISTINCT FROM 'object' OR octet_length(d::text)>4194304 THEN RAISE EXCEPTION 'Map exceeds the reviewed document limits'; END IF;
 IF (d->>'family' IN ('building','interior','mobile','tactical','constellation','sky-chart') AND (w>1024 OR h>1024)) OR (d->>'family' IN ('galaxy','star-system') AND (w>2048 OR h>2048)) OR (d->>'family'='underground' AND (w>4096 OR h>4096)) OR (d->>'family' IN ('regional','settlement','local') AND (w>8192 OR h>8192)) OR (d->>'family'='continental' AND (w>16384 OR h>16384)) THEN RAISE EXCEPTION 'Map exceeds its family dimensions'; END IF;
 IF d ? 'wrapEastWest' AND (jsonb_typeof(d->'wrapEastWest') IS DISTINCT FROM 'boolean' OR (d->>'wrapEastWest'='true' AND d->>'family'<>'world')) THEN RAISE EXCEPTION 'East west wrapping requires a world map'; END IF;
 IF d->>'family' IN ('galaxy','star-system','constellation','sky-chart') AND NOT world_pixel_celestial_scale_valid(d->'calibration') THEN RAISE EXCEPTION 'Celestial scale must be illustrative, astronomical units or light-years'; END IF;
 IF d->>'family'='tactical' AND (d->'calibration') IS DISTINCT FROM '{"unit":"ft","x":3,"y":3}'::jsonb THEN RAISE EXCEPTION 'Tactical cells are exactly three feet square'; END IF;
 IF (SELECT count(*) FROM jsonb_object_keys(d->'chunks'))>8192 THEN RAISE EXCEPTION 'Map chunk budget exceeded'; END IF;
 FOR c IN SELECT key,value FROM jsonb_each_text(d->'chunks') LOOP
  IF c.key !~ '^[a-f0-9-]{36}:(0|[1-9][0-9]{0,3}):(0|[1-9][0-9]{0,3})$' OR split_part(c.key,':',2)::integer*32>=w OR split_part(c.key,':',3)::integer*32>=h OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(d->'layers') l WHERE l->>'id'=split_part(c.key,':',1)) OR NOT EXISTS(SELECT 1 FROM world_pixel_chunk b WHERE b.hash=c.value) THEN RAISE EXCEPTION 'Map chunk requires a real immutable body inside its layer and bounds'; END IF;
 END LOOP;
 FOR a IN SELECT value FROM jsonb_array_elements(d->'artwork') LOOP
  IF EXISTS(SELECT 1 FROM atlas_pixel_bundled_artwork b WHERE b.asset_id=a->>'id') THEN
   IF NOT EXISTS(SELECT 1 FROM atlas_pixel_bundled_artwork b WHERE b.asset_id=a->>'id' AND b.version=(a->>'version')::int
     AND b.columns=(a->>'columns')::int AND b.rows=(a->>'rows')::int AND b.images ? (a->>'framePixels')) THEN
    RAISE EXCEPTION 'Map artwork requires the exact bundled artwork release';
   END IF;
  ELSIF a->>'id'<>'starter' AND NOT EXISTS(SELECT 1 FROM atlas_asset_version v WHERE v.asset_id=a->>'id' AND v.version=(a->>'version')::integer) THEN
   RAISE EXCEPTION 'Map artwork requires a real pinned asset version';
  END IF;
 END LOOP;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_map_history()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
 INSERT INTO world_pixel_map_version(map_id,revision,author_id,snapshot) VALUES(NEW.id,NEW.revision,NEW.author_id,to_jsonb(NEW));
 INSERT INTO world_pixel_asset_use(map_id,revision,asset_id,asset_version)
  SELECT NEW.id,NEW.revision,a->>'id',(a->>'version')::integer FROM jsonb_array_elements(NEW.document->'artwork') a
  WHERE a->>'id'<>'starter' AND NOT EXISTS(SELECT 1 FROM atlas_pixel_bundled_artwork b WHERE b.asset_id=a->>'id' AND b.version=(a->>'version')::int);
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_overlay_valid(b jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE STRICT
AS $function$
DECLARE r jsonb; first integer; amount integer; finish integer:=0; selected boolean[]:=array_fill(false,ARRAY[1024]); n integer;
BEGIN
 IF b->>'version' IS DISTINCT FROM '2' OR jsonb_typeof(b->'mask') IS DISTINCT FROM 'array' OR jsonb_array_length(b->'mask')>1024 OR jsonb_typeof(b->'runs') IS DISTINCT FROM 'array' OR jsonb_array_length(b->'runs')>1024 OR jsonb_typeof(b->'mechanics') IS DISTINCT FROM 'object' OR octet_length(b::text)>262144 OR (b-'version'-'mask'-'runs'-'mechanics')<>'{}'::jsonb THEN RETURN false; END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(b->'mask') LOOP
  IF jsonb_typeof(r)<>'array' OR jsonb_array_length(r)<>2 OR r->>0 !~ '^[0-9]+$' OR r->>1 !~ '^[0-9]+$' THEN RETURN false; END IF;
  first:=(r->>0)::integer; amount:=(r->>1)::integer;
  IF first<finish OR first<0 OR amount<1 OR first+amount>1024 THEN RETURN false; END IF;
  FOR n IN first+1..first+amount LOOP selected[n]:=true; END LOOP; finish:=first+amount;
 END LOOP;
 finish:=0;
 FOR r IN SELECT value FROM jsonb_array_elements(b->'runs') LOOP
  IF jsonb_typeof(r)<>'array' OR jsonb_array_length(r)<>3 OR r->>0 !~ '^[0-9]+$' OR r->>1 !~ '^[0-9]+$' OR jsonb_typeof(r->2)<>'object' THEN RETURN false; END IF;
  first:=(r->>0)::integer;amount:=(r->>1)::integer;
  IF first<finish OR first<0 OR amount<1 OR first+amount>1024 THEN RETURN false; END IF;
  FOR n IN first+1..first+amount LOOP IF NOT selected[n] THEN RETURN false; END IF; END LOOP;finish:=first+amount;
 END LOOP;
 RETURN true;
EXCEPTION WHEN OTHERS THEN RETURN false;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_parent_history()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN IF NEW.document ? 'parent' THEN INSERT INTO world_pixel_parent_use(map_id,revision,world_id,parent_id) VALUES(NEW.id,NEW.revision,NEW.world_id,NEW.document->'parent'->>'mapId');END IF;RETURN NULL;END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_pinned_construction_history()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE p jsonb;
BEGIN FOR p IN SELECT value FROM jsonb_array_elements(coalesce(NEW.document->'constructionSources','[]')) LOOP INSERT INTO world_pixel_construction_use VALUES(NEW.id,NEW.revision,p->>'instanceId',p->>'collectionId',(p->>'collectionVersion')::int,p->>'definitionId',(p->>'definitionVersion')::int,p->>'kind');END LOOP;RETURN NULL;END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_structures_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE d jsonb:=NEW.document; o jsonb; s jsonb;
BEGIN
 IF d ? 'structuresVersion' AND d->>'structuresVersion' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'Unsupported structure format'; END IF;
 IF d ? 'settlementType' AND (d->>'family' IS DISTINCT FROM 'settlement' OR d->>'structuresVersion' IS DISTINCT FROM '1' OR jsonb_typeof(d->'settlementType') IS DISTINCT FROM 'string' OR length(d->>'settlementType')>80) THEN RAISE EXCEPTION 'Settlement classification requires the reviewed structure format'; END IF;
 FOR o IN SELECT value FROM jsonb_array_elements(d->'objects') LOOP
  IF o ? 'placementVersion' AND (d->>'structuresVersion' IS DISTINCT FROM '1' OR o->>'placementVersion' IS DISTINCT FROM '2') THEN RAISE EXCEPTION 'Unsupported structure placement geometry'; END IF;
  IF NOT (o ? 'structure') THEN CONTINUE; END IF;
  IF o->>'placementVersion' IS DISTINCT FROM '2' THEN RAISE EXCEPTION 'A structure requires its versioned placement geometry'; END IF;
  s:=o->'structure';
  IF d->>'structuresVersion' IS DISTINCT FROM '1' OR jsonb_typeof(s) IS DISTINCT FROM 'object' OR jsonb_typeof(s->'name') IS DISTINCT FROM 'string' OR length(trim(s->>'name')) NOT BETWEEN 1 AND 160 OR jsonb_typeof(s->'classification') IS DISTINCT FROM 'string' OR length(s->>'classification')>80 OR jsonb_typeof(s->'protected') IS DISTINCT FROM 'boolean' OR NOT (s ?& ARRAY['townId','placeId','shopId','geographyId','interior']) THEN RAISE EXCEPTION 'Structures require their complete typed identity and references'; END IF;
  IF s->>'placeId' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM world_town_place p WHERE p.world_id=NEW.world_id AND p.geography_id=s->>'placeId' AND (s->>'townId' IS NULL OR p.town_id=s->>'townId')) THEN RAISE EXCEPTION 'The building place must belong to its selected Town and World'; END IF;
  IF s->>'townId' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM world_settlement_profile t WHERE t.world_id=NEW.world_id AND t.geography_id=s->>'townId') THEN RAISE EXCEPTION 'The structure Town must belong to this World'; END IF;
  IF s->>'shopId' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM world_shop t WHERE t.world_id=NEW.world_id AND t.geography_id=s->>'shopId') THEN RAISE EXCEPTION 'The structure Shop must belong to this World'; END IF;
  IF s->>'shopId' IS NOT NULL AND s->>'townId' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM world_shop_location t WHERE t.world_id=NEW.world_id AND t.shop_id=s->>'shopId' AND t.town_id=s->>'townId' AND (s->>'placeId' IS NULL OR t.place_id IS NULL OR t.place_id=s->>'placeId')) THEN RAISE EXCEPTION 'Use an existing Shop location in the selected Town and place'; END IF;
  IF s->>'geographyId' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM world_geography t WHERE t.world_id=NEW.world_id AND t.id=s->>'geographyId') THEN RAISE EXCEPTION 'The structure location must belong to this World'; END IF;
  IF s->'interior'<>'null'::jsonb AND (jsonb_typeof(s->'interior') IS DISTINCT FROM 'object' OR s->'interior'->>'id' IS NULL OR s->'interior'->>'id' !~ '^[a-f0-9-]{36}$' OR jsonb_typeof(s->'interior'->'name') IS DISTINCT FROM 'string' OR length(trim(s->'interior'->>'name')) NOT BETWEEN 1 AND 160) THEN RAISE EXCEPTION 'A planned interior requires its own stable identity and label'; END IF;
 END LOOP;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_structures_history()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
 INSERT INTO world_pixel_structure_use(map_id,revision,object_id,world_id,town_id,place_id,shop_id,geography_id,interior_id)
 SELECT NEW.id,NEW.revision,o->>'id',NEW.world_id,o->'structure'->>'townId',o->'structure'->>'placeId',o->'structure'->>'shopId',o->'structure'->>'geographyId',o->'structure'->'interior'->>'id' FROM jsonb_array_elements(NEW.document->'objects') o WHERE o ? 'structure';
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_transition_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE endpoint record; used_count int;
BEGIN
 PERFORM 1 FROM world WHERE id=NEW.world_id FOR UPDATE;
 IF TG_OP='UPDATE' THEN
  IF NEW.id<>OLD.id OR NEW.world_id<>OLD.world_id OR NEW.creator_id<>OLD.creator_id OR NEW.created_at<>OLD.created_at
   OR NEW.revision<>OLD.revision+1 THEN RAISE EXCEPTION 'Transition identity and history must advance exactly once'; END IF;
 END IF;
 IF NEW.archived_at IS NOT NULL THEN RETURN NEW; END IF;
 FOR endpoint IN SELECT * FROM (VALUES (NEW.source_map_id,NEW.source_x,NEW.source_y),(NEW.target_map_id,NEW.target_x,NEW.target_y)) v(map_id,x,y) LOOP
  IF NOT EXISTS(SELECT 1 FROM world_pixel_map m WHERE m.id=endpoint.map_id AND m.world_id=NEW.world_id AND m.archived_at IS NULL
   AND endpoint.x<(m.document->>'width')::int AND endpoint.y<(m.document->>'height')::int) THEN
   RAISE EXCEPTION 'Transition endpoints must be inside active maps in the same World';
  END IF;
  SELECT count(*) INTO used_count FROM (SELECT 1 FROM world_pixel_transition t WHERE t.world_id=NEW.world_id AND t.archived_at IS NULL AND t.id<>NEW.id
   AND (t.source_map_id=endpoint.map_id OR t.target_map_id=endpoint.map_id) LIMIT 256) links;
  IF used_count>=256 THEN RAISE EXCEPTION 'A map can have up to 256 active entrances'; END IF;
 END LOOP;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_transition_history()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
 INSERT INTO world_pixel_transition_version(transition_id,revision,snapshot) VALUES(NEW.id,NEW.revision,to_jsonb(NEW));
 RETURN NULL;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_transition_map_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
 IF NEW.document->'width' IS NOT DISTINCT FROM OLD.document->'width'
   AND NEW.document->'height' IS NOT DISTINCT FROM OLD.document->'height'
   AND NEW.archived_at IS NOT DISTINCT FROM OLD.archived_at THEN RETURN NEW; END IF;
 IF EXISTS(SELECT 1 FROM world_pixel_transition t WHERE t.world_id=NEW.world_id AND t.archived_at IS NULL AND (
  t.source_map_id=NEW.id AND (NEW.archived_at IS NOT NULL OR t.source_x>=(NEW.document->>'width')::int OR t.source_y>=(NEW.document->>'height')::int)
  OR t.target_map_id=NEW.id AND (NEW.archived_at IS NOT NULL OR t.target_x>=(NEW.document->>'width')::int OR t.target_y>=(NEW.document->>'height')::int)
 )) THEN RAISE EXCEPTION 'Move or archive the affected entrances before cropping or archiving this map'; END IF;
 RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_pixel_visual_hash(b jsonb)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE STRICT
AS $function$
 SELECT encode(sha256(convert_to(world_pixel_canonical_visual_json(CASE WHEN b->>'version'='2' THEN (b-'mechanics')||'{"mechanics":{}}'::jsonb ELSE jsonb_build_object('version',1,'runs',b->'runs','mechanics','{}'::jsonb) END),'UTF8')),'hex');
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_place_operation_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN RAISE EXCEPTION 'Accepted settlement and appearance operations are immutable'; END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_primary_timeline_create()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  INSERT INTO world_timeline(id,world_id,is_primary,name) VALUES(gen_random_uuid()::text,NEW.id,true,'Primary History');
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_settlement_profile_identity_valid()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM world_geography g WHERE g.id=NEW.geography_id AND g.world_id=NEW.world_id AND g.kind='location' AND g.context='settlement')
    THEN RAISE EXCEPTION 'A settlement profile requires its World-owned settlement place identity'; END IF;
  IF TG_OP='UPDATE' AND (NEW.geography_id,NEW.world_id) IS DISTINCT FROM (OLD.geography_id,OLD.world_id)
    THEN RAISE EXCEPTION 'Settlement identity is stable'; END IF;
  RETURN NEW;
END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_sky_number_valid(value text, positive boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
DECLARE n numeric; d numeric;
BEGIN
 IF value IS NULL OR value !~ '^-?[0-9]{1,24}([.][0-9]{1,12}|/[0-9]{1,12})?$' THEN RETURN false; END IF;
 IF position('/' in value)>0 THEN n:=split_part(value,'/',1)::numeric; d:=split_part(value,'/',2)::numeric; IF d=0 THEN RETURN false; END IF; ELSE n:=value::numeric; d:=1; END IF;
 RETURN NOT positive OR n/d>0;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_source_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  RAISE EXCEPTION 'Source baselines, previews and continuity operation receipts are append-only; preserve the accepted history.';
END;
$function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_timeline_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE parent_row world_timeline;
BEGIN
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Archive timelines instead of deleting them'; END IF;
  IF TG_OP='UPDATE' AND (NEW.id<>OLD.id OR NEW.world_id<>OLD.world_id OR NEW.is_primary<>OLD.is_primary OR NEW.parent_id IS DISTINCT FROM OLD.parent_id OR NEW.divergence_year IS DISTINCT FROM OLD.divergence_year) THEN RAISE EXCEPTION 'Timeline ancestry and divergence are immutable'; END IF;
  IF TG_OP='INSERT' AND NOT NEW.is_primary THEN
    SELECT * INTO parent_row FROM world_timeline WHERE id=NEW.parent_id AND world_id=NEW.world_id FOR UPDATE;
    IF NOT FOUND OR parent_row.archived_at IS NOT NULL THEN RAISE EXCEPTION 'Choose an active same-world parent timeline'; END IF;
    IF parent_row.divergence_year IS NOT NULL AND NEW.divergence_year<parent_row.divergence_year THEN RAISE EXCEPTION 'Divergence precedes parent timeline'; END IF;
  END IF;
  RETURN NEW;
END $function$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.world_usage_audit_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  RAISE EXCEPTION 'World usage decisions are append-only; append a new decision instead.';
END;
$function$;
--> statement-breakpoint
-- Tables
CREATE TABLE "admin_event" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "admin_event_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"occurred_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	"actor_id" text,
	"target_id" text,
	"action" text NOT NULL,
	"subject" text DEFAULT '' NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"previous" jsonb,
	"resulting" jsonb
);
--> statement-breakpoint
CREATE TABLE "member_portrait" (
	"user_id" text PRIMARY KEY NOT NULL,
	"image" "bytea" NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "member_portrait_size" CHECK (octet_length("member_portrait"."image") between 1 and 262144)
);
--> statement-breakpoint
CREATE TABLE "member_profile" (
	"user_id" text PRIMARY KEY NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"status_reason" text DEFAULT '' NOT NULL,
	"bio" text DEFAULT '' NOT NULL,
	"show_badge" boolean DEFAULT true NOT NULL,
	"animations" boolean DEFAULT true NOT NULL,
	"reduced_motion" boolean DEFAULT false NOT NULL,
	"last_sign_in_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "member_profile_status_valid" CHECK ("member_profile"."status" in ('active','suspended','disabled')),
	CONSTRAINT "member_profile_bio_length" CHECK (length("member_profile"."bio") <= 500)
);
--> statement-breakpoint
CREATE TABLE "setting" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "staff_assignment" (
	"user_id" text NOT NULL,
	"role_id" uuid NOT NULL,
	"assigned_by" text,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_assignment_user_id_role_id_pk" PRIMARY KEY("user_id","role_id")
);
--> statement-breakpoint
CREATE TABLE "staff_role" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"permissions" text[] DEFAULT '{}'::text[] NOT NULL,
	"retired" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_role_name_length" CHECK (length(btrim("staff_role"."name")) between 1 and 48)
);
--> statement-breakpoint
CREATE TABLE "website_owner" (
	"singleton" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"user_id" text NOT NULL,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "website_owner_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "website_owner_single" CHECK ("website_owner"."singleton")
);
--> statement-breakpoint
CREATE TABLE "site_appearance_setting" (
	"key" text PRIMARY KEY NOT NULL,
	"preset_id" text NOT NULL,
	"page_background" text NOT NULL,
	"surface_background" text NOT NULL,
	"primary_accent" text NOT NULL,
	"secondary_accent" text NOT NULL,
	"main_text" text NOT NULL,
	"muted_text" text NOT NULL,
	"updated_by_user_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "site_appearance_singleton_key" CHECK ("site_appearance_setting"."key" = 'site'),
	CONSTRAINT "site_appearance_preset_valid" CHECK ("site_appearance_setting"."preset_id" IN ('serrian-tide', 'classic')),
	CONSTRAINT "site_appearance_page_background_hex" CHECK ("site_appearance_setting"."page_background" ~ '^#[0-9A-F]{6}$'),
	CONSTRAINT "site_appearance_surface_background_hex" CHECK ("site_appearance_setting"."surface_background" ~ '^#[0-9A-F]{6}$'),
	CONSTRAINT "site_appearance_primary_accent_hex" CHECK ("site_appearance_setting"."primary_accent" ~ '^#[0-9A-F]{6}$'),
	CONSTRAINT "site_appearance_secondary_accent_hex" CHECK ("site_appearance_setting"."secondary_accent" ~ '^#[0-9A-F]{6}$'),
	CONSTRAINT "site_appearance_main_text_hex" CHECK ("site_appearance_setting"."main_text" ~ '^#[0-9A-F]{6}$'),
	CONSTRAINT "site_appearance_muted_text_hex" CHECK ("site_appearance_setting"."muted_text" ~ '^#[0-9A-F]{6}$')
);
--> statement-breakpoint
CREATE TABLE "artwork_collection" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"official" boolean NOT NULL,
	"revision" integer NOT NULL,
	"head_version" integer NOT NULL,
	"published_version" integer,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "artwork_collection_versions" CHECK ("artwork_collection"."revision">0 and "artwork_collection"."head_version">0 and ("artwork_collection"."published_version" is null or "artwork_collection"."published_version" between 1 and "artwork_collection"."head_version"))
);
--> statement-breakpoint
CREATE TABLE "artwork_collection_asset" (
	"collection_id" text NOT NULL,
	"collection_version" integer NOT NULL,
	"asset_id" text NOT NULL,
	"asset_version" integer NOT NULL,
	CONSTRAINT "artwork_collection_asset_collection_id_collection_version_asset_id_pk" PRIMARY KEY("collection_id","collection_version","asset_id")
);
--> statement-breakpoint
CREATE TABLE "artwork_collection_version" (
	"collection_id" text NOT NULL,
	"version" integer NOT NULL,
	"author_id" text NOT NULL,
	"manifest" jsonb NOT NULL,
	"content_hash" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "artwork_collection_version_collection_id_version_pk" PRIMARY KEY("collection_id","version"),
	CONSTRAINT "artwork_collection_version_bounds" CHECK ("artwork_collection_version"."version">0 and "artwork_collection_version"."content_hash" ~ '^[a-f0-9]{64}$' and octet_length("artwork_collection_version"."manifest"::text)<=2097152)
);
--> statement-breakpoint
CREATE TABLE "artwork_grant" (
	"collection_id" text NOT NULL,
	"version" integer NOT NULL,
	"recipient_id" text NOT NULL,
	"issuer_id" text NOT NULL,
	"revision" integer NOT NULL,
	"access" text NOT NULL,
	CONSTRAINT "artwork_grant_collection_id_version_recipient_id_pk" PRIMARY KEY("collection_id","version","recipient_id"),
	CONSTRAINT "artwork_grant_access" CHECK ("artwork_grant"."revision">0 and "artwork_grant"."access" in ('view','use','use-and-export','revoked'))
);
--> statement-breakpoint
CREATE TABLE "artwork_license_review" (
	"asset_id" text NOT NULL,
	"version" integer NOT NULL,
	"source_id" text NOT NULL,
	"review_revision" integer NOT NULL,
	"original_hash" text NOT NULL,
	"license" jsonb NOT NULL,
	CONSTRAINT "artwork_license_review_asset_id_version_review_revision_pk" PRIMARY KEY("asset_id","version","review_revision"),
	CONSTRAINT "artwork_license_review_hash" CHECK ("artwork_license_review"."original_hash" ~ '^[a-f0-9]{64}$')
);
--> statement-breakpoint
CREATE TABLE "artwork_operation" (
	"id" text PRIMARY KEY NOT NULL,
	"actor_id" text NOT NULL,
	"input_hash" text NOT NULL,
	"reserved_bytes" integer DEFAULT 0 NOT NULL,
	"stage" jsonb,
	"result" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "artwork_operation_bounds" CHECK ("artwork_operation"."input_hash" ~ '^[a-f0-9]{64}$' and "artwork_operation"."reserved_bytes" between 0 and 268435456 and ("artwork_operation"."stage" is null or octet_length("artwork_operation"."stage"::text)<=4194304))
);
--> statement-breakpoint
CREATE TABLE "artwork_publication" (
	"collection_id" text NOT NULL,
	"version" integer NOT NULL,
	"request_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "artwork_publication_collection_id_version_pk" PRIMARY KEY("collection_id","version")
);
--> statement-breakpoint
CREATE TABLE "attribute_score_reference" (
	"attribute_key" varchar(3) NOT NULL,
	"score" integer NOT NULL,
	"max_carry" integer,
	"max_lift" integer,
	"max_spheres" integer,
	"spell_weaving" integer,
	"teaching_base" integer,
	"loyalty_base" integer,
	CONSTRAINT "attribute_score_reference_attribute_key_score_pk" PRIMARY KEY("attribute_key","score"),
	CONSTRAINT "attribute_score_reference_key_valid" CHECK ("attribute_score_reference"."attribute_key" IN ('STR', 'INT', 'WIS', 'CHR')),
	CONSTRAINT "attribute_score_reference_score_range" CHECK ("attribute_score_reference"."score" BETWEEN 1 AND 100),
	CONSTRAINT "attribute_score_reference_values_nonnegative" CHECK (("attribute_score_reference"."max_carry" IS NULL OR "attribute_score_reference"."max_carry" >= 0)
        AND ("attribute_score_reference"."max_lift" IS NULL OR "attribute_score_reference"."max_lift" >= 0)
        AND ("attribute_score_reference"."max_spheres" IS NULL OR "attribute_score_reference"."max_spheres" >= 0)
        AND ("attribute_score_reference"."spell_weaving" IS NULL OR "attribute_score_reference"."spell_weaving" >= 0)
        AND ("attribute_score_reference"."teaching_base" IS NULL OR "attribute_score_reference"."teaching_base" >= 0)
        AND ("attribute_score_reference"."loyalty_base" IS NULL OR "attribute_score_reference"."loyalty_base" >= 0)),
	CONSTRAINT "attribute_score_reference_fields_match_key" CHECK ((
          "attribute_score_reference"."attribute_key" = 'STR'
          AND "attribute_score_reference"."max_carry" IS NOT NULL
          AND "attribute_score_reference"."max_lift" IS NOT NULL
          AND "attribute_score_reference"."max_spheres" IS NULL
          AND "attribute_score_reference"."spell_weaving" IS NULL
          AND "attribute_score_reference"."teaching_base" IS NULL
          AND "attribute_score_reference"."loyalty_base" IS NULL
        ) OR (
          "attribute_score_reference"."attribute_key" = 'INT'
          AND "attribute_score_reference"."max_carry" IS NULL
          AND "attribute_score_reference"."max_lift" IS NULL
          AND "attribute_score_reference"."max_spheres" IS NOT NULL
          AND "attribute_score_reference"."spell_weaving" IS NOT NULL
          AND "attribute_score_reference"."teaching_base" IS NULL
          AND "attribute_score_reference"."loyalty_base" IS NULL
        ) OR (
          "attribute_score_reference"."attribute_key" = 'WIS'
          AND "attribute_score_reference"."max_carry" IS NULL
          AND "attribute_score_reference"."max_lift" IS NULL
          AND "attribute_score_reference"."max_spheres" IS NULL
          AND "attribute_score_reference"."spell_weaving" IS NULL
          AND "attribute_score_reference"."teaching_base" IS NOT NULL
          AND "attribute_score_reference"."loyalty_base" IS NULL
        ) OR (
          "attribute_score_reference"."attribute_key" = 'CHR'
          AND "attribute_score_reference"."max_carry" IS NULL
          AND "attribute_score_reference"."max_lift" IS NULL
          AND "attribute_score_reference"."max_spheres" IS NULL
          AND "attribute_score_reference"."spell_weaving" IS NULL
          AND "attribute_score_reference"."teaching_base" IS NULL
          AND "attribute_score_reference"."loyalty_base" IS NOT NULL
        ))
);
--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"issuer" text NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"username" text,
	"display_username" text,
	CONSTRAINT "user_email_unique" UNIQUE("email"),
	CONSTRAINT "user_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_role" (
	"user_id" text NOT NULL,
	"role" "serrian_role" NOT NULL,
	"included" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "user_role_user_id_role_pk" PRIMARY KEY("user_id","role")
);
--> statement-breakpoint
CREATE TABLE "campaign" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"overview" text DEFAULT '' NOT NULL,
	"attribute_points" double precision NOT NULL,
	"skill_points" double precision NOT NULL,
	"max_starting_skill" double precision NOT NULL,
	"points_to_unlock_next_tier" double precision NOT NULL,
	"max_points_in_skill" double precision NOT NULL,
	"starting_credit_amount" double precision NOT NULL,
	"currency_system" "campaign_currency_system" NOT NULL,
	"fate_point_method" "campaign_fate_point_method" NOT NULL,
	"assigned_fate_points" integer,
	"legacy_derived_ability_compatibility_resolved" boolean DEFAULT false NOT NULL,
	"created_by_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp,
	"archived_by_user_id" text,
	"archive_reason" text DEFAULT '' NOT NULL,
	CONSTRAINT "campaign_archive_state_valid" CHECK ((
        ("campaign"."archived_at" IS NULL AND "campaign"."archived_by_user_id" IS NULL AND "campaign"."archive_reason" = '')
        OR "campaign"."archived_at" IS NOT NULL
      ))
);
--> statement-breakpoint
CREATE TABLE "campaign_allowed_system" (
	"campaign_id" integer NOT NULL,
	"system" "campaign_system" NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "campaign_allowed_system_campaign_id_system_pk" PRIMARY KEY("campaign_id","system")
);
--> statement-breakpoint
CREATE TABLE "campaign_derived_currency" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"credits_per_unit" double precision NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "campaign_player" (
	"campaign_id" integer NOT NULL,
	"user_id" text NOT NULL,
	"is_npc_controller" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_player_campaign_id_user_id_pk" PRIMARY KEY("campaign_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "campaign_skill_exclusion" (
	"campaign_id" integer NOT NULL,
	"skill_id" integer NOT NULL,
	"path_key" text NOT NULL,
	CONSTRAINT "campaign_skill_exclusion_campaign_id_path_key_pk" PRIMARY KEY("campaign_id","path_key"),
	CONSTRAINT "campaign_skill_exclusion_path_valid" CHECK ("campaign_skill_exclusion"."path_key" ~ '^[1-9][0-9]*(>[1-9][0-9]*)*$' AND split_part("campaign_skill_exclusion"."path_key", '>', -1) = "campaign_skill_exclusion"."skill_id"::text)
);
--> statement-breakpoint
CREATE TABLE "catalog_visibility_activation" (
	"manifest_hash" text PRIMARY KEY NOT NULL,
	"classified_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "catalog_visibility_scope_activation" (
	"catalog_key" text PRIMARY KEY NOT NULL,
	"activated_at" timestamp DEFAULT now() NOT NULL,
	"activated_by_user_id" text,
	"activation_method" text NOT NULL,
	"manifest_hash" text,
	CONSTRAINT "catalog_scope_activation_key_valid" CHECK ("catalog_visibility_scope_activation"."catalog_key" IN ('race', 'creature', 'skill', 'derivedAbility', 'equipment', 'inventory')),
	CONSTRAINT "catalog_scope_activation_method_valid" CHECK (("catalog_visibility_scope_activation"."activation_method" = 'manual' AND "catalog_visibility_scope_activation"."activated_by_user_id" IS NOT NULL AND "catalog_visibility_scope_activation"."manifest_hash" IS NULL) OR ("catalog_visibility_scope_activation"."activation_method" = 'classified-manifest' AND "catalog_visibility_scope_activation"."manifest_hash" IS NOT NULL AND "catalog_visibility_scope_activation"."catalog_key" IN ('race', 'creature', 'skill', 'derivedAbility')))
);
--> statement-breakpoint
CREATE TABLE "user_catalog_preferences" (
	"user_id" text PRIMARY KEY NOT NULL,
	"race_visibility" text DEFAULT 'canon-and-mine' NOT NULL,
	"creature_visibility" text DEFAULT 'canon-and-mine' NOT NULL,
	"skill_visibility" text DEFAULT 'canon-and-mine' NOT NULL,
	"derived_ability_visibility" text DEFAULT 'canon-and-mine' NOT NULL,
	"equipment_visibility" text DEFAULT 'canon-and-mine' NOT NULL,
	"inventory_visibility" text DEFAULT 'canon-and-mine' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "user_catalog_preferences_race_valid" CHECK ("user_catalog_preferences"."race_visibility" IN ('canon', 'canon-and-mine', 'mine')),
	CONSTRAINT "user_catalog_preferences_creature_valid" CHECK ("user_catalog_preferences"."creature_visibility" IN ('canon', 'canon-and-mine', 'mine')),
	CONSTRAINT "user_catalog_preferences_skill_valid" CHECK ("user_catalog_preferences"."skill_visibility" IN ('canon', 'canon-and-mine', 'mine')),
	CONSTRAINT "user_catalog_preferences_derived_ability_valid" CHECK ("user_catalog_preferences"."derived_ability_visibility" IN ('canon', 'canon-and-mine', 'mine')),
	CONSTRAINT "user_catalog_preferences_equipment_valid" CHECK ("user_catalog_preferences"."equipment_visibility" IN ('canon', 'canon-and-mine', 'mine')),
	CONSTRAINT "user_catalog_preferences_inventory_valid" CHECK ("user_catalog_preferences"."inventory_visibility" IN ('canon', 'canon-and-mine', 'mine'))
);
--> statement-breakpoint
CREATE TABLE "chat_message" (
	"id" serial PRIMARY KEY NOT NULL,
	"room_id" integer NOT NULL,
	"author_user_id" text NOT NULL,
	"client_request_id" text NOT NULL,
	"content" text NOT NULL,
	"status" "chat_message_status" DEFAULT 'active' NOT NULL,
	"deleted_at" timestamp,
	"deleted_by_user_id" text,
	"deletion_reason" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "chat_message_client_request_id_valid" CHECK ("chat_message"."client_request_id" = trim("chat_message"."client_request_id")
        AND length("chat_message"."client_request_id") BETWEEN 1 AND 100),
	CONSTRAINT "chat_message_content_valid" CHECK ("chat_message"."content" ~ '[^[:space:]]'
        AND length("chat_message"."content") <= 1000),
	CONSTRAINT "chat_message_deletion_reason_length_valid" CHECK (length("chat_message"."deletion_reason") <= 500),
	CONSTRAINT "chat_message_lifecycle_valid" CHECK ((
        "chat_message"."status" = 'active'
        AND "chat_message"."deleted_at" IS NULL
        AND "chat_message"."deleted_by_user_id" IS NULL
        AND "chat_message"."deletion_reason" = ''
      ) OR (
        "chat_message"."status" = 'deleted'
        AND "chat_message"."deleted_at" IS NOT NULL
        AND "chat_message"."deleted_by_user_id" IS NOT NULL
      ))
);
--> statement-breakpoint
CREATE TABLE "chat_room" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"scope" "chat_room_scope" NOT NULL,
	"campaign_id" integer,
	"is_archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "chat_room_slug_valid" CHECK ("chat_room"."slug" = trim("chat_room"."slug")
        AND length("chat_room"."slug") BETWEEN 1 AND 80
        AND "chat_room"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "chat_room_name_valid" CHECK ("chat_room"."name" = trim("chat_room"."name")
        AND length("chat_room"."name") BETWEEN 1 AND 100),
	CONSTRAINT "chat_room_scope_campaign_valid" CHECK ((
        ("chat_room"."scope" = 'campaign' AND "chat_room"."campaign_id" IS NOT NULL)
        OR ("chat_room"."scope" <> 'campaign' AND "chat_room"."campaign_id" IS NULL)
      ))
);
--> statement-breakpoint
CREATE TABLE "chat_room_member" (
	"room_id" integer NOT NULL,
	"user_id" text NOT NULL,
	"joined_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "chat_room_member_room_id_user_id_pk" PRIMARY KEY("room_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "announcement_room" (
	"room_id" integer PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "board_entry" (
	"message_id" integer PRIMARY KEY NOT NULL,
	"post_id" integer NOT NULL,
	"title" text,
	CONSTRAINT "board_entry_title" CHECK (("board_entry"."message_id" = "board_entry"."post_id") = ("board_entry"."title" is not null) and length(btrim(coalesce("board_entry"."title", 'reply'))) between 1 and 120)
);
--> statement-breakpoint
CREATE TABLE "community_preference" (
	"user_id" text PRIMARY KEY NOT NULL,
	"direct_messages" text DEFAULT 'everyone' NOT NULL,
	"friend_requests" boolean DEFAULT true NOT NULL,
	"searchable" boolean DEFAULT true NOT NULL,
	"presence" text DEFAULT 'friends' NOT NULL,
	"mentions" boolean DEFAULT true NOT NULL,
	CONSTRAINT "community_preference_messages" CHECK ("community_preference"."direct_messages" in ('everyone','friends','nobody')),
	CONSTRAINT "community_preference_presence" CHECK ("community_preference"."presence" in ('everyone','friends','nobody'))
);
--> statement-breakpoint
CREATE TABLE "conversation_reader" (
	"user_id" text NOT NULL,
	"room_id" integer NOT NULL,
	"read_through" integer DEFAULT 0 NOT NULL,
	"muted" boolean DEFAULT false NOT NULL,
	"hidden_through" integer,
	CONSTRAINT "conversation_reader_user_id_room_id_pk" PRIMARY KEY("user_id","room_id")
);
--> statement-breakpoint
CREATE TABLE "friendship" (
	"first_id" text NOT NULL,
	"second_id" text NOT NULL,
	"requested_by" text NOT NULL,
	"accepted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "friendship_first_id_second_id_pk" PRIMARY KEY("first_id","second_id"),
	CONSTRAINT "friendship_pair" CHECK ("friendship"."first_id" collate "C" < "friendship"."second_id" collate "C" and "friendship"."requested_by" in ("friendship"."first_id", "friendship"."second_id"))
);
--> statement-breakpoint
CREATE TABLE "member_block" (
	"user_id" text NOT NULL,
	"blocked_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "member_block_user_id_blocked_id_pk" PRIMARY KEY("user_id","blocked_id"),
	CONSTRAINT "member_block_distinct" CHECK ("member_block"."user_id" <> "member_block"."blocked_id")
);
--> statement-breakpoint
CREATE TABLE "member_notice" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "member_notice_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"actor_id" text,
	"message_id" integer,
	"detail" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone,
	CONSTRAINT "member_notice_kind" CHECK ("member_notice"."kind" in ('mention','reply','friend-request','friend-accepted','message-removed','posting-paused'))
);
--> statement-breakpoint
CREATE TABLE "member_presence" (
	"user_id" text PRIMARY KEY NOT NULL,
	"seen_at" timestamp with time zone,
	"status" text DEFAULT 'online' NOT NULL,
	CONSTRAINT "member_presence_status" CHECK ("member_presence"."status" in ('online','away','busy','invisible'))
);
--> statement-breakpoint
CREATE TABLE "member_restriction" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "member_restriction_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"reason" text NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone,
	"lifted_at" timestamp with time zone,
	"lifted_by" text
);
--> statement-breakpoint
CREATE TABLE "message_reply" (
	"message_id" integer PRIMARY KEY NOT NULL,
	"replied_to" integer
);
--> statement-breakpoint
CREATE TABLE "message_report" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "message_report_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"reporter_id" text NOT NULL,
	"subject_id" text NOT NULL,
	"message_id" integer,
	"room_name" text NOT NULL,
	"evidence" text NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	"resolved_by" text,
	"resolution" text,
	CONSTRAINT "message_report_reason" CHECK (length(btrim("message_report"."reason")) between 3 and 500)
);
--> statement-breakpoint
CREATE TABLE "message_version" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "message_version_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"message_id" integer NOT NULL,
	"content" text NOT NULL,
	"replaced_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "post_reader" (
	"user_id" text NOT NULL,
	"post_id" integer NOT NULL,
	"read_through" integer NOT NULL,
	CONSTRAINT "post_reader_user_id_post_id_pk" PRIMARY KEY("user_id","post_id")
);
--> statement-breakpoint
CREATE TABLE "room_detail" (
	"room_id" integer PRIMARY KEY NOT NULL,
	"about" text DEFAULT '' NOT NULL,
	"position" integer NOT NULL,
	"board" boolean DEFAULT false NOT NULL,
	CONSTRAINT "room_detail_about" CHECK (length("room_detail"."about") <= 200)
);
--> statement-breakpoint
CREATE TABLE "companion_profile" (
	"character_id" integer PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"control_model" text,
	"combat_preference" text,
	"relationship_notes" text DEFAULT '' NOT NULL,
	"requires_owner_review" boolean DEFAULT false NOT NULL,
	"revision" integer NOT NULL,
	"updated_by_user_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "companion_profile_choices_valid" CHECK (("companion_profile"."control_model" IS NULL AND "companion_profile"."combat_preference" IS NULL) OR ("companion_profile"."control_model" IS NOT NULL AND "companion_profile"."combat_preference" IS NOT NULL AND "companion_profile"."control_model" IN ('player-directed','owner-commands','god-directed') AND "companion_profile"."combat_preference" IN ('normally-joins','normally-stays-out','decide-at-start'))),
	CONSTRAINT "companion_profile_notes_valid" CHECK (length("companion_profile"."relationship_notes") <= 1000),
	CONSTRAINT "companion_profile_revision_valid" CHECK ("companion_profile"."revision" > 0)
);
--> statement-breakpoint
CREATE TABLE "companion_profile_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"actor_user_id" text,
	"request_key" text NOT NULL,
	"revision" integer NOT NULL,
	"command" jsonb NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "companion_profile_event_request_uq" UNIQUE("character_id","request_key"),
	CONSTRAINT "companion_profile_event_revision_uq" UNIQUE("character_id","revision"),
	CONSTRAINT "companion_profile_event_revision_valid" CHECK ("companion_profile_event"."revision" > 0)
);
--> statement-breakpoint
CREATE TABLE "companion_profile_role" (
	"character_id" integer NOT NULL,
	"role" text NOT NULL,
	"other_label" text DEFAULT '' NOT NULL,
	"maximum_riders" integer,
	"mount_notes" text DEFAULT '' NOT NULL,
	CONSTRAINT "companion_profile_role_character_id_role_pk" PRIMARY KEY("character_id","role"),
	CONSTRAINT "companion_profile_role_valid" CHECK ("companion_profile_role"."role" IN ('companion','mount','familiar','pack-working','guard-combat','scout-utility','other')),
	CONSTRAINT "companion_profile_other_valid" CHECK (("companion_profile_role"."role" = 'other' AND length(btrim("companion_profile_role"."other_label")) BETWEEN 1 AND 120 AND "companion_profile_role"."other_label" ~ '[[:alnum:]]') OR ("companion_profile_role"."role" <> 'other' AND "companion_profile_role"."other_label" = '')),
	CONSTRAINT "companion_profile_mount_valid" CHECK (("companion_profile_role"."role" = 'mount' AND "companion_profile_role"."maximum_riders" IS NOT NULL AND "companion_profile_role"."maximum_riders" > 0 AND length("companion_profile_role"."mount_notes") <= 500) OR ("companion_profile_role"."role" <> 'mount' AND "companion_profile_role"."maximum_riders" IS NULL AND "companion_profile_role"."mount_notes" = ''))
);
--> statement-breakpoint
CREATE TABLE "companion_disposition_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"actor_user_id" text,
	"request_key" text NOT NULL,
	"revision" integer NOT NULL,
	"command" jsonb NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "companion_disposition_event_request_uq" UNIQUE("character_id","request_key"),
	CONSTRAINT "companion_disposition_event_revision_uq" UNIQUE("character_id","revision"),
	CONSTRAINT "companion_disposition_event_revision_valid" CHECK ("companion_disposition_event"."revision" > 0)
);
--> statement-breakpoint
CREATE TABLE "creature_vessel_profile" (
	"item_id" integer PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "owned_creature_disposition" (
	"character_id" integer PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"disposition" text NOT NULL,
	"away_note" text DEFAULT '' NOT NULL,
	"vessel_instance_id" integer,
	"vessel_item_id" integer,
	"revision" integer NOT NULL,
	"updated_by_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "owned_creature_vessel_one_creature" UNIQUE("vessel_instance_id"),
	CONSTRAINT "owned_creature_disposition_valid" CHECK ("owned_creature_disposition"."disposition" IN ('accompanying','vessel-bound','away')),
	CONSTRAINT "owned_creature_disposition_binding_valid" CHECK (("owned_creature_disposition"."disposition" = 'vessel-bound' AND "owned_creature_disposition"."vessel_instance_id" IS NOT NULL AND "owned_creature_disposition"."vessel_item_id" IS NOT NULL) OR ("owned_creature_disposition"."disposition" IN ('accompanying','away') AND "owned_creature_disposition"."vessel_instance_id" IS NULL AND "owned_creature_disposition"."vessel_item_id" IS NULL)),
	CONSTRAINT "owned_creature_disposition_note_valid" CHECK (length("owned_creature_disposition"."away_note") <= 240 AND ("owned_creature_disposition"."disposition" = 'away' OR "owned_creature_disposition"."away_note" = '')),
	CONSTRAINT "owned_creature_disposition_revision_valid" CHECK ("owned_creature_disposition"."revision" > 0)
);
--> statement-breakpoint
CREATE TABLE "container_profiles" (
	"item_id" integer PRIMARY KEY NOT NULL,
	"classification" text DEFAULT 'generic' NOT NULL,
	"max_weight_lb" double precision,
	"volume_capacity_l" double precision,
	"max_item_dimension_cm" double precision,
	"allows_nested_containers" boolean DEFAULT true NOT NULL,
	"liquid_only" boolean DEFAULT false NOT NULL,
	"allowed_categories" text[] DEFAULT '{}'::text[] NOT NULL,
	"allowed_record_types" text[] DEFAULT '{}'::text[] NOT NULL,
	"contained_weight_behavior" text DEFAULT 'normal' NOT NULL,
	"weight_capacity_mode" text DEFAULT 'normal' NOT NULL,
	"volume_capacity_mode" text DEFAULT 'normal' NOT NULL,
	"fixed_loaded_weight_lb" double precision,
	"magical_content_restriction" text DEFAULT 'any' NOT NULL,
	"time_behavior" text DEFAULT 'normal' NOT NULL,
	"time_multiplier" double precision,
	"time_applies_to" text DEFAULT 'all' NOT NULL,
	"time_categories" text[] DEFAULT '{}'::text[] NOT NULL,
	"time_record_types" text[] DEFAULT '{}'::text[] NOT NULL,
	"living_contents_allowed" boolean DEFAULT false NOT NULL,
	"source" jsonb,
	"closure_mode" text DEFAULT 'always-accessible' NOT NULL,
	"retrieve_initiative_cost" double precision,
	"stow_initiative_cost" double precision,
	"open_initiative_cost" double precision,
	"close_initiative_cost" double precision,
	CONSTRAINT "container_closure_mode_valid" CHECK ("container_profiles"."closure_mode" in ('always-accessible','open-close')),
	CONSTRAINT "container_access_cost_0_valid" CHECK ("container_profiles"."retrieve_initiative_cost" is null or ("container_profiles"."retrieve_initiative_cost" >= 0 and "container_profiles"."retrieve_initiative_cost" < 'Infinity'::float8)),
	CONSTRAINT "container_access_cost_1_valid" CHECK ("container_profiles"."stow_initiative_cost" is null or ("container_profiles"."stow_initiative_cost" >= 0 and "container_profiles"."stow_initiative_cost" < 'Infinity'::float8)),
	CONSTRAINT "container_access_cost_2_valid" CHECK ("container_profiles"."open_initiative_cost" is null or ("container_profiles"."open_initiative_cost" >= 0 and "container_profiles"."open_initiative_cost" < 'Infinity'::float8)),
	CONSTRAINT "container_access_cost_3_valid" CHECK ("container_profiles"."close_initiative_cost" is null or ("container_profiles"."close_initiative_cost" >= 0 and "container_profiles"."close_initiative_cost" < 'Infinity'::float8)),
	CONSTRAINT "container_weight_behavior_valid" CHECK ("container_profiles"."contained_weight_behavior" in ('normal','contents-weightless','fixed')),
	CONSTRAINT "container_capacity_modes_valid" CHECK ("container_profiles"."weight_capacity_mode" in ('normal','unlimited') and "container_profiles"."volume_capacity_mode" in ('normal','unlimited')),
	CONSTRAINT "container_fixed_weight_valid" CHECK (("container_profiles"."fixed_loaded_weight_lb" is null or ("container_profiles"."fixed_loaded_weight_lb" >= 0 and "container_profiles"."fixed_loaded_weight_lb" < 'Infinity'::float8)) and ("container_profiles"."contained_weight_behavior" <> 'fixed' or "container_profiles"."fixed_loaded_weight_lb" is not null)),
	CONSTRAINT "container_magic_restriction_valid" CHECK ("container_profiles"."magical_content_restriction" in ('any','mundane-only','magical-only')),
	CONSTRAINT "container_time_valid" CHECK ("container_profiles"."time_behavior" in ('normal','suspended','slowed','accelerated') and ("container_profiles"."time_behavior" not in ('slowed','accelerated') or ("container_profiles"."time_multiplier" is not null and "container_profiles"."time_multiplier" > 0 and "container_profiles"."time_multiplier" < 'Infinity'::float8 and (("container_profiles"."time_behavior" = 'slowed' and "container_profiles"."time_multiplier" < 1) or ("container_profiles"."time_behavior" = 'accelerated' and "container_profiles"."time_multiplier" > 1))))),
	CONSTRAINT "container_time_scope_valid" CHECK ("container_profiles"."time_applies_to" in ('all','perishables','living','categories-types')),
	CONSTRAINT "container_source_valid" CHECK ("container_profiles"."source" is null or (jsonb_typeof("container_profiles"."source") = 'object' and "container_profiles"."source"->>'mode' in ('finite','infinite') and length("container_profiles"."source"->'substance'->>'id') > 0 and length("container_profiles"."source"->'substance'->>'name') > 0 and ("container_profiles"."source"->>'mode' <> 'infinite' or "container_profiles"."contained_weight_behavior" <> 'normal'))),
	CONSTRAINT "container_classification_valid" CHECK ("container_profiles"."classification" in ('pocket','pouch','backpack','quiver','sheath','holster','case','chest','crate','bottle','flask','generic')),
	CONSTRAINT "container_weight_finite" CHECK ("container_profiles"."max_weight_lb" is null or ("container_profiles"."max_weight_lb" >= 0 and "container_profiles"."max_weight_lb" < 'Infinity'::float8)),
	CONSTRAINT "container_volume_finite" CHECK ("container_profiles"."volume_capacity_l" is null or ("container_profiles"."volume_capacity_l" >= 0 and "container_profiles"."volume_capacity_l" < 'Infinity'::float8)),
	CONSTRAINT "container_dimension_finite" CHECK ("container_profiles"."max_item_dimension_cm" is null or ("container_profiles"."max_item_dimension_cm" >= 0 and "container_profiles"."max_item_dimension_cm" < 'Infinity'::float8))
);
--> statement-breakpoint
CREATE TABLE "inventory_container_substance" (
	"instance_id" integer PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"substance" jsonb NOT NULL,
	"quantity" double precision NOT NULL,
	CONSTRAINT "container_substance_quantity_valid" CHECK ("inventory_container_substance"."quantity" > 0 and "inventory_container_substance"."quantity" < 'Infinity'::float8)
);
--> statement-breakpoint
CREATE TABLE "inventory_instance_location" (
	"instance_id" integer PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"container_instance_id" integer NOT NULL,
	"container_item_id" integer NOT NULL,
	CONSTRAINT "instance_location_not_self" CHECK ("inventory_instance_location"."instance_id" <> "inventory_instance_location"."container_instance_id")
);
--> statement-breakpoint
CREATE TABLE "inventory_stack_location" (
	"character_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"container_instance_id" integer NOT NULL,
	"container_item_id" integer NOT NULL,
	"quantity" integer NOT NULL,
	CONSTRAINT "inventory_stack_location_character_id_item_id_container_instance_id_pk" PRIMARY KEY("character_id","item_id","container_instance_id"),
	CONSTRAINT "stack_location_quantity_positive" CHECK ("inventory_stack_location"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "creature_evolution_requirements" (
	"id" serial PRIMARY KEY NOT NULL,
	"path_id" integer NOT NULL,
	"requirement_key" text NOT NULL,
	"group_number" integer NOT NULL,
	"sort_order" integer NOT NULL,
	"requirement_type" text NOT NULL,
	"operator" text,
	"required_value" double precision,
	"skill_id" integer,
	"item_id" integer,
	"item_holder" text,
	"creature_ability_canonical_id" text,
	"creature_form_key" text,
	"condition_name" text,
	"manual_category" text,
	"notes" text DEFAULT '' NOT NULL,
	CONSTRAINT "creature_evolution_requirement_key" UNIQUE("path_id","requirement_key"),
	CONSTRAINT "creature_evolution_requirement_identity" CHECK (length(trim("creature_evolution_requirements"."requirement_key")) > 0 AND "creature_evolution_requirements"."group_number" >= 0 AND "creature_evolution_requirements"."sort_order" >= 0),
	CONSTRAINT "creature_evolution_requirement_type" CHECK ("creature_evolution_requirements"."requirement_type" IN ('age','current-experience','total-experience','skill','creature-ability','item','condition','form-access','manual')),
	CONSTRAINT "creature_evolution_requirement_value" CHECK ("creature_evolution_requirements"."required_value" IS NULL OR ("creature_evolution_requirements"."required_value" >= 0 AND "creature_evolution_requirements"."required_value" < 'Infinity'::float8)),
	CONSTRAINT "creature_evolution_requirement_shape" CHECK (coalesce(
    ("creature_evolution_requirements"."requirement_type" IN ('age','current-experience','total-experience') AND "creature_evolution_requirements"."operator" IN ('gte','gt','lte','lt','eq','neq') AND "creature_evolution_requirements"."required_value" IS NOT NULL)
    OR ("creature_evolution_requirements"."requirement_type" = 'skill' AND "creature_evolution_requirements"."skill_id" IS NOT NULL AND "creature_evolution_requirements"."operator" IN ('possessed','not-possessed') AND "creature_evolution_requirements"."required_value" IS NULL)
    OR ("creature_evolution_requirements"."requirement_type" = 'creature-ability' AND length(trim("creature_evolution_requirements"."creature_ability_canonical_id")) > 0 AND "creature_evolution_requirements"."operator" IN ('possessed','not-possessed') AND "creature_evolution_requirements"."required_value" IS NULL)
    OR ("creature_evolution_requirements"."requirement_type" = 'item' AND "creature_evolution_requirements"."item_id" IS NOT NULL AND "creature_evolution_requirements"."item_holder" IN ('creature','owner') AND "creature_evolution_requirements"."operator" = 'possessed' AND "creature_evolution_requirements"."required_value" IS NULL)
    OR ("creature_evolution_requirements"."requirement_type" = 'condition' AND length(trim("creature_evolution_requirements"."condition_name")) > 0 AND "creature_evolution_requirements"."operator" IN ('possessed','not-possessed') AND "creature_evolution_requirements"."required_value" IS NULL)
    OR ("creature_evolution_requirements"."requirement_type" = 'form-access' AND length(trim("creature_evolution_requirements"."creature_form_key")) > 0 AND "creature_evolution_requirements"."operator" = 'possessed' AND "creature_evolution_requirements"."required_value" IS NULL)
    OR ("creature_evolution_requirements"."requirement_type" = 'manual' AND "creature_evolution_requirements"."manual_category" IN ('god-approval','story-event','milestone','environment','current-form','custom') AND length(trim("creature_evolution_requirements"."notes")) > 0 AND "creature_evolution_requirements"."operator" IS NULL AND "creature_evolution_requirements"."required_value" IS NULL), false))
);
--> statement-breakpoint
CREATE TABLE "challenge_rating_reference" (
	"challenge_rating" integer PRIMARY KEY NOT NULL,
	"threat_band" text DEFAULT '' NOT NULL,
	"attack_target_guidance" text DEFAULT '' NOT NULL,
	"damage_guidance" text DEFAULT '' NOT NULL,
	"initiative_guidance" text DEFAULT '' NOT NULL,
	"soak_guidance" text DEFAULT '' NOT NULL,
	"hp_toughness_guidance" text DEFAULT '' NOT NULL,
	"kill_xp" integer,
	"current_creature_example" text DEFAULT '' NOT NULL,
	"example_notes" text DEFAULT '' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "challenge_rating_reference_range" CHECK ("challenge_rating_reference"."challenge_rating" BETWEEN 1 AND 50),
	CONSTRAINT "challenge_rating_reference_xp" CHECK ("challenge_rating_reference"."kill_xp" IS NULL OR "challenge_rating_reference"."kill_xp" >= 0)
);
--> statement-breakpoint
CREATE TABLE "creatures" (
	"id" serial PRIMARY KEY NOT NULL,
	"canonical_id" text NOT NULL,
	"canonical_name" text NOT NULL,
	"interaction_rules_json" jsonb,
	"family" text DEFAULT '' NOT NULL,
	"creature_type" text DEFAULT '' NOT NULL,
	"size" text NOT NULL,
	"hp_multiplier_steps" integer DEFAULT 0 NOT NULL,
	"total_hp" integer,
	"base_movement_steps" integer DEFAULT 0 NOT NULL,
	"base_magic_steps" integer DEFAULT 0 NOT NULL,
	"challenge_rating" integer,
	"kill_xp" integer,
	"description" text DEFAULT '' NOT NULL,
	"typical_behavior" text DEFAULT '' NOT NULL,
	"habitat_ecology" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"is_system_canon" boolean DEFAULT false NOT NULL,
	"canon_marked_by_user_id" text,
	"canon_marked_at" timestamp,
	"created_by_user_id" text,
	"source_system" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp,
	"archived_by_user_id" text,
	"archive_reason" text DEFAULT '' NOT NULL,
	"parent_creature_id" integer,
	"calculated_challenge_rating" integer,
	"challenge_rating_adjustment" integer DEFAULT 0 NOT NULL,
	"challenge_rating_adjustment_reason" text DEFAULT '' NOT NULL,
	CONSTRAINT "creatures_canonical_id_uq" UNIQUE("canonical_id"),
	CONSTRAINT "creatures_canon_state_valid" CHECK ((
    ("creatures"."is_system_canon" = false AND "creatures"."canon_marked_by_user_id" IS NULL AND "creatures"."canon_marked_at" IS NULL)
    OR ("creatures"."is_system_canon" = true AND "creatures"."canon_marked_by_user_id" IS NOT NULL AND "creatures"."canon_marked_at" IS NOT NULL)
  )),
	CONSTRAINT "creatures_canonical_id_nonblank" CHECK (length(trim("creatures"."canonical_id")) > 0),
	CONSTRAINT "creatures_canonical_id_uppercase" CHECK ("creatures"."canonical_id" = upper("creatures"."canonical_id")),
	CONSTRAINT "creatures_interaction_rules_shape" CHECK ("creatures"."interaction_rules_json" IS NULL OR (jsonb_typeof("creatures"."interaction_rules_json") = 'object' AND "creatures"."interaction_rules_json"->>'schemaVersion' IS NOT DISTINCT FROM '1' AND jsonb_typeof("creatures"."interaction_rules_json"->'rules') IS NOT DISTINCT FROM 'array')),
	CONSTRAINT "creatures_name_nonblank" CHECK (length(trim("creatures"."canonical_name")) > 0),
	CONSTRAINT "creatures_size_valid" CHECK ("creatures"."size" IN ('Minuscule','Tiny','Small','Medium','Large','Huge','Gargantuan','Colossal')),
	CONSTRAINT "creatures_hp_multiplier_steps_valid" CHECK ("creatures"."hp_multiplier_steps" >= 0),
	CONSTRAINT "creatures_total_hp_valid" CHECK ("creatures"."total_hp" IS NULL OR "creatures"."total_hp" >= 0),
	CONSTRAINT "creatures_base_movement_steps_valid" CHECK ("creatures"."base_movement_steps" >= 0),
	CONSTRAINT "creatures_base_magic_steps_valid" CHECK ("creatures"."base_magic_steps" >= 0),
	CONSTRAINT "creatures_parent_not_self" CHECK ("creatures"."parent_creature_id" IS NULL OR "creatures"."parent_creature_id" <> "creatures"."id"),
	CONSTRAINT "creatures_cr_valid" CHECK ("creatures"."challenge_rating" IS NULL OR "creatures"."challenge_rating" BETWEEN 1 AND 50),
	CONSTRAINT "creatures_calculated_cr_valid" CHECK ("creatures"."calculated_challenge_rating" IS NULL OR "creatures"."calculated_challenge_rating" BETWEEN 1 AND 50),
	CONSTRAINT "creatures_xp_valid" CHECK ("creatures"."kill_xp" IS NULL OR "creatures"."kill_xp" >= 0),
	CONSTRAINT "creatures_adjustment_valid" CHECK ("creatures"."challenge_rating_adjustment" BETWEEN -49 AND 49),
	CONSTRAINT "creatures_archive_state_valid" CHECK ((
        ("creatures"."archived_at" IS NULL AND "creatures"."archived_by_user_id" IS NULL AND "creatures"."archive_reason" = '')
        OR "creatures"."archived_at" IS NOT NULL
      ))
);
--> statement-breakpoint
CREATE TABLE "creature_abilities" (
	"id" serial PRIMARY KEY NOT NULL,
	"canonical_id" text NOT NULL,
	"creature_id" integer NOT NULL,
	"variant_id" integer,
	"ability_name" text NOT NULL,
	"ability_type" text DEFAULT '' NOT NULL,
	"activation" text DEFAULT '' NOT NULL,
	"requirements" text DEFAULT '' NOT NULL,
	"uses_recharge" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"mechanical_effect" text DEFAULT '' NOT NULL,
	"authoring_json" jsonb,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"cr_impact" text DEFAULT 'None' NOT NULL,
	CONSTRAINT "creature_abilities_canonical_id_uq" UNIQUE("canonical_id"),
	CONSTRAINT "creature_abilities_authoring_shape" CHECK ("creature_abilities"."authoring_json" IS NULL OR (jsonb_typeof("creature_abilities"."authoring_json") = 'object' AND ("creature_abilities"."authoring_json"->>'schemaVersion') IS NOT NULL AND ("creature_abilities"."authoring_json"->>'schemaVersion') = '1')),
	CONSTRAINT "creature_abilities_canonical_id_uppercase" CHECK ("creature_abilities"."canonical_id" = upper("creature_abilities"."canonical_id")),
	CONSTRAINT "creature_abilities_canonical_id_nonblank" CHECK (length(trim("creature_abilities"."canonical_id")) > 0),
	CONSTRAINT "creature_abilities_name_nonblank" CHECK (length(trim("creature_abilities"."ability_name")) > 0),
	CONSTRAINT "creature_abilities_cr_impact_valid" CHECK ("creature_abilities"."cr_impact" IN ('None','Minor','Moderate','Major','Extreme'))
);
--> statement-breakpoint
CREATE TABLE "creature_ability_effects" (
	"id" serial PRIMARY KEY NOT NULL,
	"ability_id" integer NOT NULL,
	"effect_key" text NOT NULL,
	"schema_version" integer NOT NULL,
	"effect_json" jsonb NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "creature_ability_effects_ability_key_uq" UNIQUE("ability_id","effect_key"),
	CONSTRAINT "creature_ability_effects_ability_order_uq" UNIQUE("ability_id","sort_order"),
	CONSTRAINT "creature_ability_effects_key_nonblank" CHECK (length(trim("creature_ability_effects"."effect_key")) > 0),
	CONSTRAINT "creature_ability_effects_schema_version_positive" CHECK ("creature_ability_effects"."schema_version" > 0),
	CONSTRAINT "creature_ability_effects_sort_order_nonnegative" CHECK ("creature_ability_effects"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "creature_attacks" (
	"id" serial PRIMARY KEY NOT NULL,
	"canonical_id" text NOT NULL,
	"creature_id" integer NOT NULL,
	"variant_id" integer,
	"attack_name" text NOT NULL,
	"attack_percentage" double precision,
	"damage" text,
	"damage_type" text DEFAULT '' NOT NULL,
	"range_reach" text DEFAULT '' NOT NULL,
	"required_anatomy" text DEFAULT '' NOT NULL,
	"requirements" text DEFAULT '' NOT NULL,
	"uses_recharge" text DEFAULT '' NOT NULL,
	"special_effect" text DEFAULT '' NOT NULL,
	"authoring_json" jsonb,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "creature_attacks_canonical_id_uq" UNIQUE("canonical_id"),
	CONSTRAINT "creature_attacks_authoring_shape" CHECK ("creature_attacks"."authoring_json" IS NULL OR (jsonb_typeof("creature_attacks"."authoring_json") = 'object' AND ("creature_attacks"."authoring_json"->>'schemaVersion') IS NOT NULL AND ("creature_attacks"."authoring_json"->>'schemaVersion') = '1')),
	CONSTRAINT "creature_attacks_canonical_id_uppercase" CHECK ("creature_attacks"."canonical_id" = upper("creature_attacks"."canonical_id")),
	CONSTRAINT "creature_attacks_canonical_id_nonblank" CHECK (length(trim("creature_attacks"."canonical_id")) > 0),
	CONSTRAINT "creature_attacks_name_nonblank" CHECK (length(trim("creature_attacks"."attack_name")) > 0)
);
--> statement-breakpoint
CREATE TABLE "creature_attributes" (
	"id" serial PRIMARY KEY NOT NULL,
	"creature_id" integer NOT NULL,
	"variant_id" integer,
	"attribute_key" text NOT NULL,
	"value" double precision,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "creature_attributes_key_valid" CHECK ("creature_attributes"."attribute_key" IN ('Strength','Dexterity','Constitution','Intelligence','Wisdom','Charisma'))
);
--> statement-breakpoint
CREATE TABLE "creature_defenses" (
	"id" serial PRIMARY KEY NOT NULL,
	"seed_identity" text,
	"creature_id" integer NOT NULL,
	"variant_id" integer,
	"defense_type" text NOT NULL,
	"against" text DEFAULT '' NOT NULL,
	"value" text,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"cr_impact" text DEFAULT 'None' NOT NULL,
	CONSTRAINT "creature_defenses_type_nonblank" CHECK (length(trim("creature_defenses"."defense_type")) > 0),
	CONSTRAINT "creature_defenses_cr_impact_valid" CHECK ("creature_defenses"."cr_impact" IN ('None','Minor','Moderate','Major','Extreme'))
);
--> statement-breakpoint
CREATE TABLE "creature_evolution_paths" (
	"id" serial PRIMARY KEY NOT NULL,
	"source_creature_id" integer NOT NULL,
	"destination_creature_id" integer NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"requirement_mode" text DEFAULT 'unrestricted' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "creature_evolution_not_self" CHECK ("creature_evolution_paths"."source_creature_id" <> "creature_evolution_paths"."destination_creature_id"),
	CONSTRAINT "creature_evolution_name" CHECK (length(trim("creature_evolution_paths"."name")) > 0),
	CONSTRAINT "creature_evolution_order" CHECK ("creature_evolution_paths"."sort_order" >= 0),
	CONSTRAINT "creature_evolution_version" CHECK ("creature_evolution_paths"."version" > 0),
	CONSTRAINT "creature_evolution_requirement_mode" CHECK ("creature_evolution_paths"."requirement_mode" IN ('unrestricted','requirements'))
);
--> statement-breakpoint
CREATE TABLE "creature_forms" (
	"id" serial PRIMARY KEY NOT NULL,
	"creature_id" integer NOT NULL,
	"form_key" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"mechanics_json" jsonb NOT NULL,
	"access_mode" text DEFAULT 'unrestricted' NOT NULL,
	"transformation_json" jsonb,
	CONSTRAINT "creature_form_owner_key" UNIQUE("creature_id","form_key"),
	CONSTRAINT "creature_form_access_mode" CHECK ("creature_forms"."access_mode" IN ('unrestricted','requirements')),
	CONSTRAINT "creature_form_identity" CHECK (length(trim("creature_forms"."form_key")) > 0 AND length(trim("creature_forms"."name")) > 0 AND "creature_forms"."sort_order" >= 0),
	CONSTRAINT "creature_form_mechanics_shape" CHECK (coalesce(jsonb_typeof("creature_forms"."mechanics_json") = 'object' AND "creature_forms"."mechanics_json"->>'schemaVersion' = '1', false)),
	CONSTRAINT "creature_form_transformation_shape" CHECK ("creature_forms"."transformation_json" IS NULL OR coalesce(jsonb_typeof("creature_forms"."transformation_json") = 'object' AND "creature_forms"."transformation_json"->>'schemaVersion' = '1', false))
);
--> statement-breakpoint
CREATE TABLE "creature_form_skill_links" (
	"id" serial PRIMARY KEY NOT NULL,
	"form_id" integer NOT NULL,
	"skill_id" integer NOT NULL,
	"rank" text,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "creature_form_skill_unique" UNIQUE("form_id","skill_id")
);
--> statement-breakpoint
CREATE TABLE "creature_hit_locations" (
	"id" serial PRIMARY KEY NOT NULL,
	"creature_id" integer NOT NULL,
	"variant_id" integer,
	"hit_location_number" integer NOT NULL,
	"location_name" text DEFAULT '' NOT NULL,
	"body_parts_included" text DEFAULT '' NOT NULL,
	"hp_pool_id" integer,
	"natural_armor" double precision,
	"soak" double precision,
	"location_effect" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "creature_hit_locations_number_valid" CHECK ("creature_hit_locations"."hit_location_number" BETWEEN 0 AND 9)
);
--> statement-breakpoint
CREATE TABLE "creature_hp_pools" (
	"id" serial PRIMARY KEY NOT NULL,
	"canonical_id" text NOT NULL,
	"creature_id" integer NOT NULL,
	"variant_id" integer,
	"pool_name" text NOT NULL,
	"hp_percentage" double precision,
	"maximum_hp" integer,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "creature_hp_pools_canonical_id_uq" UNIQUE("canonical_id"),
	CONSTRAINT "creature_hp_pools_id_creature_uq" UNIQUE("id","creature_id"),
	CONSTRAINT "creature_hp_pools_id_variant_uq" UNIQUE("id","variant_id"),
	CONSTRAINT "creature_hp_pools_canonical_id_uppercase" CHECK ("creature_hp_pools"."canonical_id" = upper("creature_hp_pools"."canonical_id")),
	CONSTRAINT "creature_hp_pools_canonical_id_nonblank" CHECK (length(trim("creature_hp_pools"."canonical_id")) > 0),
	CONSTRAINT "creature_hp_pools_name_nonblank" CHECK (length(trim("creature_hp_pools"."pool_name")) > 0),
	CONSTRAINT "creature_hp_pools_maximum_hp_valid" CHECK ("creature_hp_pools"."maximum_hp" IS NULL OR "creature_hp_pools"."maximum_hp" >= 0)
);
--> statement-breakpoint
CREATE TABLE "creature_movement" (
	"id" serial PRIMARY KEY NOT NULL,
	"creature_id" integer NOT NULL,
	"variant_id" integer,
	"movement_mode" text NOT NULL,
	"movement_value" double precision,
	"initiative" double precision,
	"requirements" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "creature_movement_mode_nonblank" CHECK (length(trim("creature_movement"."movement_mode")) > 0)
);
--> statement-breakpoint
CREATE TABLE "creature_skill_links" (
	"id" serial PRIMARY KEY NOT NULL,
	"creature_id" integer NOT NULL,
	"variant_id" integer,
	"skill_id" integer NOT NULL,
	"rank" text,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "creature_uses" (
	"id" serial PRIMARY KEY NOT NULL,
	"seed_identity" text,
	"creature_id" integer NOT NULL,
	"variant_id" integer,
	"use_name" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "creature_uses_name_nonblank" CHECK (length(trim("creature_uses"."use_name")) > 0)
);
--> statement-breakpoint
CREATE TABLE "creature_variants" (
	"id" serial PRIMARY KEY NOT NULL,
	"canonical_id" text NOT NULL,
	"creature_id" integer NOT NULL,
	"variant_name" text NOT NULL,
	"size_override" text,
	"challenge_rating_override" integer,
	"kill_xp_override" integer,
	"description" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "creature_variants_canonical_id_uq" UNIQUE("canonical_id"),
	CONSTRAINT "creature_variants_id_creature_uq" UNIQUE("id","creature_id"),
	CONSTRAINT "creature_variants_canonical_id_uppercase" CHECK ("creature_variants"."canonical_id" = upper("creature_variants"."canonical_id")),
	CONSTRAINT "creature_variants_canonical_id_nonblank" CHECK (length(trim("creature_variants"."canonical_id")) > 0),
	CONSTRAINT "creature_variants_name_nonblank" CHECK (length(trim("creature_variants"."variant_name")) > 0),
	CONSTRAINT "creature_variants_size_valid" CHECK ("creature_variants"."size_override" IS NULL OR "creature_variants"."size_override" IN ('Minuscule','Tiny','Small','Medium','Large','Huge','Gargantuan','Colossal')),
	CONSTRAINT "creature_variants_cr_valid" CHECK ("creature_variants"."challenge_rating_override" IS NULL OR "creature_variants"."challenge_rating_override" BETWEEN 1 AND 50),
	CONSTRAINT "creature_variants_xp_valid" CHECK ("creature_variants"."kill_xp_override" IS NULL OR "creature_variants"."kill_xp_override" >= 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_allowed_derived_ability" (
	"campaign_id" integer NOT NULL,
	"derived_ability_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "campaign_allowed_derived_ability_campaign_id_derived_ability_id_pk" PRIMARY KEY("campaign_id","derived_ability_id"),
	CONSTRAINT "campaign_allowed_derived_ability_order_valid" CHECK ("campaign_allowed_derived_ability"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "character_derived_ability" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"derived_ability_id" integer NOT NULL,
	"acquisition_method" character_derived_ability_acquisition_method NOT NULL,
	"acquired_by_user_id" text,
	"acquisition_notes" text DEFAULT '' NOT NULL,
	"acquired_at" timestamp DEFAULT now() NOT NULL,
	"revoked_at" timestamp,
	"revoked_by_user_id" text,
	"revocation_notes" text DEFAULT '' NOT NULL,
	CONSTRAINT "character_derived_ability_revocation_valid" CHECK (("character_derived_ability"."revoked_at" IS NULL AND "character_derived_ability"."revoked_by_user_id" IS NULL AND "character_derived_ability"."revocation_notes" = '') OR ("character_derived_ability"."revoked_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "character_derived_ability_recharge" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"derived_ability_id" integer NOT NULL,
	"actor_user_id" text,
	"refresh_scope" text NOT NULL,
	"refresh_key" text,
	"session_id" integer,
	"scene_id" integer,
	"encounter_id" integer,
	"round_number" integer,
	"notes" text DEFAULT '' NOT NULL,
	"recharged_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "character_derived_ability_recharge_scope_valid" CHECK ("character_derived_ability_recharge"."refresh_scope" IN ('manual','event')),
	CONSTRAINT "character_derived_ability_recharge_key_valid" CHECK (("character_derived_ability_recharge"."refresh_scope" = 'manual' AND "character_derived_ability_recharge"."refresh_key" IS NULL) OR ("character_derived_ability_recharge"."refresh_scope" = 'event' AND "character_derived_ability_recharge"."refresh_key" IS NOT NULL AND length(trim("character_derived_ability_recharge"."refresh_key")) > 0)),
	CONSTRAINT "character_derived_ability_recharge_round_valid" CHECK ("character_derived_ability_recharge"."round_number" IS NULL OR "character_derived_ability_recharge"."round_number" > 0)
);
--> statement-breakpoint
CREATE TABLE "character_derived_ability_use" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"derived_ability_id" integer NOT NULL,
	"ownership_id" integer,
	"actor_user_id" text,
	"session_id" integer,
	"scene_id" integer,
	"encounter_id" integer,
	"round_number" integer,
	"event_key" text,
	"effect_summary" text DEFAULT '' NOT NULL,
	"manual_steps" text DEFAULT '' NOT NULL,
	"use_notes" text DEFAULT '' NOT NULL,
	"used_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "character_derived_ability_use_round_valid" CHECK ("character_derived_ability_use"."round_number" IS NULL OR "character_derived_ability_use"."round_number" > 0),
	CONSTRAINT "character_derived_ability_use_event_key_nonblank" CHECK ("character_derived_ability_use"."event_key" IS NULL OR length(trim("character_derived_ability_use"."event_key")) > 0)
);
--> statement-breakpoint
CREATE TABLE "derived_ability" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"mechanical_effect" text DEFAULT '' NOT NULL,
	"acquisition_type" "derived_ability_acquisition_type" DEFAULT 'automatic' NOT NULL,
	"activation_type" "derived_ability_activation_type" DEFAULT 'passive' NOT NULL,
	"is_system_canon" boolean DEFAULT false NOT NULL,
	"canon_marked_by_user_id" text,
	"canon_marked_at" timestamp,
	"created_by_user_id" text,
	"source_system" text,
	"source_external_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp,
	"archived_by_user_id" text,
	"archive_reason" text DEFAULT '' NOT NULL,
	CONSTRAINT "derived_ability_canon_state_valid" CHECK ((
    ("derived_ability"."is_system_canon" = false AND "derived_ability"."canon_marked_by_user_id" IS NULL AND "derived_ability"."canon_marked_at" IS NULL)
    OR ("derived_ability"."is_system_canon" = true AND "derived_ability"."canon_marked_by_user_id" IS NOT NULL AND "derived_ability"."canon_marked_at" IS NOT NULL)
  )),
	CONSTRAINT "derived_ability_name_nonblank" CHECK (length(trim("derived_ability"."name")) > 0),
	CONSTRAINT "derived_ability_archive_state_valid" CHECK ((
        ("derived_ability"."archived_at" IS NULL AND "derived_ability"."archived_by_user_id" IS NULL AND "derived_ability"."archive_reason" = '')
        OR "derived_ability"."archived_at" IS NOT NULL
      ))
);
--> statement-breakpoint
CREATE TABLE "derived_ability_cost" (
	"id" serial PRIMARY KEY NOT NULL,
	"derived_ability_id" integer NOT NULL,
	"cost_type" text NOT NULL,
	"amount" double precision NOT NULL,
	"resource_key" text,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "derived_ability_cost_type_nonblank" CHECK (length(trim("derived_ability_cost"."cost_type")) > 0),
	CONSTRAINT "derived_ability_cost_amount_positive" CHECK ("derived_ability_cost"."amount" > 0),
	CONSTRAINT "derived_ability_cost_resource_key_nonblank" CHECK ("derived_ability_cost"."resource_key" IS NULL OR length(trim("derived_ability_cost"."resource_key")) > 0),
	CONSTRAINT "derived_ability_cost_order_valid" CHECK ("derived_ability_cost"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "derived_ability_effect" (
	"id" serial PRIMARY KEY NOT NULL,
	"derived_ability_id" integer NOT NULL,
	"schema_version" integer NOT NULL,
	"effect_json" jsonb NOT NULL,
	"sort_order" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "derived_ability_effect_schema_version_valid" CHECK ("derived_ability_effect"."schema_version" > 0),
	CONSTRAINT "derived_ability_effect_sort_order_valid" CHECK ("derived_ability_effect"."sort_order" >= 0),
	CONSTRAINT "derived_ability_effect_json_object" CHECK (jsonb_typeof("derived_ability_effect"."effect_json") = 'object')
);
--> statement-breakpoint
CREATE TABLE "derived_ability_requirement" (
	"id" serial PRIMARY KEY NOT NULL,
	"derived_ability_id" integer NOT NULL,
	"requirement_scope" "derived_ability_requirement_scope" NOT NULL,
	"requirement_type" text NOT NULL,
	"group_number" integer DEFAULT 0 NOT NULL,
	"attribute_key" text,
	"skill_id" integer,
	"required_derived_ability_id" integer,
	"operator" text,
	"required_value" double precision,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "derived_ability_requirement_type_nonblank" CHECK (length(trim("derived_ability_requirement"."requirement_type")) > 0),
	CONSTRAINT "derived_ability_requirement_group_valid" CHECK ("derived_ability_requirement"."group_number" >= 0),
	CONSTRAINT "derived_ability_requirement_attribute_nonblank" CHECK ("derived_ability_requirement"."attribute_key" IS NULL OR length(trim("derived_ability_requirement"."attribute_key")) > 0),
	CONSTRAINT "derived_ability_requirement_operator_nonblank" CHECK ("derived_ability_requirement"."operator" IS NULL OR length(trim("derived_ability_requirement"."operator")) > 0),
	CONSTRAINT "derived_ability_requirement_not_self" CHECK ("derived_ability_requirement"."required_derived_ability_id" IS NULL OR "derived_ability_requirement"."required_derived_ability_id" <> "derived_ability_requirement"."derived_ability_id"),
	CONSTRAINT "derived_ability_requirement_order_valid" CHECK ("derived_ability_requirement"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "derived_ability_trigger" (
	"id" serial PRIMARY KEY NOT NULL,
	"derived_ability_id" integer NOT NULL,
	"trigger_type" text NOT NULL,
	"attribute_key" text,
	"minimum_score" integer,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "derived_ability_trigger_type_v1" CHECK ("derived_ability_trigger"."trigger_type" = 'attribute'),
	CONSTRAINT "derived_ability_trigger_attribute_key_v1" CHECK ("derived_ability_trigger"."attribute_key" IS NOT NULL AND "derived_ability_trigger"."attribute_key" IN ('STR', 'DEX', 'CON', 'INT', 'WIS', 'CHR')),
	CONSTRAINT "derived_ability_trigger_minimum_score_v1" CHECK ("derived_ability_trigger"."minimum_score" IS NOT NULL AND "derived_ability_trigger"."minimum_score" >= 0),
	CONSTRAINT "derived_ability_trigger_order_valid" CHECK ("derived_ability_trigger"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "derived_ability_use_condition" (
	"id" serial PRIMARY KEY NOT NULL,
	"derived_ability_id" integer NOT NULL,
	"condition_type" text NOT NULL,
	"condition_key" text,
	"operator" text,
	"numeric_value" double precision,
	"text_value" text,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "derived_ability_use_condition_type_nonblank" CHECK (length(trim("derived_ability_use_condition"."condition_type")) > 0),
	CONSTRAINT "derived_ability_use_condition_key_nonblank" CHECK ("derived_ability_use_condition"."condition_key" IS NULL OR length(trim("derived_ability_use_condition"."condition_key")) > 0),
	CONSTRAINT "derived_ability_use_condition_operator_nonblank" CHECK ("derived_ability_use_condition"."operator" IS NULL OR length(trim("derived_ability_use_condition"."operator")) > 0),
	CONSTRAINT "derived_ability_use_condition_text_value_nonblank" CHECK ("derived_ability_use_condition"."text_value" IS NULL OR length(trim("derived_ability_use_condition"."text_value")) > 0),
	CONSTRAINT "derived_ability_use_condition_order_valid" CHECK ("derived_ability_use_condition"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "derived_ability_use_limit" (
	"id" serial PRIMARY KEY NOT NULL,
	"derived_ability_id" integer NOT NULL,
	"maximum_uses" integer NOT NULL,
	"refresh_scope" text NOT NULL,
	"refresh_key" text,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "derived_ability_use_limit_maximum_positive" CHECK ("derived_ability_use_limit"."maximum_uses" > 0),
	CONSTRAINT "derived_ability_use_limit_refresh_scope_nonblank" CHECK (length(trim("derived_ability_use_limit"."refresh_scope")) > 0),
	CONSTRAINT "derived_ability_use_limit_refresh_key_nonblank" CHECK ("derived_ability_use_limit"."refresh_key" IS NULL OR length(trim("derived_ability_use_limit"."refresh_key")) > 0),
	CONSTRAINT "derived_ability_use_limit_order_valid" CHECK ("derived_ability_use_limit"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "evolution_destination_creation" (
	"request_key" text PRIMARY KEY NOT NULL,
	"actor_user_id" text NOT NULL,
	"request_hash" text NOT NULL,
	"result" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "evolution_destination_creation_identity" CHECK (length("evolution_destination_creation"."request_key") = 36 AND length("evolution_destination_creation"."request_hash") = 64 AND length(trim("evolution_destination_creation"."actor_user_id")) > 0),
	CONSTRAINT "evolution_destination_creation_result" CHECK (jsonb_typeof("evolution_destination_creation"."result") = 'object' AND "evolution_destination_creation"."result"->>'kind' IN ('race','creature'))
);
--> statement-breakpoint
CREATE TABLE "creature_evolution_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"executed_by_user_id" text NOT NULL,
	"executed_at" timestamp DEFAULT now() NOT NULL,
	"path_version" integer NOT NULL,
	"idempotency_key" text NOT NULL,
	"request_hash" text NOT NULL,
	"evidence" jsonb NOT NULL,
	"operation" text DEFAULT 'evolution' NOT NULL,
	"reverses_event_id" integer,
	"path_id" integer NOT NULL,
	"source_creature_id" integer NOT NULL,
	"destination_creature_id" integer NOT NULL,
	"source_baseline_snapshot_json" text NOT NULL,
	"source_current_snapshot_json" text NOT NULL,
	"destination_baseline_snapshot_json" text NOT NULL,
	"destination_current_snapshot_json" text NOT NULL,
	"hp_adjustment" double precision NOT NULL,
	CONSTRAINT "creature_evolution_events_idempotency_key_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "creature_evolution_event_operation" CHECK (("creature_evolution_events"."operation" = 'evolution' AND "creature_evolution_events"."reverses_event_id" IS NULL) OR ("creature_evolution_events"."operation" = 'return' AND "creature_evolution_events"."reverses_event_id" IS NOT NULL AND "creature_evolution_events"."reverses_event_id" <> "creature_evolution_events"."id")),
	CONSTRAINT "creature_evolution_event_transition" CHECK ("creature_evolution_events"."source_creature_id" <> "creature_evolution_events"."destination_creature_id" AND "creature_evolution_events"."path_version" > 0)
);
--> statement-breakpoint
CREATE TABLE "race_evolution_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"executed_by_user_id" text NOT NULL,
	"executed_at" timestamp DEFAULT now() NOT NULL,
	"path_version" integer NOT NULL,
	"idempotency_key" text NOT NULL,
	"request_hash" text NOT NULL,
	"evidence" jsonb NOT NULL,
	"operation" text DEFAULT 'evolution' NOT NULL,
	"reverses_event_id" integer,
	"path_id" integer NOT NULL,
	"source_race_id" integer NOT NULL,
	"destination_race_id" integer NOT NULL,
	CONSTRAINT "race_evolution_events_idempotency_key_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "race_evolution_event_operation" CHECK (("race_evolution_events"."operation" = 'evolution' AND "race_evolution_events"."reverses_event_id" IS NULL) OR ("race_evolution_events"."operation" = 'return' AND "race_evolution_events"."reverses_event_id" IS NOT NULL AND "race_evolution_events"."reverses_event_id" <> "race_evolution_events"."id")),
	CONSTRAINT "race_evolution_event_transition" CHECK ("race_evolution_events"."source_race_id" <> "race_evolution_events"."destination_race_id" AND "race_evolution_events"."path_version" > 0)
);
--> statement-breakpoint
CREATE TABLE "creature_form_access_requirements" (
	"id" serial PRIMARY KEY NOT NULL,
	"form_id" integer NOT NULL,
	"requirement_key" text NOT NULL,
	"group_number" integer NOT NULL,
	"requirement_type" text NOT NULL,
	"attribute_key" text,
	"skill_id" integer,
	"required_derived_ability_id" integer,
	"required_creature_ability_canonical_id" text,
	"operator" text,
	"required_value" double precision,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "creature_form_access_key" UNIQUE("form_id","requirement_key"),
	CONSTRAINT "creature_form_access_position" UNIQUE("form_id","group_number","sort_order"),
	CONSTRAINT "creature_form_access_order" CHECK (length(trim("creature_form_access_requirements"."requirement_key")) > 0 AND "creature_form_access_requirements"."group_number" >= 0 AND "creature_form_access_requirements"."sort_order" >= 0),
	CONSTRAINT "creature_form_access_shape" CHECK (coalesce((
      ("creature_form_access_requirements"."requirement_type" = 'manual' AND "creature_form_access_requirements"."attribute_key" IS NULL AND "creature_form_access_requirements"."skill_id" IS NULL AND "creature_form_access_requirements"."required_derived_ability_id" IS NULL AND "creature_form_access_requirements"."required_creature_ability_canonical_id" IS NULL AND "creature_form_access_requirements"."operator" IS NULL AND "creature_form_access_requirements"."required_value" IS NULL AND length(trim("creature_form_access_requirements"."notes")) > 0)
      OR ("creature_form_access_requirements"."requirement_type" = 'attribute' AND "creature_form_access_requirements"."attribute_key" IN ('STR','DEX','CON','INT','WIS','CHR') AND "creature_form_access_requirements"."skill_id" IS NULL AND "creature_form_access_requirements"."required_derived_ability_id" IS NULL AND "creature_form_access_requirements"."required_creature_ability_canonical_id" IS NULL AND "creature_form_access_requirements"."operator" IN ('gte','gt','lte','lt','eq','neq') AND "creature_form_access_requirements"."required_value" IS NOT NULL)
      OR ("creature_form_access_requirements"."requirement_type" = 'skill' AND "creature_form_access_requirements"."attribute_key" IS NULL AND "creature_form_access_requirements"."skill_id" IS NOT NULL AND "creature_form_access_requirements"."required_derived_ability_id" IS NULL AND "creature_form_access_requirements"."required_creature_ability_canonical_id" IS NULL AND (("creature_form_access_requirements"."operator" IN ('possessed','not-possessed') AND "creature_form_access_requirements"."required_value" IS NULL) OR (false AND "creature_form_access_requirements"."operator" IN ('gte','gt','lte','lt','eq','neq') AND "creature_form_access_requirements"."required_value" IS NOT NULL)))
      OR (false AND "creature_form_access_requirements"."requirement_type" = 'derived-ability' AND "creature_form_access_requirements"."attribute_key" IS NULL AND "creature_form_access_requirements"."skill_id" IS NULL AND "creature_form_access_requirements"."required_derived_ability_id" IS NOT NULL AND "creature_form_access_requirements"."required_creature_ability_canonical_id" IS NULL AND "creature_form_access_requirements"."operator" IN ('possessed','not-possessed') AND "creature_form_access_requirements"."required_value" IS NULL)
      OR (true AND "creature_form_access_requirements"."requirement_type" = 'creature-ability' AND "creature_form_access_requirements"."attribute_key" IS NULL AND "creature_form_access_requirements"."skill_id" IS NULL AND "creature_form_access_requirements"."required_derived_ability_id" IS NULL AND length(trim("creature_form_access_requirements"."required_creature_ability_canonical_id")) > 0 AND "creature_form_access_requirements"."operator" IN ('possessed','not-possessed') AND "creature_form_access_requirements"."required_value" IS NULL)
    ) AND ("creature_form_access_requirements"."required_value" IS NULL OR ("creature_form_access_requirements"."required_value" > '-Infinity'::float8 AND "creature_form_access_requirements"."required_value" < 'Infinity'::float8)), false))
);
--> statement-breakpoint
CREATE TABLE "race_form_access_requirements" (
	"id" serial PRIMARY KEY NOT NULL,
	"form_id" integer NOT NULL,
	"requirement_key" text NOT NULL,
	"group_number" integer NOT NULL,
	"requirement_type" text NOT NULL,
	"attribute_key" text,
	"skill_id" integer,
	"required_derived_ability_id" integer,
	"required_creature_ability_canonical_id" text,
	"operator" text,
	"required_value" double precision,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "race_form_access_key" UNIQUE("form_id","requirement_key"),
	CONSTRAINT "race_form_access_position" UNIQUE("form_id","group_number","sort_order"),
	CONSTRAINT "race_form_access_order" CHECK (length(trim("race_form_access_requirements"."requirement_key")) > 0 AND "race_form_access_requirements"."group_number" >= 0 AND "race_form_access_requirements"."sort_order" >= 0),
	CONSTRAINT "race_form_access_shape" CHECK (coalesce((
      ("race_form_access_requirements"."requirement_type" = 'manual' AND "race_form_access_requirements"."attribute_key" IS NULL AND "race_form_access_requirements"."skill_id" IS NULL AND "race_form_access_requirements"."required_derived_ability_id" IS NULL AND "race_form_access_requirements"."required_creature_ability_canonical_id" IS NULL AND "race_form_access_requirements"."operator" IS NULL AND "race_form_access_requirements"."required_value" IS NULL AND length(trim("race_form_access_requirements"."notes")) > 0)
      OR ("race_form_access_requirements"."requirement_type" = 'attribute' AND "race_form_access_requirements"."attribute_key" IN ('STR','DEX','CON','INT','WIS','CHR') AND "race_form_access_requirements"."skill_id" IS NULL AND "race_form_access_requirements"."required_derived_ability_id" IS NULL AND "race_form_access_requirements"."required_creature_ability_canonical_id" IS NULL AND "race_form_access_requirements"."operator" IN ('gte','gt','lte','lt','eq','neq') AND "race_form_access_requirements"."required_value" IS NOT NULL)
      OR ("race_form_access_requirements"."requirement_type" = 'skill' AND "race_form_access_requirements"."attribute_key" IS NULL AND "race_form_access_requirements"."skill_id" IS NOT NULL AND "race_form_access_requirements"."required_derived_ability_id" IS NULL AND "race_form_access_requirements"."required_creature_ability_canonical_id" IS NULL AND (("race_form_access_requirements"."operator" IN ('possessed','not-possessed') AND "race_form_access_requirements"."required_value" IS NULL) OR (true AND "race_form_access_requirements"."operator" IN ('gte','gt','lte','lt','eq','neq') AND "race_form_access_requirements"."required_value" IS NOT NULL)))
      OR (true AND "race_form_access_requirements"."requirement_type" = 'derived-ability' AND "race_form_access_requirements"."attribute_key" IS NULL AND "race_form_access_requirements"."skill_id" IS NULL AND "race_form_access_requirements"."required_derived_ability_id" IS NOT NULL AND "race_form_access_requirements"."required_creature_ability_canonical_id" IS NULL AND "race_form_access_requirements"."operator" IN ('possessed','not-possessed') AND "race_form_access_requirements"."required_value" IS NULL)
      OR (false AND "race_form_access_requirements"."requirement_type" = 'creature-ability' AND "race_form_access_requirements"."attribute_key" IS NULL AND "race_form_access_requirements"."skill_id" IS NULL AND "race_form_access_requirements"."required_derived_ability_id" IS NULL AND length(trim("race_form_access_requirements"."required_creature_ability_canonical_id")) > 0 AND "race_form_access_requirements"."operator" IN ('possessed','not-possessed') AND "race_form_access_requirements"."required_value" IS NULL)
    ) AND ("race_form_access_requirements"."required_value" IS NULL OR ("race_form_access_requirements"."required_value" > '-Infinity'::float8 AND "race_form_access_requirements"."required_value" < 'Infinity'::float8)), false))
);
--> statement-breakpoint
CREATE TABLE "campaign_character_active_form" (
	"character_id" integer PRIMARY KEY NOT NULL,
	"entry_event_id" integer NOT NULL,
	"return_due_json" jsonb,
	CONSTRAINT "campaign_character_active_form_entry_event_id_unique" UNIQUE("entry_event_id"),
	CONSTRAINT "active_form_positive" CHECK ("campaign_character_active_form"."character_id">0)
);
--> statement-breakpoint
CREATE TABLE "form_transition_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"request_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"operation" text NOT NULL,
	"entered_event_id" integer,
	"owner_kind" text NOT NULL,
	"source_race_id" integer,
	"race_form_id" integer,
	"source_creature_id" integer,
	"creature_form_id" integer,
	"form_key" text NOT NULL,
	"source_hash" text NOT NULL,
	"executed_at" timestamp DEFAULT now() NOT NULL,
	"evidence" jsonb NOT NULL,
	CONSTRAINT "form_transition_event_request_id_unique" UNIQUE("request_id"),
	CONSTRAINT "form_event_positive" CHECK ("form_transition_event"."character_id">0),
	CONSTRAINT "form_event_identity" CHECK (("form_transition_event"."owner_kind"='race' AND "form_transition_event"."source_race_id" IS NOT NULL AND "form_transition_event"."race_form_id" IS NOT NULL AND "form_transition_event"."race_form_id">0 AND "form_transition_event"."source_creature_id" IS NULL AND "form_transition_event"."creature_form_id" IS NULL) OR ("form_transition_event"."owner_kind"='creature' AND "form_transition_event"."source_creature_id" IS NOT NULL AND "form_transition_event"."creature_form_id" IS NOT NULL AND "form_transition_event"."creature_form_id">0 AND "form_transition_event"."source_race_id" IS NULL AND "form_transition_event"."race_form_id" IS NULL)),
	CONSTRAINT "form_event_operation" CHECK (("form_transition_event"."operation"='enter' AND "form_transition_event"."entered_event_id" IS NULL) OR ("form_transition_event"."operation"='return' AND "form_transition_event"."entered_event_id" IS NOT NULL AND "form_transition_event"."entered_event_id"<>"form_transition_event"."id"))
);
--> statement-breakpoint
CREATE TABLE "form_transition_request" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"actor_user_id" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"request_hash" text NOT NULL,
	"operation" text NOT NULL,
	"status" text NOT NULL,
	"encounter_id" integer,
	"pending_action_id" integer,
	"evidence" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"completed_at" timestamp,
	CONSTRAINT "form_transition_request_idempotency_key_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "form_request_positive" CHECK ("form_transition_request"."character_id">0),
	CONSTRAINT "form_request_operation" CHECK ("form_transition_request"."operation" IN ('enter','return')),
	CONSTRAINT "form_request_status" CHECK ("form_transition_request"."status" IN ('pending','completed','cancelled'))
);
--> statement-breakpoint
CREATE TABLE "form_use_reset_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"actor_user_id" text NOT NULL,
	"request_key" text NOT NULL,
	"request_hash" text NOT NULL,
	"owner_kind" text NOT NULL,
	"source_id" integer NOT NULL,
	"form_id" integer NOT NULL,
	"form_key" text NOT NULL,
	"refresh_scope" text NOT NULL,
	"refresh_key" text,
	"after_entry_event_id" integer,
	"evidence" jsonb NOT NULL,
	"executed_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "form_use_reset_event_request_key_unique" UNIQUE("request_key"),
	CONSTRAINT "form_reset_positive" CHECK ("form_use_reset_event"."character_id">0 AND "form_use_reset_event"."source_id">0 AND "form_use_reset_event"."form_id">0),
	CONSTRAINT "form_reset_kind" CHECK ("form_use_reset_event"."owner_kind" IN ('race','creature')),
	CONSTRAINT "form_reset_scope" CHECK (("form_use_reset_event"."refresh_scope"='manual' AND "form_use_reset_event"."refresh_key" IS NULL) OR ("form_use_reset_event"."refresh_scope"='event' AND length(trim("form_use_reset_event"."refresh_key"))>0 AND "form_use_reset_event"."refresh_key" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "inventory_container_access" (
	"instance_id" integer PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"state" text NOT NULL,
	"actor_user_id" text NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "container_access_state_valid" CHECK ("inventory_container_access"."state" in ('open','closed','locked','sealed'))
);
--> statement-breakpoint
CREATE TABLE "inventory_custody_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"instance_id" integer,
	"quantity" integer NOT NULL,
	"operation" text NOT NULL,
	"previous_status" text NOT NULL,
	"new_status" text NOT NULL,
	"request_key" text NOT NULL,
	"evidence" jsonb NOT NULL,
	"session_id" integer,
	"scene_id" integer,
	"context_label" text DEFAULT '' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"actor_user_id" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_instance_custody" (
	"instance_id" integer PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"status" text NOT NULL,
	"session_id" integer,
	"scene_id" integer,
	"context_label" text DEFAULT '' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"actor_user_id" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "instance_custody_status_valid" CHECK ("inventory_instance_custody"."status" in ('dropped','stolen','lost'))
);
--> statement-breakpoint
CREATE TABLE "inventory_stack_custody" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"quantity" integer NOT NULL,
	"status" text NOT NULL,
	"session_id" integer,
	"scene_id" integer,
	"context_label" text DEFAULT '' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"actor_user_id" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "stack_custody_quantity_valid" CHECK ("inventory_stack_custody"."quantity" > 0),
	CONSTRAINT "stack_custody_status_valid" CHECK ("inventory_stack_custody"."status" in ('dropped','stolen','lost'))
);
--> statement-breakpoint
CREATE TABLE "armor_locations" (
	"item_id" integer NOT NULL,
	"location_code" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "armor_locations_item_id_location_code_pk" PRIMARY KEY("item_id","location_code")
);
--> statement-breakpoint
CREATE TABLE "armor_location_reference" (
	"location_code" text PRIMARY KEY NOT NULL,
	"location_name" text NOT NULL,
	"sort_order" integer NOT NULL,
	"notes" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "armor_profiles" (
	"id" serial PRIMARY KEY NOT NULL,
	"item_id" integer NOT NULL,
	"armor_type" text DEFAULT '' NOT NULL,
	"coverage" text DEFAULT '' NOT NULL,
	"base_soak" double precision,
	"damage_modifiers_source_text" text DEFAULT '' NOT NULL,
	"rules_text" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "armor_profiles_soak_valid" CHECK ("armor_profiles"."base_soak" IS NULL OR "armor_profiles"."base_soak" >= 0)
);
--> statement-breakpoint
CREATE TABLE "items" (
	"id" serial PRIMARY KEY NOT NULL,
	"canonical_id" text NOT NULL,
	"name" text NOT NULL,
	"catalog_scope" text NOT NULL,
	"equipment_group" text,
	"record_type" text NOT NULL,
	"family" text NOT NULL,
	"category" text NOT NULL,
	"subtype" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"weight" double precision,
	"weight_unit" text DEFAULT '' NOT NULL,
	"size" text DEFAULT '' NOT NULL,
	"volume_l" double precision,
	"physical_form" text,
	"longest_dimension_cm" double precision,
	"durability" double precision,
	"credits" double precision,
	"price_basis" text NOT NULL,
	"is_magical" boolean DEFAULT false NOT NULL,
	"parent_item_id" integer,
	"is_system_canon" boolean DEFAULT false NOT NULL,
	"canon_marked_by_user_id" text,
	"canon_marked_at" timestamp,
	"created_by_user_id" text,
	"source_system" text,
	"source_external_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp,
	"archived_by_user_id" text,
	"archive_reason" text DEFAULT '' NOT NULL,
	CONSTRAINT "items_canonical_id_uq" UNIQUE("canonical_id"),
	CONSTRAINT "items_canon_state_valid" CHECK ((
    ("items"."is_system_canon" = false AND "items"."canon_marked_by_user_id" IS NULL AND "items"."canon_marked_at" IS NULL)
    OR ("items"."is_system_canon" = true AND "items"."canon_marked_by_user_id" IS NOT NULL AND "items"."canon_marked_at" IS NOT NULL)
  )),
	CONSTRAINT "items_canonical_id_nonblank" CHECK (length(trim("items"."canonical_id")) > 0),
	CONSTRAINT "items_canonical_id_uppercase" CHECK ("items"."canonical_id" = upper("items"."canonical_id")),
	CONSTRAINT "items_name_nonblank" CHECK (length(trim("items"."name")) > 0),
	CONSTRAINT "items_scope_valid" CHECK ("items"."catalog_scope" IN ('equipment', 'inventory')),
	CONSTRAINT "items_equipment_group_valid" CHECK ("items"."equipment_group" IS NULL OR "items"."equipment_group" IN ('weapon', 'armor', 'general')),
	CONSTRAINT "items_scope_group_valid" CHECK (("items"."catalog_scope" = 'inventory' AND "items"."equipment_group" IS NULL) OR ("items"."catalog_scope" = 'equipment' AND "items"."equipment_group" IN ('weapon', 'armor', 'general'))),
	CONSTRAINT "items_weight_valid" CHECK ("items"."weight" IS NULL OR "items"."weight" >= 0),
	CONSTRAINT "items_volume_finite" CHECK ("items"."volume_l" is null or ("items"."volume_l" >= 0 and "items"."volume_l" < 'Infinity'::float8)),
	CONSTRAINT "items_physical_form_valid" CHECK ("items"."physical_form" is null or "items"."physical_form" in ('solid','liquid')),
	CONSTRAINT "items_dimension_finite" CHECK ("items"."longest_dimension_cm" is null or ("items"."longest_dimension_cm" >= 0 and "items"."longest_dimension_cm" < 'Infinity'::float8)),
	CONSTRAINT "items_weight_unit_valid" CHECK (("items"."weight" IS NULL AND length(trim("items"."weight_unit")) = 0) OR ("items"."weight" IS NOT NULL AND length(trim("items"."weight_unit")) > 0)),
	CONSTRAINT "items_durability_valid" CHECK ("items"."durability" IS NULL OR "items"."durability" >= 0),
	CONSTRAINT "items_credits_valid" CHECK ("items"."credits" IS NULL OR "items"."credits" >= 0),
	CONSTRAINT "items_parent_not_self" CHECK ("items"."parent_item_id" IS NULL OR "items"."parent_item_id" <> "items"."id"),
	CONSTRAINT "items_archive_state_valid" CHECK ((
        ("items"."archived_at" IS NULL AND "items"."archived_by_user_id" IS NULL AND "items"."archive_reason" = '')
        OR "items"."archived_at" IS NOT NULL
      ))
);
--> statement-breakpoint
CREATE TABLE "item_armor_damage_modifiers" (
	"id" serial PRIMARY KEY NOT NULL,
	"item_id" integer NOT NULL,
	"modifier_text" text DEFAULT '' NOT NULL,
	"damage_type" text NOT NULL,
	"modifier" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "item_armor_damage_modifiers_type_nonblank" CHECK (length(trim("item_armor_damage_modifiers"."damage_type")) > 0),
	CONSTRAINT "item_armor_damage_modifiers_modifier_nonblank" CHECK (length(trim("item_armor_damage_modifiers"."modifier")) > 0)
);
--> statement-breakpoint
CREATE TABLE "item_creature_grant" (
	"item_id" integer PRIMARY KEY NOT NULL,
	"creature_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "item_effects" (
	"id" serial PRIMARY KEY NOT NULL,
	"item_id" integer NOT NULL,
	"schema_version" integer NOT NULL,
	"effect_json" jsonb NOT NULL,
	"sort_order" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "item_effects_schema_version_valid" CHECK ("item_effects"."schema_version" > 0),
	CONSTRAINT "item_effects_sort_order_valid" CHECK ("item_effects"."sort_order" >= 0),
	CONSTRAINT "item_effects_json_object" CHECK (jsonb_typeof("item_effects"."effect_json") = 'object')
);
--> statement-breakpoint
CREATE TABLE "item_passive_effects" (
	"id" serial PRIMARY KEY NOT NULL,
	"item_id" integer NOT NULL,
	"required_equipment_state" text NOT NULL,
	"schema_version" integer NOT NULL,
	"effect_json" jsonb NOT NULL,
	"sort_order" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "item_passive_effects_required_state_valid" CHECK ("item_passive_effects"."required_equipment_state" IN ('equipped','worn','wielded')),
	CONSTRAINT "item_passive_effects_schema_version_valid" CHECK ("item_passive_effects"."schema_version" > 0),
	CONSTRAINT "item_passive_effects_sort_order_valid" CHECK ("item_passive_effects"."sort_order" >= 0),
	CONSTRAINT "item_passive_effects_json_object" CHECK (jsonb_typeof("item_passive_effects"."effect_json") = 'object')
);
--> statement-breakpoint
CREATE TABLE "item_powers" (
	"id" serial PRIMARY KEY NOT NULL,
	"item_id" integer NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"trigger" text NOT NULL,
	"activation_label" text DEFAULT 'Activate' NOT NULL,
	"initiative_cost" double precision,
	"resource_cost_kind" text DEFAULT 'none' NOT NULL,
	"resource_cost_amount" integer,
	"required_equipment_state" text,
	"resolution_mode" text DEFAULT 'automatic' NOT NULL,
	"fixed_roll_target" integer,
	"fixed_power_level" text,
	"sort_order" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "item_powers_name_nonblank" CHECK (length(trim("item_powers"."name")) > 0),
	CONSTRAINT "item_powers_trigger_valid" CHECK ("item_powers"."trigger" IN ('activated','passive','weapon-hit')),
	CONSTRAINT "item_powers_resource_kind_valid" CHECK ("item_powers"."resource_cost_kind" IN ('none','shared-charges','consume-item')),
	CONSTRAINT "item_powers_resolution_valid" CHECK ("item_powers"."resolution_mode" IN ('automatic','weapon-hit','fixed-roll','manual')),
	CONSTRAINT "item_powers_initiative_valid" CHECK ("item_powers"."initiative_cost" IS NULL OR "item_powers"."initiative_cost" > 0),
	CONSTRAINT "item_powers_resource_amount_valid" CHECK ("item_powers"."resource_cost_amount" IS NULL OR "item_powers"."resource_cost_amount" > 0),
	CONSTRAINT "item_powers_roll_target_valid" CHECK ("item_powers"."fixed_roll_target" IS NULL OR "item_powers"."fixed_roll_target" > 0),
	CONSTRAINT "item_powers_sort_order_valid" CHECK ("item_powers"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "item_power_constructions" (
	"item_power_id" integer PRIMARY KEY NOT NULL,
	"schema_version" integer NOT NULL,
	"document_json" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "item_power_constructions_schema_valid" CHECK ("item_power_constructions"."schema_version" > 0),
	CONSTRAINT "item_power_constructions_document_nonblank" CHECK (length(trim("item_power_constructions"."document_json")) > 0)
);
--> statement-breakpoint
CREATE TABLE "item_power_effects" (
	"id" serial PRIMARY KEY NOT NULL,
	"item_power_id" integer NOT NULL,
	"schema_version" integer NOT NULL,
	"effect_json" jsonb NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "item_power_effects_schema_version_valid" CHECK ("item_power_effects"."schema_version" > 0),
	CONSTRAINT "item_power_effects_sort_order_valid" CHECK ("item_power_effects"."sort_order" >= 0),
	CONSTRAINT "item_power_effects_json_object" CHECK (jsonb_typeof("item_power_effects"."effect_json") = 'object')
);
--> statement-breakpoint
CREATE TABLE "item_power_resources" (
	"item_id" integer PRIMARY KEY NOT NULL,
	"maximum_charges" integer NOT NULL,
	"recharge_notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "item_power_resources_maximum_charges_valid" CHECK ("item_power_resources"."maximum_charges" > 0)
);
--> statement-breakpoint
CREATE TABLE "item_power_sources" (
	"item_power_id" integer PRIMARY KEY NOT NULL,
	"source_kind" text NOT NULL,
	"source_skill_id" integer NOT NULL,
	"source_extension_type" text NOT NULL,
	"source_schema_version" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "item_power_sources_kind_valid" CHECK ("item_power_sources"."source_kind" = 'spell-construction'),
	CONSTRAINT "item_power_sources_extension_valid" CHECK ("item_power_sources"."source_extension_type" = 'spell-construction'),
	CONSTRAINT "item_power_sources_schema_valid" CHECK ("item_power_sources"."source_schema_version" > 0)
);
--> statement-breakpoint
CREATE TABLE "item_properties" (
	"id" serial PRIMARY KEY NOT NULL,
	"item_id" integer NOT NULL,
	"property_name" text NOT NULL,
	"value" text DEFAULT '' NOT NULL,
	"unit" text DEFAULT '' NOT NULL,
	"related_item_id" integer,
	"related_creature_canonical_id" text,
	"quantity" double precision,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "item_properties_name_nonblank" CHECK (length(trim("item_properties"."property_name")) > 0),
	CONSTRAINT "item_properties_quantity_valid" CHECK ("item_properties"."quantity" IS NULL OR "item_properties"."quantity" > 0),
	CONSTRAINT "item_properties_one_relation" CHECK ("item_properties"."related_item_id" IS NULL OR "item_properties"."related_creature_canonical_id" IS NULL),
	CONSTRAINT "item_properties_creature_id_uppercase" CHECK ("item_properties"."related_creature_canonical_id" IS NULL OR "item_properties"."related_creature_canonical_id" = upper("item_properties"."related_creature_canonical_id"))
);
--> statement-breakpoint
CREATE TABLE "item_runtime_profiles" (
	"item_id" integer PRIMARY KEY NOT NULL,
	"use_mode" text DEFAULT 'none' NOT NULL,
	"quantity_per_use" integer,
	"maximum_charges" integer,
	"charges_per_use" integer,
	"recharge_notes" text DEFAULT '' NOT NULL,
	"activation_label" text DEFAULT 'Use' NOT NULL,
	"use_notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "item_runtime_profiles_mode_valid" CHECK ("item_runtime_profiles"."use_mode" IN ('none', 'consume-item', 'charges', 'unlimited')),
	CONSTRAINT "item_runtime_profiles_activation_label_nonblank" CHECK (length(trim("item_runtime_profiles"."activation_label")) > 0),
	CONSTRAINT "item_runtime_profiles_fields_valid" CHECK ((
        ("item_runtime_profiles"."use_mode" IN ('none', 'unlimited') AND "item_runtime_profiles"."quantity_per_use" IS NULL AND "item_runtime_profiles"."maximum_charges" IS NULL AND "item_runtime_profiles"."charges_per_use" IS NULL)
        OR ("item_runtime_profiles"."use_mode" = 'consume-item' AND "item_runtime_profiles"."quantity_per_use" > 0 AND "item_runtime_profiles"."maximum_charges" IS NULL AND "item_runtime_profiles"."charges_per_use" IS NULL)
        OR ("item_runtime_profiles"."use_mode" = 'charges' AND "item_runtime_profiles"."quantity_per_use" IS NULL AND "item_runtime_profiles"."maximum_charges" > 0 AND "item_runtime_profiles"."charges_per_use" > 0 AND "item_runtime_profiles"."charges_per_use" <= "item_runtime_profiles"."maximum_charges")
      ))
);
--> statement-breakpoint
CREATE TABLE "item_tags_catalog" (
	"id" serial PRIMARY KEY NOT NULL,
	"canonical_id" text NOT NULL,
	"name" text NOT NULL,
	"tag_group" text NOT NULL,
	"description" text NOT NULL,
	CONSTRAINT "item_tags_catalog_canonical_id_uq" UNIQUE("canonical_id"),
	CONSTRAINT "item_tags_catalog_canonical_id_uppercase" CHECK ("item_tags_catalog"."canonical_id" = upper("item_tags_catalog"."canonical_id")),
	CONSTRAINT "item_tags_catalog_canonical_id_nonblank" CHECK (length(trim("item_tags_catalog"."canonical_id")) > 0),
	CONSTRAINT "item_tags_catalog_name_nonblank" CHECK (length(trim("item_tags_catalog"."name")) > 0),
	CONSTRAINT "item_tags_catalog_group_nonblank" CHECK (length(trim("item_tags_catalog"."tag_group")) > 0),
	CONSTRAINT "item_tags_catalog_description_nonblank" CHECK (length(trim("item_tags_catalog"."description")) > 0)
);
--> statement-breakpoint
CREATE TABLE "item_tag_links" (
	"item_id" integer NOT NULL,
	"tag_id" integer NOT NULL,
	CONSTRAINT "item_tag_links_item_id_tag_id_pk" PRIMARY KEY("item_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "weapon_firing_modes" (
	"id" serial PRIMARY KEY NOT NULL,
	"weapon_profile_id" integer NOT NULL,
	"name" text NOT NULL,
	"normalized_name" text NOT NULL,
	"sort_order" integer NOT NULL,
	"base_cycling_initiative_cost" double precision,
	"base_recoil_reset_initiative_cost" double precision,
	"delivery_cadence" text,
	"rounds_per_cadence" integer,
	"mechanics_review_required" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "weapon_firing_modes_name_nonblank" CHECK (length(trim("weapon_firing_modes"."name")) > 0),
	CONSTRAINT "weapon_firing_modes_normalized_name_valid" CHECK ("weapon_firing_modes"."normalized_name" = lower(trim("weapon_firing_modes"."name")) AND length("weapon_firing_modes"."normalized_name") > 0),
	CONSTRAINT "weapon_firing_modes_sort_order_valid" CHECK ("weapon_firing_modes"."sort_order" >= 0),
	CONSTRAINT "weapon_firing_modes_cycling_cost_valid" CHECK ("weapon_firing_modes"."base_cycling_initiative_cost" IS NULL OR "weapon_firing_modes"."base_cycling_initiative_cost" >= 0),
	CONSTRAINT "weapon_firing_modes_recoil_cost_valid" CHECK ("weapon_firing_modes"."base_recoil_reset_initiative_cost" IS NULL OR "weapon_firing_modes"."base_recoil_reset_initiative_cost" >= 0),
	CONSTRAINT "weapon_firing_modes_delivery_cadence_valid" CHECK ("weapon_firing_modes"."delivery_cadence" IS NULL OR "weapon_firing_modes"."delivery_cadence" IN ('per-trigger', 'sustained-per-initiative')),
	CONSTRAINT "weapon_firing_modes_rounds_per_cadence_valid" CHECK ("weapon_firing_modes"."rounds_per_cadence" IS NULL OR "weapon_firing_modes"."rounds_per_cadence" > 0),
	CONSTRAINT "weapon_firing_modes_review_state_valid" CHECK (("weapon_firing_modes"."mechanics_review_required" AND "weapon_firing_modes"."base_cycling_initiative_cost" IS NULL AND "weapon_firing_modes"."base_recoil_reset_initiative_cost" IS NULL AND "weapon_firing_modes"."delivery_cadence" IS NULL AND "weapon_firing_modes"."rounds_per_cadence" IS NULL) OR (NOT "weapon_firing_modes"."mechanics_review_required" AND "weapon_firing_modes"."base_cycling_initiative_cost" IS NOT NULL AND "weapon_firing_modes"."base_recoil_reset_initiative_cost" IS NOT NULL AND "weapon_firing_modes"."delivery_cadence" IS NOT NULL AND "weapon_firing_modes"."rounds_per_cadence" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "weapon_profiles" (
	"id" serial PRIMARY KEY NOT NULL,
	"item_id" integer NOT NULL,
	"profile_record_type" text DEFAULT '' NOT NULL,
	"weapon_type" text DEFAULT '' NOT NULL,
	"handedness" text DEFAULT '' NOT NULL,
	"damage_source" text DEFAULT '' NOT NULL,
	"damage" text DEFAULT '' NOT NULL,
	"initiative_cost" integer,
	"damage_type" text DEFAULT '' NOT NULL,
	"range_text" text DEFAULT '' NOT NULL,
	"reach_text" text DEFAULT '' NOT NULL,
	"range_mode" text,
	"distance_unit" text,
	"reach_distance" double precision,
	"short_range_distance" double precision,
	"medium_range_distance" double precision,
	"long_range_distance" double precision,
	"ammunition_item_id" integer,
	"compatibility" text DEFAULT '' NOT NULL,
	"capacity" text DEFAULT '' NOT NULL,
	"capacity_rounds" integer,
	"reload_type" text,
	"readiness_mode" text,
	"draw_initiative_cost" double precision,
	"ready_initiative_cost" double precision,
	"reload_initiative_cost" double precision,
	"unload_initiative_cost" double precision,
	"firing_mode_change_initiative_cost" double precision,
	"fire_modes" text DEFAULT '[]' NOT NULL,
	"rate_of_fire" text DEFAULT '' NOT NULL,
	"reload_initiative" text DEFAULT '' NOT NULL,
	"ammunition_cycling_initiative_modifier" double precision DEFAULT 0 NOT NULL,
	"ammunition_recoil_reset_initiative_modifier" double precision DEFAULT 0 NOT NULL,
	"rules_text" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "weapon_profiles_id_item_uq" UNIQUE("id","item_id"),
	CONSTRAINT "weapon_profiles_fire_modes_json_valid" CHECK ("weapon_profiles"."fire_modes"::jsonb IS NOT NULL AND jsonb_typeof("weapon_profiles"."fire_modes"::jsonb) = 'array'),
	CONSTRAINT "weapon_profiles_ammo_not_self" CHECK ("weapon_profiles"."ammunition_item_id" IS NULL OR "weapon_profiles"."ammunition_item_id" <> "weapon_profiles"."item_id"),
	CONSTRAINT "weapon_profiles_initiative_cost_valid" CHECK ("weapon_profiles"."initiative_cost" IS NULL OR "weapon_profiles"."initiative_cost" > 0),
	CONSTRAINT "weapon_profiles_capacity_rounds_valid" CHECK ("weapon_profiles"."capacity_rounds" IS NULL OR "weapon_profiles"."capacity_rounds" > 0),
	CONSTRAINT "weapon_profiles_range_mode_valid" CHECK ("weapon_profiles"."range_mode" IS NULL OR "weapon_profiles"."range_mode" IN ('melee','ranged','hybrid')),
	CONSTRAINT "weapon_profiles_distance_unit_valid" CHECK ("weapon_profiles"."distance_unit" IS NULL OR length(trim("weapon_profiles"."distance_unit")) > 0),
	CONSTRAINT "weapon_profiles_reach_distance_valid" CHECK ("weapon_profiles"."reach_distance" IS NULL OR "weapon_profiles"."reach_distance" > 0),
	CONSTRAINT "weapon_profiles_short_range_distance_valid" CHECK ("weapon_profiles"."short_range_distance" IS NULL OR "weapon_profiles"."short_range_distance" > 0),
	CONSTRAINT "weapon_profiles_medium_range_distance_valid" CHECK ("weapon_profiles"."medium_range_distance" IS NULL OR "weapon_profiles"."medium_range_distance" > 0),
	CONSTRAINT "weapon_profiles_long_range_distance_valid" CHECK ("weapon_profiles"."long_range_distance" IS NULL OR "weapon_profiles"."long_range_distance" > 0),
	CONSTRAINT "weapon_profiles_range_order_valid" CHECK (("weapon_profiles"."short_range_distance" IS NULL OR "weapon_profiles"."medium_range_distance" IS NULL OR "weapon_profiles"."short_range_distance" <= "weapon_profiles"."medium_range_distance") AND ("weapon_profiles"."medium_range_distance" IS NULL OR "weapon_profiles"."long_range_distance" IS NULL OR "weapon_profiles"."medium_range_distance" <= "weapon_profiles"."long_range_distance")),
	CONSTRAINT "weapon_profiles_reload_type_valid" CHECK ("weapon_profiles"."reload_type" IS NULL OR "weapon_profiles"."reload_type" IN ('Single','Magazine')),
	CONSTRAINT "weapon_profiles_readiness_mode_valid" CHECK ("weapon_profiles"."readiness_mode" IS NULL OR "weapon_profiles"."readiness_mode" IN ('draw-is-ready','separate-ready-action')),
	CONSTRAINT "weapon_profiles_draw_cost_valid" CHECK ("weapon_profiles"."draw_initiative_cost" IS NULL OR "weapon_profiles"."draw_initiative_cost" >= 0),
	CONSTRAINT "weapon_profiles_ready_cost_valid" CHECK ("weapon_profiles"."ready_initiative_cost" IS NULL OR "weapon_profiles"."ready_initiative_cost" >= 0),
	CONSTRAINT "weapon_profiles_reload_cost_valid" CHECK ("weapon_profiles"."reload_initiative_cost" IS NULL OR "weapon_profiles"."reload_initiative_cost" >= 0),
	CONSTRAINT "weapon_profiles_unload_cost_valid" CHECK ("weapon_profiles"."unload_initiative_cost" IS NULL OR "weapon_profiles"."unload_initiative_cost" >= 0),
	CONSTRAINT "weapon_profiles_mode_change_cost_valid" CHECK ("weapon_profiles"."firing_mode_change_initiative_cost" IS NULL OR "weapon_profiles"."firing_mode_change_initiative_cost" >= 0)
);
--> statement-breakpoint
CREATE TABLE "weapon_skill_path_mappings" (
	"id" serial PRIMARY KEY NOT NULL,
	"weapon_profile_id" integer NOT NULL,
	"firing_mode_id" integer,
	"endpoint_skill_id" integer NOT NULL,
	"review_state" text DEFAULT 'review-required' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer NOT NULL,
	"updated_by_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "weapon_skill_path_mappings_review_state_valid" CHECK ("weapon_skill_path_mappings"."review_state" IN ('review-required', 'approved')),
	CONSTRAINT "weapon_skill_path_mappings_sort_order_valid" CHECK ("weapon_skill_path_mappings"."sort_order" >= 0),
	CONSTRAINT "weapon_skill_path_mappings_notes_length_valid" CHECK (length("weapon_skill_path_mappings"."notes") <= 1000)
);
--> statement-breakpoint
CREATE TABLE "lifecycle_audit_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"action" text NOT NULL,
	"entity_kind" text NOT NULL,
	"target_id" text NOT NULL,
	"target_name" text NOT NULL,
	"campaign_id_snapshot" integer,
	"owner_user_id_snapshot" text,
	"actor_user_id" text NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"dependency_summary_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "lifecycle_audit_event_action_valid" CHECK ("lifecycle_audit_event"."action" IN ('archive', 'restore', 'delete')),
	CONSTRAINT "lifecycle_audit_event_entity_kind_valid" CHECK ("lifecycle_audit_event"."entity_kind" IN (
        'campaign',
        'player-character',
        'race-npc',
        'creature-npc',
        'race',
        'creature',
        'skill',
        'item',
        'derived-ability',
        'campaign-session',
        'scene',
        'encounter',
        'campaign-player',
        'user-account',
        'shop',
        'town',
        'town-place'
      )),
	CONSTRAINT "lifecycle_audit_event_target_id_nonblank" CHECK (length(trim("lifecycle_audit_event"."target_id")) > 0),
	CONSTRAINT "lifecycle_audit_event_target_name_nonblank" CHECK (length(trim("lifecycle_audit_event"."target_name")) > 0),
	CONSTRAINT "lifecycle_audit_event_campaign_id_valid" CHECK ("lifecycle_audit_event"."campaign_id_snapshot" IS NULL OR "lifecycle_audit_event"."campaign_id_snapshot" > 0),
	CONSTRAINT "lifecycle_audit_event_owner_snapshot_valid" CHECK ("lifecycle_audit_event"."owner_user_id_snapshot" IS NULL OR length(trim("lifecycle_audit_event"."owner_user_id_snapshot")) > 0),
	CONSTRAINT "lifecycle_audit_event_reason_length_valid" CHECK (length("lifecycle_audit_event"."reason") <= 1000),
	CONSTRAINT "lifecycle_audit_event_dependency_summary_object" CHECK (jsonb_typeof("lifecycle_audit_event"."dependency_summary_json") = 'object')
);
--> statement-breakpoint
CREATE TABLE "firearm_magazine_attachment" (
	"weapon_instance_id" integer PRIMARY KEY NOT NULL,
	"magazine_instance_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"weapon_item_id" integer NOT NULL,
	"weapon_profile_id" integer NOT NULL,
	"magazine_item_id" integer NOT NULL,
	CONSTRAINT "firearm_magazine_attachment_magazine_instance_id_unique" UNIQUE("magazine_instance_id"),
	CONSTRAINT "firearm_magazine_distinct_copies" CHECK ("firearm_magazine_attachment"."weapon_instance_id" <> "firearm_magazine_attachment"."magazine_instance_id")
);
--> statement-breakpoint
CREATE TABLE "magazine_ammunition" (
	"magazine_item_id" integer NOT NULL,
	"ammunition_item_id" integer NOT NULL,
	CONSTRAINT "magazine_ammunition_magazine_item_id_ammunition_item_id_pk" PRIMARY KEY("magazine_item_id","ammunition_item_id"),
	CONSTRAINT "magazine_ammo_not_self" CHECK ("magazine_ammunition"."magazine_item_id" <> "magazine_ammunition"."ammunition_item_id")
);
--> statement-breakpoint
CREATE TABLE "magazine_inventory_operation" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"instance_id" integer NOT NULL,
	"request_key" text NOT NULL,
	"actor_user_id" text,
	"request" jsonb NOT NULL,
	"result" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "magazine_inventory_retry_uq" UNIQUE("character_id","request_key")
);
--> statement-breakpoint
CREATE TABLE "magazine_profiles" (
	"item_id" integer PRIMARY KEY NOT NULL,
	"capacity_rounds" integer NOT NULL,
	"fill_initiative_cost_per_round" double precision,
	CONSTRAINT "magazine_capacity_positive" CHECK ("magazine_profiles"."capacity_rounds" > 0),
	CONSTRAINT "magazine_fill_cost_nonnegative" CHECK ("magazine_profiles"."fill_initiative_cost_per_round" IS NULL OR "magazine_profiles"."fill_initiative_cost_per_round" >= 0)
);
--> statement-breakpoint
CREATE TABLE "weapon_magazines" (
	"weapon_profile_id" integer NOT NULL,
	"magazine_item_id" integer NOT NULL,
	CONSTRAINT "weapon_magazines_weapon_profile_id_magazine_item_id_pk" PRIMARY KEY("weapon_profile_id","magazine_item_id")
);
--> statement-breakpoint
CREATE TABLE "allowance" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"resource" text NOT NULL,
	"amount" bigint NOT NULL,
	"source" text NOT NULL,
	"subscription_id" uuid,
	"starts_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"granted_by" text,
	"reason" text NOT NULL,
	CONSTRAINT "allowance_resource" CHECK ("allowance"."resource" in ('campaigns','worlds','storage') and "allowance"."amount" > 0),
	CONSTRAINT "allowance_source" CHECK ("allowance"."source" in ('complimentary','correction','subscription') and ("allowance"."source" = 'subscription') = ("allowance"."subscription_id" is not null))
);
--> statement-breakpoint
CREATE TABLE "hosting_product" (
	"resource" text PRIMARY KEY NOT NULL,
	"units" bigint NOT NULL,
	"monthly_cents" integer,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "hosting_product_resource" CHECK ("hosting_product"."resource" in ('campaigns','worlds','storage')),
	CONSTRAINT "hosting_product_units" CHECK ("hosting_product"."units" > 0 and ("hosting_product"."monthly_cents" is null or "hosting_product"."monthly_cents" >= 0))
);
--> statement-breakpoint
CREATE TABLE "membership_plan" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"campaigns" integer,
	"worlds" integer,
	"storage_bytes" bigint NOT NULL,
	"publishing" boolean DEFAULT false NOT NULL,
	"subscribable" boolean DEFAULT false NOT NULL,
	"monthly_cents" integer,
	"annual_cents" integer,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "membership_plan_limits" CHECK (("membership_plan"."campaigns" is null or "membership_plan"."campaigns" >= 0) and ("membership_plan"."worlds" is null or "membership_plan"."worlds" >= 0) and "membership_plan"."storage_bytes" >= 0),
	CONSTRAINT "membership_plan_rates" CHECK (("membership_plan"."monthly_cents" is null or "membership_plan"."monthly_cents" >= 0) and ("membership_plan"."annual_cents" is null or "membership_plan"."annual_cents" >= 0)),
	CONSTRAINT "membership_plan_player_kept" CHECK ("membership_plan"."id" <> 'player' or ("membership_plan"."active" and not "membership_plan"."subscribable"))
);
--> statement-breakpoint
CREATE TABLE "membership_term" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"plan_id" text NOT NULL,
	"source" text NOT NULL,
	"subscription_id" uuid,
	"starts_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"granted_by" text,
	"reason" text NOT NULL,
	CONSTRAINT "membership_term_source" CHECK ("membership_term"."source" in ('complimentary','lifetime','subscription') and ("membership_term"."source" = 'subscription') = ("membership_term"."subscription_id" is not null)),
	CONSTRAINT "membership_term_dates" CHECK ("membership_term"."ends_at" is null or "membership_term"."ends_at" > "membership_term"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "subscription" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"plan_id" text,
	"resource" text,
	"quantity" integer DEFAULT 1 NOT NULL,
	"interval" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"price_cents" integer NOT NULL,
	"currency" text NOT NULL,
	"period_start" timestamp with time zone NOT NULL,
	"period_end" timestamp with time zone NOT NULL,
	"cancel_at_period_end" boolean DEFAULT false NOT NULL,
	"next_plan_id" text,
	"next_interval" text,
	"next_price_cents" integer,
	"provider" text NOT NULL,
	"provider_reference" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	CONSTRAINT "subscription_kind" CHECK (("subscription"."kind" = 'plan' and "subscription"."plan_id" is not null and "subscription"."resource" is null and "subscription"."quantity" = 1) or ("subscription"."kind" = 'hosting' and "subscription"."plan_id" is null and "subscription"."resource" is not null and "subscription"."quantity" between 1 and 1000)),
	CONSTRAINT "subscription_status" CHECK ("subscription"."status" in ('active','past_due','ended') and ("subscription"."status" = 'ended') = ("subscription"."ended_at" is not null)),
	CONSTRAINT "subscription_next" CHECK (num_nonnulls("subscription"."next_plan_id", "subscription"."next_interval", "subscription"."next_price_cents") in (0, 3) and ("subscription"."next_plan_id" is null or "subscription"."kind" = 'plan')),
	CONSTRAINT "subscription_period" CHECK ("subscription"."period_end" > "subscription"."period_start" and "subscription"."interval" in ('month','year'))
);
--> statement-breakpoint
CREATE TABLE "user_password_recovery_code" (
	"code_hash" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "race_evolution_paths" (
	"id" serial PRIMARY KEY NOT NULL,
	"source_race_id" integer NOT NULL,
	"destination_race_id" integer NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"transition_json" jsonb,
	"requirement_mode" text DEFAULT 'unrestricted' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "race_evolution_transition_shape" CHECK ("race_evolution_paths"."transition_json" IS NULL OR coalesce(jsonb_typeof("race_evolution_paths"."transition_json") = 'object' AND "race_evolution_paths"."transition_json"->>'schemaVersion' = '1' AND jsonb_typeof("race_evolution_paths"."transition_json"->'attributes') = 'array', false)),
	CONSTRAINT "race_evolution_not_self" CHECK ("race_evolution_paths"."source_race_id" <> "race_evolution_paths"."destination_race_id"),
	CONSTRAINT "race_evolution_name" CHECK (length(trim("race_evolution_paths"."name")) > 0),
	CONSTRAINT "race_evolution_order" CHECK ("race_evolution_paths"."sort_order" >= 0),
	CONSTRAINT "race_evolution_version" CHECK ("race_evolution_paths"."version" > 0),
	CONSTRAINT "race_evolution_requirement_mode" CHECK ("race_evolution_paths"."requirement_mode" IN ('unrestricted','requirements'))
);
--> statement-breakpoint
CREATE TABLE "race_evolution_requirements" (
	"id" serial PRIMARY KEY NOT NULL,
	"path_id" integer NOT NULL,
	"requirement_key" text NOT NULL,
	"group_number" integer NOT NULL,
	"sort_order" integer NOT NULL,
	"requirement_type" text NOT NULL,
	"operator" text,
	"required_value" double precision,
	"skill_id" integer,
	"item_id" integer,
	"item_holder" text,
	"derived_ability_id" integer,
	"race_form_key" text,
	"condition_name" text,
	"manual_category" text,
	"notes" text DEFAULT '' NOT NULL,
	CONSTRAINT "race_evolution_requirement_key" UNIQUE("path_id","requirement_key"),
	CONSTRAINT "race_evolution_requirement_identity" CHECK (length(trim("race_evolution_requirements"."requirement_key")) > 0 AND "race_evolution_requirements"."group_number" >= 0 AND "race_evolution_requirements"."sort_order" >= 0),
	CONSTRAINT "race_evolution_requirement_type" CHECK ("race_evolution_requirements"."requirement_type" IN ('age','current-experience','total-experience','skill','derived-ability','item','condition','form-access','manual')),
	CONSTRAINT "race_evolution_requirement_value" CHECK ("race_evolution_requirements"."required_value" IS NULL OR ("race_evolution_requirements"."required_value" >= 0 AND "race_evolution_requirements"."required_value" < 'Infinity'::float8)),
	CONSTRAINT "race_evolution_requirement_shape" CHECK (coalesce(
    ("race_evolution_requirements"."requirement_type" IN ('age','current-experience','total-experience') AND "race_evolution_requirements"."operator" IN ('gte','gt','lte','lt','eq','neq') AND "race_evolution_requirements"."required_value" IS NOT NULL)
    OR ("race_evolution_requirements"."requirement_type" = 'skill' AND "race_evolution_requirements"."skill_id" IS NOT NULL AND (("race_evolution_requirements"."operator" IN ('possessed','not-possessed') AND "race_evolution_requirements"."required_value" IS NULL) OR ("race_evolution_requirements"."operator" IN ('gte','gt','lte','lt','eq','neq') AND "race_evolution_requirements"."required_value" IS NOT NULL)))
    OR ("race_evolution_requirements"."requirement_type" = 'derived-ability' AND "race_evolution_requirements"."derived_ability_id" IS NOT NULL AND "race_evolution_requirements"."operator" IN ('possessed','not-possessed') AND "race_evolution_requirements"."required_value" IS NULL)
    OR ("race_evolution_requirements"."requirement_type" = 'item' AND "race_evolution_requirements"."item_id" IS NOT NULL AND "race_evolution_requirements"."item_holder" = 'character' AND "race_evolution_requirements"."operator" = 'possessed' AND "race_evolution_requirements"."required_value" IS NULL)
    OR ("race_evolution_requirements"."requirement_type" = 'condition' AND length(trim("race_evolution_requirements"."condition_name")) > 0 AND "race_evolution_requirements"."operator" IN ('possessed','not-possessed') AND "race_evolution_requirements"."required_value" IS NULL)
    OR ("race_evolution_requirements"."requirement_type" = 'form-access' AND length(trim("race_evolution_requirements"."race_form_key")) > 0 AND "race_evolution_requirements"."operator" = 'possessed' AND "race_evolution_requirements"."required_value" IS NULL)
    OR ("race_evolution_requirements"."requirement_type" = 'manual' AND "race_evolution_requirements"."manual_category" IN ('god-approval','story-event','milestone','environment','current-form','custom') AND length(trim("race_evolution_requirements"."notes")) > 0 AND "race_evolution_requirements"."operator" IS NULL AND "race_evolution_requirements"."required_value" IS NULL), false))
);
--> statement-breakpoint
CREATE TABLE "races" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"parent_race_id" integer,
	"interaction_rules_json" jsonb,
	"anatomy_json" jsonb,
	"legacy_description" text DEFAULT '' NOT NULL,
	"physical_characteristics" text DEFAULT '' NOT NULL,
	"physical_description" text DEFAULT '' NOT NULL,
	"age_range_text" text DEFAULT '' NOT NULL,
	"age_min" integer,
	"age_max" integer,
	"size" text DEFAULT '' NOT NULL,
	"base_magic" double precision,
	"racial_quirk_name" text DEFAULT '' NOT NULL,
	"quirk_success_effect" text DEFAULT '' NOT NULL,
	"quirk_failure_effect" text DEFAULT '' NOT NULL,
	"common_languages_known" text DEFAULT '' NOT NULL,
	"common_archetypes" text DEFAULT '' NOT NULL,
	"genre_examples" text DEFAULT '' NOT NULL,
	"cultural_mindset" text DEFAULT '' NOT NULL,
	"outlook_on_magic" text DEFAULT '' NOT NULL,
	"is_system_canon" boolean DEFAULT false NOT NULL,
	"canon_marked_by_user_id" text,
	"canon_marked_at" timestamp,
	"created_by_user_id" text,
	"source_system" text,
	"source_external_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp,
	"archived_by_user_id" text,
	"archive_reason" text DEFAULT '' NOT NULL,
	CONSTRAINT "races_canon_state_valid" CHECK ((
    ("races"."is_system_canon" = false AND "races"."canon_marked_by_user_id" IS NULL AND "races"."canon_marked_at" IS NULL)
    OR ("races"."is_system_canon" = true AND "races"."canon_marked_by_user_id" IS NOT NULL AND "races"."canon_marked_at" IS NOT NULL)
  )),
	CONSTRAINT "races_parent_not_self" CHECK ("races"."parent_race_id" IS NULL OR "races"."parent_race_id" <> "races"."id"),
	CONSTRAINT "races_interaction_rules_shape" CHECK ("races"."interaction_rules_json" IS NULL OR (jsonb_typeof("races"."interaction_rules_json") = 'object' AND "races"."interaction_rules_json"->>'schemaVersion' IS NOT DISTINCT FROM '1' AND jsonb_typeof("races"."interaction_rules_json"->'rules') IS NOT DISTINCT FROM 'array')),
	CONSTRAINT "races_name_nonblank" CHECK (length(trim("races"."name")) > 0),
	CONSTRAINT "races_anatomy_shape" CHECK ("races"."anatomy_json" IS NULL OR (jsonb_typeof("races"."anatomy_json") = 'object' AND "races"."anatomy_json"->>'schemaVersion' IS NOT DISTINCT FROM '1' AND jsonb_typeof("races"."anatomy_json"->'hpPools') IS NOT DISTINCT FROM 'array' AND jsonb_typeof("races"."anatomy_json"->'hitLocations') IS NOT DISTINCT FROM 'array')),
	CONSTRAINT "races_age_min_valid" CHECK ("races"."age_min" IS NULL OR "races"."age_min" >= 0),
	CONSTRAINT "races_age_max_valid" CHECK ("races"."age_max" IS NULL OR "races"."age_max" >= 0),
	CONSTRAINT "races_age_order_valid" CHECK ("races"."age_min" IS NULL OR "races"."age_max" IS NULL OR "races"."age_min" <= "races"."age_max"),
	CONSTRAINT "races_archive_state_valid" CHECK ((
        ("races"."archived_at" IS NULL AND "races"."archived_by_user_id" IS NULL AND "races"."archive_reason" = '')
        OR "races"."archived_at" IS NOT NULL
      ))
);
--> statement-breakpoint
CREATE TABLE "race_attribute_caps" (
	"id" serial PRIMARY KEY NOT NULL,
	"race_id" integer NOT NULL,
	"attribute_key" text NOT NULL,
	"max_value" double precision NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "race_attribute_caps_attribute_nonblank" CHECK (length(trim("race_attribute_caps"."attribute_key")) > 0)
);
--> statement-breakpoint
CREATE TABLE "race_forms" (
	"id" serial PRIMARY KEY NOT NULL,
	"race_id" integer NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer NOT NULL,
	"mechanics_json" jsonb,
	"access_mode" text DEFAULT 'unrestricted' NOT NULL,
	"transformation_json" jsonb,
	CONSTRAINT "race_form_access_mode" CHECK ("race_forms"."access_mode" IN ('unrestricted','requirements')),
	CONSTRAINT "race_form_transformation_shape" CHECK ("race_forms"."transformation_json" IS NULL OR coalesce((jsonb_typeof("race_forms"."transformation_json") = 'object' AND "race_forms"."transformation_json"->>'schemaVersion' = '1'), false)),
	CONSTRAINT "race_form_text_valid" CHECK (length(trim("race_forms"."key")) > 0 AND length(trim("race_forms"."name")) > 0),
	CONSTRAINT "race_form_order_valid" CHECK ("race_forms"."sort_order" >= 0),
	CONSTRAINT "race_form_mechanics_shape" CHECK ("race_forms"."mechanics_json" IS NULL OR coalesce((jsonb_typeof("race_forms"."mechanics_json") = 'object' AND "race_forms"."mechanics_json"->>'schemaVersion' = '1' AND "race_forms"."mechanics_json"->>'anatomyMode' IN ('race','override') AND "race_forms"."mechanics_json"->>'movementMode' IN ('race','override') AND "race_forms"."mechanics_json"->>'protectionMode' IN ('race','override') AND "race_forms"."mechanics_json"->>'attacksMode' IN ('race','override') AND "race_forms"."mechanics_json"->>'skillsMode' IN ('race','add') AND "race_forms"."mechanics_json"->>'interactionMode' IN ('race','add','replace')), false))
);
--> statement-breakpoint
CREATE TABLE "race_form_movement_modes" (
	"id" serial PRIMARY KEY NOT NULL,
	"form_id" integer NOT NULL,
	"key" text NOT NULL,
	"movement_mode" text NOT NULL,
	"base_value" double precision NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "race_form_movement_valid" CHECK (length(trim("race_form_movement_modes"."key")) > 0 AND length(trim("race_form_movement_modes"."movement_mode")) > 0 AND "race_form_movement_modes"."base_value" > '-Infinity'::float8 AND "race_form_movement_modes"."base_value" < 'Infinity'::float8 AND "race_form_movement_modes"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "race_form_natural_attacks" (
	"id" serial PRIMARY KEY NOT NULL,
	"form_id" integer NOT NULL,
	"key" text NOT NULL,
	"attack_name" text NOT NULL,
	"damage" text,
	"damage_type" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"authoring_json" jsonb NOT NULL,
	"skill_id" integer,
	"basis_notes" text DEFAULT '' NOT NULL,
	"anatomy_requirement_json" jsonb NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "race_form_attack_text_valid" CHECK (length(trim("race_form_natural_attacks"."key")) > 0 AND length(trim("race_form_natural_attacks"."attack_name")) > 0 AND "race_form_natural_attacks"."sort_order" >= 0),
	CONSTRAINT "race_form_attack_authoring_shape" CHECK (jsonb_typeof("race_form_natural_attacks"."authoring_json") = 'object' AND "race_form_natural_attacks"."authoring_json"->>'schemaVersion' IS NOT DISTINCT FROM '1'),
	CONSTRAINT "race_form_attack_anatomy_shape" CHECK (jsonb_typeof("race_form_natural_attacks"."anatomy_requirement_json") = 'object' AND jsonb_typeof("race_form_natural_attacks"."anatomy_requirement_json"->'hpPoolIds') IS NOT DISTINCT FROM 'array' AND jsonb_typeof("race_form_natural_attacks"."anatomy_requirement_json"->'hitLocationNumbers') IS NOT DISTINCT FROM 'array' AND jsonb_typeof("race_form_natural_attacks"."anatomy_requirement_json"->'notes') IS NOT DISTINCT FROM 'string')
);
--> statement-breakpoint
CREATE TABLE "race_form_natural_protections" (
	"id" serial PRIMARY KEY NOT NULL,
	"form_id" integer NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"natural_soak" double precision NOT NULL,
	"coverage_kind" text NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "race_form_protection_valid" CHECK (length(trim("race_form_natural_protections"."key")) > 0 AND length(trim("race_form_natural_protections"."name")) > 0 AND "race_form_natural_protections"."natural_soak" >= 0 AND "race_form_natural_protections"."natural_soak" < 'Infinity'::float8 AND "race_form_natural_protections"."coverage_kind" IN ('all','locations') AND "race_form_natural_protections"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "race_form_natural_protection_locations" (
	"protection_id" integer NOT NULL,
	"location_key" text NOT NULL,
	CONSTRAINT "race_form_natural_protection_locations_protection_id_location_key_pk" PRIMARY KEY("protection_id","location_key"),
	CONSTRAINT "race_form_protection_location_valid" CHECK ("race_form_natural_protection_locations"."location_key" IN ('0','1','2','3','4','5','6','7','8','9'))
);
--> statement-breakpoint
CREATE TABLE "race_form_skill_links" (
	"id" serial PRIMARY KEY NOT NULL,
	"form_id" integer NOT NULL,
	"skill_id" integer NOT NULL,
	"link_type" text NOT NULL,
	"value" double precision,
	"sort_order" integer NOT NULL,
	CONSTRAINT "race_form_skill_valid" CHECK ("race_form_skill_links"."link_type" IN ('Skill','Granted') AND "race_form_skill_links"."sort_order" >= 0 AND ("race_form_skill_links"."value" IS NULL OR ("race_form_skill_links"."value" > '-Infinity'::float8 AND "race_form_skill_links"."value" < 'Infinity'::float8)))
);
--> statement-breakpoint
CREATE TABLE "race_movement_modes" (
	"id" serial PRIMARY KEY NOT NULL,
	"race_id" integer NOT NULL,
	"movement_mode" text NOT NULL,
	"base_value" double precision NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "race_movement_modes_name_nonblank" CHECK (length(trim("race_movement_modes"."movement_mode")) > 0)
);
--> statement-breakpoint
CREATE TABLE "race_natural_attacks" (
	"id" serial PRIMARY KEY NOT NULL,
	"race_id" integer NOT NULL,
	"key" text NOT NULL,
	"attack_name" text NOT NULL,
	"damage" text,
	"damage_type" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"authoring_json" jsonb NOT NULL,
	"skill_id" integer,
	"basis_notes" text DEFAULT '' NOT NULL,
	"anatomy_requirement_json" jsonb NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "race_natural_attack_text_valid" CHECK (length(trim("race_natural_attacks"."key")) > 0 AND length(trim("race_natural_attacks"."attack_name")) > 0),
	CONSTRAINT "race_natural_attack_order_valid" CHECK ("race_natural_attacks"."sort_order" >= 0),
	CONSTRAINT "race_natural_attack_authoring_shape" CHECK (jsonb_typeof("race_natural_attacks"."authoring_json") = 'object' AND "race_natural_attacks"."authoring_json"->>'schemaVersion' IS NOT DISTINCT FROM '1'),
	CONSTRAINT "race_natural_attack_anatomy_shape" CHECK (jsonb_typeof("race_natural_attacks"."anatomy_requirement_json") = 'object' AND jsonb_typeof("race_natural_attacks"."anatomy_requirement_json"->'hpPoolIds') IS NOT DISTINCT FROM 'array' AND jsonb_typeof("race_natural_attacks"."anatomy_requirement_json"->'hitLocationNumbers') IS NOT DISTINCT FROM 'array' AND jsonb_typeof("race_natural_attacks"."anatomy_requirement_json"->'notes') IS NOT DISTINCT FROM 'string')
);
--> statement-breakpoint
CREATE TABLE "race_natural_protections" (
	"id" serial PRIMARY KEY NOT NULL,
	"race_id" integer NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"natural_soak" double precision NOT NULL,
	"coverage_kind" text NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "race_natural_protection_text_valid" CHECK (length(trim("race_natural_protections"."key")) > 0 AND length(trim("race_natural_protections"."name")) > 0),
	CONSTRAINT "race_natural_protection_amounts_valid" CHECK ("race_natural_protections"."natural_soak" >= 0 AND "race_natural_protections"."natural_soak" < 'Infinity'::float8),
	CONSTRAINT "race_natural_protection_coverage_valid" CHECK ("race_natural_protections"."coverage_kind" IN ('all', 'locations')),
	CONSTRAINT "race_natural_protection_order_valid" CHECK ("race_natural_protections"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "race_natural_protection_locations" (
	"protection_id" integer NOT NULL,
	"location_key" text NOT NULL,
	CONSTRAINT "race_natural_protection_locations_protection_id_location_key_pk" PRIMARY KEY("protection_id","location_key"),
	CONSTRAINT "race_natural_protection_location_valid" CHECK ("race_natural_protection_locations"."location_key" IN ('0','1','2','3','4','5','6','7','8','9'))
);
--> statement-breakpoint
CREATE TABLE "race_skill_links" (
	"id" serial PRIMARY KEY NOT NULL,
	"race_id" integer NOT NULL,
	"skill_id" integer NOT NULL,
	"link_type" text NOT NULL,
	"value" double precision,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "race_skill_links_type_nonblank" CHECK (length(trim("race_skill_links"."link_type")) > 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_allowed_race" (
	"campaign_id" integer NOT NULL,
	"race_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "campaign_allowed_race_campaign_id_race_id_pk" PRIMARY KEY("campaign_id","race_id"),
	CONSTRAINT "campaign_allowed_race_order_valid" CHECK ("campaign_allowed_race"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_character" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"player_user_id" text NOT NULL,
	"name" text DEFAULT 'New Character' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"is_npc" boolean DEFAULT false NOT NULL,
	"npc_kind" text DEFAULT 'race' NOT NULL,
	"npc_build_mode" text,
	"npc_role_label" text DEFAULT '' NOT NULL,
	"owner_character_id" integer,
	"archived_at" timestamp,
	"archived_by_user_id" text,
	"archive_reason" text DEFAULT '' NOT NULL,
	CONSTRAINT "campaign_character_creature_owner_valid" CHECK ("campaign_character"."owner_character_id" IS NULL OR ("campaign_character"."is_npc" = true AND "campaign_character"."npc_kind" = 'creature' AND "campaign_character"."owner_character_id" <> "campaign_character"."id")),
	CONSTRAINT "campaign_character_name_nonblank" CHECK (length(trim("campaign_character"."name")) > 0),
	CONSTRAINT "campaign_character_npc_kind_valid" CHECK ("campaign_character"."npc_kind" IN ('race', 'creature')),
	CONSTRAINT "campaign_character_npc_build_mode_valid" CHECK ("campaign_character"."npc_build_mode" IS NULL OR "campaign_character"."npc_build_mode" IN ('simple', 'detailed')),
	CONSTRAINT "campaign_character_npc_build_mode_presence" CHECK ((
        ("campaign_character"."is_npc" = true AND "campaign_character"."npc_build_mode" IS NOT NULL)
        OR ("campaign_character"."is_npc" = false AND "campaign_character"."npc_build_mode" IS NULL)
      )),
	CONSTRAINT "campaign_character_archive_state_valid" CHECK ((
        ("campaign_character"."archived_at" IS NULL AND "campaign_character"."archived_by_user_id" IS NULL AND "campaign_character"."archive_reason" = '')
        OR "campaign_character"."archived_at" IS NOT NULL
      ))
);
--> statement-breakpoint
CREATE TABLE "campaign_character_active_condition" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"source_kind" text NOT NULL,
	"source_id" text NOT NULL,
	"source_name" text NOT NULL,
	"source_effect_key" text,
	"duration_kind" text NOT NULL,
	"duration_value" integer,
	"duration_label" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"resolved_at" timestamp,
	"resolution_note" text DEFAULT '' NOT NULL,
	CONSTRAINT "campaign_character_active_condition_name_nonblank" CHECK (length(trim("campaign_character_active_condition"."name")) > 0),
	CONSTRAINT "campaign_character_active_condition_source_kind_valid" CHECK ("campaign_character_active_condition"."source_kind" IN ('item','spell','creature-ability','derived-ability','god','system')),
	CONSTRAINT "campaign_character_active_condition_source_nonblank" CHECK (length(trim("campaign_character_active_condition"."source_id")) > 0 AND length(trim("campaign_character_active_condition"."source_name")) > 0),
	CONSTRAINT "campaign_character_active_condition_duration_kind_valid" CHECK ("campaign_character_active_condition"."duration_kind" IN ('until-removed','combat-steps','combat-rounds','scene')),
	CONSTRAINT "campaign_character_active_condition_duration_valid" CHECK (("campaign_character_active_condition"."duration_kind" IN ('combat-steps','combat-rounds') AND "campaign_character_active_condition"."duration_value" > 0) OR ("campaign_character_active_condition"."duration_kind" IN ('until-removed','scene') AND "campaign_character_active_condition"."duration_value" IS NULL)),
	CONSTRAINT "campaign_character_active_condition_duration_label_nonblank" CHECK (length(trim("campaign_character_active_condition"."duration_label")) > 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_character_active_health" (
	"character_id" integer PRIMARY KEY NOT NULL,
	"total_damage" double precision DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_character_active_health_total_damage_valid" CHECK ("campaign_character_active_health"."total_damage" >= 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_character_active_health_pool" (
	"character_id" integer NOT NULL,
	"pool_key" text NOT NULL,
	"pool_name_snapshot" text NOT NULL,
	"damage" double precision DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_character_active_health_pool_character_id_pool_key_pk" PRIMARY KEY("character_id","pool_key"),
	CONSTRAINT "campaign_character_active_health_pool_key_nonblank" CHECK (length(trim("campaign_character_active_health_pool"."pool_key")) > 0),
	CONSTRAINT "campaign_character_active_health_pool_name_nonblank" CHECK (length(trim("campaign_character_active_health_pool"."pool_name_snapshot")) > 0),
	CONSTRAINT "campaign_character_active_health_pool_damage_valid" CHECK ("campaign_character_active_health_pool"."damage" >= 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_character_active_mana" (
	"character_id" integer NOT NULL,
	"system" text NOT NULL,
	"mana_spent" double precision DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_character_active_mana_character_id_system_pk" PRIMARY KEY("character_id","system"),
	CONSTRAINT "campaign_character_active_mana_system_valid" CHECK ("campaign_character_active_mana"."system" IN ('Spellcraft', 'Talismanism', 'Faith', 'Psyonics', 'Bardic Resonance')),
	CONSTRAINT "campaign_character_active_mana_spent_valid" CHECK ("campaign_character_active_mana"."mana_spent" >= 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_character_active_modifier" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"label" text NOT NULL,
	"modifier_channel" text NOT NULL,
	"target_key" text NOT NULL,
	"amount" integer NOT NULL,
	"source_kind" text NOT NULL,
	"source_id" text NOT NULL,
	"source_name" text NOT NULL,
	"source_effect_key" text,
	"duration_kind" text NOT NULL,
	"duration_value" integer,
	"duration_label" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"ended_at" timestamp,
	"end_note" text DEFAULT '' NOT NULL,
	CONSTRAINT "campaign_character_active_modifier_label_nonblank" CHECK (length(trim("campaign_character_active_modifier"."label")) > 0),
	CONSTRAINT "campaign_character_active_modifier_channel_valid" CHECK ("campaign_character_active_modifier"."modifier_channel" IN ('attribute','skill','movement','initiative','soak','damage')),
	CONSTRAINT "campaign_character_active_modifier_target_nonblank" CHECK (length(trim("campaign_character_active_modifier"."target_key")) > 0),
	CONSTRAINT "campaign_character_active_modifier_amount_nonzero" CHECK ("campaign_character_active_modifier"."amount" <> 0),
	CONSTRAINT "campaign_character_active_modifier_source_kind_valid" CHECK ("campaign_character_active_modifier"."source_kind" IN ('item','spell','creature-ability','derived-ability','god','system')),
	CONSTRAINT "campaign_character_active_modifier_source_nonblank" CHECK (length(trim("campaign_character_active_modifier"."source_id")) > 0 AND length(trim("campaign_character_active_modifier"."source_name")) > 0),
	CONSTRAINT "campaign_character_active_modifier_duration_kind_valid" CHECK ("campaign_character_active_modifier"."duration_kind" IN ('until-removed','combat-steps','combat-rounds','scene')),
	CONSTRAINT "campaign_character_active_modifier_duration_valid" CHECK (("campaign_character_active_modifier"."duration_kind" IN ('combat-steps','combat-rounds') AND "campaign_character_active_modifier"."duration_value" > 0) OR ("campaign_character_active_modifier"."duration_kind" IN ('until-removed','scene') AND "campaign_character_active_modifier"."duration_value" IS NULL)),
	CONSTRAINT "campaign_character_active_modifier_duration_label_nonblank" CHECK (length(trim("campaign_character_active_modifier"."duration_label")) > 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_character_attribute" (
	"character_id" integer NOT NULL,
	"attribute_key" text NOT NULL,
	"value" double precision DEFAULT 25 NOT NULL,
	CONSTRAINT "campaign_character_attribute_character_id_attribute_key_pk" PRIMARY KEY("character_id","attribute_key"),
	CONSTRAINT "campaign_character_attribute_key_valid" CHECK ("campaign_character_attribute"."attribute_key" IN ('STR','DEX','CON','INT','WIS','CHR')),
	CONSTRAINT "campaign_character_attribute_value_valid" CHECK ("campaign_character_attribute"."value" >= 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_character_currency_holding" (
	"character_id" integer NOT NULL,
	"currency_id" integer NOT NULL,
	"quantity" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_character_currency_holding_character_id_currency_id_pk" PRIMARY KEY("character_id","currency_id"),
	CONSTRAINT "campaign_character_currency_quantity_valid" CHECK ("campaign_character_currency_holding"."quantity" >= 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_character_injury" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"pool_key" text NOT NULL,
	"pool_name_snapshot" text NOT NULL,
	"hit_location_number" integer,
	"hit_location_name_snapshot" text,
	"name" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"damage_amount" double precision,
	"resolved" boolean DEFAULT false NOT NULL,
	"resolved_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_character_injury_pool_key_nonblank" CHECK (length(trim("campaign_character_injury"."pool_key")) > 0),
	CONSTRAINT "campaign_character_injury_pool_name_nonblank" CHECK (length(trim("campaign_character_injury"."pool_name_snapshot")) > 0),
	CONSTRAINT "campaign_character_injury_name_nonblank" CHECK (length(trim("campaign_character_injury"."name")) > 0),
	CONSTRAINT "campaign_character_injury_location_valid" CHECK ("campaign_character_injury"."hit_location_number" IS NULL OR "campaign_character_injury"."hit_location_number" BETWEEN 0 AND 9),
	CONSTRAINT "campaign_character_injury_damage_valid" CHECK ("campaign_character_injury"."damage_amount" IS NULL OR "campaign_character_injury"."damage_amount" >= 0),
	CONSTRAINT "campaign_character_injury_resolution_valid" CHECK (("campaign_character_injury"."resolved" = false AND "campaign_character_injury"."resolved_at" IS NULL) OR ("campaign_character_injury"."resolved" = true AND "campaign_character_injury"."resolved_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "campaign_character_item" (
	"character_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"quantity" integer NOT NULL,
	"unit_cost_credits" double precision NOT NULL,
	"acquired_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_character_item_character_id_item_id_pk" PRIMARY KEY("character_id","item_id"),
	CONSTRAINT "campaign_character_item_quantity_valid" CHECK ("campaign_character_item"."quantity" > 0),
	CONSTRAINT "campaign_character_item_cost_valid" CHECK ("campaign_character_item"."unit_cost_credits" >= 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_character_item_equipment_state" (
	"character_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"state" text NOT NULL,
	"quantity" integer NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_character_item_equipment_state_character_id_item_id_state_pk" PRIMARY KEY("character_id","item_id","state"),
	CONSTRAINT "campaign_character_item_equipment_state_state_valid" CHECK ("campaign_character_item_equipment_state"."state" IN ('equipped','worn','wielded')),
	CONSTRAINT "campaign_character_item_equipment_state_quantity_valid" CHECK ("campaign_character_item_equipment_state"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_character_item_instance" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"current_charges" integer NOT NULL,
	"loaded_ammunition_item_id" integer,
	"loaded_rounds" integer DEFAULT 0 NOT NULL,
	"loaded_ammunition_unit_cost_credits" double precision DEFAULT 0 NOT NULL,
	"equipment_state" text DEFAULT 'inactive' NOT NULL,
	"unit_cost_credits" double precision NOT NULL,
	"provenance_source_instance_id" integer,
	"retired_at" timestamp,
	"retirement_reason" text DEFAULT '' NOT NULL,
	"acquired_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_character_item_instance_exact_identity_uq" UNIQUE("id","character_id","item_id"),
	CONSTRAINT "campaign_character_item_instance_definition_uq" UNIQUE("id","item_id"),
	CONSTRAINT "owned_magazine_contents_valid" CHECK ("campaign_character_item_instance"."loaded_rounds" >= 0 AND "campaign_character_item_instance"."loaded_ammunition_unit_cost_credits" >= 0 AND (("campaign_character_item_instance"."loaded_rounds" = 0 AND "campaign_character_item_instance"."loaded_ammunition_item_id" IS NULL AND "campaign_character_item_instance"."loaded_ammunition_unit_cost_credits" = 0) OR ("campaign_character_item_instance"."loaded_rounds" > 0 AND "campaign_character_item_instance"."loaded_ammunition_item_id" IS NOT NULL))),
	CONSTRAINT "campaign_character_item_instance_charges_valid" CHECK ("campaign_character_item_instance"."current_charges" >= 0),
	CONSTRAINT "campaign_character_item_instance_equipment_state_valid" CHECK ("campaign_character_item_instance"."equipment_state" IN ('inactive','equipped','worn','wielded')),
	CONSTRAINT "campaign_character_item_instance_cost_valid" CHECK ("campaign_character_item_instance"."unit_cost_credits" >= 0),
	CONSTRAINT "campaign_character_item_instance_retirement_valid" CHECK (("campaign_character_item_instance"."retired_at" IS NULL AND "campaign_character_item_instance"."retirement_reason" = '') OR ("campaign_character_item_instance"."retired_at" IS NOT NULL AND length(trim("campaign_character_item_instance"."retirement_reason")) > 0)),
	CONSTRAINT "campaign_character_item_instance_retirement_reason_length_valid" CHECK (length("campaign_character_item_instance"."retirement_reason") <= 1000)
);
--> statement-breakpoint
CREATE TABLE "campaign_character_profile" (
	"character_id" integer PRIMARY KEY NOT NULL,
	"race_id" integer,
	"age" integer,
	"sex" text DEFAULT '' NOT NULL,
	"height" double precision,
	"weight" double precision,
	"skin_color" text DEFAULT '' NOT NULL,
	"eye_color" text DEFAULT '' NOT NULL,
	"hair_color" text DEFAULT '' NOT NULL,
	"deity" text DEFAULT '' NOT NULL,
	"defining_marks" text DEFAULT '' NOT NULL,
	"personality" text DEFAULT '' NOT NULL,
	"goals" text DEFAULT '' NOT NULL,
	"secrets" text DEFAULT '' NOT NULL,
	"backstory" text DEFAULT '' NOT NULL,
	"motivations" text DEFAULT '' NOT NULL,
	"fame" double precision DEFAULT 0 NOT NULL,
	"experience" double precision DEFAULT 0 NOT NULL,
	"total_experience" double precision DEFAULT 0 NOT NULL,
	"quintessence" double precision DEFAULT 0 NOT NULL,
	"total_quintessence" double precision DEFAULT 0 NOT NULL,
	"credits_remaining" double precision DEFAULT 0 NOT NULL,
	"commerce_version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"creation_completed_at" timestamp,
	"height_feet" integer,
	"height_inches" integer,
	"fate_points" integer,
	"hp_multiplier_steps" integer DEFAULT 0 NOT NULL,
	"base_movement_steps" integer DEFAULT 0 NOT NULL,
	"base_magic_steps" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "campaign_character_profile_age_valid" CHECK ("campaign_character_profile"."age" IS NULL OR "campaign_character_profile"."age" >= 0),
	CONSTRAINT "campaign_character_profile_height_valid" CHECK ("campaign_character_profile"."height" IS NULL OR "campaign_character_profile"."height" >= 0),
	CONSTRAINT "campaign_character_profile_height_feet_valid" CHECK ("campaign_character_profile"."height_feet" IS NULL OR "campaign_character_profile"."height_feet" >= 0),
	CONSTRAINT "campaign_character_profile_height_inches_valid" CHECK ("campaign_character_profile"."height_inches" IS NULL OR ("campaign_character_profile"."height_inches" >= 0 AND "campaign_character_profile"."height_inches" <= 11)),
	CONSTRAINT "campaign_character_profile_weight_valid" CHECK ("campaign_character_profile"."weight" IS NULL OR "campaign_character_profile"."weight" >= 0),
	CONSTRAINT "campaign_character_profile_progress_valid" CHECK ("campaign_character_profile"."fame" >= 0 AND "campaign_character_profile"."experience" >= 0 AND "campaign_character_profile"."total_experience" >= 0 AND "campaign_character_profile"."quintessence" >= 0 AND "campaign_character_profile"."total_quintessence" >= 0),
	CONSTRAINT "campaign_character_profile_credits_valid" CHECK ("campaign_character_profile"."credits_remaining" >= 0),
	CONSTRAINT "campaign_character_profile_commerce_version_valid" CHECK ("campaign_character_profile"."commerce_version" >= 0),
	CONSTRAINT "campaign_character_profile_fate_valid" CHECK ("campaign_character_profile"."fate_points" IS NULL OR "campaign_character_profile"."fate_points" >= 0),
	CONSTRAINT "campaign_character_profile_hp_multiplier_steps_valid" CHECK ("campaign_character_profile"."hp_multiplier_steps" >= 0),
	CONSTRAINT "campaign_character_profile_base_movement_steps_valid" CHECK ("campaign_character_profile"."base_movement_steps" >= 0),
	CONSTRAINT "campaign_character_profile_base_magic_steps_valid" CHECK ("campaign_character_profile"."base_magic_steps" >= 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_character_skill_allocation" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"skill_id" integer NOT NULL,
	"parent_allocation_id" integer,
	"points" double precision NOT NULL,
	"special_ability_granted" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_character_skill_allocation_character_uq" UNIQUE("id","character_id"),
	CONSTRAINT "campaign_character_skill_allocation_points_valid" CHECK ("campaign_character_skill_allocation"."points" >= 0),
	CONSTRAINT "campaign_character_skill_allocation_not_self" CHECK ("campaign_character_skill_allocation"."parent_allocation_id" IS NULL OR "campaign_character_skill_allocation"."parent_allocation_id" <> "campaign_character_skill_allocation"."id")
);
--> statement-breakpoint
CREATE TABLE "campaign_character_spell_document" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"document_id" text NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"tradition" text NOT NULL,
	"document_json" text NOT NULL,
	"in_spellbook" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_character_spell_document_id_nonblank" CHECK (length(trim("campaign_character_spell_document"."document_id")) > 0),
	CONSTRAINT "campaign_character_spell_document_tradition_valid" CHECK ("campaign_character_spell_document"."tradition" IN ('Spellcraft/Talismanism/Faith', 'Psionics', 'Bardic Resonance')),
	CONSTRAINT "campaign_character_spell_document_json_nonblank" CHECK (length(trim("campaign_character_spell_document"."document_json")) > 0),
	CONSTRAINT "campaign_character_spell_document_json_valid" CHECK ("campaign_character_spell_document"."document_json"::jsonb IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "campaign_character_weapon_override" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"weapon_profile_id" integer NOT NULL,
	"firing_mode_id" integer,
	"skill_allocation_id" integer,
	"attribute_key" text,
	"reason" text NOT NULL,
	"updated_by_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_character_weapon_override_one_source" CHECK ((
        ("campaign_character_weapon_override"."skill_allocation_id" IS NOT NULL AND "campaign_character_weapon_override"."attribute_key" IS NULL)
        OR
        ("campaign_character_weapon_override"."skill_allocation_id" IS NULL AND "campaign_character_weapon_override"."attribute_key" IS NOT NULL)
      )),
	CONSTRAINT "campaign_character_weapon_override_attribute_valid" CHECK ("campaign_character_weapon_override"."attribute_key" IS NULL OR "campaign_character_weapon_override"."attribute_key" IN ('STR','DEX','CON','INT','WIS','CHR')),
	CONSTRAINT "campaign_character_weapon_override_reason_valid" CHECK (length(trim("campaign_character_weapon_override"."reason")) > 0 AND length("campaign_character_weapon_override"."reason") <= 1000)
);
--> statement-breakpoint
CREATE TABLE "campaign_creature" (
	"campaign_id" integer NOT NULL,
	"creature_id" integer NOT NULL,
	CONSTRAINT "campaign_creature_campaign_id_creature_id_pk" PRIMARY KEY("campaign_id","creature_id")
);
--> statement-breakpoint
CREATE TABLE "campaign_creature_npc_profile" (
	"character_id" integer PRIMARY KEY NOT NULL,
	"creature_id" integer NOT NULL,
	"personality" text DEFAULT '' NOT NULL,
	"instance_notes" text DEFAULT '' NOT NULL,
	"hp_adjustment" double precision DEFAULT 0 NOT NULL,
	"baseline_snapshot_json" text NOT NULL,
	"current_snapshot_json" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_creature_npc_baseline_nonblank" CHECK (length(trim("campaign_creature_npc_profile"."baseline_snapshot_json")) > 0),
	CONSTRAINT "campaign_creature_npc_current_nonblank" CHECK (length(trim("campaign_creature_npc_profile"."current_snapshot_json")) > 0),
	CONSTRAINT "campaign_creature_npc_baseline_json_valid" CHECK ("campaign_creature_npc_profile"."baseline_snapshot_json"::jsonb IS NOT NULL),
	CONSTRAINT "campaign_creature_npc_current_json_valid" CHECK ("campaign_creature_npc_profile"."current_snapshot_json"::jsonb IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "campaign_creature_selection" (
	"campaign_id" integer PRIMARY KEY NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "campaign_creature_selection_revision" CHECK ("campaign_creature_selection"."revision" > 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_inventory_item" (
	"campaign_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "campaign_inventory_item_campaign_id_item_id_pk" PRIMARY KEY("campaign_id","item_id"),
	CONSTRAINT "campaign_inventory_item_order_valid" CHECK ("campaign_inventory_item"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_inventory_tag" (
	"campaign_id" integer NOT NULL,
	"tag_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "campaign_inventory_tag_campaign_id_tag_id_pk" PRIMARY KEY("campaign_id","tag_id"),
	CONSTRAINT "campaign_inventory_tag_order_valid" CHECK ("campaign_inventory_tag"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_race" (
	"campaign_id" integer NOT NULL,
	"race_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "campaign_race_campaign_id_race_id_pk" PRIMARY KEY("campaign_id","race_id"),
	CONSTRAINT "campaign_race_order_valid" CHECK ("campaign_race"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "shop" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"location_notes" text DEFAULT '' NOT NULL,
	"balance_credits" double precision DEFAULT 0 NOT NULL,
	"storefront_state" text DEFAULT 'closed' NOT NULL,
	"character_purchase_mode" text DEFAULT 'god-approval-required' NOT NULL,
	"sold_item_handling" text DEFAULT 'add-to-shop-stock' NOT NULL,
	"changed_sale_confirmation_mode" text DEFAULT 'character-owner-accepts' NOT NULL,
	"commerce_version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp,
	"archived_by_user_id" text,
	"archive_reason" text DEFAULT '' NOT NULL,
	CONSTRAINT "shop_id_campaign_uq" UNIQUE("id","campaign_id"),
	CONSTRAINT "shop_name_nonblank" CHECK (length(trim("shop"."name")) > 0),
	CONSTRAINT "shop_name_length_valid" CHECK (length("shop"."name") <= 120),
	CONSTRAINT "shop_category_nonblank" CHECK (length(trim("shop"."category")) > 0),
	CONSTRAINT "shop_category_length_valid" CHECK (length("shop"."category") <= 120),
	CONSTRAINT "shop_description_length_valid" CHECK (length("shop"."description") <= 5000),
	CONSTRAINT "shop_location_notes_length_valid" CHECK (length("shop"."location_notes") <= 1000),
	CONSTRAINT "shop_balance_valid" CHECK ("shop"."balance_credits" >= 0),
	CONSTRAINT "shop_storefront_state_valid" CHECK ("shop"."storefront_state" IN ('open','closed')),
	CONSTRAINT "shop_character_purchase_mode_valid" CHECK ("shop"."character_purchase_mode" IN ('immediate','god-approval-required')),
	CONSTRAINT "shop_sold_item_handling_valid" CHECK ("shop"."sold_item_handling" IN ('add-to-shop-stock','remove-from-active-play')),
	CONSTRAINT "shop_changed_sale_confirmation_mode_valid" CHECK ("shop"."changed_sale_confirmation_mode" IN ('character-owner-accepts','god-approval-finalizes')),
	CONSTRAINT "shop_commerce_version_valid" CHECK ("shop"."commerce_version" >= 0),
	CONSTRAINT "shop_archive_state_valid" CHECK ((
        ("shop"."archived_at" IS NULL AND "shop"."archived_by_user_id" IS NULL AND "shop"."archive_reason" = '')
        OR "shop"."archived_at" IS NOT NULL
      )),
	CONSTRAINT "shop_archive_reason_length_valid" CHECK (length("shop"."archive_reason") <= 1000)
);
--> statement-breakpoint
CREATE TABLE "shop_offering" (
	"id" serial PRIMARY KEY NOT NULL,
	"shop_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"fulfillment_kind" text DEFAULT 'inventory-transfer' NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"unlimited_stock" boolean DEFAULT true NOT NULL,
	"limited_quantity" integer,
	"selling_price_override_credits" double precision,
	"buying_price_override_credits" double precision,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"shop_note" text DEFAULT '' NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "shop_offering_shop_item_uq" UNIQUE("shop_id","item_id"),
	CONSTRAINT "shop_offering_fulfillment_kind_valid" CHECK ("shop_offering"."fulfillment_kind" IN ('inventory-transfer','service-narrative')),
	CONSTRAINT "shop_offering_stock_valid" CHECK ((
        ("shop_offering"."unlimited_stock" = true AND "shop_offering"."limited_quantity" IS NULL)
        OR ("shop_offering"."unlimited_stock" = false AND "shop_offering"."limited_quantity" >= 0)
      )),
	CONSTRAINT "shop_offering_selling_price_valid" CHECK ("shop_offering"."selling_price_override_credits" IS NULL OR "shop_offering"."selling_price_override_credits" >= 0),
	CONSTRAINT "shop_offering_buying_price_valid" CHECK ("shop_offering"."buying_price_override_credits" IS NULL OR "shop_offering"."buying_price_override_credits" >= 0),
	CONSTRAINT "shop_offering_sort_order_valid" CHECK ("shop_offering"."sort_order" >= 0),
	CONSTRAINT "shop_offering_note_length_valid" CHECK (length("shop_offering"."shop_note") <= 1000),
	CONSTRAINT "shop_offering_version_valid" CHECK ("shop_offering"."version" >= 0)
);
--> statement-breakpoint
CREATE TABLE "shop_staff_assignment" (
	"id" serial PRIMARY KEY NOT NULL,
	"shop_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"npc_character_id" integer NOT NULL,
	"responsibility_label" text DEFAULT '' NOT NULL,
	"is_primary_contact" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "shop_staff_assignment_shop_npc_uq" UNIQUE("shop_id","npc_character_id"),
	CONSTRAINT "shop_staff_assignment_responsibility_length_valid" CHECK (length("shop_staff_assignment"."responsibility_label") <= 160),
	CONSTRAINT "shop_staff_assignment_sort_order_valid" CHECK ("shop_staff_assignment"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "skill" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"classification" text DEFAULT 'standard' NOT NULL,
	"tier" integer,
	"primary_attribute" text,
	"secondary_attribute" text,
	"definition" text DEFAULT '' NOT NULL,
	"is_system_canon" boolean DEFAULT false NOT NULL,
	"canon_marked_by_user_id" text,
	"canon_marked_at" timestamp,
	"created_by_user_id" text,
	"source_system" text,
	"source_external_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp,
	"archived_by_user_id" text,
	"archive_reason" text DEFAULT '' NOT NULL,
	CONSTRAINT "skill_canon_state_valid" CHECK ((
    ("skill"."is_system_canon" = false AND "skill"."canon_marked_by_user_id" IS NULL AND "skill"."canon_marked_at" IS NULL)
    OR ("skill"."is_system_canon" = true AND "skill"."canon_marked_by_user_id" IS NOT NULL AND "skill"."canon_marked_at" IS NOT NULL)
  )),
	CONSTRAINT "skill_name_not_blank" CHECK (length(trim("skill"."name")) > 0),
	CONSTRAINT "skill_classification_not_blank" CHECK (length(trim("skill"."classification")) > 0),
	CONSTRAINT "skill_tier_positive" CHECK ("skill"."tier" IS NULL OR "skill"."tier" > 0),
	CONSTRAINT "skill_archive_state_valid" CHECK ((
        ("skill"."archived_at" IS NULL AND "skill"."archived_by_user_id" IS NULL AND "skill"."archive_reason" = '')
        OR "skill"."archived_at" IS NOT NULL
      ))
);
--> statement-breakpoint
CREATE TABLE "skill_extension" (
	"id" serial PRIMARY KEY NOT NULL,
	"skill_id" integer NOT NULL,
	"extension_type" text NOT NULL,
	"schema_version" integer NOT NULL,
	"data_json" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "skill_extension_type_not_blank" CHECK (length(trim("skill_extension"."extension_type")) > 0),
	CONSTRAINT "skill_extension_schema_version_positive" CHECK ("skill_extension"."schema_version" > 0),
	CONSTRAINT "skill_extension_data_not_blank" CHECK (length(trim("skill_extension"."data_json")) > 0)
);
--> statement-breakpoint
CREATE TABLE "skill_relationship" (
	"id" serial PRIMARY KEY NOT NULL,
	"skill_id" integer NOT NULL,
	"related_skill_id" integer NOT NULL,
	"relationship_type" text DEFAULT 'parent' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "skill_relationship_type_not_blank" CHECK (length(trim("skill_relationship"."relationship_type")) > 0),
	CONSTRAINT "skill_relationship_not_self" CHECK ("skill_relationship"."skill_id" <> "skill_relationship"."related_skill_id")
);
--> statement-breakpoint
CREATE TABLE "sprite_appearance_pin" (
	"target_id" text NOT NULL,
	"revision" integer NOT NULL,
	"collection_id" text NOT NULL,
	"collection_version" integer NOT NULL,
	"asset_id" text NOT NULL,
	"asset_version" integer NOT NULL,
	"library_asset_id" text,
	"bundled_asset_id" text,
	CONSTRAINT "sprite_appearance_pin_pkey" PRIMARY KEY("target_id","revision","collection_id","collection_version","asset_id","asset_version"),
	CONSTRAINT "sprite_pin_storage_valid" CHECK (num_nonnulls("sprite_appearance_pin"."library_asset_id", "sprite_appearance_pin"."bundled_asset_id") = 1 AND coalesce("sprite_appearance_pin"."library_asset_id", "sprite_appearance_pin"."bundled_asset_id") = "sprite_appearance_pin"."asset_id")
);
--> statement-breakpoint
CREATE TABLE "sprite_appearance_target" (
	"id" text PRIMARY KEY NOT NULL,
	"race_id" integer,
	"character_id" integer,
	"creature_id" integer,
	"item_id" integer,
	"revision" integer NOT NULL,
	CONSTRAINT "sprite_target_race_uq" UNIQUE("race_id"),
	CONSTRAINT "sprite_target_character_uq" UNIQUE("character_id"),
	CONSTRAINT "sprite_target_creature_uq" UNIQUE("creature_id"),
	CONSTRAINT "sprite_target_item_uq" UNIQUE("item_id"),
	CONSTRAINT "sprite_target_valid" CHECK (num_nonnulls("sprite_appearance_target"."race_id", "sprite_appearance_target"."character_id", "sprite_appearance_target"."creature_id", "sprite_appearance_target"."item_id") = 1 AND "sprite_appearance_target"."revision" > 0)
);
--> statement-breakpoint
CREATE TABLE "sprite_appearance_version" (
	"target_id" text NOT NULL,
	"revision" integer NOT NULL,
	"document" jsonb,
	"author_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "sprite_appearance_version_pkey" PRIMARY KEY("target_id","revision"),
	CONSTRAINT "sprite_version_valid" CHECK ("sprite_appearance_version"."revision" > 0 AND ("sprite_appearance_version"."document" IS NULL OR (jsonb_typeof("sprite_appearance_version"."document") = 'object' AND "sprite_appearance_version"."document"->>'version' IS NOT DISTINCT FROM '1' AND octet_length("sprite_appearance_version"."document"::text) <= 65536)))
);
--> statement-breakpoint
CREATE TABLE "sprite_bundled_asset" (
	"asset_id" text NOT NULL,
	"version" integer NOT NULL,
	"collection_id" text NOT NULL,
	"collection_version" integer NOT NULL,
	"sha256" text NOT NULL,
	"bytes" integer NOT NULL,
	CONSTRAINT "sprite_bundled_asset_pkey" PRIMARY KEY("asset_id","version"),
	CONSTRAINT "sprite_bundle_valid" CHECK ("sprite_bundled_asset"."version" > 0 AND "sprite_bundled_asset"."collection_version" > 0 AND "sprite_bundled_asset"."sha256" ~ '^[0-9a-f]{64}$' AND "sprite_bundled_asset"."bytes" BETWEEN 12 AND 8388608)
);
--> statement-breakpoint
CREATE TABLE "cart_item" (
	"user_id" text NOT NULL,
	"product_id" uuid NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cart_item_user_id_product_id_pk" PRIMARY KEY("user_id","product_id")
);
--> statement-breakpoint
CREATE TABLE "entitlement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"product_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"source" text NOT NULL,
	"order_line_id" uuid,
	"parent_id" uuid,
	"granted_by" text,
	"reason" text DEFAULT '' NOT NULL,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	"revoked_reason" text,
	CONSTRAINT "entitlement_source" CHECK (("entitlement"."source" = 'purchase') = ("entitlement"."order_line_id" is not null) and ("entitlement"."source" = 'bundle') = ("entitlement"."parent_id" is not null)),
	CONSTRAINT "entitlement_revocation" CHECK (("entitlement"."revoked_at" is null) = ("entitlement"."revoked_reason" is null))
);
--> statement-breakpoint
CREATE TABLE "ledger_entry" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "ledger_entry_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"seller_id" text NOT NULL,
	"kind" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"currency" text NOT NULL,
	"line_id" uuid,
	"refund_id" uuid,
	"note" text DEFAULT '' NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_line" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"product_id" uuid,
	"version_id" uuid,
	"seller_id" text,
	"title" text NOT NULL,
	"price_cents" integer NOT NULL,
	"discount_cents" integer DEFAULT 0 NOT NULL,
	"total_cents" integer NOT NULL,
	"commission_bps" integer,
	"refunded_cents" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "order_line_total" CHECK ("order_line"."total_cents" = "order_line"."price_cents" - "order_line"."discount_cents" and "order_line"."total_cents" >= 0 and "order_line"."refunded_cents" between 0 and "order_line"."total_cents")
);
--> statement-breakpoint
CREATE TABLE "payment_event" (
	"provider" text NOT NULL,
	"event_id" text NOT NULL,
	"type" text NOT NULL,
	"order_id" uuid,
	"outcome" text NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_event_provider_event_id_pk" PRIMARY KEY("provider","event_id")
);
--> statement-breakpoint
CREATE TABLE "product" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"seller_id" text NOT NULL,
	"official" boolean DEFAULT false NOT NULL,
	"category_id" text NOT NULL,
	"title" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"scene" text DEFAULT 'shop' NOT NULL,
	"cover_file_id" uuid,
	"price_cents" integer,
	"status" text DEFAULT 'draft' NOT NULL,
	"review_note" text DEFAULT '' NOT NULL,
	"live_version_id" uuid,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_slug_unique" UNIQUE("slug"),
	CONSTRAINT "product_slug_valid" CHECK ("product"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length("product"."slug") <= 80),
	CONSTRAINT "product_title_length" CHECK (length(btrim("product"."title")) between 1 and 120),
	CONSTRAINT "product_price" CHECK ("product"."price_cents" is null or "product"."price_cents" >= 0),
	CONSTRAINT "product_status" CHECK ("product"."status" in ('draft','in-review','changes-requested','published','suspended','retired')),
	CONSTRAINT "product_live" CHECK ("product"."status" <> 'published' or ("product"."live_version_id" is not null and "product"."price_cents" is not null))
);
--> statement-breakpoint
CREATE TABLE "product_category" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_file" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"product_id" uuid NOT NULL,
	"name" text NOT NULL,
	"media_type" text NOT NULL,
	"bytes" bigint NOT NULL,
	"sha256" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_file_hash" CHECK ("product_file"."sha256" ~ '^[a-f0-9]{64}$' and "product_file"."bytes" > 0)
);
--> statement-breakpoint
CREATE TABLE "product_version" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"contents" jsonb NOT NULL,
	"listing" jsonb NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"review_note" text DEFAULT '' NOT NULL,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"submitted_at" timestamp with time zone,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_version_contents" CHECK (jsonb_typeof("product_version"."contents") = 'array' and jsonb_array_length("product_version"."contents") <= 50 and ("product_version"."status" in ('draft','returned') or jsonb_array_length("product_version"."contents") >= 1)),
	CONSTRAINT "product_version_status" CHECK ("product_version"."status" in ('draft','in-review','approved','returned'))
);
--> statement-breakpoint
CREATE TABLE "promotion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"code" text,
	"percent" integer NOT NULL,
	"product_id" uuid,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone,
	"maximum_uses" integer,
	"active" boolean DEFAULT true NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "promotion_percent" CHECK ("promotion"."percent" between 1 and 100),
	CONSTRAINT "promotion_dates" CHECK ("promotion"."ends_at" is null or "promotion"."ends_at" > "promotion"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "refund" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"line_id" uuid NOT NULL,
	"amount_cents" integer NOT NULL,
	"status" text DEFAULT 'requested' NOT NULL,
	"requested_by" text NOT NULL,
	"reason" text NOT NULL,
	"decided_by" text,
	"decision_note" text DEFAULT '' NOT NULL,
	"access_removed" boolean,
	"provider_reference" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	CONSTRAINT "refund_provider_reference_unique" UNIQUE("provider_reference"),
	CONSTRAINT "refund_amount" CHECK ("refund"."amount_cents" >= 0),
	CONSTRAINT "refund_status" CHECK ("refund"."status" in ('requested','declined','completed'))
);
--> statement-breakpoint
CREATE TABLE "store_order" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" bigint GENERATED ALWAYS AS IDENTITY (sequence name "store_order_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1001 CACHE 1),
	"user_id" text NOT NULL,
	"request_id" uuid NOT NULL,
	"kind" text DEFAULT 'products' NOT NULL,
	"subscription_request" jsonb,
	"subscription_id" uuid,
	"status" text DEFAULT 'pending' NOT NULL,
	"currency" text NOT NULL,
	"subtotal_cents" integer NOT NULL,
	"discount_cents" integer DEFAULT 0 NOT NULL,
	"total_cents" integer NOT NULL,
	"refunded_cents" integer DEFAULT 0 NOT NULL,
	"promotion_id" uuid,
	"provider" text NOT NULL,
	"provider_reference" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paid_at" timestamp with time zone,
	CONSTRAINT "store_order_number_unique" UNIQUE("number"),
	CONSTRAINT "store_order_total" CHECK ("store_order"."total_cents" = "store_order"."subtotal_cents" - "store_order"."discount_cents" and "store_order"."total_cents" >= 0 and "store_order"."discount_cents" >= 0 and "store_order"."refunded_cents" between 0 and "store_order"."total_cents"),
	CONSTRAINT "store_order_status" CHECK ("store_order"."status" in ('pending','paid','failed','canceled','partially-refunded','refunded'))
);
--> statement-breakpoint
CREATE TABLE "tabletop_closeout_award" (
	"id" serial PRIMARY KEY NOT NULL,
	"decision_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"character_name" text NOT NULL,
	"experience" double precision NOT NULL,
	"fame" double precision NOT NULL,
	"quintessence" double precision NOT NULL,
	CONSTRAINT "closeout_award_amounts_valid" CHECK ("tabletop_closeout_award"."experience" BETWEEN 0 AND 9007199254740991 AND "tabletop_closeout_award"."fame" BETWEEN 0 AND 9007199254740991 AND "tabletop_closeout_award"."quintessence" BETWEEN 0 AND 9007199254740991)
);
--> statement-breakpoint
CREATE TABLE "tabletop_closeout_award_decision" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"scene_id" integer,
	"awarded_by_user_id" text NOT NULL,
	"awarded_by_name" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"awarded_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "closeout_award_decision_campaign_uq" UNIQUE("id","campaign_id"),
	CONSTRAINT "closeout_award_note_valid" CHECK (length("tabletop_closeout_award_decision"."note") <= 2000)
);
--> statement-breakpoint
CREATE TABLE "campaign_session_prepared_shop" (
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"shop_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_prepared_shop_session_id_shop_id_pk" PRIMARY KEY("session_id","shop_id"),
	CONSTRAINT "campaign_session_prepared_shop_hierarchy_uq" UNIQUE("session_id","campaign_id","shop_id"),
	CONSTRAINT "campaign_session_prepared_shop_order_valid" CHECK ("campaign_session_prepared_shop"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_session_prepared_town" (
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"town_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_prepared_town_session_id_town_id_pk" PRIMARY KEY("session_id","town_id"),
	CONSTRAINT "campaign_session_prepared_town_hierarchy_uq" UNIQUE("session_id","campaign_id","town_id"),
	CONSTRAINT "campaign_session_prepared_town_order_valid" CHECK ("campaign_session_prepared_town"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_session_scene_shop" (
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"shop_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"revealed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_scene_shop_scene_id_shop_id_pk" PRIMARY KEY("scene_id","shop_id"),
	CONSTRAINT "campaign_session_scene_shop_order_valid" CHECK ("campaign_session_scene_shop"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_session_scene_town" (
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"town_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"revealed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_scene_town_scene_id_town_id_pk" PRIMARY KEY("scene_id","town_id"),
	CONSTRAINT "campaign_session_scene_town_hierarchy_uq" UNIQUE("scene_id","session_id","campaign_id","town_id"),
	CONSTRAINT "campaign_session_scene_town_order_valid" CHECK ("campaign_session_scene_town"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_session_scene_town_npc" (
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"town_id" integer NOT NULL,
	"npc_character_id" integer NOT NULL,
	"included" boolean DEFAULT true NOT NULL,
	"revealed" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_scene_town_npc_scene_id_town_id_npc_character_id_pk" PRIMARY KEY("scene_id","town_id","npc_character_id"),
	CONSTRAINT "campaign_session_scene_town_npc_order_valid" CHECK ("campaign_session_scene_town_npc"."sort_order" >= 0),
	CONSTRAINT "campaign_session_scene_town_npc_reveal_valid" CHECK ("campaign_session_scene_town_npc"."included" = true OR "campaign_session_scene_town_npc"."revealed" = false)
);
--> statement-breakpoint
CREATE TABLE "campaign_session_scene_town_place" (
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"town_id" integer NOT NULL,
	"place_id" integer NOT NULL,
	"included" boolean DEFAULT true NOT NULL,
	"revealed" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_scene_town_place_scene_id_town_id_place_id_pk" PRIMARY KEY("scene_id","town_id","place_id"),
	CONSTRAINT "campaign_session_scene_town_place_order_valid" CHECK ("campaign_session_scene_town_place"."sort_order" >= 0),
	CONSTRAINT "campaign_session_scene_town_place_reveal_valid" CHECK ("campaign_session_scene_town_place"."included" = true OR "campaign_session_scene_town_place"."revealed" = false)
);
--> statement-breakpoint
CREATE TABLE "campaign_session_scene_town_shop" (
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"town_id" integer NOT NULL,
	"shop_id" integer NOT NULL,
	"included" boolean DEFAULT true NOT NULL,
	"revealed" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_scene_town_shop_scene_id_town_id_shop_id_pk" PRIMARY KEY("scene_id","town_id","shop_id"),
	CONSTRAINT "campaign_session_scene_town_shop_order_valid" CHECK ("campaign_session_scene_town_shop"."sort_order" >= 0),
	CONSTRAINT "campaign_session_scene_town_shop_reveal_valid" CHECK ("campaign_session_scene_town_shop"."included" = true OR "campaign_session_scene_town_shop"."revealed" = false)
);
--> statement-breakpoint
CREATE TABLE "campaign_character_firearm_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"item_instance_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"preparation_id" integer,
	"event_kind" text NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"before_state_json" jsonb,
	"after_state_json" jsonb,
	"metadata_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"actor_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_character_firearm_event_kind_nonblank" CHECK (length(trim("campaign_character_firearm_event"."event_kind")) > 0),
	CONSTRAINT "campaign_character_firearm_event_before_object" CHECK ("campaign_character_firearm_event"."before_state_json" IS NULL OR jsonb_typeof("campaign_character_firearm_event"."before_state_json") = 'object'),
	CONSTRAINT "campaign_character_firearm_event_after_object" CHECK ("campaign_character_firearm_event"."after_state_json" IS NULL OR jsonb_typeof("campaign_character_firearm_event"."after_state_json") = 'object'),
	CONSTRAINT "campaign_character_firearm_event_metadata_object" CHECK (jsonb_typeof("campaign_character_firearm_event"."metadata_json") = 'object')
);
--> statement-breakpoint
CREATE TABLE "campaign_character_firearm_preparation" (
	"id" serial PRIMARY KEY NOT NULL,
	"item_instance_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"weapon_profile_id" integer NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"action_declaration_id" integer,
	"pending_action_id" integer,
	"operation" text NOT NULL,
	"status" text NOT NULL,
	"state_version" integer NOT NULL,
	"target_firing_mode_id" integer,
	"ammunition_item_id" integer,
	"ammunition_profile_id" integer,
	"requested_rounds" integer,
	"rounds_completed" integer DEFAULT 0 NOT NULL,
	"replace_current_load" boolean DEFAULT false NOT NULL,
	"partial_load_disposition" text DEFAULT 'none' NOT NULL,
	"initiative_cost" double precision NOT NULL,
	"timing_source" text NOT NULL,
	"frozen_snapshot_json" jsonb NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"idempotency_key" text NOT NULL,
	"created_by_user_id" text NOT NULL,
	"resolved_by_user_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"resolved_at" timestamp,
	CONSTRAINT "campaign_character_firearm_preparation_hierarchy_uq" UNIQUE("id","item_instance_id","campaign_id","character_id"),
	CONSTRAINT "campaign_character_firearm_preparation_operation_valid" CHECK ("campaign_character_firearm_preparation"."operation" IN ('draw','ready','load','reload','unload','change-mode','cycle','recover-recoil')),
	CONSTRAINT "campaign_character_firearm_preparation_status_valid" CHECK ("campaign_character_firearm_preparation"."status" IN ('pending','interrupted','completed','cancelled','requires-god-ruling','manual-handling')),
	CONSTRAINT "campaign_character_firearm_preparation_state_version_positive" CHECK ("campaign_character_firearm_preparation"."state_version" > 0),
	CONSTRAINT "campaign_character_firearm_preparation_requested_rounds_valid" CHECK ("campaign_character_firearm_preparation"."requested_rounds" IS NULL OR "campaign_character_firearm_preparation"."requested_rounds" > 0),
	CONSTRAINT "campaign_character_firearm_preparation_disposition_valid" CHECK ("campaign_character_firearm_preparation"."partial_load_disposition" IN ('none','retain','discard')),
	CONSTRAINT "campaign_character_firearm_preparation_cost_nonnegative" CHECK ("campaign_character_firearm_preparation"."initiative_cost" >= 0),
	CONSTRAINT "campaign_character_firearm_preparation_timing_source_valid" CHECK ("campaign_character_firearm_preparation"."timing_source" IN ('canonical','god-ruling')),
	CONSTRAINT "campaign_character_firearm_preparation_snapshot_object" CHECK (jsonb_typeof("campaign_character_firearm_preparation"."frozen_snapshot_json") = 'object'),
	CONSTRAINT "campaign_character_firearm_preparation_idempotency_nonblank" CHECK (length(trim("campaign_character_firearm_preparation"."idempotency_key")) > 0),
	CONSTRAINT "campaign_character_firearm_preparation_action_identity_valid" CHECK (("campaign_character_firearm_preparation"."action_declaration_id" IS NULL AND "campaign_character_firearm_preparation"."pending_action_id" IS NULL AND "campaign_character_firearm_preparation"."initiative_cost" = 0) OR ("campaign_character_firearm_preparation"."action_declaration_id" IS NOT NULL AND "campaign_character_firearm_preparation"."pending_action_id" IS NOT NULL AND "campaign_character_firearm_preparation"."initiative_cost" > 0)),
	CONSTRAINT "campaign_character_firearm_preparation_reason_valid" CHECK (("campaign_character_firearm_preparation"."timing_source" <> 'god-ruling' AND "campaign_character_firearm_preparation"."partial_load_disposition" <> 'discard' AND "campaign_character_firearm_preparation"."status" NOT IN ('requires-god-ruling','manual-handling')) OR length(trim("campaign_character_firearm_preparation"."reason")) > 0),
	CONSTRAINT "campaign_character_firearm_preparation_lifecycle_valid" CHECK (("campaign_character_firearm_preparation"."status" IN ('completed','cancelled','manual-handling') AND "campaign_character_firearm_preparation"."resolved_at" IS NOT NULL AND "campaign_character_firearm_preparation"."resolved_by_user_id" IS NOT NULL) OR ("campaign_character_firearm_preparation"."status" IN ('pending','interrupted','requires-god-ruling') AND "campaign_character_firearm_preparation"."resolved_at" IS NULL AND "campaign_character_firearm_preparation"."resolved_by_user_id" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "campaign_character_firearm_state" (
	"item_instance_id" integer PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"weapon_profile_id" integer NOT NULL,
	"selected_firing_mode_id" integer NOT NULL,
	"loaded_ammunition_item_id" integer,
	"loaded_ammunition_profile_id" integer,
	"loaded_ammunition_unit_cost_credits" double precision,
	"loaded_rounds" integer DEFAULT 0 NOT NULL,
	"capacity_rounds" integer,
	"capacity_source" text,
	"readiness_mode" text,
	"readiness_mode_source" text,
	"readied" boolean DEFAULT false NOT NULL,
	"requires_cycling" boolean DEFAULT false NOT NULL,
	"requires_recoil_recovery" boolean DEFAULT false NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"initialization_key" text NOT NULL,
	"initialized_by_user_id" text NOT NULL,
	"updated_by_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_character_firearm_state_runtime_identity_uq" UNIQUE("item_instance_id","campaign_id","character_id","item_id","weapon_profile_id"),
	CONSTRAINT "campaign_character_firearm_state_owner_identity_uq" UNIQUE("item_instance_id","campaign_id","character_id"),
	CONSTRAINT "campaign_character_firearm_state_loaded_nonnegative" CHECK ("campaign_character_firearm_state"."loaded_rounds" >= 0),
	CONSTRAINT "campaign_character_firearm_state_capacity_positive" CHECK ("campaign_character_firearm_state"."capacity_rounds" IS NULL OR "campaign_character_firearm_state"."capacity_rounds" > 0),
	CONSTRAINT "campaign_character_firearm_state_capacity_source_valid" CHECK (("campaign_character_firearm_state"."capacity_rounds" IS NULL AND "campaign_character_firearm_state"."capacity_source" IS NULL) OR ("campaign_character_firearm_state"."capacity_rounds" IS NOT NULL AND "campaign_character_firearm_state"."capacity_source" IN ('canonical','god-ruling'))),
	CONSTRAINT "campaign_character_firearm_state_readiness_mode_valid" CHECK (("campaign_character_firearm_state"."readiness_mode" IS NULL AND "campaign_character_firearm_state"."readiness_mode_source" IS NULL) OR ("campaign_character_firearm_state"."readiness_mode" IN ('draw-is-ready','separate-ready-action') AND "campaign_character_firearm_state"."readiness_mode_source" IN ('canonical','god-ruling'))),
	CONSTRAINT "campaign_character_firearm_state_readied_relationship_valid" CHECK (NOT "campaign_character_firearm_state"."readied" OR "campaign_character_firearm_state"."readiness_mode" IS NOT NULL),
	CONSTRAINT "campaign_character_firearm_state_ammunition_identity_valid" CHECK (("campaign_character_firearm_state"."loaded_rounds" = 0 AND "campaign_character_firearm_state"."loaded_ammunition_item_id" IS NULL AND "campaign_character_firearm_state"."loaded_ammunition_profile_id" IS NULL AND "campaign_character_firearm_state"."loaded_ammunition_unit_cost_credits" IS NULL) OR ("campaign_character_firearm_state"."loaded_rounds" > 0 AND "campaign_character_firearm_state"."loaded_ammunition_item_id" IS NOT NULL AND "campaign_character_firearm_state"."loaded_ammunition_profile_id" IS NOT NULL AND "campaign_character_firearm_state"."loaded_ammunition_unit_cost_credits" >= 0)),
	CONSTRAINT "campaign_character_firearm_state_within_capacity" CHECK ("campaign_character_firearm_state"."capacity_rounds" IS NULL OR "campaign_character_firearm_state"."loaded_rounds" <= "campaign_character_firearm_state"."capacity_rounds"),
	CONSTRAINT "campaign_character_firearm_state_version_positive" CHECK ("campaign_character_firearm_state"."version" > 0),
	CONSTRAINT "campaign_character_firearm_state_initialization_nonblank" CHECK (length(trim("campaign_character_firearm_state"."initialization_key")) > 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_session" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"title" text NOT NULL,
	"sequence_number" integer NOT NULL,
	"status" "campaign_session_status" DEFAULT 'planned' NOT NULL,
	"planned_for" date,
	"god_notes" text DEFAULT '' NOT NULL,
	"started_at" timestamp,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_title_nonblank" CHECK (length(trim("campaign_session"."title")) > 0),
	CONSTRAINT "campaign_session_sequence_positive" CHECK ("campaign_session"."sequence_number" > 0),
	CONSTRAINT "campaign_session_lifecycle_timestamps_valid" CHECK ((
        ("campaign_session"."status" = 'planned' AND "campaign_session"."started_at" IS NULL AND "campaign_session"."completed_at" IS NULL)
        OR ("campaign_session"."status" = 'active' AND "campaign_session"."started_at" IS NOT NULL AND "campaign_session"."completed_at" IS NULL)
        OR ("campaign_session"."status" = 'completed' AND "campaign_session"."started_at" IS NOT NULL AND "campaign_session"."completed_at" IS NOT NULL)
      ))
);
--> statement-breakpoint
CREATE TABLE "campaign_session_called_check_batch" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"scene_id" integer,
	"encounter_id" integer,
	"issued_by_user_id" text NOT NULL,
	"source_kind" "campaign_session_called_check_source_kind" NOT NULL,
	"attribute_key" text,
	"endpoint_skill_id" integer,
	"selected_skill_path_json" jsonb,
	"purpose" text NOT NULL,
	"instructions" text DEFAULT '' NOT NULL,
	"recipient_scope" text NOT NULL,
	"visibility" "campaign_session_roll_visibility" NOT NULL,
	"roll_method" "campaign_session_roll_method" NOT NULL,
	"modifiers_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_called_check_batch_hierarchy_uq" UNIQUE("id","campaign_id","session_id"),
	CONSTRAINT "campaign_session_called_check_batch_hierarchy_valid" CHECK (("campaign_session_called_check_batch"."scene_id" IS NULL AND "campaign_session_called_check_batch"."encounter_id" IS NULL) OR ("campaign_session_called_check_batch"."scene_id" IS NOT NULL)),
	CONSTRAINT "campaign_session_called_check_batch_source_valid" CHECK (("campaign_session_called_check_batch"."source_kind" = 'attribute' AND "campaign_session_called_check_batch"."attribute_key" IN ('STR','DEX','CON','INT','WIS','CHR') AND "campaign_session_called_check_batch"."endpoint_skill_id" IS NULL AND "campaign_session_called_check_batch"."selected_skill_path_json" IS NULL) OR ("campaign_session_called_check_batch"."source_kind" = 'skill' AND "campaign_session_called_check_batch"."attribute_key" IS NULL AND "campaign_session_called_check_batch"."endpoint_skill_id" IS NOT NULL AND jsonb_typeof("campaign_session_called_check_batch"."selected_skill_path_json") = 'array' AND jsonb_array_length("campaign_session_called_check_batch"."selected_skill_path_json") > 0)),
	CONSTRAINT "campaign_session_called_check_batch_scope_valid" CHECK ("campaign_session_called_check_batch"."recipient_scope" IN ('one','selected','all-pcs')),
	CONSTRAINT "campaign_session_called_check_batch_text_valid" CHECK (length(trim("campaign_session_called_check_batch"."purpose")) > 0 AND length("campaign_session_called_check_batch"."purpose") <= 500 AND length("campaign_session_called_check_batch"."instructions") <= 2000 AND length(trim("campaign_session_called_check_batch"."idempotency_key")) > 0 AND length("campaign_session_called_check_batch"."idempotency_key") <= 200),
	CONSTRAINT "campaign_session_called_check_batch_modifiers_valid" CHECK (jsonb_typeof("campaign_session_called_check_batch"."modifiers_json") = 'array')
);
--> statement-breakpoint
CREATE TABLE "campaign_session_called_check_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"request_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"from_status" "campaign_session_called_check_status",
	"to_status" "campaign_session_called_check_status" NOT NULL,
	"event_kind" text NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"metadata_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"actor_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_called_check_event_valid" CHECK (length(trim("campaign_session_called_check_event"."event_kind")) > 0 AND length("campaign_session_called_check_event"."event_kind") <= 100 AND length("campaign_session_called_check_event"."reason") <= 500 AND jsonb_typeof("campaign_session_called_check_event"."metadata_json") = 'object')
);
--> statement-breakpoint
CREATE TABLE "campaign_session_called_check_request" (
	"id" serial PRIMARY KEY NOT NULL,
	"batch_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"scene_id" integer,
	"encounter_id" integer,
	"recipient_character_id" integer NOT NULL,
	"recipient_kind" text NOT NULL,
	"status" "campaign_session_called_check_status" DEFAULT 'pending' NOT NULL,
	"governing_source_json" jsonb,
	"governing_snapshot_json" jsonb,
	"original_target" double precision,
	"modifiers_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"final_target" double precision,
	"resolution_json" jsonb,
	"roll_id" integer,
	"parent_request_id" integer,
	"response_idempotency_key" text,
	"cancellation_reason" text DEFAULT '' NOT NULL,
	"reroll_reason" text DEFAULT '' NOT NULL,
	"ruling_text" text DEFAULT '' NOT NULL,
	"revealed_visibility" "campaign_session_roll_visibility",
	"revealed_by_user_id" text,
	"issued_at" timestamp DEFAULT now() NOT NULL,
	"responded_at" timestamp,
	"resolved_at" timestamp,
	"cancelled_at" timestamp,
	"revealed_at" timestamp,
	CONSTRAINT "campaign_session_called_check_request_hierarchy_uq" UNIQUE("id","campaign_id","session_id"),
	CONSTRAINT "campaign_session_called_check_request_hierarchy_valid" CHECK (("campaign_session_called_check_request"."scene_id" IS NULL AND "campaign_session_called_check_request"."encounter_id" IS NULL) OR ("campaign_session_called_check_request"."scene_id" IS NOT NULL)),
	CONSTRAINT "campaign_session_called_check_request_recipient_valid" CHECK ("campaign_session_called_check_request"."recipient_character_id" > 0 AND "campaign_session_called_check_request"."recipient_kind" IN ('pc','npc')),
	CONSTRAINT "campaign_session_called_check_request_snapshot_valid" CHECK (("campaign_session_called_check_request"."governing_source_json" IS NULL OR jsonb_typeof("campaign_session_called_check_request"."governing_source_json") = 'object') AND ("campaign_session_called_check_request"."governing_snapshot_json" IS NULL OR jsonb_typeof("campaign_session_called_check_request"."governing_snapshot_json") = 'object') AND jsonb_typeof("campaign_session_called_check_request"."modifiers_json") = 'array' AND ("campaign_session_called_check_request"."resolution_json" IS NULL OR jsonb_typeof("campaign_session_called_check_request"."resolution_json") = 'object')),
	CONSTRAINT "campaign_session_called_check_request_reroll_valid" CHECK (("campaign_session_called_check_request"."parent_request_id" IS NULL AND "campaign_session_called_check_request"."reroll_reason" = '') OR ("campaign_session_called_check_request"."parent_request_id" IS NOT NULL AND length(trim("campaign_session_called_check_request"."reroll_reason")) > 0 AND length("campaign_session_called_check_request"."reroll_reason") <= 500)),
	CONSTRAINT "campaign_session_called_check_request_cancellation_valid" CHECK (("campaign_session_called_check_request"."status" = 'cancelled' AND "campaign_session_called_check_request"."cancelled_at" IS NOT NULL AND length(trim("campaign_session_called_check_request"."cancellation_reason")) > 0) OR ("campaign_session_called_check_request"."status" <> 'cancelled' AND "campaign_session_called_check_request"."cancelled_at" IS NULL AND "campaign_session_called_check_request"."cancellation_reason" = '')),
	CONSTRAINT "campaign_session_called_check_request_response_valid" CHECK (("campaign_session_called_check_request"."roll_id" IS NULL AND "campaign_session_called_check_request"."responded_at" IS NULL AND "campaign_session_called_check_request"."resolution_json" IS NULL AND "campaign_session_called_check_request"."response_idempotency_key" IS NULL) OR ("campaign_session_called_check_request"."roll_id" IS NOT NULL AND "campaign_session_called_check_request"."responded_at" IS NOT NULL AND "campaign_session_called_check_request"."resolution_json" IS NOT NULL AND "campaign_session_called_check_request"."response_idempotency_key" IS NOT NULL)),
	CONSTRAINT "campaign_session_called_check_request_resolution_valid" CHECK (("campaign_session_called_check_request"."status" = 'resolved' AND "campaign_session_called_check_request"."resolved_at" IS NOT NULL) OR ("campaign_session_called_check_request"."status" IN ('pending','answered','cancelled') AND "campaign_session_called_check_request"."resolved_at" IS NULL) OR ("campaign_session_called_check_request"."status" IN ('requires-god-ruling','superseded'))),
	CONSTRAINT "campaign_session_called_check_request_reveal_valid" CHECK (("campaign_session_called_check_request"."revealed_at" IS NULL AND "campaign_session_called_check_request"."revealed_by_user_id" IS NULL AND "campaign_session_called_check_request"."revealed_visibility" IS NULL) OR ("campaign_session_called_check_request"."revealed_at" IS NOT NULL AND "campaign_session_called_check_request"."revealed_by_user_id" IS NOT NULL AND "campaign_session_called_check_request"."revealed_visibility" IN ('table','private'))),
	CONSTRAINT "campaign_session_called_check_request_text_valid" CHECK (length("campaign_session_called_check_request"."cancellation_reason") <= 500 AND length("campaign_session_called_check_request"."ruling_text") <= 2000 AND ("campaign_session_called_check_request"."response_idempotency_key" IS NULL OR (length(trim("campaign_session_called_check_request"."response_idempotency_key")) > 0 AND length("campaign_session_called_check_request"."response_idempotency_key") <= 200)))
);
--> statement-breakpoint
CREATE TABLE "campaign_session_effect_duration_binding" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"encounter_id" integer,
	"character_id" integer NOT NULL,
	"condition_id" integer,
	"modifier_id" integer,
	"duration_kind" text NOT NULL,
	"remaining_value" integer,
	"status" "campaign_session_effect_duration_binding_status" DEFAULT 'active' NOT NULL,
	"closed_at" timestamp,
	"close_reason" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_effect_duration_binding_effect_identity_valid" CHECK (num_nonnulls("campaign_session_effect_duration_binding"."condition_id", "campaign_session_effect_duration_binding"."modifier_id") = 1),
	CONSTRAINT "campaign_session_effect_duration_binding_kind_valid" CHECK ("campaign_session_effect_duration_binding"."duration_kind" IN ('combat-steps','combat-rounds','scene')),
	CONSTRAINT "campaign_session_effect_duration_binding_context_valid" CHECK ((
        "campaign_session_effect_duration_binding"."duration_kind" IN ('combat-steps','combat-rounds')
        AND "campaign_session_effect_duration_binding"."encounter_id" IS NOT NULL
        AND "campaign_session_effect_duration_binding"."remaining_value" IS NOT NULL
        AND "campaign_session_effect_duration_binding"."remaining_value" >= 0
      ) OR (
        "campaign_session_effect_duration_binding"."duration_kind" = 'scene'
        AND "campaign_session_effect_duration_binding"."encounter_id" IS NULL
        AND "campaign_session_effect_duration_binding"."remaining_value" IS NULL
      )),
	CONSTRAINT "campaign_session_effect_duration_binding_lifecycle_valid" CHECK ((
        "campaign_session_effect_duration_binding"."status" = 'active'
        AND "campaign_session_effect_duration_binding"."closed_at" IS NULL
        AND "campaign_session_effect_duration_binding"."close_reason" = ''
        AND ("campaign_session_effect_duration_binding"."remaining_value" IS NULL OR "campaign_session_effect_duration_binding"."remaining_value" > 0)
      ) OR (
        "campaign_session_effect_duration_binding"."status" <> 'active'
        AND "campaign_session_effect_duration_binding"."closed_at" IS NOT NULL
        AND length(trim("campaign_session_effect_duration_binding"."close_reason")) > 0
      ))
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter" (
	"id" serial PRIMARY KEY NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"sequence_number" integer NOT NULL,
	"title" text NOT NULL,
	"status" "campaign_session_encounter_status" DEFAULT 'planned' NOT NULL,
	"encounter_type" "campaign_session_encounter_type" DEFAULT 'other' NOT NULL,
	"frozen_at" timestamp,
	"freeze_revision" integer DEFAULT 0 NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"god_notes" text DEFAULT '' NOT NULL,
	"started_at" timestamp,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_encounter_title_nonblank" CHECK (length(trim("campaign_session_encounter"."title")) > 0),
	CONSTRAINT "campaign_session_encounter_sequence_positive" CHECK ("campaign_session_encounter"."sequence_number" > 0),
	CONSTRAINT "campaign_session_encounter_freeze_revision_valid" CHECK ("campaign_session_encounter"."freeze_revision" >= 0),
	CONSTRAINT "campaign_session_encounter_lifecycle_timestamps_valid" CHECK ((
        ("campaign_session_encounter"."status" = 'planned' AND "campaign_session_encounter"."started_at" IS NULL AND "campaign_session_encounter"."completed_at" IS NULL)
        OR ("campaign_session_encounter"."status" = 'active' AND "campaign_session_encounter"."started_at" IS NOT NULL AND "campaign_session_encounter"."completed_at" IS NULL)
        OR ("campaign_session_encounter"."status" = 'completed' AND "campaign_session_encounter"."started_at" IS NOT NULL AND "campaign_session_encounter"."completed_at" IS NOT NULL)
      ))
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_action_declaration" (
	"id" serial PRIMARY KEY NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"actor_character_id" integer NOT NULL,
	"pending_action_id" integer,
	"checkpoint_id" integer,
	"supersedes_declaration_id" integer,
	"status" "campaign_session_encounter_action_declaration_status" DEFAULT 'draft' NOT NULL,
	"version_number" integer DEFAULT 1 NOT NULL,
	"draft_json" jsonb NOT NULL,
	"locked_snapshot_json" jsonb,
	"ruling_reason" text DEFAULT '' NOT NULL,
	"ruling_notes" text DEFAULT '' NOT NULL,
	"defense_resolution_json" jsonb,
	"defense_resolved_by_user_id" text,
	"defense_resolved_at" timestamp,
	"created_by_user_id" text NOT NULL,
	"locked_by_user_id" text,
	"committed_by_user_id" text,
	"ended_by_user_id" text,
	"locked_at" timestamp,
	"committed_at" timestamp,
	"ended_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_encounter_action_declaration_hierarchy_uq" UNIQUE("id","encounter_id","scene_id","session_id","campaign_id"),
	CONSTRAINT "campaign_session_encounter_action_declaration_pending_hierarchy_uq" UNIQUE("id","pending_action_id","encounter_id","scene_id","session_id","campaign_id"),
	CONSTRAINT "campaign_session_encounter_action_declaration_version_positive" CHECK ("campaign_session_encounter_action_declaration"."version_number" > 0),
	CONSTRAINT "campaign_session_encounter_action_declaration_draft_object" CHECK (jsonb_typeof("campaign_session_encounter_action_declaration"."draft_json") = 'object'),
	CONSTRAINT "campaign_session_encounter_action_declaration_snapshot_object" CHECK ("campaign_session_encounter_action_declaration"."locked_snapshot_json" IS NULL OR jsonb_typeof("campaign_session_encounter_action_declaration"."locked_snapshot_json") = 'object'),
	CONSTRAINT "campaign_session_encounter_action_declaration_defense_json_object" CHECK ("campaign_session_encounter_action_declaration"."defense_resolution_json" IS NULL OR jsonb_typeof("campaign_session_encounter_action_declaration"."defense_resolution_json") = 'object'),
	CONSTRAINT "campaign_session_encounter_action_declaration_defense_state_valid" CHECK (("campaign_session_encounter_action_declaration"."defense_resolution_json" IS NULL AND "campaign_session_encounter_action_declaration"."defense_resolved_by_user_id" IS NULL AND "campaign_session_encounter_action_declaration"."defense_resolved_at" IS NULL) OR ("campaign_session_encounter_action_declaration"."defense_resolution_json" IS NOT NULL AND "campaign_session_encounter_action_declaration"."defense_resolved_by_user_id" IS NOT NULL AND "campaign_session_encounter_action_declaration"."defense_resolved_at" IS NOT NULL)),
	CONSTRAINT "campaign_session_encounter_action_declaration_lifecycle_valid" CHECK ((
        "campaign_session_encounter_action_declaration"."status" = 'draft'
        AND "campaign_session_encounter_action_declaration"."pending_action_id" IS NULL
        AND "campaign_session_encounter_action_declaration"."locked_snapshot_json" IS NULL
        AND "campaign_session_encounter_action_declaration"."locked_at" IS NULL
        AND "campaign_session_encounter_action_declaration"."locked_by_user_id" IS NULL
        AND "campaign_session_encounter_action_declaration"."committed_at" IS NULL
        AND "campaign_session_encounter_action_declaration"."committed_by_user_id" IS NULL
      ) OR (
        "campaign_session_encounter_action_declaration"."status" = 'locked'
        AND "campaign_session_encounter_action_declaration"."pending_action_id" IS NULL
        AND "campaign_session_encounter_action_declaration"."locked_snapshot_json" IS NOT NULL
        AND "campaign_session_encounter_action_declaration"."locked_at" IS NOT NULL
        AND "campaign_session_encounter_action_declaration"."locked_by_user_id" IS NOT NULL
        AND "campaign_session_encounter_action_declaration"."committed_at" IS NULL
        AND "campaign_session_encounter_action_declaration"."committed_by_user_id" IS NULL
      ) OR (
        "campaign_session_encounter_action_declaration"."status" IN ('committed','rolling-ready','rolling','awaiting-god-ruling','resolved','interrupted','abandoned')
        AND "campaign_session_encounter_action_declaration"."pending_action_id" IS NOT NULL
        AND "campaign_session_encounter_action_declaration"."locked_snapshot_json" IS NOT NULL
        AND "campaign_session_encounter_action_declaration"."locked_at" IS NOT NULL
        AND "campaign_session_encounter_action_declaration"."locked_by_user_id" IS NOT NULL
        AND "campaign_session_encounter_action_declaration"."committed_at" IS NOT NULL
        AND "campaign_session_encounter_action_declaration"."committed_by_user_id" IS NOT NULL
      ) OR (
        "campaign_session_encounter_action_declaration"."status" = 'cancelled'
        AND (
          (
            "campaign_session_encounter_action_declaration"."pending_action_id" IS NULL
            AND "campaign_session_encounter_action_declaration"."locked_snapshot_json" IS NULL
            AND "campaign_session_encounter_action_declaration"."locked_at" IS NULL
            AND "campaign_session_encounter_action_declaration"."locked_by_user_id" IS NULL
            AND "campaign_session_encounter_action_declaration"."committed_at" IS NULL
            AND "campaign_session_encounter_action_declaration"."committed_by_user_id" IS NULL
          ) OR (
            "campaign_session_encounter_action_declaration"."pending_action_id" IS NULL
            AND "campaign_session_encounter_action_declaration"."locked_snapshot_json" IS NOT NULL
            AND "campaign_session_encounter_action_declaration"."locked_at" IS NOT NULL
            AND "campaign_session_encounter_action_declaration"."locked_by_user_id" IS NOT NULL
            AND "campaign_session_encounter_action_declaration"."committed_at" IS NULL
            AND "campaign_session_encounter_action_declaration"."committed_by_user_id" IS NULL
          ) OR (
            "campaign_session_encounter_action_declaration"."pending_action_id" IS NOT NULL
            AND "campaign_session_encounter_action_declaration"."locked_snapshot_json" IS NOT NULL
            AND "campaign_session_encounter_action_declaration"."locked_at" IS NOT NULL
            AND "campaign_session_encounter_action_declaration"."locked_by_user_id" IS NOT NULL
            AND "campaign_session_encounter_action_declaration"."committed_at" IS NOT NULL
            AND "campaign_session_encounter_action_declaration"."committed_by_user_id" IS NOT NULL
          )
        )
      )),
	CONSTRAINT "campaign_session_encounter_action_declaration_end_valid" CHECK ((
        "campaign_session_encounter_action_declaration"."status" IN ('resolved','cancelled','abandoned')
        AND "campaign_session_encounter_action_declaration"."ended_at" IS NOT NULL
        AND "campaign_session_encounter_action_declaration"."ended_by_user_id" IS NOT NULL
      ) OR (
        "campaign_session_encounter_action_declaration"."status" NOT IN ('resolved','cancelled','abandoned')
        AND "campaign_session_encounter_action_declaration"."ended_at" IS NULL
        AND "campaign_session_encounter_action_declaration"."ended_by_user_id" IS NULL
      ))
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_action_declaration_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"declaration_id" integer NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"from_status" "campaign_session_encounter_action_declaration_status",
	"to_status" "campaign_session_encounter_action_declaration_status" NOT NULL,
	"event_kind" text NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"actor_user_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_encounter_action_declaration_event_kind_nonblank" CHECK (length(trim("campaign_session_encounter_action_declaration_event"."event_kind")) > 0),
	CONSTRAINT "campaign_session_encounter_action_declaration_event_metadata_object" CHECK (jsonb_typeof("campaign_session_encounter_action_declaration_event"."metadata") = 'object')
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_declaration_checkpoint" (
	"id" serial PRIMARY KEY NOT NULL,
	"encounter_id" integer NOT NULL,
	"round_number" integer NOT NULL,
	"timeline_initiative" double precision NOT NULL,
	"participant_ids_json" jsonb NOT NULL,
	"choices_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"before_state_json" jsonb NOT NULL,
	"revealed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "encounter_checkpoint_identity_uq" UNIQUE("id","encounter_id"),
	CONSTRAINT "encounter_checkpoint_round_positive" CHECK ("campaign_session_encounter_declaration_checkpoint"."round_number" > 0),
	CONSTRAINT "encounter_checkpoint_members_array" CHECK (jsonb_typeof("campaign_session_encounter_declaration_checkpoint"."participant_ids_json") = 'array' AND jsonb_array_length("campaign_session_encounter_declaration_checkpoint"."participant_ids_json") > 0),
	CONSTRAINT "encounter_checkpoint_choices_array" CHECK (jsonb_typeof("campaign_session_encounter_declaration_checkpoint"."choices_json") = 'array'),
	CONSTRAINT "encounter_checkpoint_before_object" CHECK (jsonb_typeof("campaign_session_encounter_declaration_checkpoint"."before_state_json") = 'object')
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_effect" (
	"id" serial PRIMARY KEY NOT NULL,
	"plan_id" integer NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"target_participant_id" integer NOT NULL,
	"effect_key" text NOT NULL,
	"effect_type" text NOT NULL,
	"source_kind" "campaign_session_encounter_action_source_kind" NOT NULL,
	"source_identity" text NOT NULL,
	"authored_value_json" jsonb NOT NULL,
	"calculated_value_json" jsonb,
	"final_value_json" jsonb,
	"unit" text DEFAULT '' NOT NULL,
	"resource" text DEFAULT '' NOT NULL,
	"application_supported" boolean DEFAULT false NOT NULL,
	"god_review_required" boolean DEFAULT false NOT NULL,
	"status" "campaign_session_encounter_effect_status" NOT NULL,
	"amendment_reason" text DEFAULT '' NOT NULL,
	"amended_by_user_id" text,
	"applied_result_json" jsonb,
	"applied_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_encounter_effect_key_nonblank" CHECK (length(trim("campaign_session_encounter_effect"."effect_key")) > 0),
	CONSTRAINT "campaign_session_encounter_effect_type_nonblank" CHECK (length(trim("campaign_session_encounter_effect"."effect_type")) > 0),
	CONSTRAINT "campaign_session_encounter_effect_source_nonblank" CHECK (length(trim("campaign_session_encounter_effect"."source_identity")) > 0),
	CONSTRAINT "campaign_session_encounter_effect_amendment_valid" CHECK ("campaign_session_encounter_effect"."amended_by_user_id" IS NULL OR length(trim("campaign_session_encounter_effect"."amendment_reason")) > 0),
	CONSTRAINT "campaign_session_encounter_effect_application_valid" CHECK (("campaign_session_encounter_effect"."applied_at" IS NULL AND "campaign_session_encounter_effect"."applied_result_json" IS NULL) OR ("campaign_session_encounter_effect"."applied_at" IS NOT NULL AND "campaign_session_encounter_effect"."applied_result_json" IS NOT NULL AND "campaign_session_encounter_effect"."status" IN ('applied','manual-resolved')))
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_effect_plan" (
	"id" serial PRIMARY KEY NOT NULL,
	"declaration_id" integer NOT NULL,
	"pending_action_id" integer NOT NULL,
	"firearm_portion" integer DEFAULT 0 NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"actor_participant_id" integer NOT NULL,
	"source_kind" "campaign_session_encounter_action_source_kind" NOT NULL,
	"source_identity" text NOT NULL,
	"source_id" text,
	"source_instance_id" integer,
	"status" "campaign_session_encounter_effect_plan_status" NOT NULL,
	"target_snapshot_json" jsonb NOT NULL,
	"source_snapshot_json" jsonb NOT NULL,
	"governing_roll_snapshot_json" jsonb,
	"defense_resolution_json" jsonb,
	"initiative_commitment_json" jsonb NOT NULL,
	"resource_costs_json" jsonb NOT NULL,
	"source_divergence_json" jsonb,
	"explanation" text DEFAULT '' NOT NULL,
	"created_by_user_id" text NOT NULL,
	"reviewed_by_user_id" text,
	"applied_by_user_id" text,
	"reviewed_at" timestamp,
	"applied_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_encounter_effect_plan_hierarchy_uq" UNIQUE("id","encounter_id","scene_id","session_id","campaign_id"),
	CONSTRAINT "campaign_session_encounter_effect_plan_portion_valid" CHECK ("campaign_session_encounter_effect_plan"."firearm_portion" >= 0),
	CONSTRAINT "campaign_session_encounter_effect_plan_source_identity_nonblank" CHECK (length(trim("campaign_session_encounter_effect_plan"."source_identity")) > 0),
	CONSTRAINT "campaign_session_encounter_effect_plan_targets_array" CHECK (jsonb_typeof("campaign_session_encounter_effect_plan"."target_snapshot_json") = 'array'),
	CONSTRAINT "campaign_session_encounter_effect_plan_source_object" CHECK (jsonb_typeof("campaign_session_encounter_effect_plan"."source_snapshot_json") = 'object'),
	CONSTRAINT "campaign_session_encounter_effect_plan_roll_object" CHECK ("campaign_session_encounter_effect_plan"."governing_roll_snapshot_json" IS NULL OR jsonb_typeof("campaign_session_encounter_effect_plan"."governing_roll_snapshot_json") = 'object'),
	CONSTRAINT "campaign_session_encounter_effect_plan_defense_object" CHECK ("campaign_session_encounter_effect_plan"."defense_resolution_json" IS NULL OR jsonb_typeof("campaign_session_encounter_effect_plan"."defense_resolution_json") = 'object'),
	CONSTRAINT "campaign_session_encounter_effect_plan_initiative_object" CHECK (jsonb_typeof("campaign_session_encounter_effect_plan"."initiative_commitment_json") = 'object'),
	CONSTRAINT "campaign_session_encounter_effect_plan_costs_array" CHECK (jsonb_typeof("campaign_session_encounter_effect_plan"."resource_costs_json") = 'array'),
	CONSTRAINT "campaign_session_encounter_effect_plan_divergence_object" CHECK ("campaign_session_encounter_effect_plan"."source_divergence_json" IS NULL OR jsonb_typeof("campaign_session_encounter_effect_plan"."source_divergence_json") = 'object'),
	CONSTRAINT "campaign_session_encounter_effect_plan_review_state_valid" CHECK (("campaign_session_encounter_effect_plan"."reviewed_at" IS NULL AND "campaign_session_encounter_effect_plan"."reviewed_by_user_id" IS NULL) OR ("campaign_session_encounter_effect_plan"."reviewed_at" IS NOT NULL AND "campaign_session_encounter_effect_plan"."reviewed_by_user_id" IS NOT NULL)),
	CONSTRAINT "campaign_session_encounter_effect_plan_application_state_valid" CHECK (("campaign_session_encounter_effect_plan"."applied_at" IS NULL AND "campaign_session_encounter_effect_plan"."applied_by_user_id" IS NULL) OR ("campaign_session_encounter_effect_plan"."applied_at" IS NOT NULL AND "campaign_session_encounter_effect_plan"."applied_by_user_id" IS NOT NULL AND "campaign_session_encounter_effect_plan"."status" IN ('applied','partially-applied')))
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_effect_plan_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"plan_id" integer NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"from_status" "campaign_session_encounter_effect_plan_status",
	"to_status" "campaign_session_encounter_effect_plan_status" NOT NULL,
	"event_kind" text NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"actor_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_encounter_effect_plan_event_kind_nonblank" CHECK (length(trim("campaign_session_encounter_effect_plan_event"."event_kind")) > 0),
	CONSTRAINT "campaign_session_encounter_effect_plan_event_metadata_object" CHECK (jsonb_typeof("campaign_session_encounter_effect_plan_event"."metadata") = 'object')
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_firearm_attack" (
	"id" serial PRIMARY KEY NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"actor_participant_id" integer NOT NULL,
	"target_participant_id" integer NOT NULL,
	"item_instance_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"weapon_profile_id" integer NOT NULL,
	"firing_mode_id" integer NOT NULL,
	"ammunition_item_id" integer NOT NULL,
	"ammunition_profile_id" integer NOT NULL,
	"aim_declaration_id" integer,
	"aim_pending_action_id" integer,
	"trigger_declaration_id" integer NOT NULL,
	"trigger_pending_action_id" integer,
	"attack_roll_id" integer,
	"effect_plan_id" integer,
	"status" text NOT NULL,
	"state_version_before" integer NOT NULL,
	"aim_initiative" integer DEFAULT 0 NOT NULL,
	"called_shot_declared" boolean DEFAULT false NOT NULL,
	"called_shot_objective" text DEFAULT '' NOT NULL,
	"called_shot_location_number" integer,
	"called_shot_penalty" double precision,
	"called_shot_reason" text DEFAULT '' NOT NULL,
	"firing_duration_initiative" integer DEFAULT 1 NOT NULL,
	"rounds_per_cadence" integer NOT NULL,
	"rounds_declared" integer NOT NULL,
	"rounds_consumed" integer DEFAULT 0 NOT NULL,
	"firing_portions_resolved" integer DEFAULT 0 NOT NULL,
	"rounds_loaded_before" integer NOT NULL,
	"rounds_loaded_after" integer,
	"final_target" double precision NOT NULL,
	"frozen_snapshot_json" jsonb NOT NULL,
	"governing_snapshot_json" jsonb NOT NULL,
	"attack_roll_snapshot_json" jsonb,
	"defense_resolution_json" jsonb,
	"bullet_allocation_json" jsonb,
	"damage_resolution_json" jsonb,
	"post_shot_state_json" jsonb,
	"ruling_reasons_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"idempotency_key" text NOT NULL,
	"created_by_user_id" text NOT NULL,
	"fired_by_user_id" text,
	"cancelled_by_user_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"fired_at" timestamp,
	"cancelled_at" timestamp,
	CONSTRAINT "campaign_session_encounter_firearm_attack_hierarchy_uq" UNIQUE("id","encounter_id","scene_id","session_id","campaign_id"),
	CONSTRAINT "campaign_session_encounter_firearm_attack_status_valid" CHECK ("campaign_session_encounter_firearm_attack"."status" IN ('aiming','trigger-ready','committed','fired-awaiting-timing','consequence-planned','requires-god-ruling','cancelled')),
	CONSTRAINT "campaign_session_encounter_firearm_attack_identity_distinct" CHECK ("campaign_session_encounter_firearm_attack"."actor_participant_id" > 0 AND "campaign_session_encounter_firearm_attack"."target_participant_id" <> "campaign_session_encounter_firearm_attack"."actor_participant_id"),
	CONSTRAINT "campaign_session_encounter_firearm_attack_state_version_positive" CHECK ("campaign_session_encounter_firearm_attack"."state_version_before" > 0),
	CONSTRAINT "campaign_session_encounter_firearm_attack_aim_nonnegative" CHECK ("campaign_session_encounter_firearm_attack"."aim_initiative" >= 0),
	CONSTRAINT "campaign_session_encounter_firearm_attack_called_shot_valid" CHECK ((NOT "campaign_session_encounter_firearm_attack"."called_shot_declared" AND "campaign_session_encounter_firearm_attack"."called_shot_objective" = '' AND "campaign_session_encounter_firearm_attack"."called_shot_location_number" IS NULL AND "campaign_session_encounter_firearm_attack"."called_shot_penalty" IS NULL AND "campaign_session_encounter_firearm_attack"."called_shot_reason" = '') OR ("campaign_session_encounter_firearm_attack"."called_shot_declared" AND length(trim("campaign_session_encounter_firearm_attack"."called_shot_objective")) > 0 AND "campaign_session_encounter_firearm_attack"."called_shot_penalty" >= 0 AND length(trim("campaign_session_encounter_firearm_attack"."called_shot_reason")) > 0)),
	CONSTRAINT "campaign_session_encounter_firearm_attack_rounds_positive" CHECK ("campaign_session_encounter_firearm_attack"."firing_duration_initiative" > 0 AND "campaign_session_encounter_firearm_attack"."rounds_per_cadence" > 0 AND "campaign_session_encounter_firearm_attack"."rounds_declared" > 0),
	CONSTRAINT "campaign_session_encounter_firearm_attack_consumption_valid" CHECK ("campaign_session_encounter_firearm_attack"."rounds_consumed" >= 0 AND "campaign_session_encounter_firearm_attack"."rounds_consumed" <= "campaign_session_encounter_firearm_attack"."rounds_declared" AND "campaign_session_encounter_firearm_attack"."rounds_loaded_before" >= "campaign_session_encounter_firearm_attack"."rounds_declared" AND ("campaign_session_encounter_firearm_attack"."rounds_loaded_after" IS NULL OR "campaign_session_encounter_firearm_attack"."rounds_loaded_after" >= 0)),
	CONSTRAINT "campaign_session_encounter_firearm_attack_aim_identity_valid" CHECK (("campaign_session_encounter_firearm_attack"."aim_initiative" = 0 AND "campaign_session_encounter_firearm_attack"."aim_declaration_id" IS NULL AND "campaign_session_encounter_firearm_attack"."aim_pending_action_id" IS NULL) OR ("campaign_session_encounter_firearm_attack"."aim_initiative" > 0 AND "campaign_session_encounter_firearm_attack"."aim_declaration_id" IS NOT NULL AND "campaign_session_encounter_firearm_attack"."aim_pending_action_id" IS NOT NULL)),
	CONSTRAINT "campaign_session_encounter_firearm_attack_trigger_identity_valid" CHECK (("campaign_session_encounter_firearm_attack"."trigger_pending_action_id" IS NULL AND "campaign_session_encounter_firearm_attack"."status" IN ('aiming','trigger-ready','cancelled')) OR ("campaign_session_encounter_firearm_attack"."trigger_pending_action_id" IS NOT NULL AND "campaign_session_encounter_firearm_attack"."status" NOT IN ('aiming','trigger-ready'))),
	CONSTRAINT "campaign_session_encounter_firearm_attack_fire_state_valid" CHECK (("campaign_session_encounter_firearm_attack"."fired_at" IS NULL AND "campaign_session_encounter_firearm_attack"."fired_by_user_id" IS NULL AND "campaign_session_encounter_firearm_attack"."attack_roll_id" IS NULL AND "campaign_session_encounter_firearm_attack"."rounds_consumed" = 0 AND "campaign_session_encounter_firearm_attack"."rounds_loaded_after" IS NULL) OR ("campaign_session_encounter_firearm_attack"."fired_at" IS NOT NULL AND "campaign_session_encounter_firearm_attack"."fired_by_user_id" IS NOT NULL AND "campaign_session_encounter_firearm_attack"."attack_roll_id" IS NOT NULL AND "campaign_session_encounter_firearm_attack"."rounds_consumed" > 0 AND "campaign_session_encounter_firearm_attack"."rounds_consumed" <= "campaign_session_encounter_firearm_attack"."rounds_declared" AND "campaign_session_encounter_firearm_attack"."rounds_loaded_after" = "campaign_session_encounter_firearm_attack"."rounds_loaded_before" - "campaign_session_encounter_firearm_attack"."rounds_consumed")),
	CONSTRAINT "campaign_session_encounter_firearm_attack_portions_valid" CHECK ("campaign_session_encounter_firearm_attack"."firing_portions_resolved" >= 0 AND "campaign_session_encounter_firearm_attack"."firing_portions_resolved" <= "campaign_session_encounter_firearm_attack"."firing_duration_initiative"),
	CONSTRAINT "campaign_session_encounter_firearm_attack_cancel_state_valid" CHECK (("campaign_session_encounter_firearm_attack"."status" = 'cancelled' AND "campaign_session_encounter_firearm_attack"."cancelled_at" IS NOT NULL AND "campaign_session_encounter_firearm_attack"."cancelled_by_user_id" IS NOT NULL) OR ("campaign_session_encounter_firearm_attack"."status" <> 'cancelled' AND "campaign_session_encounter_firearm_attack"."cancelled_at" IS NULL AND "campaign_session_encounter_firearm_attack"."cancelled_by_user_id" IS NULL)),
	CONSTRAINT "campaign_session_encounter_firearm_attack_snapshot_objects" CHECK (jsonb_typeof("campaign_session_encounter_firearm_attack"."frozen_snapshot_json") = 'object' AND jsonb_typeof("campaign_session_encounter_firearm_attack"."governing_snapshot_json") = 'object' AND ("campaign_session_encounter_firearm_attack"."attack_roll_snapshot_json" IS NULL OR jsonb_typeof("campaign_session_encounter_firearm_attack"."attack_roll_snapshot_json") = 'object') AND ("campaign_session_encounter_firearm_attack"."defense_resolution_json" IS NULL OR jsonb_typeof("campaign_session_encounter_firearm_attack"."defense_resolution_json") = 'object') AND ("campaign_session_encounter_firearm_attack"."bullet_allocation_json" IS NULL OR jsonb_typeof("campaign_session_encounter_firearm_attack"."bullet_allocation_json") = 'object') AND ("campaign_session_encounter_firearm_attack"."damage_resolution_json" IS NULL OR jsonb_typeof("campaign_session_encounter_firearm_attack"."damage_resolution_json") = 'object') AND ("campaign_session_encounter_firearm_attack"."post_shot_state_json" IS NULL OR jsonb_typeof("campaign_session_encounter_firearm_attack"."post_shot_state_json") = 'object') AND jsonb_typeof("campaign_session_encounter_firearm_attack"."ruling_reasons_json") = 'array'),
	CONSTRAINT "campaign_session_encounter_firearm_attack_idempotency_nonblank" CHECK (length(trim("campaign_session_encounter_firearm_attack"."idempotency_key")) > 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_firearm_attack_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"attack_id" integer NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"from_status" text,
	"to_status" text NOT NULL,
	"event_kind" text NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"metadata_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"actor_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_encounter_firearm_attack_event_status_valid" CHECK (("campaign_session_encounter_firearm_attack_event"."from_status" IS NULL OR "campaign_session_encounter_firearm_attack_event"."from_status" IN ('aiming','trigger-ready','committed','fired-awaiting-timing','consequence-planned','requires-god-ruling','cancelled')) AND "campaign_session_encounter_firearm_attack_event"."to_status" IN ('aiming','trigger-ready','committed','fired-awaiting-timing','consequence-planned','requires-god-ruling','cancelled')),
	CONSTRAINT "campaign_session_encounter_firearm_attack_event_kind_nonblank" CHECK (length(trim("campaign_session_encounter_firearm_attack_event"."event_kind")) > 0),
	CONSTRAINT "campaign_session_encounter_firearm_attack_event_metadata_object" CHECK (jsonb_typeof("campaign_session_encounter_firearm_attack_event"."metadata_json") = 'object')
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_firearm_bullet" (
	"id" serial PRIMARY KEY NOT NULL,
	"attack_id" integer NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"bullet_index" integer NOT NULL,
	"status" text NOT NULL,
	"cancelled_by_reaction_id" integer,
	"hit_location_number" integer,
	"hit_location_name" text DEFAULT '' NOT NULL,
	"hp_pool_key" text DEFAULT '' NOT NULL,
	"authored_damage" double precision,
	"dex_damage_modifier" double precision DEFAULT 0 NOT NULL,
	"additional_success_damage" integer DEFAULT 0 NOT NULL,
	"gross_damage" double precision,
	"armor" double precision,
	"soak" double precision,
	"proposed_net_damage" double precision,
	"armor_snapshot_json" jsonb NOT NULL,
	"ruling_reasons_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_encounter_firearm_bullet_index_positive" CHECK ("campaign_session_encounter_firearm_bullet"."bullet_index" > 0),
	CONSTRAINT "campaign_session_encounter_firearm_bullet_status_valid" CHECK ("campaign_session_encounter_firearm_bullet"."status" IN ('cancelled-by-defense','surviving','requires-god-ruling')),
	CONSTRAINT "campaign_session_encounter_firearm_bullet_damage_nonnegative" CHECK (("campaign_session_encounter_firearm_bullet"."authored_damage" IS NULL OR "campaign_session_encounter_firearm_bullet"."authored_damage" >= 0) AND "campaign_session_encounter_firearm_bullet"."additional_success_damage" >= 0 AND ("campaign_session_encounter_firearm_bullet"."gross_damage" IS NULL OR "campaign_session_encounter_firearm_bullet"."gross_damage" >= 0) AND ("campaign_session_encounter_firearm_bullet"."armor" IS NULL OR "campaign_session_encounter_firearm_bullet"."armor" >= 0) AND ("campaign_session_encounter_firearm_bullet"."soak" IS NULL OR "campaign_session_encounter_firearm_bullet"."soak" >= 0) AND ("campaign_session_encounter_firearm_bullet"."proposed_net_damage" IS NULL OR "campaign_session_encounter_firearm_bullet"."proposed_net_damage" >= 0)),
	CONSTRAINT "campaign_session_encounter_firearm_bullet_snapshot_valid" CHECK (jsonb_typeof("campaign_session_encounter_firearm_bullet"."armor_snapshot_json") = 'object' AND jsonb_typeof("campaign_session_encounter_firearm_bullet"."ruling_reasons_json") = 'array')
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_initiative" (
	"encounter_id" integer PRIMARY KEY NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"status" "campaign_session_encounter_initiative_status" DEFAULT 'active' NOT NULL,
	"round_number" integer DEFAULT 1 NOT NULL,
	"step_number" integer DEFAULT 1 NOT NULL,
	"timeline_initiative" double precision NOT NULL,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"closed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_encounter_initiative_round_positive" CHECK ("campaign_session_encounter_initiative"."round_number" > 0),
	CONSTRAINT "campaign_session_encounter_initiative_step_positive" CHECK ("campaign_session_encounter_initiative"."step_number" > 0),
	CONSTRAINT "campaign_session_encounter_initiative_timeline_nonnegative" CHECK ("campaign_session_encounter_initiative"."timeline_initiative" >= 0),
	CONSTRAINT "campaign_session_encounter_initiative_lifecycle_valid" CHECK ((
        ("campaign_session_encounter_initiative"."status" = 'active' AND "campaign_session_encounter_initiative"."closed_at" IS NULL)
        OR ("campaign_session_encounter_initiative"."status" = 'closed' AND "campaign_session_encounter_initiative"."closed_at" IS NOT NULL)
      ))
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_initiative_participant" (
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"normal_total_initiative" double precision NOT NULL,
	"current_initiative" double precision NOT NULL,
	"participation_status" "campaign_session_encounter_initiative_participant_status" DEFAULT 'active' NOT NULL,
	"deferred_initiative_cost" double precision DEFAULT 0 NOT NULL,
	"last_satisfied_step" integer DEFAULT 0 NOT NULL,
	"movement_mode" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_encounter_initiative_participant_encounter_id_character_id_pk" PRIMARY KEY("encounter_id","character_id"),
	CONSTRAINT "campaign_session_encounter_initiative_participant_normal_positive" CHECK ("campaign_session_encounter_initiative_participant"."normal_total_initiative" > 0),
	CONSTRAINT "campaign_session_encounter_initiative_participant_deferred_nonnegative" CHECK ("campaign_session_encounter_initiative_participant"."deferred_initiative_cost" >= 0),
	CONSTRAINT "campaign_session_encounter_initiative_participant_step_nonnegative" CHECK ("campaign_session_encounter_initiative_participant"."last_satisfied_step" >= 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_participant" (
	"participant_id" serial NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"participant_kind" text DEFAULT 'campaign-character' NOT NULL,
	"creature_id" integer,
	"display_label" text DEFAULT '' NOT NULL,
	"creature_snapshot_json" jsonb,
	"local_state_json" jsonb,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"prep_notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_encounter_participant_encounter_id_character_id_pk" PRIMARY KEY("encounter_id","character_id"),
	CONSTRAINT "campaign_session_encounter_participant_sort_order_nonnegative" CHECK ("campaign_session_encounter_participant"."sort_order" >= 0),
	CONSTRAINT "campaign_session_encounter_participant_source_valid" CHECK ((
      ("campaign_session_encounter_participant"."participant_kind" = 'campaign-character' AND "campaign_session_encounter_participant"."character_id" > 0 AND "campaign_session_encounter_participant"."creature_id" IS NULL AND "campaign_session_encounter_participant"."creature_snapshot_json" IS NULL)
      OR ("campaign_session_encounter_participant"."participant_kind" = 'creature' AND "campaign_session_encounter_participant"."character_id" < 0 AND "campaign_session_encounter_participant"."creature_id" IS NOT NULL AND "campaign_session_encounter_participant"."creature_snapshot_json" IS NOT NULL AND length(trim("campaign_session_encounter_participant"."display_label")) > 0)
    ))
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_pending_action" (
	"id" serial PRIMARY KEY NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"actor_character_id" integer NOT NULL,
	"label" text NOT NULL,
	"action_kind" text DEFAULT 'generic' NOT NULL,
	"allows_multi_round" boolean DEFAULT false NOT NULL,
	"original_initiative_cost" double precision NOT NULL,
	"additional_initiative_cost" double precision DEFAULT 0 NOT NULL,
	"initiative_spent" double precision DEFAULT 0 NOT NULL,
	"remaining_initiative_cost" double precision NOT NULL,
	"start_initiative" double precision NOT NULL,
	"start_timeline_initiative" double precision NOT NULL,
	"expected_completion_initiative" double precision NOT NULL,
	"status" "campaign_session_encounter_pending_action_status" DEFAULT 'active' NOT NULL,
	"started_round" integer NOT NULL,
	"completed_round" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_encounter_pending_action_label_nonblank" CHECK (length(trim("campaign_session_encounter_pending_action"."label")) > 0),
	CONSTRAINT "campaign_session_encounter_pending_action_original_cost_positive" CHECK ("campaign_session_encounter_pending_action"."original_initiative_cost" > 0),
	CONSTRAINT "campaign_session_encounter_pending_action_additional_cost_nonnegative" CHECK ("campaign_session_encounter_pending_action"."additional_initiative_cost" >= 0),
	CONSTRAINT "campaign_session_encounter_pending_action_spent_nonnegative" CHECK ("campaign_session_encounter_pending_action"."initiative_spent" >= 0),
	CONSTRAINT "campaign_session_encounter_pending_action_remaining_nonnegative" CHECK ("campaign_session_encounter_pending_action"."remaining_initiative_cost" >= 0),
	CONSTRAINT "campaign_session_encounter_pending_action_start_timeline_nonnegative" CHECK ("campaign_session_encounter_pending_action"."start_timeline_initiative" >= 0),
	CONSTRAINT "campaign_session_encounter_pending_action_started_round_positive" CHECK ("campaign_session_encounter_pending_action"."started_round" > 0),
	CONSTRAINT "campaign_session_encounter_pending_action_completed_round_positive" CHECK ("campaign_session_encounter_pending_action"."completed_round" IS NULL OR "campaign_session_encounter_pending_action"."completed_round" > 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_pending_action_source" (
	"id" serial PRIMARY KEY NOT NULL,
	"pending_action_id" integer NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"source_character_id" integer NOT NULL,
	"source_kind" "campaign_session_encounter_action_source_kind" NOT NULL,
	"source_ref" text NOT NULL,
	"source_instance_id" integer,
	"payload_json" text NOT NULL,
	"resolution_status" "campaign_session_encounter_action_resolution_status" DEFAULT 'pending' NOT NULL,
	"resolved_at" timestamp,
	"resolution_summary" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_encounter_pending_action_source_ref_nonblank" CHECK (length(trim("campaign_session_encounter_pending_action_source"."source_ref")) > 0),
	CONSTRAINT "campaign_session_encounter_pending_action_source_payload_nonblank" CHECK (length(trim("campaign_session_encounter_pending_action_source"."payload_json")) > 0),
	CONSTRAINT "campaign_session_encounter_pending_action_source_resolution_valid" CHECK ((
        ("campaign_session_encounter_pending_action_source"."resolution_status" = 'pending' AND "campaign_session_encounter_pending_action_source"."resolved_at" IS NULL)
        OR ("campaign_session_encounter_pending_action_source"."resolution_status" <> 'pending' AND "campaign_session_encounter_pending_action_source"."resolved_at" IS NOT NULL)
      ))
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_reaction" (
	"id" serial PRIMARY KEY NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"pending_action_id" integer NOT NULL,
	"reactor_character_id" integer NOT NULL,
	"checkpoint_id" integer,
	"protected_target_character_id" integer,
	"target_character_id" integer,
	"opposes_reaction_id" integer,
	"reaction_type" "campaign_session_encounter_reaction_type" NOT NULL,
	"defending_item_id" integer,
	"defending_instance_id" integer,
	"committed_initiative_cost" double precision NOT NULL,
	"status" "campaign_session_encounter_reaction_status" DEFAULT 'declared' NOT NULL,
	"outcome" text DEFAULT '' NOT NULL,
	"defender_final_cost" double precision,
	"attacker_additional_cost" double precision,
	"declaration_snapshot_json" jsonb,
	"objective_comparison_json" jsonb,
	"resolution_snapshot_json" jsonb,
	"roll_required" boolean,
	"god_approval_reason" text DEFAULT '' NOT NULL,
	"declared_by_user_id" text,
	"god_approved_by_user_id" text,
	"ruling_reason" text DEFAULT '' NOT NULL,
	"ruled_by_user_id" text,
	"ruled_at" timestamp,
	"original_action_disposition" text,
	"reconciliation_applied_at" timestamp,
	"resolved_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_encounter_reaction_cost_nonnegative" CHECK ("campaign_session_encounter_reaction"."committed_initiative_cost" >= 0),
	CONSTRAINT "campaign_session_encounter_reaction_final_cost_nonnegative" CHECK ("campaign_session_encounter_reaction"."defender_final_cost" IS NULL OR "campaign_session_encounter_reaction"."defender_final_cost" >= 0),
	CONSTRAINT "campaign_session_encounter_reaction_attacker_cost_nonnegative" CHECK ("campaign_session_encounter_reaction"."attacker_additional_cost" IS NULL OR "campaign_session_encounter_reaction"."attacker_additional_cost" >= 0),
	CONSTRAINT "campaign_session_encounter_reaction_resolution_valid" CHECK ((
        ("campaign_session_encounter_reaction"."status" = 'declared' AND "campaign_session_encounter_reaction"."resolved_at" IS NULL)
        OR ("campaign_session_encounter_reaction"."status" <> 'declared' AND "campaign_session_encounter_reaction"."resolved_at" IS NOT NULL)
      )),
	CONSTRAINT "campaign_session_encounter_reaction_defending_item_valid" CHECK ((
        ("campaign_session_encounter_reaction"."reaction_type" IN ('block', 'parry') AND (
          "campaign_session_encounter_reaction"."defending_item_id" IS NOT NULL
          OR (("campaign_session_encounter_reaction"."reactor_character_id" < 0 OR (
              "campaign_session_encounter_reaction"."reactor_character_id" > 0
              AND coalesce("campaign_session_encounter_reaction"."declaration_snapshot_json"->'source'->'authoredContext'->'currentForm'->>'kind' = 'creature', false)
              AND coalesce(("campaign_session_encounter_reaction"."declaration_snapshot_json"->'source'->'authoredContext'->'currentForm'->>'entryEventId') ~ '^[1-9][0-9]*$', false)
            )) AND "campaign_session_encounter_reaction"."defending_item_id" IS NULL AND "campaign_session_encounter_reaction"."defending_instance_id" IS NULL
            AND coalesce("campaign_session_encounter_reaction"."declaration_snapshot_json"->'source'->>'kind' = 'creature-defense', false)
            AND "campaign_session_encounter_reaction"."committed_initiative_cost" > 0)
        ))
        OR ("campaign_session_encounter_reaction"."reaction_type" IN ('dodge', 'no-reaction') AND "campaign_session_encounter_reaction"."defending_item_id" IS NULL AND "campaign_session_encounter_reaction"."defending_instance_id" IS NULL)
        OR ("campaign_session_encounter_reaction"."reaction_type" NOT IN ('block', 'parry', 'dodge', 'no-reaction'))
      )),
	CONSTRAINT "campaign_session_encounter_reaction_declaration_snapshot_object" CHECK ("campaign_session_encounter_reaction"."declaration_snapshot_json" IS NULL OR jsonb_typeof("campaign_session_encounter_reaction"."declaration_snapshot_json") = 'object'),
	CONSTRAINT "campaign_session_encounter_reaction_comparison_snapshot_object" CHECK ("campaign_session_encounter_reaction"."objective_comparison_json" IS NULL OR jsonb_typeof("campaign_session_encounter_reaction"."objective_comparison_json") = 'object'),
	CONSTRAINT "campaign_session_encounter_reaction_resolution_snapshot_object" CHECK ("campaign_session_encounter_reaction"."resolution_snapshot_json" IS NULL OR jsonb_typeof("campaign_session_encounter_reaction"."resolution_snapshot_json") = 'object'),
	CONSTRAINT "campaign_session_encounter_reaction_pass_seven_identity_valid" CHECK ("campaign_session_encounter_reaction"."declaration_snapshot_json" IS NULL OR ("campaign_session_encounter_reaction"."protected_target_character_id" IS NOT NULL AND "campaign_session_encounter_reaction"."declared_by_user_id" IS NOT NULL AND "campaign_session_encounter_reaction"."roll_required" IS NOT NULL)),
	CONSTRAINT "campaign_session_encounter_reaction_no_defense_cost_valid" CHECK ("campaign_session_encounter_reaction"."declaration_snapshot_json" IS NULL OR "campaign_session_encounter_reaction"."reaction_type" <> 'no-reaction' OR ("campaign_session_encounter_reaction"."committed_initiative_cost" = 0 AND "campaign_session_encounter_reaction"."roll_required" = false)),
	CONSTRAINT "campaign_session_encounter_reaction_ruling_valid" CHECK (("campaign_session_encounter_reaction"."ruled_at" IS NULL AND "campaign_session_encounter_reaction"."ruled_by_user_id" IS NULL) OR ("campaign_session_encounter_reaction"."ruled_at" IS NOT NULL AND "campaign_session_encounter_reaction"."ruled_by_user_id" IS NOT NULL AND length(trim("campaign_session_encounter_reaction"."ruling_reason")) > 0)),
	CONSTRAINT "campaign_session_encounter_reaction_disposition_valid" CHECK ("campaign_session_encounter_reaction"."original_action_disposition" IS NULL OR "campaign_session_encounter_reaction"."original_action_disposition" IN ('continue','continue-modified','retarget','cancel','stopped','target-removed','awaiting-god-ruling'))
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_reaction_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"reaction_id" integer NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"from_status" "campaign_session_encounter_reaction_status",
	"to_status" "campaign_session_encounter_reaction_status" NOT NULL,
	"event_kind" text NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"actor_user_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_encounter_reaction_event_kind_nonblank" CHECK (length(trim("campaign_session_encounter_reaction_event"."event_kind")) > 0),
	CONSTRAINT "campaign_session_encounter_reaction_event_metadata_object" CHECK (jsonb_typeof("campaign_session_encounter_reaction_event"."metadata") = 'object')
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_responder_opportunity" (
	"id" serial PRIMARY KEY NOT NULL,
	"declaration_id" integer NOT NULL,
	"pending_action_id" integer NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"responder_character_id" integer NOT NULL,
	"reaction_id" integer,
	"source" "campaign_session_encounter_responder_opportunity_source" NOT NULL,
	"status" "campaign_session_encounter_responder_opportunity_status" DEFAULT 'pending' NOT NULL,
	"window_sequence" integer DEFAULT 1 NOT NULL,
	"reached_at_initiative" double precision NOT NULL,
	"reason" text NOT NULL,
	"requires_god_confirmation" boolean DEFAULT true NOT NULL,
	"response_label" text DEFAULT '' NOT NULL,
	"ruling_reason" text DEFAULT '' NOT NULL,
	"created_by_user_id" text,
	"reconciled_by_user_id" text,
	"reconciled_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_encounter_responder_opportunity_window_positive" CHECK ("campaign_session_encounter_responder_opportunity"."window_sequence" > 0),
	CONSTRAINT "campaign_session_encounter_responder_opportunity_reason_nonblank" CHECK (length(trim("campaign_session_encounter_responder_opportunity"."reason")) > 0),
	CONSTRAINT "campaign_session_encounter_responder_opportunity_reconciliation_valid" CHECK ((
        "campaign_session_encounter_responder_opportunity"."status" = 'pending'
        AND "campaign_session_encounter_responder_opportunity"."reconciled_at" IS NULL
        AND "campaign_session_encounter_responder_opportunity"."reconciled_by_user_id" IS NULL
      ) OR (
        "campaign_session_encounter_responder_opportunity"."status" <> 'pending'
        AND "campaign_session_encounter_responder_opportunity"."reconciled_at" IS NOT NULL
        AND "campaign_session_encounter_responder_opportunity"."reconciled_by_user_id" IS NOT NULL
      )),
	CONSTRAINT "campaign_session_encounter_responder_opportunity_ineligible_reason" CHECK ("campaign_session_encounter_responder_opportunity"."status" <> 'ineligible' OR length(trim("campaign_session_encounter_responder_opportunity"."ruling_reason")) > 0),
	CONSTRAINT "campaign_session_encounter_responder_opportunity_exception_reason" CHECK ("campaign_session_encounter_responder_opportunity"."source" <> 'god-exception' OR length(trim("campaign_session_encounter_responder_opportunity"."ruling_reason")) > 0),
	CONSTRAINT "campaign_session_encounter_responder_opportunity_response_label" CHECK ("campaign_session_encounter_responder_opportunity"."status" <> 'response-declared' OR length(trim("campaign_session_encounter_responder_opportunity"."response_label")) > 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_reward" (
	"id" serial PRIMARY KEY NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"decision_id" integer,
	"reward_kind" "campaign_session_encounter_reward_kind" DEFAULT 'experience' NOT NULL,
	"amount" double precision NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"awarded_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_encounter_reward_amount_positive" CHECK ("campaign_session_encounter_reward"."amount" > 0),
	CONSTRAINT "campaign_session_encounter_reward_kind_valid" CHECK ("campaign_session_encounter_reward"."reward_kind" = 'experience')
);
--> statement-breakpoint
CREATE TABLE "campaign_session_encounter_reward_decision" (
	"id" serial PRIMARY KEY NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"source_key" text NOT NULL,
	"request_key" text NOT NULL,
	"defeated_participant_id" integer,
	"frozen_decision_json" jsonb NOT NULL,
	"awarded_by_user_id" text NOT NULL,
	"awarded_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "combat_reward_decision_hierarchy_uq" UNIQUE("id","encounter_id","scene_id","session_id","campaign_id"),
	CONSTRAINT "combat_reward_decision_keys_valid" CHECK (length(trim("campaign_session_encounter_reward_decision"."source_key")) > 0 AND length(trim("campaign_session_encounter_reward_decision"."request_key")) > 0),
	CONSTRAINT "combat_reward_decision_snapshot_valid" CHECK (jsonb_typeof("campaign_session_encounter_reward_decision"."frozen_decision_json") = 'object')
);
--> statement-breakpoint
CREATE TABLE "campaign_session_high_low_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"request_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"from_status" "campaign_session_called_check_status",
	"to_status" "campaign_session_called_check_status" NOT NULL,
	"event_kind" text NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"metadata_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"actor_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_high_low_event_valid" CHECK (length(trim("campaign_session_high_low_event"."event_kind")) > 0 AND length("campaign_session_high_low_event"."event_kind") <= 100 AND length("campaign_session_high_low_event"."reason") <= 500 AND jsonb_typeof("campaign_session_high_low_event"."metadata_json") = 'object')
);
--> statement-breakpoint
CREATE TABLE "campaign_session_high_low_request" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"scene_id" integer,
	"encounter_id" integer,
	"mode" "campaign_session_high_low_mode" NOT NULL,
	"participant_character_id" integer,
	"visibility" "campaign_session_roll_visibility" NOT NULL,
	"roll_method" "campaign_session_roll_method" NOT NULL,
	"purpose" text NOT NULL,
	"status" "campaign_session_called_check_status" DEFAULT 'pending' NOT NULL,
	"called_side" "campaign_session_high_low_side",
	"caller_user_id" text,
	"roll_id" integer,
	"result_snapshot_json" jsonb,
	"parent_request_id" integer,
	"issue_idempotency_key" text NOT NULL,
	"call_idempotency_key" text,
	"response_idempotency_key" text,
	"cancellation_reason" text DEFAULT '' NOT NULL,
	"reroll_reason" text DEFAULT '' NOT NULL,
	"ruling_text" text DEFAULT '' NOT NULL,
	"created_by_user_id" text NOT NULL,
	"called_at" timestamp,
	"responded_at" timestamp,
	"resolved_at" timestamp,
	"cancelled_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_high_low_request_hierarchy_uq" UNIQUE("id","campaign_id","session_id"),
	CONSTRAINT "campaign_session_high_low_request_hierarchy_valid" CHECK (("campaign_session_high_low_request"."scene_id" IS NULL AND "campaign_session_high_low_request"."encounter_id" IS NULL) OR ("campaign_session_high_low_request"."scene_id" IS NOT NULL)),
	CONSTRAINT "campaign_session_high_low_request_participant_valid" CHECK (("campaign_session_high_low_request"."mode" = 'neutral' AND "campaign_session_high_low_request"."participant_character_id" IS NULL AND "campaign_session_high_low_request"."called_side" IS NULL AND "campaign_session_high_low_request"."caller_user_id" IS NULL AND "campaign_session_high_low_request"."called_at" IS NULL) OR ("campaign_session_high_low_request"."mode" IN ('player-calls-rolls','player-calls-god-rolls') AND "campaign_session_high_low_request"."participant_character_id" > 0)),
	CONSTRAINT "campaign_session_high_low_request_call_valid" CHECK (("campaign_session_high_low_request"."called_side" IS NULL AND "campaign_session_high_low_request"."caller_user_id" IS NULL AND "campaign_session_high_low_request"."called_at" IS NULL AND "campaign_session_high_low_request"."call_idempotency_key" IS NULL) OR ("campaign_session_high_low_request"."called_side" IS NOT NULL AND "campaign_session_high_low_request"."caller_user_id" IS NOT NULL AND "campaign_session_high_low_request"."called_at" IS NOT NULL AND "campaign_session_high_low_request"."call_idempotency_key" IS NOT NULL)),
	CONSTRAINT "campaign_session_high_low_request_response_valid" CHECK (("campaign_session_high_low_request"."roll_id" IS NULL AND "campaign_session_high_low_request"."result_snapshot_json" IS NULL AND "campaign_session_high_low_request"."responded_at" IS NULL AND "campaign_session_high_low_request"."response_idempotency_key" IS NULL) OR ("campaign_session_high_low_request"."roll_id" IS NOT NULL AND jsonb_typeof("campaign_session_high_low_request"."result_snapshot_json") = 'object' AND "campaign_session_high_low_request"."responded_at" IS NOT NULL AND "campaign_session_high_low_request"."response_idempotency_key" IS NOT NULL)),
	CONSTRAINT "campaign_session_high_low_request_reroll_valid" CHECK (("campaign_session_high_low_request"."parent_request_id" IS NULL AND "campaign_session_high_low_request"."reroll_reason" = '') OR ("campaign_session_high_low_request"."parent_request_id" IS NOT NULL AND length(trim("campaign_session_high_low_request"."reroll_reason")) > 0 AND length("campaign_session_high_low_request"."reroll_reason") <= 500)),
	CONSTRAINT "campaign_session_high_low_request_cancellation_valid" CHECK (("campaign_session_high_low_request"."status" = 'cancelled' AND "campaign_session_high_low_request"."cancelled_at" IS NOT NULL AND length(trim("campaign_session_high_low_request"."cancellation_reason")) > 0) OR ("campaign_session_high_low_request"."status" <> 'cancelled' AND "campaign_session_high_low_request"."cancelled_at" IS NULL AND "campaign_session_high_low_request"."cancellation_reason" = '')),
	CONSTRAINT "campaign_session_high_low_request_resolution_valid" CHECK (("campaign_session_high_low_request"."status" = 'resolved' AND "campaign_session_high_low_request"."resolved_at" IS NOT NULL) OR ("campaign_session_high_low_request"."status" IN ('pending','answered','requires-god-ruling','cancelled') AND "campaign_session_high_low_request"."resolved_at" IS NULL) OR ("campaign_session_high_low_request"."status" = 'superseded')),
	CONSTRAINT "campaign_session_high_low_request_text_valid" CHECK (length(trim("campaign_session_high_low_request"."purpose")) > 0 AND length("campaign_session_high_low_request"."purpose") <= 500 AND length("campaign_session_high_low_request"."cancellation_reason") <= 500 AND length("campaign_session_high_low_request"."ruling_text") <= 2000 AND length(trim("campaign_session_high_low_request"."issue_idempotency_key")) > 0 AND length("campaign_session_high_low_request"."issue_idempotency_key") <= 200 AND ("campaign_session_high_low_request"."call_idempotency_key" IS NULL OR length("campaign_session_high_low_request"."call_idempotency_key") <= 200) AND ("campaign_session_high_low_request"."response_idempotency_key" IS NULL OR length("campaign_session_high_low_request"."response_idempotency_key") <= 200))
);
--> statement-breakpoint
CREATE TABLE "campaign_session_periodic_health_effect" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"encounter_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"application_key" text NOT NULL,
	"source_kind" text NOT NULL,
	"source_id" text NOT NULL,
	"effect_kind" text NOT NULL,
	"amount" double precision NOT NULL,
	"application" text NOT NULL,
	"pool_key" text,
	"frequency" text NOT NULL,
	"remaining_applications" integer NOT NULL,
	"next_step" integer NOT NULL,
	"next_round" integer NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"completed_at" timestamp,
	"close_reason" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "periodic_health_effect_kind_valid" CHECK ("campaign_session_periodic_health_effect"."effect_kind" IN ('health.heal','health.damage')),
	CONSTRAINT "periodic_health_effect_application_valid" CHECK ("campaign_session_periodic_health_effect"."application" IN ('area','full-body')),
	CONSTRAINT "periodic_health_effect_frequency_valid" CHECK ("campaign_session_periodic_health_effect"."frequency" IN ('combat-steps','combat-rounds')),
	CONSTRAINT "periodic_health_effect_amount_valid" CHECK ("campaign_session_periodic_health_effect"."amount" > 0),
	CONSTRAINT "periodic_health_effect_remaining_valid" CHECK ("campaign_session_periodic_health_effect"."remaining_applications" >= 0),
	CONSTRAINT "periodic_health_effect_status_valid" CHECK ("campaign_session_periodic_health_effect"."status" IN ('active','completed','closed')),
	CONSTRAINT "periodic_health_effect_source_kind_nonblank" CHECK (length(trim("campaign_session_periodic_health_effect"."source_kind")) > 0),
	CONSTRAINT "periodic_health_effect_source_id_nonblank" CHECK (length(trim("campaign_session_periodic_health_effect"."source_id")) > 0),
	CONSTRAINT "periodic_health_effect_application_key_nonblank" CHECK (length(trim("campaign_session_periodic_health_effect"."application_key")) > 0),
	CONSTRAINT "periodic_health_effect_step_positive" CHECK ("campaign_session_periodic_health_effect"."next_step" > 0),
	CONSTRAINT "periodic_health_effect_round_positive" CHECK ("campaign_session_periodic_health_effect"."next_round" > 0),
	CONSTRAINT "periodic_health_effect_pool_identity_valid" CHECK (("campaign_session_periodic_health_effect"."application" = 'area' AND "campaign_session_periodic_health_effect"."pool_key" IS NOT NULL AND length(trim("campaign_session_periodic_health_effect"."pool_key")) > 0) OR ("campaign_session_periodic_health_effect"."application" = 'full-body' AND "campaign_session_periodic_health_effect"."pool_key" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "campaign_session_player_ruling_request" (
	"id" serial PRIMARY KEY NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"target_participant_id" integer,
	"request_type" "campaign_session_player_ruling_request_type" NOT NULL,
	"source_kind" text NOT NULL,
	"source_ref" text DEFAULT '' NOT NULL,
	"source_instance_id" integer,
	"intent" text NOT NULL,
	"requested_timing" text DEFAULT '' NOT NULL,
	"blocked_reason" text NOT NULL,
	"frozen_request_json" jsonb NOT NULL,
	"status" "campaign_session_player_ruling_request_status" DEFAULT 'pending' NOT NULL,
	"idempotency_key" text NOT NULL,
	"god_response" text DEFAULT '' NOT NULL,
	"ruling_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"linked_declaration_id" integer,
	"linked_reaction_id" integer,
	"linked_firearm_attack_id" integer,
	"requested_by_user_id" text NOT NULL,
	"resolved_by_user_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"resolved_at" timestamp,
	CONSTRAINT "campaign_session_player_ruling_request_hierarchy_uq" UNIQUE("id","encounter_id","scene_id","session_id","campaign_id"),
	CONSTRAINT "campaign_session_player_ruling_request_character_positive" CHECK ("campaign_session_player_ruling_request"."character_id" > 0),
	CONSTRAINT "campaign_session_player_ruling_request_source_kind_nonblank" CHECK (length(trim("campaign_session_player_ruling_request"."source_kind")) > 0),
	CONSTRAINT "campaign_session_player_ruling_request_intent_nonblank" CHECK (length(trim("campaign_session_player_ruling_request"."intent")) > 0),
	CONSTRAINT "campaign_session_player_ruling_request_blocked_reason_nonblank" CHECK (length(trim("campaign_session_player_ruling_request"."blocked_reason")) > 0),
	CONSTRAINT "campaign_session_player_ruling_request_idempotency_nonblank" CHECK (length(trim("campaign_session_player_ruling_request"."idempotency_key")) > 0),
	CONSTRAINT "campaign_session_player_ruling_request_frozen_object" CHECK (jsonb_typeof("campaign_session_player_ruling_request"."frozen_request_json") = 'object'),
	CONSTRAINT "campaign_session_player_ruling_request_ruling_object" CHECK (jsonb_typeof("campaign_session_player_ruling_request"."ruling_json") = 'object'),
	CONSTRAINT "campaign_session_player_ruling_request_resolution_valid" CHECK ((
      "campaign_session_player_ruling_request"."status" IN ('pending','clarification-requested','cancelled')
      AND "campaign_session_player_ruling_request"."resolved_at" IS NULL
      AND "campaign_session_player_ruling_request"."resolved_by_user_id" IS NULL
    ) OR (
      "campaign_session_player_ruling_request"."status" IN ('approved','rejected')
      AND "campaign_session_player_ruling_request"."resolved_at" IS NOT NULL
      AND "campaign_session_player_ruling_request"."resolved_by_user_id" IS NOT NULL
      AND length(trim("campaign_session_player_ruling_request"."god_response")) > 0
    ))
);
--> statement-breakpoint
CREATE TABLE "campaign_session_player_ruling_request_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"request_id" integer NOT NULL,
	"encounter_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"from_status" "campaign_session_player_ruling_request_status",
	"to_status" "campaign_session_player_ruling_request_status" NOT NULL,
	"event_kind" text NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"metadata_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"actor_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_player_ruling_request_event_kind_nonblank" CHECK (length(trim("campaign_session_player_ruling_request_event"."event_kind")) > 0),
	CONSTRAINT "campaign_session_player_ruling_request_event_metadata_object" CHECK (jsonb_typeof("campaign_session_player_ruling_request_event"."metadata_json") = 'object')
);
--> statement-breakpoint
CREATE TABLE "campaign_session_roll" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"scene_id" integer,
	"encounter_id" integer,
	"roller_character_id" integer,
	"target_character_id" integer,
	"pending_action_id" integer,
	"reaction_id" integer,
	"recorded_by_user_id" text NOT NULL,
	"method" "campaign_session_roll_method" NOT NULL,
	"visibility" "campaign_session_roll_visibility" DEFAULT 'god-only' NOT NULL,
	"purpose_kind" "campaign_session_roll_purpose" DEFAULT 'free' NOT NULL,
	"label" text DEFAULT '' NOT NULL,
	"result_total" integer NOT NULL,
	"target_number" double precision,
	"mechanical_snapshot" jsonb,
	"notes" text DEFAULT '' NOT NULL,
	"round_number" integer,
	"step_number" integer,
	"status" "campaign_session_roll_status" DEFAULT 'recorded' NOT NULL,
	"voided_at" timestamp,
	"void_reason" text DEFAULT '' NOT NULL,
	"voided_by_user_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_roll_result_valid" CHECK ("campaign_session_roll"."result_total" BETWEEN 1 AND 100),
	CONSTRAINT "campaign_session_roll_hierarchy_valid" CHECK ((
        ("campaign_session_roll"."scene_id" IS NULL AND "campaign_session_roll"."encounter_id" IS NULL)
        OR ("campaign_session_roll"."scene_id" IS NOT NULL)
      )
      AND ("campaign_session_roll"."pending_action_id" IS NULL OR "campaign_session_roll"."encounter_id" IS NOT NULL)
      AND ("campaign_session_roll"."reaction_id" IS NULL OR "campaign_session_roll"."encounter_id" IS NOT NULL)),
	CONSTRAINT "campaign_session_roll_initiative_snapshot_valid" CHECK ((
        "campaign_session_roll"."round_number" IS NULL
        AND "campaign_session_roll"."step_number" IS NULL
      ) OR (
        "campaign_session_roll"."encounter_id" IS NOT NULL
        AND "campaign_session_roll"."round_number" > 0
        AND "campaign_session_roll"."step_number" > 0
      )),
	CONSTRAINT "campaign_session_roll_label_length_valid" CHECK (length("campaign_session_roll"."label") <= 200),
	CONSTRAINT "campaign_session_roll_notes_length_valid" CHECK (length("campaign_session_roll"."notes") <= 2000),
	CONSTRAINT "campaign_session_roll_void_reason_length_valid" CHECK (length("campaign_session_roll"."void_reason") <= 500),
	CONSTRAINT "campaign_session_roll_mechanical_snapshot_valid" CHECK ("campaign_session_roll"."mechanical_snapshot" IS NULL OR jsonb_typeof("campaign_session_roll"."mechanical_snapshot") = 'object'),
	CONSTRAINT "campaign_session_roll_lifecycle_valid" CHECK ((
        "campaign_session_roll"."status" = 'recorded'
        AND "campaign_session_roll"."voided_at" IS NULL
        AND "campaign_session_roll"."void_reason" = ''
        AND "campaign_session_roll"."voided_by_user_id" IS NULL
      ) OR (
        "campaign_session_roll"."status" = 'voided'
        AND "campaign_session_roll"."voided_at" IS NOT NULL
        AND length(trim("campaign_session_roll"."void_reason")) > 0
        AND "campaign_session_roll"."voided_by_user_id" IS NOT NULL
      ))
);
--> statement-breakpoint
CREATE TABLE "campaign_session_roll_amendment" (
	"id" serial PRIMARY KEY NOT NULL,
	"roll_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"previous_amendment_id" integer,
	"kind" "campaign_session_roll_amendment_kind" NOT NULL,
	"reason" text NOT NULL,
	"mechanical_snapshot" jsonb,
	"ruling_text" text DEFAULT '' NOT NULL,
	"created_by_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_roll_amendment_reason_valid" CHECK (length(trim("campaign_session_roll_amendment"."reason")) > 0 AND length("campaign_session_roll_amendment"."reason") <= 500),
	CONSTRAINT "campaign_session_roll_amendment_ruling_length_valid" CHECK (length("campaign_session_roll_amendment"."ruling_text") <= 2000),
	CONSTRAINT "campaign_session_roll_amendment_content_valid" CHECK ((
        "campaign_session_roll_amendment"."kind" = 'correction'
        AND "campaign_session_roll_amendment"."mechanical_snapshot" IS NOT NULL
        AND jsonb_typeof("campaign_session_roll_amendment"."mechanical_snapshot") = 'object'
      ) OR (
        "campaign_session_roll_amendment"."kind" = 'void'
        AND "campaign_session_roll_amendment"."mechanical_snapshot" IS NULL
        AND "campaign_session_roll_amendment"."ruling_text" = ''
      ) OR (
        "campaign_session_roll_amendment"."kind" = 'ruling'
        AND "campaign_session_roll_amendment"."mechanical_snapshot" IS NULL
        AND length(trim("campaign_session_roll_amendment"."ruling_text")) > 0
      ))
);
--> statement-breakpoint
CREATE TABLE "campaign_session_roster" (
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"prep_notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_roster_session_id_character_id_pk" PRIMARY KEY("session_id","character_id"),
	CONSTRAINT "campaign_session_roster_sort_order_nonnegative" CHECK ("campaign_session_roster"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_session_scene" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"sequence_number" integer NOT NULL,
	"title" text NOT NULL,
	"status" "campaign_session_scene_status" DEFAULT 'planned' NOT NULL,
	"location_label" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"god_notes" text DEFAULT '' NOT NULL,
	"started_at" timestamp,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_scene_title_nonblank" CHECK (length(trim("campaign_session_scene"."title")) > 0),
	CONSTRAINT "campaign_session_scene_sequence_positive" CHECK ("campaign_session_scene"."sequence_number" > 0),
	CONSTRAINT "campaign_session_scene_lifecycle_timestamps_valid" CHECK ((
        ("campaign_session_scene"."status" = 'planned' AND "campaign_session_scene"."started_at" IS NULL AND "campaign_session_scene"."completed_at" IS NULL)
        OR ("campaign_session_scene"."status" = 'active' AND "campaign_session_scene"."started_at" IS NOT NULL AND "campaign_session_scene"."completed_at" IS NULL)
        OR ("campaign_session_scene"."status" = 'completed' AND "campaign_session_scene"."started_at" IS NOT NULL AND "campaign_session_scene"."completed_at" IS NOT NULL)
      ))
);
--> statement-breakpoint
CREATE TABLE "campaign_session_scene_member" (
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_scene_member_scene_id_character_id_pk" PRIMARY KEY("scene_id","character_id"),
	CONSTRAINT "campaign_session_scene_member_sort_order_nonnegative" CHECK ("campaign_session_scene_member"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "defense_skill_path_mapping" (
	"id" serial PRIMARY KEY NOT NULL,
	"defense_type" text DEFAULT 'dodge' NOT NULL,
	"endpoint_skill_id" integer NOT NULL,
	"conditional" boolean DEFAULT false NOT NULL,
	"circumstance_label" text DEFAULT '' NOT NULL,
	"review_state" text DEFAULT 'review-required' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"updated_by_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "defense_skill_path_mapping_type_valid" CHECK ("defense_skill_path_mapping"."defense_type" = 'dodge'),
	CONSTRAINT "defense_skill_path_mapping_review_valid" CHECK ("defense_skill_path_mapping"."review_state" IN ('review-required','approved')),
	CONSTRAINT "defense_skill_path_mapping_order_valid" CHECK ("defense_skill_path_mapping"."sort_order" >= 0),
	CONSTRAINT "defense_skill_path_mapping_condition_valid" CHECK (("defense_skill_path_mapping"."conditional" AND length(trim("defense_skill_path_mapping"."circumstance_label")) > 0) OR (NOT "defense_skill_path_mapping"."conditional" AND "defense_skill_path_mapping"."circumstance_label" = ''))
);
--> statement-breakpoint
CREATE TABLE "campaign_invitation" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"actor" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"recipient" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_invitation_valid" CHECK ("campaign_invitation"."status" in ('pending','accepted','declined','revoked') and "campaign_invitation"."revision">0)
);
--> statement-breakpoint
CREATE TABLE "session_chat_message" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"actor" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"session_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"character_id" integer,
	"author_name" text NOT NULL,
	"speaker" text NOT NULL,
	"kind" text NOT NULL,
	"content" text NOT NULL,
	"audience" jsonb NOT NULL,
	CONSTRAINT "session_chat_valid" CHECK ("session_chat_message"."kind" in ('player','npc','narration','god') and length("session_chat_message"."content") between 1 and 1000 and jsonb_typeof("session_chat_message"."audience")='array')
);
--> statement-breakpoint
CREATE TABLE "tabletop_award_supplement" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"actor" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"session_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"reason" text NOT NULL,
	"experience" integer NOT NULL,
	"fame" integer NOT NULL,
	"quintessence" integer NOT NULL,
	"fingerprint" text NOT NULL,
	CONSTRAINT "supplement_valid" CHECK (length("tabletop_award_supplement"."reason") between 1 and 1000 and "tabletop_award_supplement"."experience">=0 and "tabletop_award_supplement"."fame">=0 and "tabletop_award_supplement"."quintessence">=0 and greatest("tabletop_award_supplement"."experience","tabletop_award_supplement"."fame","tabletop_award_supplement"."quintessence")>0)
);
--> statement-breakpoint
CREATE TABLE "tabletop_live_decision" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"actor" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"session_id" integer NOT NULL,
	"kind" text NOT NULL,
	"subject" text NOT NULL,
	"revision" integer NOT NULL,
	"details" jsonb NOT NULL,
	CONSTRAINT "live_decision_valid" CHECK ("tabletop_live_decision"."kind" in ('pause','physical','submission','review','audience') and "tabletop_live_decision"."revision">0
    and length("tabletop_live_decision"."subject") between 1 and 200 and jsonb_typeof("tabletop_live_decision"."details")='object')
);
--> statement-breakpoint
CREATE TABLE "tabletop_map_state" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"actor" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"session_id" integer,
	"subject" text NOT NULL,
	"revision" integer NOT NULL,
	"details" jsonb NOT NULL,
	CONSTRAINT "map_state_valid" CHECK ("tabletop_map_state"."revision">0 and length("tabletop_map_state"."subject") between 1 and 200 and jsonb_typeof("tabletop_map_state"."details")='object'
    and (("tabletop_map_state"."session_id" is null and "tabletop_map_state"."subject" like 'publication:%') or
      ("tabletop_map_state"."session_id" is not null and "tabletop_map_state"."subject" like 'scene:%')))
);
--> statement-breakpoint
CREATE TABLE "tabletop_moment" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"actor" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"session_id" integer NOT NULL,
	"character_id" integer,
	"category" text NOT NULL,
	"caption" text NOT NULL,
	"anchor" text,
	"body" text DEFAULT '' NOT NULL,
	CONSTRAINT "moment_valid" CHECK (length("tabletop_moment"."caption") between 1 and 200 and length("tabletop_moment"."body")<=4000)
);
--> statement-breakpoint
CREATE TABLE "tabletop_preparation" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"actor" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"session_id" integer,
	"scene_id" integer,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"instructions" text DEFAULT '' NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"artwork" text,
	"audience" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "prep_valid" CHECK ("tabletop_preparation"."kind" in ('opening','handout','note','reward','group','reinforcement') and ("tabletop_preparation"."session_id" is not null or ("tabletop_preparation"."kind"='note' and "tabletop_preparation"."scene_id" is null)) and ("tabletop_preparation"."kind"<>'opening' or "tabletop_preparation"."scene_id" is not null) and "tabletop_preparation"."revision">0 and length("tabletop_preparation"."title") between 1 and 150 and length("tabletop_preparation"."body")<=12000 and length("tabletop_preparation"."instructions")<=4000 and jsonb_typeof("tabletop_preparation"."audience")='array' and ("tabletop_preparation"."kind"='handout' or ("tabletop_preparation"."artwork" is null and "tabletop_preparation"."audience"='[]'::jsonb)) and length("tabletop_preparation"."artwork")<=1200000)
);
--> statement-breakpoint
CREATE TABLE "tabletop_receipt" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"actor" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"request" uuid NOT NULL,
	"fingerprint" text NOT NULL,
	"result" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "campaign_session_scene_shop_visit" (
	"id" serial PRIMARY KEY NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"shop_id" integer NOT NULL,
	"placement_kind" "shop_visit_placement_kind" NOT NULL,
	"town_id" integer,
	"mode" "shop_visit_mode" DEFAULT 'shopping' NOT NULL,
	"status" "shop_visit_status" DEFAULT 'active' NOT NULL,
	"closed_shop_override" boolean DEFAULT false NOT NULL,
	"closed_shop_override_reason" text DEFAULT '' NOT NULL,
	"started_by_user_id" text NOT NULL,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"ended_by_user_id" text,
	"ended_at" timestamp,
	"end_reason" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_scene_shop_visit_hierarchy_uq" UNIQUE("id","scene_id","session_id","campaign_id"),
	CONSTRAINT "campaign_session_scene_shop_visit_placement_valid" CHECK ((
        ("campaign_session_scene_shop_visit"."placement_kind" = 'town' AND "campaign_session_scene_shop_visit"."town_id" IS NOT NULL)
        OR ("campaign_session_scene_shop_visit"."placement_kind" = 'independent' AND "campaign_session_scene_shop_visit"."town_id" IS NULL)
      )),
	CONSTRAINT "campaign_session_scene_shop_visit_override_valid" CHECK ((
        ("campaign_session_scene_shop_visit"."closed_shop_override" = false AND "campaign_session_scene_shop_visit"."closed_shop_override_reason" = '')
        OR ("campaign_session_scene_shop_visit"."closed_shop_override" = true AND length(trim("campaign_session_scene_shop_visit"."closed_shop_override_reason")) > 0)
      )),
	CONSTRAINT "campaign_session_scene_shop_visit_state_valid" CHECK ((
        ("campaign_session_scene_shop_visit"."status" = 'active' AND "campaign_session_scene_shop_visit"."ended_at" IS NULL AND "campaign_session_scene_shop_visit"."ended_by_user_id" IS NULL AND "campaign_session_scene_shop_visit"."end_reason" = '')
        OR ("campaign_session_scene_shop_visit"."status" = 'ended' AND "campaign_session_scene_shop_visit"."ended_at" IS NOT NULL AND "campaign_session_scene_shop_visit"."ended_by_user_id" IS NOT NULL AND length(trim("campaign_session_scene_shop_visit"."end_reason")) > 0)
      )),
	CONSTRAINT "campaign_session_scene_shop_visit_reason_lengths_valid" CHECK (length("campaign_session_scene_shop_visit"."closed_shop_override_reason") <= 1000 AND length("campaign_session_scene_shop_visit"."end_reason") <= 1000)
);
--> statement-breakpoint
CREATE TABLE "campaign_session_scene_shop_visit_member" (
	"id" serial PRIMARY KEY NOT NULL,
	"visit_id" integer NOT NULL,
	"scene_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"status" "shop_visit_member_status" DEFAULT 'active' NOT NULL,
	"entered_by_user_id" text NOT NULL,
	"entered_at" timestamp DEFAULT now() NOT NULL,
	"exited_by_user_id" text,
	"exited_at" timestamp,
	"exit_kind" "shop_visit_member_exit_kind",
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_session_scene_shop_visit_member_state_valid" CHECK ((
        ("campaign_session_scene_shop_visit_member"."status" = 'active' AND "campaign_session_scene_shop_visit_member"."exited_at" IS NULL AND "campaign_session_scene_shop_visit_member"."exited_by_user_id" IS NULL AND "campaign_session_scene_shop_visit_member"."exit_kind" IS NULL)
        OR ("campaign_session_scene_shop_visit_member"."status" = 'ended' AND "campaign_session_scene_shop_visit_member"."exited_at" IS NOT NULL AND "campaign_session_scene_shop_visit_member"."exited_by_user_id" IS NOT NULL AND "campaign_session_scene_shop_visit_member"."exit_kind" IS NOT NULL)
      ))
);
--> statement-breakpoint
CREATE TABLE "shop_commerce_operation" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"actor_user_id" text NOT NULL,
	"submission_key" text NOT NULL,
	"intent_hash" text NOT NULL,
	"kind" "shop_commerce_operation_kind" NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "shop_commerce_operation_actor_submission_uq" UNIQUE("actor_user_id","submission_key"),
	CONSTRAINT "shop_commerce_operation_submission_nonblank" CHECK (length(trim("shop_commerce_operation"."submission_key")) > 0 AND length("shop_commerce_operation"."submission_key") <= 160),
	CONSTRAINT "shop_commerce_operation_hash_nonblank" CHECK (length(trim("shop_commerce_operation"."intent_hash")) > 0 AND length("shop_commerce_operation"."intent_hash") <= 128)
);
--> statement-breakpoint
CREATE TABLE "shop_money_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"operation_id" integer NOT NULL,
	"transaction_id" integer,
	"campaign_id" integer NOT NULL,
	"character_id" integer,
	"shop_id" integer,
	"kind" "shop_money_event_kind" NOT NULL,
	"amount_credits" double precision NOT NULL,
	"balance_before_credits" double precision NOT NULL,
	"balance_after_credits" double precision NOT NULL,
	"reason" text NOT NULL,
	"currency_snapshot_json" jsonb NOT NULL,
	"actor_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "shop_money_event_operation_kind_uq" UNIQUE("operation_id","kind"),
	CONSTRAINT "shop_money_event_owner_valid" CHECK ("shop_money_event"."character_id" IS NOT NULL OR "shop_money_event"."shop_id" IS NOT NULL),
	CONSTRAINT "shop_money_event_balances_valid" CHECK ("shop_money_event"."balance_before_credits" >= 0 AND "shop_money_event"."balance_after_credits" >= 0),
	CONSTRAINT "shop_money_event_amount_finite" CHECK ("shop_money_event"."amount_credits" <> 'Infinity'::float8 AND "shop_money_event"."amount_credits" <> '-Infinity'::float8 AND "shop_money_event"."amount_credits" = "shop_money_event"."amount_credits"),
	CONSTRAINT "shop_money_event_reason_valid" CHECK (length(trim("shop_money_event"."reason")) > 0 AND length("shop_money_event"."reason") <= 1000),
	CONSTRAINT "shop_money_event_currency_snapshot_object" CHECK (jsonb_typeof("shop_money_event"."currency_snapshot_json") = 'object')
);
--> statement-breakpoint
CREATE TABLE "shop_resale_creature" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"shop_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"creature_character_id" integer NOT NULL,
	"source_character_id" integer NOT NULL,
	"acquired_transaction_id" integer NOT NULL,
	"sold_transaction_id" integer,
	"status" text DEFAULT 'in-stock' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "shop_resale_creature_lifecycle_valid" CHECK (("shop_resale_creature"."status" = 'in-stock' AND "shop_resale_creature"."sold_transaction_id" IS NULL) OR ("shop_resale_creature"."status" = 'sold' AND "shop_resale_creature"."sold_transaction_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "shop_resale_item_instance" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"shop_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"source_character_id" integer NOT NULL,
	"source_item_instance_id" integer NOT NULL,
	"acquired_transaction_id" integer NOT NULL,
	"sold_transaction_id" integer,
	"status" "shop_resale_instance_status" DEFAULT 'in-stock' NOT NULL,
	"current_charges" integer NOT NULL,
	"state_snapshot_json" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "shop_resale_item_instance_source_uq" UNIQUE("source_item_instance_id"),
	CONSTRAINT "shop_resale_item_instance_charges_valid" CHECK ("shop_resale_item_instance"."current_charges" >= 0),
	CONSTRAINT "shop_resale_item_instance_state_snapshot_object" CHECK (jsonb_typeof("shop_resale_item_instance"."state_snapshot_json") = 'object'),
	CONSTRAINT "shop_resale_item_instance_lifecycle_valid" CHECK (("shop_resale_item_instance"."status" = 'in-stock' AND "shop_resale_item_instance"."sold_transaction_id" IS NULL) OR ("shop_resale_item_instance"."status" = 'sold' AND "shop_resale_item_instance"."sold_transaction_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "shop_transaction" (
	"id" serial PRIMARY KEY NOT NULL,
	"request_id" integer NOT NULL,
	"execution_operation_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"shop_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"kind" "shop_transaction_kind" NOT NULL,
	"total_credits" double precision NOT NULL,
	"currency_system_snapshot" text NOT NULL,
	"currency_snapshot_json" jsonb NOT NULL,
	"policy_snapshot_json" jsonb NOT NULL,
	"narrative_note" text DEFAULT '' NOT NULL,
	"transaction_override" boolean DEFAULT false NOT NULL,
	"transaction_override_reason" text DEFAULT '' NOT NULL,
	"completed_by_user_id" text NOT NULL,
	"completed_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "shop_transaction_request_uq" UNIQUE("request_id"),
	CONSTRAINT "shop_transaction_execution_operation_uq" UNIQUE("execution_operation_id"),
	CONSTRAINT "shop_transaction_scope_uq" UNIQUE("id","campaign_id","shop_id","character_id"),
	CONSTRAINT "shop_transaction_total_valid" CHECK ("shop_transaction"."total_credits" >= 0),
	CONSTRAINT "shop_transaction_currency_system_valid" CHECK ("shop_transaction"."currency_system_snapshot" IN ('Credits','Derived Currency')),
	CONSTRAINT "shop_transaction_currency_snapshot_object" CHECK (jsonb_typeof("shop_transaction"."currency_snapshot_json") = 'object'),
	CONSTRAINT "shop_transaction_policy_snapshot_object" CHECK (jsonb_typeof("shop_transaction"."policy_snapshot_json") = 'object'),
	CONSTRAINT "shop_transaction_note_length_valid" CHECK (length("shop_transaction"."narrative_note") <= 1000),
	CONSTRAINT "shop_transaction_override_valid" CHECK (("shop_transaction"."transaction_override" = false AND "shop_transaction"."transaction_override_reason" = '') OR ("shop_transaction"."transaction_override" = true AND length(trim("shop_transaction"."transaction_override_reason")) > 0))
);
--> statement-breakpoint
CREATE TABLE "shop_transaction_creature" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"transaction_line_id" integer NOT NULL,
	"creature_character_id" integer NOT NULL,
	"creature_id" integer NOT NULL,
	"name_snapshot" text NOT NULL,
	CONSTRAINT "shop_transaction_creature_line_individual_uq" UNIQUE("transaction_line_id","creature_character_id"),
	CONSTRAINT "shop_transaction_creature_name_valid" CHECK (length(trim("shop_transaction_creature"."name_snapshot")) > 0)
);
--> statement-breakpoint
CREATE TABLE "shop_transaction_line" (
	"id" serial PRIMARY KEY NOT NULL,
	"transaction_id" integer NOT NULL,
	"request_line_id" integer NOT NULL,
	"offering_id" integer,
	"item_id" integer NOT NULL,
	"source_item_instance_id" integer,
	"acquired_item_instance_id" integer,
	"fulfillment_kind" text NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price_credits" double precision NOT NULL,
	"total_credits" double precision NOT NULL,
	"item_canonical_id_snapshot" text NOT NULL,
	"item_name_snapshot" text NOT NULL,
	"ownership_snapshot_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "shop_transaction_line_request_line_uq" UNIQUE("request_line_id"),
	CONSTRAINT "shop_transaction_line_order_uq" UNIQUE("transaction_id","sort_order"),
	CONSTRAINT "shop_transaction_line_fulfillment_valid" CHECK ("shop_transaction_line"."fulfillment_kind" IN ('inventory-transfer','service-narrative','creature-transfer')),
	CONSTRAINT "shop_transaction_line_quantity_valid" CHECK ("shop_transaction_line"."quantity" > 0),
	CONSTRAINT "shop_transaction_line_price_valid" CHECK ("shop_transaction_line"."unit_price_credits" >= 0 AND "shop_transaction_line"."total_credits" >= 0),
	CONSTRAINT "shop_transaction_line_identity_nonblank" CHECK (length(trim("shop_transaction_line"."item_canonical_id_snapshot")) > 0 AND length(trim("shop_transaction_line"."item_name_snapshot")) > 0),
	CONSTRAINT "shop_transaction_line_ownership_snapshot_object" CHECK (jsonb_typeof("shop_transaction_line"."ownership_snapshot_json") = 'object'),
	CONSTRAINT "shop_transaction_line_sort_valid" CHECK ("shop_transaction_line"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "shop_transaction_request" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"shop_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"visit_id" integer,
	"visit_member_id" integer,
	"origin_operation_id" integer NOT NULL,
	"kind" "shop_transaction_request_kind" NOT NULL,
	"status" "shop_transaction_request_status" DEFAULT 'pending' NOT NULL,
	"terms_version" integer DEFAULT 1 NOT NULL,
	"owner_accepted_terms_version" integer,
	"god_approved_terms_version" integer,
	"requested_by_user_id" text NOT NULL,
	"resolved_by_user_id" text,
	"transaction_override" boolean DEFAULT false NOT NULL,
	"transaction_override_reason" text DEFAULT '' NOT NULL,
	"narrative_note" text DEFAULT '' NOT NULL,
	"resolution_reason" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"resolved_at" timestamp,
	CONSTRAINT "shop_transaction_request_origin_operation_uq" UNIQUE("origin_operation_id"),
	CONSTRAINT "shop_transaction_request_scope_uq" UNIQUE("id","campaign_id","shop_id","character_id"),
	CONSTRAINT "shop_transaction_request_terms_version_valid" CHECK ("shop_transaction_request"."terms_version" > 0 AND ("shop_transaction_request"."owner_accepted_terms_version" IS NULL OR "shop_transaction_request"."owner_accepted_terms_version" > 0) AND ("shop_transaction_request"."god_approved_terms_version" IS NULL OR "shop_transaction_request"."god_approved_terms_version" > 0)),
	CONSTRAINT "shop_transaction_request_visit_identity_valid" CHECK (("shop_transaction_request"."visit_id" IS NULL AND "shop_transaction_request"."visit_member_id" IS NULL) OR ("shop_transaction_request"."visit_id" IS NOT NULL AND "shop_transaction_request"."visit_member_id" IS NOT NULL)),
	CONSTRAINT "shop_transaction_request_override_valid" CHECK (("shop_transaction_request"."transaction_override" = false AND "shop_transaction_request"."transaction_override_reason" = '') OR ("shop_transaction_request"."transaction_override" = true AND length(trim("shop_transaction_request"."transaction_override_reason")) > 0)),
	CONSTRAINT "shop_transaction_request_text_lengths_valid" CHECK (length("shop_transaction_request"."transaction_override_reason") <= 1000 AND length("shop_transaction_request"."narrative_note") <= 1000 AND length("shop_transaction_request"."resolution_reason") <= 1000),
	CONSTRAINT "shop_transaction_request_lifecycle_valid" CHECK (("shop_transaction_request"."status" IN ('pending','owner-review') AND "shop_transaction_request"."resolved_at" IS NULL AND "shop_transaction_request"."resolved_by_user_id" IS NULL AND "shop_transaction_request"."resolution_reason" = '') OR ("shop_transaction_request"."status" IN ('completed','rejected','cancelled') AND "shop_transaction_request"."resolved_at" IS NOT NULL AND "shop_transaction_request"."resolved_by_user_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "shop_transaction_request_line" (
	"id" serial PRIMARY KEY NOT NULL,
	"request_id" integer NOT NULL,
	"offering_id" integer,
	"item_id" integer NOT NULL,
	"item_instance_id" integer,
	"granted_creature_id" integer,
	"creature_character_id" integer,
	"resale_creature_id" integer,
	"fulfillment_kind" text NOT NULL,
	"quantity" integer NOT NULL,
	"quoted_unit_price_credits" double precision NOT NULL,
	"current_unit_price_credits" double precision NOT NULL,
	"item_canonical_id_snapshot" text NOT NULL,
	"item_name_snapshot" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "shop_transaction_request_line_order_uq" UNIQUE("request_id","sort_order"),
	CONSTRAINT "shop_transaction_request_line_fulfillment_valid" CHECK ("shop_transaction_request_line"."fulfillment_kind" IN ('inventory-transfer','service-narrative','creature-transfer')),
	CONSTRAINT "shop_request_line_creature_valid" CHECK ((
      ("shop_transaction_request_line"."fulfillment_kind" = 'creature-transfer' AND "shop_transaction_request_line"."granted_creature_id" IS NOT NULL AND "shop_transaction_request_line"."item_instance_id" IS NULL)
      OR ("shop_transaction_request_line"."fulfillment_kind" <> 'creature-transfer' AND "shop_transaction_request_line"."granted_creature_id" IS NULL AND "shop_transaction_request_line"."creature_character_id" IS NULL AND "shop_transaction_request_line"."resale_creature_id" IS NULL)
    ) AND ("shop_transaction_request_line"."creature_character_id" IS NULL OR "shop_transaction_request_line"."quantity" = 1)
      AND ("shop_transaction_request_line"."resale_creature_id" IS NULL OR "shop_transaction_request_line"."creature_character_id" IS NOT NULL)),
	CONSTRAINT "shop_transaction_request_line_quantity_valid" CHECK ("shop_transaction_request_line"."quantity" > 0 AND ("shop_transaction_request_line"."item_instance_id" IS NULL OR "shop_transaction_request_line"."quantity" = 1)),
	CONSTRAINT "shop_transaction_request_line_prices_valid" CHECK ("shop_transaction_request_line"."quoted_unit_price_credits" >= 0 AND "shop_transaction_request_line"."current_unit_price_credits" >= 0),
	CONSTRAINT "shop_transaction_request_line_identity_nonblank" CHECK (length(trim("shop_transaction_request_line"."item_canonical_id_snapshot")) > 0 AND length(trim("shop_transaction_request_line"."item_name_snapshot")) > 0),
	CONSTRAINT "shop_transaction_request_line_sort_valid" CHECK ("shop_transaction_request_line"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "tabletop_source_use_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"request_id" integer NOT NULL,
	"status" "tabletop_source_use_status" NOT NULL,
	"note" text NOT NULL,
	"actor_user_id" text NOT NULL,
	"actor_kind" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "tabletop_source_use_event_valid" CHECK ("tabletop_source_use_event"."actor_kind" IN ('player','god') AND length(trim("tabletop_source_use_event"."note")) BETWEEN 1 AND 4000)
);
--> statement-breakpoint
CREATE TABLE "tabletop_source_use_request" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"session_id" integer NOT NULL,
	"scene_id" integer,
	"character_id" integer NOT NULL,
	"requested_by_user_id" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"source_json" jsonb NOT NULL,
	"snapshot_json" jsonb NOT NULL,
	"intent" text NOT NULL,
	"status" "tabletop_source_use_status" DEFAULT 'pending' NOT NULL,
	"ruling" text DEFAULT '' NOT NULL,
	"ruled_by_user_id" text,
	"ruled_at" timestamp,
	"result_json" jsonb,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "tabletop_source_use_text_valid" CHECK (length(trim("tabletop_source_use_request"."intent")) BETWEEN 1 AND 2000 AND length(trim("tabletop_source_use_request"."idempotency_key")) BETWEEN 1 AND 100 AND length("tabletop_source_use_request"."ruling") <= 4000),
	CONSTRAINT "tabletop_source_use_json_valid" CHECK (jsonb_typeof("tabletop_source_use_request"."source_json") = 'object' AND "tabletop_source_use_request"."source_json"->>'kind' IN ('spell','item') AND jsonb_typeof("tabletop_source_use_request"."snapshot_json") = 'object' AND ("tabletop_source_use_request"."result_json" IS NULL OR jsonb_typeof("tabletop_source_use_request"."result_json") = 'object')),
	CONSTRAINT "tabletop_source_use_ruling_valid" CHECK (("tabletop_source_use_request"."ruled_at" IS NULL AND "tabletop_source_use_request"."ruled_by_user_id" IS NULL AND "tabletop_source_use_request"."ruling" = '' AND "tabletop_source_use_request"."status" IN ('pending','cancelled')) OR ("tabletop_source_use_request"."ruled_at" IS NOT NULL AND "tabletop_source_use_request"."ruled_by_user_id" IS NOT NULL AND length(trim("tabletop_source_use_request"."ruling")) > 0 AND "tabletop_source_use_request"."status" IN ('approved','rejected','cancelled','completed'))),
	CONSTRAINT "tabletop_source_use_completion_valid" CHECK (("tabletop_source_use_request"."status" = 'completed' AND "tabletop_source_use_request"."result_json" IS NOT NULL AND "tabletop_source_use_request"."completed_at" IS NOT NULL) OR ("tabletop_source_use_request"."status" <> 'completed' AND "tabletop_source_use_request"."result_json" IS NULL AND "tabletop_source_use_request"."completed_at" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "town" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"overview" text DEFAULT '' NOT NULL,
	"location_notes" text DEFAULT '' NOT NULL,
	"god_notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp,
	"archived_by_user_id" text,
	"archive_reason" text DEFAULT '' NOT NULL,
	CONSTRAINT "town_id_campaign_uq" UNIQUE("id","campaign_id"),
	CONSTRAINT "town_name_nonblank" CHECK (length(trim("town"."name")) > 0),
	CONSTRAINT "town_name_length_valid" CHECK (length("town"."name") <= 120),
	CONSTRAINT "town_category_nonblank" CHECK (length(trim("town"."category")) > 0),
	CONSTRAINT "town_category_length_valid" CHECK (length("town"."category") <= 120),
	CONSTRAINT "town_overview_length_valid" CHECK (length("town"."overview") <= 5000),
	CONSTRAINT "town_location_notes_length_valid" CHECK (length("town"."location_notes") <= 1000),
	CONSTRAINT "town_god_notes_length_valid" CHECK (length("town"."god_notes") <= 5000),
	CONSTRAINT "town_archive_state_valid" CHECK ((
        ("town"."archived_at" IS NULL AND "town"."archived_by_user_id" IS NULL AND "town"."archive_reason" = '')
        OR "town"."archived_at" IS NOT NULL
      )),
	CONSTRAINT "town_archive_reason_length_valid" CHECK (length("town"."archive_reason") <= 1000)
);
--> statement-breakpoint
CREATE TABLE "town_npc_association" (
	"id" serial PRIMARY KEY NOT NULL,
	"town_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"npc_character_id" integer NOT NULL,
	"relationship_label" text DEFAULT '' NOT NULL,
	"town_note" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "town_npc_association_town_npc_uq" UNIQUE("town_id","npc_character_id"),
	CONSTRAINT "town_npc_association_relationship_length_valid" CHECK (length("town_npc_association"."relationship_label") <= 160),
	CONSTRAINT "town_npc_association_note_length_valid" CHECK (length("town_npc_association"."town_note") <= 1000),
	CONSTRAINT "town_npc_association_sort_order_valid" CHECK ("town_npc_association"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "town_place" (
	"id" serial PRIMARY KEY NOT NULL,
	"town_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"name" text NOT NULL,
	"category" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"location_notes" text DEFAULT '' NOT NULL,
	"god_notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp,
	"archived_by_user_id" text,
	"archive_reason" text DEFAULT '' NOT NULL,
	CONSTRAINT "town_place_id_town_campaign_uq" UNIQUE("id","town_id","campaign_id"),
	CONSTRAINT "town_place_name_nonblank" CHECK (length(trim("town_place"."name")) > 0),
	CONSTRAINT "town_place_name_length_valid" CHECK (length("town_place"."name") <= 120),
	CONSTRAINT "town_place_category_length_valid" CHECK (length("town_place"."category") <= 120),
	CONSTRAINT "town_place_description_length_valid" CHECK (length("town_place"."description") <= 5000),
	CONSTRAINT "town_place_location_notes_length_valid" CHECK (length("town_place"."location_notes") <= 1000),
	CONSTRAINT "town_place_god_notes_length_valid" CHECK (length("town_place"."god_notes") <= 5000),
	CONSTRAINT "town_place_sort_order_valid" CHECK ("town_place"."sort_order" >= 0),
	CONSTRAINT "town_place_archive_state_valid" CHECK ((
        ("town_place"."archived_at" IS NULL AND "town_place"."archived_by_user_id" IS NULL AND "town_place"."archive_reason" = '')
        OR "town_place"."archived_at" IS NOT NULL
      )),
	CONSTRAINT "town_place_archive_reason_length_valid" CHECK (length("town_place"."archive_reason") <= 1000)
);
--> statement-breakpoint
CREATE TABLE "town_shop_membership" (
	"id" serial PRIMARY KEY NOT NULL,
	"town_id" integer NOT NULL,
	"shop_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"continuity_entrance" boolean DEFAULT false NOT NULL,
	"place_id" integer,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "town_shop_membership_town_shop_uq" UNIQUE("town_id","shop_id"),
	CONSTRAINT "town_shop_membership_sort_order_valid" CHECK ("town_shop_membership"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "transfer_conflict" (
	"run_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"table_name" text NOT NULL,
	"record_key" text NOT NULL,
	"kind" text NOT NULL,
	"detail" text DEFAULT '' NOT NULL,
	CONSTRAINT "transfer_conflict_run_id_position_pk" PRIMARY KEY("run_id","position")
);
--> statement-breakpoint
CREATE TABLE "transfer_record" (
	"table_name" text NOT NULL,
	"record_key" text NOT NULL,
	"checksum" text NOT NULL,
	CONSTRAINT "transfer_record_table_name_record_key_pk" PRIMARY KEY("table_name","record_key")
);
--> statement-breakpoint
CREATE TABLE "transfer_run" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mode" text NOT NULL,
	"source" text NOT NULL,
	"status" text NOT NULL,
	"actor_id" text,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	"recovery" text,
	"report" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "atlas_asset" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"revision" integer NOT NULL,
	"head_version" integer NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "atlas_asset_valid" CHECK ("atlas_asset"."revision">0 AND "atlas_asset"."head_version">0)
);
--> statement-breakpoint
CREATE TABLE "atlas_asset_version" (
	"asset_id" text NOT NULL,
	"version" integer NOT NULL,
	"metadata" jsonb NOT NULL,
	"filename" text NOT NULL,
	"format" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"bytes" integer NOT NULL,
	"objects" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "atlas_asset_version_asset_id_version_pk" PRIMARY KEY("asset_id","version"),
	CONSTRAINT "atlas_asset_version_valid" CHECK ("atlas_asset_version"."version">0 AND "atlas_asset_version"."width">0 AND "atlas_asset_version"."height">0 AND "atlas_asset_version"."width"<=8192 AND "atlas_asset_version"."height"<=8192 AND "atlas_asset_version"."width"::bigint*"atlas_asset_version"."height"<=16777216 AND "atlas_asset_version"."bytes" BETWEEN 1 AND 8388608 AND "atlas_asset_version"."format" IN ('png','jpeg','webp') AND jsonb_typeof("atlas_asset_version"."objects")='array')
);
--> statement-breakpoint
CREATE TABLE "world_calendar_adoption" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"version_id" text NOT NULL,
	"label" text NOT NULL,
	"period" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"archived_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "calendar_adoption_world_uq" UNIQUE("id","world_id"),
	CONSTRAINT "calendar_adoption_valid" CHECK ("world_calendar_adoption"."revision">0 and length(trim("world_calendar_adoption"."label")) between 1 and 160 and coalesce("world_calendar_adoption"."period"->'time'->>'scale'='world-year' and "world_calendar_adoption"."period"->'time'->>'version'='1',false))
);
--> statement-breakpoint
CREATE TABLE "world_calendar_anchor" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"calendar_date" jsonb NOT NULL,
	"elapsed_day" text NOT NULL,
	CONSTRAINT "world_calendar_anchor_version_world_uq" UNIQUE("version_id","world_id"),
	CONSTRAINT "calendar_anchor_valid" CHECK ("world_calendar_anchor"."elapsed_day" ~ '^(0|-?[1-9][0-9]{0,19})$' and coalesce(jsonb_typeof("world_calendar_anchor"."calendar_date")='object' and "world_calendar_anchor"."calendar_date" ?& array['year','month','day'],false))
);
--> statement-breakpoint
CREATE TABLE "world_calendar_entry_date" (
	"entry_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"start_version_id" text NOT NULL,
	"end_version_id" text,
	"source" jsonb NOT NULL,
	CONSTRAINT "calendar_entry_date_valid" CHECK (coalesce("world_calendar_entry_date"."source"->>'version'='1' and "world_calendar_entry_date"."source"->'start'->>'versionId'="world_calendar_entry_date"."start_version_id" and "world_calendar_entry_date"."source"->'start'->>'elapsedDay' ~ '^(0|-?[1-9][0-9]{0,19})$' and case "world_calendar_entry_date"."source"->>'kind' when 'known' then "world_calendar_entry_date"."end_version_id" is null and not ("world_calendar_entry_date"."source" ? 'end') when 'approximate' then "world_calendar_entry_date"."end_version_id" is null and not ("world_calendar_entry_date"."source" ? 'end') when 'window' then "world_calendar_entry_date"."end_version_id"="world_calendar_entry_date"."source"->'end'->>'versionId' and ("world_calendar_entry_date"."source"->'end'->>'elapsedDay')::numeric>=("world_calendar_entry_date"."source"->'start'->>'elapsedDay')::numeric when 'duration' then "world_calendar_entry_date"."end_version_id"="world_calendar_entry_date"."source"->'end'->>'versionId' and ("world_calendar_entry_date"."source"->'end'->>'elapsedDay')::numeric>=("world_calendar_entry_date"."source"->'start'->>'elapsedDay')::numeric else false end,false))
);
--> statement-breakpoint
CREATE TABLE "world_calendar_history" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"period" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "calendar_history_valid" CHECK ("world_calendar_history"."revision">0 and coalesce(jsonb_typeof("world_calendar_history"."period")='object' and "world_calendar_history"."period"->'time'->>'version'='1' and "world_calendar_history"."period"->'time'->>'scale'='world-year',false))
);
--> statement-breakpoint
CREATE TABLE "world_calendar_reform" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"name" text NOT NULL,
	"predecessor_id" text NOT NULL,
	"successor_id" text NOT NULL,
	"effective_time" jsonb NOT NULL,
	"reason" text NOT NULL,
	"details" text NOT NULL,
	"entry_id" text,
	"cutover" jsonb,
	"revision" integer DEFAULT 1 NOT NULL,
	"archived_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "calendar_reform_valid" CHECK ("world_calendar_reform"."revision">0 and "world_calendar_reform"."predecessor_id"<>"world_calendar_reform"."successor_id" and length(trim("world_calendar_reform"."name")) between 1 and 160 and length(trim("world_calendar_reform"."reason")) between 1 and 4000 and coalesce("world_calendar_reform"."effective_time"->>'version'='1' and "world_calendar_reform"."effective_time"->>'scale'='world-year',false) and ("world_calendar_reform"."cutover" is null or coalesce("world_calendar_reform"."cutover"->'before'->>'versionId'="world_calendar_reform"."predecessor_id" and "world_calendar_reform"."cutover"->'after'->>'versionId'="world_calendar_reform"."successor_id" and ("world_calendar_reform"."cutover"->'after'->>'elapsedDay')::numeric=("world_calendar_reform"."cutover"->'before'->>'elapsedDay')::numeric+1,false)))
);
--> statement-breakpoint
CREATE TABLE "world_day_reference" (
	"world_id" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"description" text NOT NULL,
	CONSTRAINT "world_day_reference_valid" CHECK (length(trim("world_day_reference"."label")) between 1 and 160 and length(trim("world_day_reference"."description")) between 1 and 4000)
);
--> statement-breakpoint
CREATE TABLE "world_calendar" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"context" text DEFAULT '' NOT NULL,
	"visibility" text DEFAULT 'ordinary' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp,
	CONSTRAINT "world_calendar_id_world_uq" UNIQUE("id","world_id"),
	CONSTRAINT "world_calendar_valid" CHECK (length(trim("world_calendar"."name")) BETWEEN 1 AND 160 AND "world_calendar"."revision">0 AND "world_calendar"."visibility" in ('ordinary','protected'))
);
--> statement-breakpoint
CREATE TABLE "world_calendar_preference" (
	"world_id" text PRIMARY KEY NOT NULL,
	"default_version_id" text
);
--> statement-breakpoint
CREATE TABLE "world_calendar_version" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"calendar_id" text NOT NULL,
	"title" text NOT NULL,
	"rules" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp,
	CONSTRAINT "world_calendar_version_id_world_uq" UNIQUE("id","world_id"),
	CONSTRAINT "world_calendar_version_valid" CHECK (length(trim("world_calendar_version"."title")) BETWEEN 1 AND 160 AND "world_calendar_version"."revision">0 AND coalesce(jsonb_typeof("world_calendar_version"."rules")='object' AND "world_calendar_version"."rules"->>'version'='1',false))
);
--> statement-breakpoint
CREATE TABLE "world_authoring_selection" (
	"user_id" text PRIMARY KEY NOT NULL,
	"context_id" text,
	"viewing_year" bigint,
	"revision" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "world_authoring_selection_valid" CHECK ("world_authoring_selection"."revision" >= 0 and ("world_authoring_selection"."viewing_year" is null or ("world_authoring_selection"."context_id" is not null and abs("world_authoring_selection"."viewing_year") <= 1000000000000)))
);
--> statement-breakpoint
CREATE TABLE "world_campaign_context" (
	"id" text PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"world_id" text NOT NULL,
	"timeline_id" text NOT NULL,
	"creator_id" text NOT NULL,
	"starting_year" bigint,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"removed_at" timestamp,
	CONSTRAINT "world_campaign_context_identity_uq" UNIQUE("campaign_id","world_id","timeline_id"),
	CONSTRAINT "world_campaign_context_campaign_uq" UNIQUE("id","campaign_id"),
	CONSTRAINT "world_campaign_context_valid" CHECK ("world_campaign_context"."revision" > 0 and ("world_campaign_context"."starting_year" is null or abs("world_campaign_context"."starting_year") <= 1000000000000))
);
--> statement-breakpoint
CREATE TABLE "world_campaign_context_change" (
	"id" serial PRIMARY KEY NOT NULL,
	"context_id" text NOT NULL,
	"actor_id" text NOT NULL,
	"action" text NOT NULL,
	"snapshot" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "world_campaign_context_change_valid" CHECK ("world_campaign_context_change"."action" in ('link','edit','remove','restore','home') and jsonb_typeof("world_campaign_context_change"."snapshot") = 'object')
);
--> statement-breakpoint
CREATE TABLE "world_campaign_home" (
	"campaign_id" integer PRIMARY KEY NOT NULL,
	"context_id" text,
	"revision" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "world_campaign_home_revision_valid" CHECK ("world_campaign_home"."revision" > 0)
);
--> statement-breakpoint
CREATE TABLE "world_access_audit" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"actor_id" text NOT NULL,
	"target_id" text,
	"action" text NOT NULL,
	"request_id" text NOT NULL,
	"input_hash" text NOT NULL,
	"outcome" text NOT NULL,
	"before_state" jsonb,
	"after_state" jsonb,
	"result" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_access_audit_request" UNIQUE("world_id","actor_id","request_id"),
	CONSTRAINT "world_access_audit_outcome" CHECK ("world_access_audit"."outcome" in ('accepted','denied')),
	CONSTRAINT "world_access_audit_hash" CHECK ("world_access_audit"."input_hash" ~ '^[a-f0-9]{64}$')
);
--> statement-breakpoint
CREATE TABLE "world_editor_lease" (
	"world_id" text PRIMARY KEY NOT NULL,
	"fence" bigint DEFAULT 0 NOT NULL,
	"holder_id" text,
	"session_id" text,
	"client_id" text,
	"token_hash" text,
	"expires_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_editor_lease_fence" CHECK ("world_editor_lease"."fence">=0 and "world_editor_lease"."fence"<9007199254740991),
	CONSTRAINT "world_editor_lease_identity" CHECK (("world_editor_lease"."holder_id" is null and "world_editor_lease"."session_id" is null and "world_editor_lease"."client_id" is null and "world_editor_lease"."token_hash" is null and "world_editor_lease"."expires_at" is null) or ("world_editor_lease"."holder_id" is not null and "world_editor_lease"."session_id" is not null and "world_editor_lease"."client_id" is not null and "world_editor_lease"."token_hash" is not null and "world_editor_lease"."token_hash" ~ '^[a-f0-9]{64}$' and "world_editor_lease"."expires_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "world_access_invitation" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"inviter_id" text NOT NULL,
	"invitee_id" text NOT NULL,
	"world_name" text NOT NULL,
	"inviter_name" text NOT NULL,
	"role" text NOT NULL,
	"scopes" jsonb NOT NULL,
	"protected_content" boolean DEFAULT false NOT NULL,
	"state" text DEFAULT 'pending' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "world_access_invitation_world_identity" UNIQUE("world_id","id","invitee_id"),
	CONSTRAINT "world_access_invitation_scopes" CHECK (jsonb_typeof("world_access_invitation"."scopes")='array' and jsonb_array_length("world_access_invitation"."scopes") between 1 and 17 and "world_access_invitation"."scopes" <@ '["overview","history","timekeeping","peoples","individuals","politics","organizations","cosmology","stories","settlements","atlas","interiors","underground","craft","appearances","assets","campaigns"]'::jsonb and (not ("world_access_invitation"."scopes" @> '["appearances"]'::jsonb) or "world_access_invitation"."scopes" @> '["history"]'::jsonb)),
	CONSTRAINT "world_access_invitation_role" CHECK ("world_access_invitation"."role" in ('viewer','editor')),
	CONSTRAINT "world_access_invitation_state" CHECK ("world_access_invitation"."state" in ('pending','accepted','declined','revoked','expired')),
	CONSTRAINT "world_access_invitation_revision" CHECK ("world_access_invitation"."revision">0),
	CONSTRAINT "world_access_invitation_expiry" CHECK ("world_access_invitation"."expires_at">"world_access_invitation"."created_at")
);
--> statement-breakpoint
CREATE TABLE "world_access_participant" (
	"world_id" text NOT NULL,
	"user_id" text NOT NULL,
	"invitation_id" text NOT NULL,
	"role" text NOT NULL,
	"scopes" jsonb NOT NULL,
	"protected_content" boolean DEFAULT false NOT NULL,
	"state" text DEFAULT 'active' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"granted_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"requested_at" timestamp with time zone,
	"control_request_id" text,
	"request_client_id" text,
	"request_session_id" text,
	"request_token_hash" text,
	CONSTRAINT "world_access_participant_world_id_user_id_pk" PRIMARY KEY("world_id","user_id"),
	CONSTRAINT "world_access_participant_scopes" CHECK (jsonb_typeof("world_access_participant"."scopes")='array' and jsonb_array_length("world_access_participant"."scopes") between 1 and 17 and "world_access_participant"."scopes" <@ '["overview","history","timekeeping","peoples","individuals","politics","organizations","cosmology","stories","settlements","atlas","interiors","underground","craft","appearances","assets","campaigns"]'::jsonb and (not ("world_access_participant"."scopes" @> '["appearances"]'::jsonb) or "world_access_participant"."scopes" @> '["history"]'::jsonb)),
	CONSTRAINT "world_access_participant_role" CHECK ("world_access_participant"."role" in ('viewer','editor')),
	CONSTRAINT "world_access_participant_state" CHECK ("world_access_participant"."state" in ('active','suspended','revoked')),
	CONSTRAINT "world_access_participant_revision" CHECK ("world_access_participant"."revision">0),
	CONSTRAINT "world_access_participant_control_request" CHECK (("world_access_participant"."control_request_id" is null and "world_access_participant"."requested_at" is null and "world_access_participant"."request_client_id" is null and "world_access_participant"."request_session_id" is null and "world_access_participant"."request_token_hash" is null) or ("world_access_participant"."control_request_id" is not null and "world_access_participant"."requested_at" is not null and "world_access_participant"."request_client_id" is not null and "world_access_participant"."request_session_id" is not null and "world_access_participant"."request_token_hash" is not null and "world_access_participant"."request_token_hash" ~ '^[a-f0-9]{64}$'))
);
--> statement-breakpoint
CREATE TABLE "world_campaign_continuity" (
	"context_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"release_id" text NOT NULL,
	"classification" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"divergence_year" text,
	"divergence_event" text NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_campaign_continuity_world_id_unique" UNIQUE("world_id"),
	CONSTRAINT "world_continuity_classification" CHECK ("world_campaign_continuity"."classification" in ('primary','alternate-timeline','alternate-reality','independent')),
	CONSTRAINT "world_continuity_valid" CHECK ("world_campaign_continuity"."revision">0 and length(trim("world_campaign_continuity"."name")) between 1 and 160 and length("world_campaign_continuity"."description")<=4000)
);
--> statement-breakpoint
CREATE TABLE "world_continuity_operation" (
	"id" text PRIMARY KEY NOT NULL,
	"actor_id" text NOT NULL,
	"campaign_id" integer NOT NULL,
	"context_id" text NOT NULL,
	"request_id" text NOT NULL,
	"input_hash" text NOT NULL,
	"action" text NOT NULL,
	"result" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_continuity_request" UNIQUE("actor_id","request_id"),
	CONSTRAINT "world_continuity_operation_hash" CHECK ("world_continuity_operation"."input_hash" ~ '^[a-f0-9]{64}$')
);
--> statement-breakpoint
CREATE TABLE "world_continuity_preview" (
	"id" text PRIMARY KEY NOT NULL,
	"actor_id" text NOT NULL,
	"campaign_id" integer,
	"release_id" text NOT NULL,
	"input_hash" text NOT NULL,
	"config" jsonb NOT NULL,
	"entitlement" jsonb NOT NULL,
	"summary" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_continuity_preview_hash" CHECK ("world_continuity_preview"."input_hash" ~ '^[a-f0-9]{64}$')
);
--> statement-breakpoint
CREATE TABLE "world_continuity_record" (
	"context_id" text NOT NULL,
	"source_key" text NOT NULL,
	"table_name" text NOT NULL,
	"unit_key" text NOT NULL,
	"local_key" jsonb NOT NULL,
	"release_id" text NOT NULL,
	"source_hash" text NOT NULL,
	"local_hash" text NOT NULL,
	CONSTRAINT "world_continuity_record_context_id_source_key_pk" PRIMARY KEY("context_id","source_key")
);
--> statement-breakpoint
CREATE TABLE "world_source_blob" (
	"hash" text PRIMARY KEY NOT NULL,
	"payload" jsonb NOT NULL,
	"bytes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_source_blob_hash" CHECK ("world_source_blob"."hash" ~ '^[a-f0-9]{64}$'),
	CONSTRAINT "world_source_blob_bytes" CHECK ("world_source_blob"."bytes" between 2 and 33554432)
);
--> statement-breakpoint
CREATE TABLE "world_source_record" (
	"release_id" text NOT NULL,
	"key" text NOT NULL,
	"table_name" text NOT NULL,
	"unit_key" text NOT NULL,
	"family" text NOT NULL,
	"source_key" jsonb NOT NULL,
	"hash" text NOT NULL,
	"dependencies" jsonb NOT NULL,
	"reference_only" boolean DEFAULT false NOT NULL,
	CONSTRAINT "world_source_record_release_id_key_pk" PRIMARY KEY("release_id","key")
);
--> statement-breakpoint
CREATE TABLE "world_source_release" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"timeline_id" text NOT NULL,
	"owner_id" text NOT NULL,
	"actor_id" text NOT NULL,
	"request_id" text NOT NULL,
	"input_hash" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"timeline_name" text NOT NULL,
	"scope" text NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	"content_hash" text NOT NULL,
	"record_count" integer NOT NULL,
	"bytes" integer NOT NULL,
	"counts" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_source_request" UNIQUE("actor_id","request_id"),
	CONSTRAINT "world_source_identity" UNIQUE("world_id","id"),
	CONSTRAINT "world_source_scope" CHECK ("world_source_release"."scope" in ('ordinary','protected')),
	CONSTRAINT "world_source_hashes" CHECK ("world_source_release"."content_hash" ~ '^[a-f0-9]{64}$' and "world_source_release"."input_hash" ~ '^[a-f0-9]{64}$'),
	CONSTRAINT "world_source_limits" CHECK ("world_source_release"."record_count" between 0 and 20000 and "world_source_release"."bytes" between 0 and 33554432)
);
--> statement-breakpoint
CREATE TABLE "world_continuity_unit" (
	"context_id" text NOT NULL,
	"unit_key" text NOT NULL,
	"release_id" text NOT NULL,
	"source_hash" text NOT NULL,
	"local_hash" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_continuity_unit_context_id_unit_key_pk" PRIMARY KEY("context_id","unit_key"),
	CONSTRAINT "world_continuity_unit_source_hash" CHECK ("world_continuity_unit"."source_hash" ~ '^[a-f0-9]{64}$')
);
--> statement-breakpoint
CREATE TABLE "world_gameplay_mapping" (
	"context_id" text NOT NULL,
	"campaign_id" integer NOT NULL,
	"world_id" text NOT NULL,
	"family" text NOT NULL,
	"definition_id" text NOT NULL,
	"definition_hash" text NOT NULL,
	"actor_id" text NOT NULL,
	"town_id" integer,
	"shop_id" integer,
	"place_id" integer,
	"npc_id" integer,
	"offering_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_gameplay_mapping_context_id_family_definition_id_pk" PRIMARY KEY("context_id","family","definition_id"),
	CONSTRAINT "world_gameplay_mapping_target" CHECK (num_nonnulls("world_gameplay_mapping"."town_id","world_gameplay_mapping"."shop_id","world_gameplay_mapping"."place_id","world_gameplay_mapping"."npc_id","world_gameplay_mapping"."offering_id")=1 and (("world_gameplay_mapping"."family"='town' and "world_gameplay_mapping"."town_id" is not null) or ("world_gameplay_mapping"."family"='shop' and "world_gameplay_mapping"."shop_id" is not null) or ("world_gameplay_mapping"."family"='place' and "world_gameplay_mapping"."place_id" is not null) or ("world_gameplay_mapping"."family"='npc' and "world_gameplay_mapping"."npc_id" is not null) or ("world_gameplay_mapping"."family"='offering' and "world_gameplay_mapping"."offering_id" is not null)) and "world_gameplay_mapping"."definition_hash" ~ '^[a-f0-9]{64}$')
);
--> statement-breakpoint
CREATE TABLE "world_geography" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"parent_id" text,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"kind" text NOT NULL,
	"context" text DEFAULT 'place' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp,
	CONSTRAINT "world_geography_id_world_uq" UNIQUE("id","world_id"),
	CONSTRAINT "world_geography_context_valid" CHECK ("world_geography"."context" IN ('place','region','local area','settlement','building site','interior','dungeon','dungeon level') AND ("world_geography"."kind"='location' OR "world_geography"."context"='place')),
	CONSTRAINT "world_geography_valid" CHECK (length(trim("world_geography"."name")) BETWEEN 1 AND 160 AND length("world_geography"."description") <= 12000 AND "world_geography"."kind" IN ('continent','island','location') AND "world_geography"."revision" > 0 AND ("world_geography"."parent_id" IS NULL OR "world_geography"."parent_id" <> "world_geography"."id"))
);
--> statement-breakpoint
CREATE TABLE "world_content" (
	"world_id" text NOT NULL,
	"kind" text NOT NULL,
	"record_id" text NOT NULL,
	"playable" boolean DEFAULT false NOT NULL,
	CONSTRAINT "world_content_world_id_kind_record_id_pk" PRIMARY KEY("world_id","kind","record_id"),
	CONSTRAINT "world_content_kind" CHECK ("world_content"."kind" in ('race','creature','item','system')),
	CONSTRAINT "world_content_playable" CHECK (not "world_content"."playable" or "world_content"."kind" = 'race')
);
--> statement-breakpoint
CREATE TABLE "world_content_moment" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "world_content_moment_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"world_id" text NOT NULL,
	"kind" text NOT NULL,
	"record_id" text NOT NULL,
	"entry_id" text NOT NULL,
	"what" text NOT NULL,
	CONSTRAINT "world_content_moment_once" UNIQUE("world_id","kind","record_id","entry_id"),
	CONSTRAINT "world_content_moment_what" CHECK ("world_content_moment"."what" in ('appeared','discovered','vanished','returned','other'))
);
--> statement-breakpoint
CREATE TABLE "world_library" (
	"world_id" text PRIMARY KEY NOT NULL,
	"item_tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"skill_exclusions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"currency" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "world_link_head" (
	"world_id" text NOT NULL,
	"timeline_id" text NOT NULL,
	"link_id" text NOT NULL,
	"version_id" text NOT NULL,
	"revision" integer NOT NULL,
	"mode" text NOT NULL,
	CONSTRAINT "world_link_head_timeline_id_link_id_pk" PRIMARY KEY("timeline_id","link_id"),
	CONSTRAINT "world_link_head_valid" CHECK ("world_link_head"."revision">0 and "world_link_head"."mode" in ('authored','inherited','interpretation','excluded'))
);
--> statement-breakpoint
CREATE TABLE "world_link_identity" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"kind" text NOT NULL,
	"origin_timeline_id" text NOT NULL,
	"creator_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "world_link_identity_world_uq" UNIQUE("id","world_id"),
	CONSTRAINT "world_link_kind_valid" CHECK ("world_link_identity"."kind" ='society-time')
);
--> statement-breakpoint
CREATE TABLE "world_link_version" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"link_id" text NOT NULL,
	"timeline_id" text NOT NULL,
	"author_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"lore_id" text NOT NULL,
	"lore_version_id" text NOT NULL,
	"calendar_id" text,
	"calendar_version_id" text,
	"dating_system_id" text,
	"adoption_id" text,
	"archived" boolean DEFAULT false NOT NULL,
	"draft" jsonb NOT NULL,
	"source" jsonb NOT NULL,
	CONSTRAINT "world_link_version_identity_uq" UNIQUE("id","world_id","link_id"),
	CONSTRAINT "world_link_version_valid" CHECK (world_link_content_valid("world_link_version"."draft","world_link_version"."source","world_link_version"."lore_id","world_link_version"."lore_version_id","world_link_version"."calendar_id","world_link_version"."calendar_version_id","world_link_version"."dating_system_id","world_link_version"."adoption_id"))
);
--> statement-breakpoint
CREATE TABLE "world_agreement_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'agreement' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"aliases" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"terms" text DEFAULT '' NOT NULL,
	"obligations" text DEFAULT '' NOT NULL,
	"status" text DEFAULT '' NOT NULL,
	"amendments" text DEFAULT '' NOT NULL,
	"interpretations" text DEFAULT '' NOT NULL,
	"provenance" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_agreement_valid" CHECK ("world_agreement_version"."family"='agreement' and length(trim("world_agreement_version"."name")) between 1 and 160),
	CONSTRAINT "agreement_protected_fields_valid" CHECK (world_lore_fields_valid("world_agreement_version"."protected_fields", array['description','aliases','classification','terms','obligations','status','amendments','interpretations','provenance']))
);
--> statement-breakpoint
CREATE TABLE "world_appointment_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'appointment' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"status" text DEFAULT '' NOT NULL,
	"selection" text DEFAULT '' NOT NULL,
	"authority" text DEFAULT '' NOT NULL,
	"succession" text DEFAULT '' NOT NULL,
	"evidence" text DEFAULT '' NOT NULL,
	"interpretation" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_appointment_valid" CHECK ("world_appointment_version"."family"='appointment' and length(trim("world_appointment_version"."name")) between 1 and 160),
	CONSTRAINT "appointment_protected_fields_valid" CHECK (world_lore_fields_valid("world_appointment_version"."protected_fields", array['description','classification','status','selection','authority','succession','evidence','interpretation']))
);
--> statement-breakpoint
CREATE TABLE "world_assignment_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'assignment' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"status" text DEFAULT '' NOT NULL,
	"selection" text DEFAULT '' NOT NULL,
	"authority" text DEFAULT '' NOT NULL,
	"succession" text DEFAULT '' NOT NULL,
	"provenance" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_assignment_valid" CHECK ("world_assignment_version"."family"='assignment' and length(trim("world_assignment_version"."name")) between 1 and 160),
	CONSTRAINT "assignment_protected_fields_valid" CHECK (world_lore_fields_valid("world_assignment_version"."protected_fields", array['description','classification','status','selection','authority','succession','provenance']))
);
--> statement-breakpoint
CREATE TABLE "world_belief_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'belief' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"claims" text DEFAULT '' NOT NULL,
	"interpretations" text DEFAULT '' NOT NULL,
	"perspective" text DEFAULT '' NOT NULL,
	"origins" text DEFAULT '' NOT NULL,
	"expression" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	CONSTRAINT "lore_belief_valid" CHECK ("world_belief_version"."family"='belief' and length(trim("world_belief_version"."name")) between 1 and 160)
);
--> statement-breakpoint
CREATE TABLE "world_celestial_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'celestial' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"aliases" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"appearance" text DEFAULT '' NOT NULL,
	"composition" text DEFAULT '' NOT NULL,
	"scale" text DEFAULT '' NOT NULL,
	"shape" text DEFAULT '' NOT NULL,
	"mass" text DEFAULT '' NOT NULL,
	"gravity" text DEFAULT '' NOT NULL,
	"atmosphere" text DEFAULT '' NOT NULL,
	"surface" text DEFAULT '' NOT NULL,
	"temperature" text DEFAULT '' NOT NULL,
	"rotation" text DEFAULT '' NOT NULL,
	"orbit" text DEFAULT '' NOT NULL,
	"satellites" text DEFAULT '' NOT NULL,
	"rings" text DEFAULT '' NOT NULL,
	"features" text DEFAULT '' NOT NULL,
	"habitability" text DEFAULT '' NOT NULL,
	"life" text DEFAULT '' NOT NULL,
	"extraordinary" text DEFAULT '' NOT NULL,
	"development" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_celestial_valid" CHECK ("world_celestial_version"."family"='celestial' and length(trim("world_celestial_version"."name")) between 1 and 160),
	CONSTRAINT "celestial_protected_fields_valid" CHECK (world_lore_fields_valid("world_celestial_version"."protected_fields", array['description','aliases','classification','appearance','composition','scale','shape','mass','gravity','atmosphere','surface','temperature','rotation','orbit','satellites','rings','features','habitability','life','extraordinary','development']))
);
--> statement-breakpoint
CREATE TABLE "world_civilization_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'civilization' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"foundations" text DEFAULT '' NOT NULL,
	"institutions" text DEFAULT '' NOT NULL,
	"knowledge" text DEFAULT '' NOT NULL,
	"achievements" text DEFAULT '' NOT NULL,
	"economy" text DEFAULT '' NOT NULL,
	"interactions" text DEFAULT '' NOT NULL,
	"transformations" text DEFAULT '' NOT NULL,
	"decline" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	CONSTRAINT "lore_civilization_valid" CHECK ("world_civilization_version"."family"='civilization' and length(trim("world_civilization_version"."name")) between 1 and 160)
);
--> statement-breakpoint
CREATE TABLE "world_claim_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'claim' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"jurisdiction" text DEFAULT '' NOT NULL,
	"status" text DEFAULT '' NOT NULL,
	"authority" text DEFAULT '' NOT NULL,
	"evidence" text DEFAULT '' NOT NULL,
	"interpretation" text DEFAULT '' NOT NULL,
	"administration" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_claim_valid" CHECK ("world_claim_version"."family"='claim' and length(trim("world_claim_version"."name")) between 1 and 160),
	CONSTRAINT "claim_protected_fields_valid" CHECK (world_lore_fields_valid("world_claim_version"."protected_fields", array['description','classification','jurisdiction','status','authority','evidence','interpretation','administration']))
);
--> statement-breakpoint
CREATE TABLE "world_conflict_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'conflict' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"causes" text DEFAULT '' NOT NULL,
	"coalitions" text DEFAULT '' NOT NULL,
	"theaters" text DEFAULT '' NOT NULL,
	"leadership" text DEFAULT '' NOT NULL,
	"developments" text DEFAULT '' NOT NULL,
	"territory" text DEFAULT '' NOT NULL,
	"consequences" text DEFAULT '' NOT NULL,
	"settlement" text DEFAULT '' NOT NULL,
	"outcome" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_conflict_valid" CHECK ("world_conflict_version"."family"='conflict' and length(trim("world_conflict_version"."name")) between 1 and 160),
	CONSTRAINT "conflict_protected_fields_valid" CHECK (world_lore_fields_valid("world_conflict_version"."protected_fields", array['description','classification','causes','coalitions','theaters','leadership','developments','territory','consequences','settlement','outcome']))
);
--> statement-breakpoint
CREATE TABLE "world_cosmic_connection_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'cosmicConnection' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"relationship_type" text DEFAULT '' NOT NULL,
	"conditions" text DEFAULT '' NOT NULL,
	"reliability" text DEFAULT '' NOT NULL,
	"interpretations" text DEFAULT '' NOT NULL,
	"provenance" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_cosmicConnection_valid" CHECK ("world_cosmic_connection_version"."family"='cosmicConnection' and length(trim("world_cosmic_connection_version"."name")) between 1 and 160),
	CONSTRAINT "cosmic_connection_protected_fields_valid" CHECK (world_lore_fields_valid("world_cosmic_connection_version"."protected_fields", array['description','classification','relationshipType','conditions','reliability','interpretations','provenance']))
);
--> statement-breakpoint
CREATE TABLE "world_cosmic_framework_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'cosmicFramework' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"aliases" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"nature" text DEFAULT '' NOT NULL,
	"extent" text DEFAULT '' NOT NULL,
	"structure" text DEFAULT '' NOT NULL,
	"space" text DEFAULT '' NOT NULL,
	"time" text DEFAULT '' NOT NULL,
	"matter" text DEFAULT '' NOT NULL,
	"consciousness" text DEFAULT '' NOT NULL,
	"magic" text DEFAULT '' NOT NULL,
	"origins" text DEFAULT '' NOT NULL,
	"development" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_cosmicFramework_valid" CHECK ("world_cosmic_framework_version"."family"='cosmicFramework' and length(trim("world_cosmic_framework_version"."name")) between 1 and 160),
	CONSTRAINT "cosmic_framework_protected_fields_valid" CHECK (world_lore_fields_valid("world_cosmic_framework_version"."protected_fields", array['description','aliases','classification','nature','extent','structure','space','time','matter','consciousness','magic','origins','development']))
);
--> statement-breakpoint
CREATE TABLE "world_cosmic_principle_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'cosmicPrinciple' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"statement" text DEFAULT '' NOT NULL,
	"scope" text DEFAULT '' NOT NULL,
	"conditions" text DEFAULT '' NOT NULL,
	"exceptions" text DEFAULT '' NOT NULL,
	"interpretations" text DEFAULT '' NOT NULL,
	"provenance" text DEFAULT '' NOT NULL,
	"development" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_cosmicPrinciple_valid" CHECK ("world_cosmic_principle_version"."family"='cosmicPrinciple' and length(trim("world_cosmic_principle_version"."name")) between 1 and 160),
	CONSTRAINT "cosmic_principle_protected_fields_valid" CHECK (world_lore_fields_valid("world_cosmic_principle_version"."protected_fields", array['description','classification','statement','scope','conditions','exceptions','interpretations','provenance','development']))
);
--> statement-breakpoint
CREATE TABLE "world_culture_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'culture' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"identity" text DEFAULT '' NOT NULL,
	"values" text DEFAULT '' NOT NULL,
	"customs" text DEFAULT '' NOT NULL,
	"social" text DEFAULT '' NOT NULL,
	"arts" text DEFAULT '' NOT NULL,
	"knowledge" text DEFAULT '' NOT NULL,
	"extraordinary" text DEFAULT '' NOT NULL,
	"perspectives" text DEFAULT '' NOT NULL,
	"exchange" text DEFAULT '' NOT NULL,
	"transformations" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	CONSTRAINT "lore_culture_valid" CHECK ("world_culture_version"."family"='culture' and length(trim("world_culture_version"."name")) between 1 and 160)
);
--> statement-breakpoint
CREATE TABLE "world_government_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'government' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"aliases" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"foundations" text DEFAULT '' NOT NULL,
	"legitimacy" text DEFAULT '' NOT NULL,
	"philosophy" text DEFAULT '' NOT NULL,
	"authority" text DEFAULT '' NOT NULL,
	"laws" text DEFAULT '' NOT NULL,
	"decisions" text DEFAULT '' NOT NULL,
	"selection" text DEFAULT '' NOT NULL,
	"succession" text DEFAULT '' NOT NULL,
	"reform" text DEFAULT '' NOT NULL,
	"influences" text DEFAULT '' NOT NULL,
	"revenue" text DEFAULT '' NOT NULL,
	"economy" text DEFAULT '' NOT NULL,
	"infrastructure" text DEFAULT '' NOT NULL,
	"military" text DEFAULT '' NOT NULL,
	"communities" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_government_valid" CHECK ("world_government_version"."family"='government' and length(trim("world_government_version"."name")) between 1 and 160),
	CONSTRAINT "government_protected_fields_valid" CHECK (world_lore_fields_valid("world_government_version"."protected_fields", array['description','aliases','classification','foundations','legitimacy','philosophy','authority','laws','decisions','selection','succession','reform','influences','revenue','economy','infrastructure','military','communities']))
);
--> statement-breakpoint
CREATE TABLE "world_history_version_entity" (
	"version_id" text NOT NULL,
	"world_id" text NOT NULL,
	"entry_id" text NOT NULL,
	"target_id" text NOT NULL,
	"lore_id" text,
	"geography_id" text,
	"event_type" text NOT NULL,
	"entity_category" text NOT NULL,
	CONSTRAINT "world_history_version_entity_version_id_target_id_pk" PRIMARY KEY("version_id","target_id"),
	CONSTRAINT "history_entity_target_valid" CHECK (coalesce(length(trim("world_history_version_entity"."entity_category")) between 1 and 160 and length(trim("world_history_version_entity"."event_type")) between 1 and 160 and (("world_history_version_entity"."lore_id"="world_history_version_entity"."target_id" and "world_history_version_entity"."geography_id" is null) or ("world_history_version_entity"."geography_id"="world_history_version_entity"."target_id" and "world_history_version_entity"."lore_id" is null)),false))
);
--> statement-breakpoint
CREATE TABLE "world_individual_name" (
	"version_id" text NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'individual' NOT NULL,
	"id" text NOT NULL,
	"position" integer NOT NULL,
	"protected" boolean DEFAULT false NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"meaning" text DEFAULT '' NOT NULL,
	"perspective" text DEFAULT '' NOT NULL,
	"historical_time" jsonb NOT NULL,
	CONSTRAINT "world_individual_name_version_id_id_pk" PRIMARY KEY("version_id","id"),
	CONSTRAINT "individual_name_valid" CHECK ("world_individual_name"."family"='individual' and "world_individual_name"."position" between 0 and 39 and length(trim("world_individual_name"."name")) between 1 and 160 and length(trim("world_individual_name"."kind")) between 1 and 80 and world_lore_time_valid("world_individual_name"."historical_time"))
);
--> statement-breakpoint
CREATE TABLE "world_individual_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'individual' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"aliases" text DEFAULT '' NOT NULL,
	"titles" text DEFAULT '' NOT NULL,
	"identity" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"reputation" text DEFAULT '' NOT NULL,
	"form" text DEFAULT '' NOT NULL,
	"existence" text DEFAULT '' NOT NULL,
	"distinctions" text DEFAULT '' NOT NULL,
	"transformations" text DEFAULT '' NOT NULL,
	"aging" text DEFAULT '' NOT NULL,
	"personality" text DEFAULT '' NOT NULL,
	"values" text DEFAULT '' NOT NULL,
	"beliefs" text DEFAULT '' NOT NULL,
	"motivations" text DEFAULT '' NOT NULL,
	"goals" text DEFAULT '' NOT NULL,
	"fears" text DEFAULT '' NOT NULL,
	"habits" text DEFAULT '' NOT NULL,
	"strengths" text DEFAULT '' NOT NULL,
	"weaknesses" text DEFAULT '' NOT NULL,
	"education" text DEFAULT '' NOT NULL,
	"experience" text DEFAULT '' NOT NULL,
	"communication" text DEFAULT '' NOT NULL,
	"discoveries" text DEFAULT '' NOT NULL,
	"talents" text DEFAULT '' NOT NULL,
	"skills" text DEFAULT '' NOT NULL,
	"affiliations" text DEFAULT '' NOT NULL,
	"citizenship" text DEFAULT '' NOT NULL,
	"occupations" text DEFAULT '' NOT NULL,
	"community" text DEFAULT '' NOT NULL,
	"private_reputation" text DEFAULT '' NOT NULL,
	"origins" text DEFAULT '' NOT NULL,
	"development" text DEFAULT '' NOT NULL,
	"experiences" text DEFAULT '' NOT NULL,
	"achievements" text DEFAULT '' NOT NULL,
	"failures" text DEFAULT '' NOT NULL,
	"returns" text DEFAULT '' NOT NULL,
	"accounts" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_individual_valid" CHECK ("world_individual_version"."family"='individual' and length(trim("world_individual_version"."name")) between 1 and 160),
	CONSTRAINT "individual_protected_fields_valid" CHECK (world_individual_fields_valid("world_individual_version"."protected_fields"))
);
--> statement-breakpoint
CREATE TABLE "world_institution_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'institution' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"purpose" text DEFAULT '' NOT NULL,
	"powers" text DEFAULT '' NOT NULL,
	"structure" text DEFAULT '' NOT NULL,
	"administration" text DEFAULT '' NOT NULL,
	"development" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_institution_valid" CHECK ("world_institution_version"."family"='institution' and length(trim("world_institution_version"."name")) between 1 and 160),
	CONSTRAINT "institution_protected_fields_valid" CHECK (world_lore_fields_valid("world_institution_version"."protected_fields", array['description','classification','purpose','powers','structure','administration','development']))
);
--> statement-breakpoint
CREATE TABLE "world_language_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'language' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"method" text DEFAULT '' NOT NULL,
	"representation" text DEFAULT '' NOT NULL,
	"origins" text DEFAULT '' NOT NULL,
	"dialects" text DEFAULT '' NOT NULL,
	"influences" text DEFAULT '' NOT NULL,
	"development" text DEFAULT '' NOT NULL,
	"revival" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	CONSTRAINT "lore_language_valid" CHECK ("world_language_version"."family"='language' and length(trim("world_language_version"."name")) between 1 and 160)
);
--> statement-breakpoint
CREATE TABLE "world_lore_change" (
	"id" serial PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"timeline_id" text NOT NULL,
	"entity_id" text NOT NULL,
	"version_id" text NOT NULL,
	"revision" integer NOT NULL,
	"actor_id" text NOT NULL,
	"action" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "lore_change_revision_uq" UNIQUE("timeline_id","entity_id","revision")
);
--> statement-breakpoint
CREATE TABLE "world_lore_geography" (
	"version_id" text NOT NULL,
	"world_id" text NOT NULL,
	"id" text NOT NULL,
	"position" integer NOT NULL,
	"geography_id" text NOT NULL,
	"destination_id" text,
	"relationship_type" text NOT NULL,
	"account" text DEFAULT '' NOT NULL,
	"historical_time" jsonb NOT NULL,
	"protected" boolean DEFAULT false NOT NULL,
	CONSTRAINT "world_lore_geography_version_id_id_pk" PRIMARY KEY("version_id","id"),
	CONSTRAINT "lore_geography_valid" CHECK ("world_lore_geography"."position" between 0 and 99 and length(trim("world_lore_geography"."relationship_type")) between 1 and 160 and world_lore_time_valid("world_lore_geography"."historical_time"))
);
--> statement-breakpoint
CREATE TABLE "world_lore_head" (
	"world_id" text NOT NULL,
	"timeline_id" text NOT NULL,
	"entity_id" text NOT NULL,
	"version_id" text NOT NULL,
	"revision" integer NOT NULL,
	"mode" text NOT NULL,
	"source_timeline_id" text,
	"source_version_id" text,
	"source_revision" integer,
	CONSTRAINT "world_lore_head_timeline_id_entity_id_pk" PRIMARY KEY("timeline_id","entity_id"),
	CONSTRAINT "lore_head_valid" CHECK ("world_lore_head"."revision">0 and "world_lore_head"."mode" in ('authored','inherited','pending','excluded','interpretation') and (("world_lore_head"."source_timeline_id" is null and "world_lore_head"."source_version_id" is null and "world_lore_head"."source_revision" is null and "world_lore_head"."mode"='authored') or ("world_lore_head"."source_timeline_id" is not null and "world_lore_head"."source_version_id" is not null and "world_lore_head"."source_revision" is not null and "world_lore_head"."source_revision">0 and "world_lore_head"."mode"<>'authored')))
);
--> statement-breakpoint
CREATE TABLE "world_lore_history" (
	"version_id" text NOT NULL,
	"world_id" text NOT NULL,
	"entity_id" text NOT NULL,
	"history_version_id" text NOT NULL,
	CONSTRAINT "world_lore_history_version_id_entity_id_pk" PRIMARY KEY("version_id","entity_id")
);
--> statement-breakpoint
CREATE TABLE "world_lore_identity" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text NOT NULL,
	"origin_timeline_id" text NOT NULL,
	"creator_id" text NOT NULL,
	"request_id" text NOT NULL,
	"request_hash" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "lore_identity_world_uq" UNIQUE("id","world_id"),
	CONSTRAINT "lore_identity_family_uq" UNIQUE("id","world_id","family"),
	CONSTRAINT "lore_identity_request_uq" UNIQUE("world_id","creator_id","request_id"),
	CONSTRAINT "lore_identity_family_valid" CHECK ("world_lore_identity"."family" in ('species','people','origin','relationship','culture','civilization','language','population','belief','tradition','individual','polity','government','institution','office','appointment','claim','agreement','conflict','organization','organizationRole','membership','assignment','network','cosmicFramework','realm','celestial','cosmicPrinciple','cosmicConnection','skyCycle','skyObservation','skyCalendarLink','story'))
);
--> statement-breakpoint
CREATE TABLE "world_lore_participant" (
	"version_id" text NOT NULL,
	"world_id" text NOT NULL,
	"position" integer NOT NULL,
	"target_id" text,
	"authored_reference" text DEFAULT '' NOT NULL,
	"role" text NOT NULL,
	"account" text DEFAULT '' NOT NULL,
	"protected" boolean DEFAULT false NOT NULL,
	CONSTRAINT "world_lore_participant_version_id_position_pk" PRIMARY KEY("version_id","position"),
	CONSTRAINT "lore_participant_valid" CHECK ("world_lore_participant"."position" between 0 and 99 and length(trim("world_lore_participant"."role")) between 1 and 80 and (("world_lore_participant"."target_id" is not null and "world_lore_participant"."authored_reference"='') or ("world_lore_participant"."target_id" is null and length(trim("world_lore_participant"."authored_reference")) between 1 and 1000)))
);
--> statement-breakpoint
CREATE TABLE "world_lore_period" (
	"version_id" text NOT NULL,
	"world_id" text NOT NULL,
	"family" text NOT NULL,
	"id" text NOT NULL,
	"position" integer NOT NULL,
	"protected" boolean DEFAULT false NOT NULL,
	"label" text NOT NULL,
	"status" text NOT NULL,
	"account" text DEFAULT '' NOT NULL,
	"perspective" text DEFAULT '' NOT NULL,
	"beginning" jsonb,
	"ending" jsonb,
	CONSTRAINT "world_lore_period_version_id_id_pk" PRIMARY KEY("version_id","id"),
	CONSTRAINT "lore_period_valid" CHECK ("world_lore_period"."family" in ('polity','government','institution','office','appointment','claim','agreement','conflict','organization','organizationRole','membership','assignment','network','cosmicFramework','realm','celestial','cosmicPrinciple','cosmicConnection','skyCycle','skyObservation','skyCalendarLink','story') and "world_lore_period"."position" between 0 and 39 and length(trim("world_lore_period"."label")) between 1 and 160 and length(trim("world_lore_period"."status")) between 1 and 160 and ("world_lore_period"."beginning" is null or world_lore_time_valid("world_lore_period"."beginning")) and ("world_lore_period"."ending" is null or world_lore_time_valid("world_lore_period"."ending")))
);
--> statement-breakpoint
CREATE TABLE "world_lore_section" (
	"version_id" text NOT NULL,
	"world_id" text NOT NULL,
	"id" text NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"protected" boolean NOT NULL,
	CONSTRAINT "world_lore_section_version_id_id_pk" PRIMARY KEY("version_id","id"),
	CONSTRAINT "lore_section_valid" CHECK ("world_lore_section"."position" between 0 and 39 and length(trim("world_lore_section"."title")) between 1 and 160)
);
--> statement-breakpoint
CREATE TABLE "world_lore_version" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"entity_id" text NOT NULL,
	"family" text NOT NULL,
	"timeline_id" text NOT NULL,
	"author_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"historical_time" jsonb NOT NULL,
	"accuracy" text NOT NULL,
	"narrative" text NOT NULL,
	"visibility" text NOT NULL,
	"private_notes" text DEFAULT '' NOT NULL,
	"dating_system_id" text,
	"source_dating" jsonb,
	"calendar_source" jsonb,
	"start_version_id" text,
	"end_version_id" text,
	CONSTRAINT "lore_version_entity_uq" UNIQUE("id","world_id","entity_id"),
	CONSTRAINT "lore_version_family_uq" UNIQUE("id","world_id","family"),
	CONSTRAINT "lore_version_world_uq" UNIQUE("id","world_id"),
	CONSTRAINT "lore_version_context_valid" CHECK ("world_lore_version"."accuracy" in ('established','disputed','unverified','disproven') and "world_lore_version"."narrative" in ('recorded','planned') and "world_lore_version"."visibility" in ('ordinary','protected') and world_lore_time_valid("world_lore_version"."historical_time"))
);
--> statement-breakpoint
CREATE TABLE "world_membership_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'membership' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"status" text DEFAULT '' NOT NULL,
	"recruitment" text DEFAULT '' NOT NULL,
	"obligations" text DEFAULT '' NOT NULL,
	"interpretations" text DEFAULT '' NOT NULL,
	"provenance" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_membership_valid" CHECK ("world_membership_version"."family"='membership' and length(trim("world_membership_version"."name")) between 1 and 160),
	CONSTRAINT "membership_protected_fields_valid" CHECK (world_lore_fields_valid("world_membership_version"."protected_fields", array['description','classification','status','recruitment','obligations','interpretations','provenance']))
);
--> statement-breakpoint
CREATE TABLE "world_network_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'network' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"relationship_type" text DEFAULT '' NOT NULL,
	"status" text DEFAULT '' NOT NULL,
	"purpose" text DEFAULT '' NOT NULL,
	"structure" text DEFAULT '' NOT NULL,
	"interpretations" text DEFAULT '' NOT NULL,
	"provenance" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_network_valid" CHECK ("world_network_version"."family"='network' and length(trim("world_network_version"."name")) between 1 and 160),
	CONSTRAINT "network_protected_fields_valid" CHECK (world_lore_fields_valid("world_network_version"."protected_fields", array['description','classification','relationshipType','status','purpose','structure','interpretations','provenance']))
);
--> statement-breakpoint
CREATE TABLE "world_office_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'office' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"responsibilities" text DEFAULT '' NOT NULL,
	"authority" text DEFAULT '' NOT NULL,
	"qualifications" text DEFAULT '' NOT NULL,
	"selection" text DEFAULT '' NOT NULL,
	"vacancies" text DEFAULT '' NOT NULL,
	"development" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_office_valid" CHECK ("world_office_version"."family"='office' and length(trim("world_office_version"."name")) between 1 and 160),
	CONSTRAINT "office_protected_fields_valid" CHECK (world_lore_fields_valid("world_office_version"."protected_fields", array['description','classification','responsibilities','authority','qualifications','selection','vacancies','development']))
);
--> statement-breakpoint
CREATE TABLE "world_organization_role_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'organizationRole' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"responsibilities" text DEFAULT '' NOT NULL,
	"privileges" text DEFAULT '' NOT NULL,
	"qualifications" text DEFAULT '' NOT NULL,
	"authority" text DEFAULT '' NOT NULL,
	"relationships" text DEFAULT '' NOT NULL,
	"development" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_organizationRole_valid" CHECK ("world_organization_role_version"."family"='organizationRole' and length(trim("world_organization_role_version"."name")) between 1 and 160),
	CONSTRAINT "organization_role_protected_fields_valid" CHECK (world_lore_fields_valid("world_organization_role_version"."protected_fields", array['description','classification','responsibilities','privileges','qualifications','authority','relationships','development']))
);
--> statement-breakpoint
CREATE TABLE "world_organization_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'organization' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"aliases" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"foundations" text DEFAULT '' NOT NULL,
	"purpose" text DEFAULT '' NOT NULL,
	"mission" text DEFAULT '' NOT NULL,
	"confidential_goals" text DEFAULT '' NOT NULL,
	"values" text DEFAULT '' NOT NULL,
	"traditions" text DEFAULT '' NOT NULL,
	"culture" text DEFAULT '' NOT NULL,
	"recruitment" text DEFAULT '' NOT NULL,
	"resources" text DEFAULT '' NOT NULL,
	"funding" text DEFAULT '' NOT NULL,
	"influence" text DEFAULT '' NOT NULL,
	"activities" text DEFAULT '' NOT NULL,
	"methods" text DEFAULT '' NOT NULL,
	"image" text DEFAULT '' NOT NULL,
	"secret_operations" text DEFAULT '' NOT NULL,
	"achievements" text DEFAULT '' NOT NULL,
	"disputes" text DEFAULT '' NOT NULL,
	"development" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_organization_valid" CHECK ("world_organization_version"."family"='organization' and length(trim("world_organization_version"."name")) between 1 and 160),
	CONSTRAINT "organization_protected_fields_valid" CHECK (world_lore_fields_valid("world_organization_version"."protected_fields", array['description','aliases','classification','foundations','purpose','mission','confidentialGoals','values','traditions','culture','recruitment','resources','funding','influence','activities','methods','image','secretOperations','achievements','disputes','development']))
);
--> statement-breakpoint
CREATE TABLE "world_origin_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'origin' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"provenance" text DEFAULT '' NOT NULL,
	"perspective" text DEFAULT '' NOT NULL,
	"explanation" text DEFAULT '' NOT NULL,
	CONSTRAINT "lore_origin_valid" CHECK ("world_origin_version"."family"='origin' and length(trim("world_origin_version"."name")) between 1 and 160)
);
--> statement-breakpoint
CREATE TABLE "world_people_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'people' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"identity" text DEFAULT '' NOT NULL,
	"heritage" text DEFAULT '' NOT NULL,
	"distinctions" text DEFAULT '' NOT NULL,
	"practices" text DEFAULT '' NOT NULL,
	"development" text DEFAULT '' NOT NULL,
	CONSTRAINT "lore_people_valid" CHECK ("world_people_version"."family"='people' and length(trim("world_people_version"."name")) between 1 and 160)
);
--> statement-breakpoint
CREATE TABLE "world_polity_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'polity' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"aliases" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"foundations" text DEFAULT '' NOT NULL,
	"legitimacy" text DEFAULT '' NOT NULL,
	"identity" text DEFAULT '' NOT NULL,
	"development" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_polity_valid" CHECK ("world_polity_version"."family"='polity' and length(trim("world_polity_version"."name")) between 1 and 160),
	CONSTRAINT "polity_protected_fields_valid" CHECK (world_lore_fields_valid("world_polity_version"."protected_fields", array['description','aliases','classification','foundations','legitimacy','identity','development']))
);
--> statement-breakpoint
CREATE TABLE "world_population_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'population' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"identity" text DEFAULT '' NOT NULL,
	"habitat" text DEFAULT '' NOT NULL,
	"estimates" text DEFAULT '' NOT NULL,
	"demographics" text DEFAULT '' NOT NULL,
	"development" text DEFAULT '' NOT NULL,
	"movement" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	CONSTRAINT "lore_population_valid" CHECK ("world_population_version"."family"='population' and length(trim("world_population_version"."name")) between 1 and 160)
);
--> statement-breakpoint
CREATE TABLE "world_realm_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'realm' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"aliases" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"nature" text DEFAULT '' NOT NULL,
	"form" text DEFAULT '' NOT NULL,
	"space" text DEFAULT '' NOT NULL,
	"boundaries" text DEFAULT '' NOT NULL,
	"structure" text DEFAULT '' NOT NULL,
	"environment" text DEFAULT '' NOT NULL,
	"matter" text DEFAULT '' NOT NULL,
	"consciousness" text DEFAULT '' NOT NULL,
	"magic" text DEFAULT '' NOT NULL,
	"time" text DEFAULT '' NOT NULL,
	"accessibility" text DEFAULT '' NOT NULL,
	"hidden_access" text DEFAULT '' NOT NULL,
	"inhabitants" text DEFAULT '' NOT NULL,
	"development" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_realm_valid" CHECK ("world_realm_version"."family"='realm' and length(trim("world_realm_version"."name")) between 1 and 160),
	CONSTRAINT "realm_protected_fields_valid" CHECK (world_lore_fields_valid("world_realm_version"."protected_fields", array['description','aliases','classification','nature','form','space','boundaries','structure','environment','matter','consciousness','magic','time','accessibility','hiddenAccess','inhabitants','development']))
);
--> statement-breakpoint
CREATE TABLE "world_relationship_period" (
	"version_id" text NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'relationship' NOT NULL,
	"id" text NOT NULL,
	"position" integer NOT NULL,
	"protected" boolean DEFAULT false NOT NULL,
	"label" text NOT NULL,
	"status" text NOT NULL,
	"account" text DEFAULT '' NOT NULL,
	"perspective" text DEFAULT '' NOT NULL,
	"beginning" jsonb,
	"ending" jsonb,
	CONSTRAINT "world_relationship_period_version_id_id_pk" PRIMARY KEY("version_id","id"),
	CONSTRAINT "relationship_period_valid" CHECK ("world_relationship_period"."family"='relationship' and "world_relationship_period"."position" between 0 and 39 and length(trim("world_relationship_period"."label")) between 1 and 160 and "world_relationship_period"."status" in ('ongoing','ended','unknown','disputed') and ("world_relationship_period"."beginning" is null or world_lore_time_valid("world_relationship_period"."beginning")) and ("world_relationship_period"."ending" is null or world_lore_time_valid("world_relationship_period"."ending")))
);
--> statement-breakpoint
CREATE TABLE "world_relationship_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'relationship' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"relationship_type" text DEFAULT '' NOT NULL,
	"interpretation" text DEFAULT '' NOT NULL,
	CONSTRAINT "lore_relationship_valid" CHECK ("world_relationship_version"."family"='relationship' and length(trim("world_relationship_version"."name")) between 1 and 160)
);
--> statement-breakpoint
CREATE TABLE "world_sky_calendar_binding" (
	"version_id" text NOT NULL,
	"world_id" text NOT NULL,
	"id" text NOT NULL,
	"position" integer NOT NULL,
	"calendar_version_id" text NOT NULL,
	"source_revision" integer NOT NULL,
	"calendar_name" text NOT NULL,
	"version_title" text NOT NULL,
	"role" text NOT NULL,
	"account" text DEFAULT '' NOT NULL,
	"protected" boolean DEFAULT false NOT NULL,
	CONSTRAINT "world_sky_calendar_binding_version_id_id_pk" PRIMARY KEY("version_id","id"),
	CONSTRAINT "sky_binding_position_uq" UNIQUE("version_id","position"),
	CONSTRAINT "sky_binding_valid" CHECK ("world_sky_calendar_binding"."position" between 0 and 39 and "world_sky_calendar_binding"."source_revision">0 and length(trim("world_sky_calendar_binding"."role")) between 1 and 160)
);
--> statement-breakpoint
CREATE TABLE "world_sky_calendar_link_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'skyCalendarLink' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"convention" text DEFAULT '' NOT NULL,
	"interpretation" text DEFAULT '' NOT NULL,
	"perspective" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_skyCalendarLink_valid" CHECK ("world_sky_calendar_link_version"."family"='skyCalendarLink' and length(trim("world_sky_calendar_link_version"."name")) between 1 and 160),
	CONSTRAINT "skyCalendarLink_protected_fields_valid" CHECK (world_lore_fields_valid("world_sky_calendar_link_version"."protected_fields", array['description','classification','convention','interpretation','perspective']))
);
--> statement-breakpoint
CREATE TABLE "world_sky_cycle_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'skyCycle' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"behavior" text DEFAULT '' NOT NULL,
	"progression" text DEFAULT '' NOT NULL,
	"conditions" text DEFAULT '' NOT NULL,
	"perspective" text DEFAULT '' NOT NULL,
	"calculation" text DEFAULT '' NOT NULL,
	"development" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_skyCycle_valid" CHECK ("world_sky_cycle_version"."family"='skyCycle' and length(trim("world_sky_cycle_version"."name")) between 1 and 160),
	CONSTRAINT "skyCycle_protected_fields_valid" CHECK (world_lore_fields_valid("world_sky_cycle_version"."protected_fields", array['description','classification','behavior','progression','conditions','perspective','calculation','development']))
);
--> statement-breakpoint
CREATE TABLE "world_sky_observation_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'skyObservation' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"account_kind" text DEFAULT '' NOT NULL,
	"state" text DEFAULT '' NOT NULL,
	"perspective" text DEFAULT '' NOT NULL,
	"conditions" text DEFAULT '' NOT NULL,
	"interpretation" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_skyObservation_valid" CHECK ("world_sky_observation_version"."family"='skyObservation' and length(trim("world_sky_observation_version"."name")) between 1 and 160),
	CONSTRAINT "skyObservation_protected_fields_valid" CHECK (world_lore_fields_valid("world_sky_observation_version"."protected_fields", array['description','classification','accountKind','state','perspective','conditions','interpretation']))
);
--> statement-breakpoint
CREATE TABLE "world_sky_phase" (
	"version_id" text NOT NULL,
	"world_id" text NOT NULL,
	"id" text NOT NULL,
	"position" integer NOT NULL,
	"name" text NOT NULL,
	"duration" text,
	"description" text DEFAULT '' NOT NULL,
	CONSTRAINT "world_sky_phase_version_id_id_pk" PRIMARY KEY("version_id","id"),
	CONSTRAINT "sky_phase_position_uq" UNIQUE("version_id","position"),
	CONSTRAINT "sky_phase_valid" CHECK ("world_sky_phase"."position" between 0 and 39 and length(trim("world_sky_phase"."name")) between 1 and 160 and ("world_sky_phase"."duration" is null or world_sky_number_valid("world_sky_phase"."duration",true)))
);
--> statement-breakpoint
CREATE TABLE "world_sky_rule" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'skyCycle' NOT NULL,
	"scale" text NOT NULL,
	"unit" text NOT NULL,
	"period" text,
	"anchor" text,
	"offset" text DEFAULT '0' NOT NULL,
	"event_window" text,
	"beginning" text,
	"ending" text,
	"approximate" boolean DEFAULT false NOT NULL,
	"anchor_version_id" text,
	"anchor_source" jsonb,
	"day_reference_world_id" text,
	CONSTRAINT "sky_rule_valid" CHECK ("world_sky_rule"."family"='skyCycle' and (("world_sky_rule"."scale"='world-year' and "world_sky_rule"."unit"='year') or ("world_sky_rule"."scale"='elapsed-day' and "world_sky_rule"."unit" in ('day','hour','minute'))) and ("world_sky_rule"."period" is null or world_sky_number_valid("world_sky_rule"."period",true)) and world_sky_number_valid("world_sky_rule"."offset",false) and ("world_sky_rule"."event_window" is null or world_sky_number_valid("world_sky_rule"."event_window",true)) and ("world_sky_rule"."anchor" is null or "world_sky_rule"."anchor" ~ '^(0|-?[1-9][0-9]{0,19})$') and ("world_sky_rule"."beginning" is null or "world_sky_rule"."beginning" ~ '^(0|-?[1-9][0-9]{0,19})$') and ("world_sky_rule"."ending" is null or "world_sky_rule"."ending" ~ '^(0|-?[1-9][0-9]{0,19})$') and ("world_sky_rule"."beginning" is null or "world_sky_rule"."ending" is null or "world_sky_rule"."beginning"::numeric<="world_sky_rule"."ending"::numeric) and ("world_sky_rule"."scale"<>'world-year' or (("world_sky_rule"."anchor" is null or abs("world_sky_rule"."anchor"::numeric)<=1000000000000) and ("world_sky_rule"."beginning" is null or abs("world_sky_rule"."beginning"::numeric)<=1000000000000) and ("world_sky_rule"."ending" is null or abs("world_sky_rule"."ending"::numeric)<=1000000000000))) and ("world_sky_rule"."day_reference_world_id" is null or "world_sky_rule"."day_reference_world_id"="world_sky_rule"."world_id") and ("world_sky_rule"."scale"<>'elapsed-day' or "world_sky_rule"."anchor" is null or coalesce("world_sky_rule"."day_reference_world_id"="world_sky_rule"."world_id",false)) and (("world_sky_rule"."anchor_version_id" is null and "world_sky_rule"."anchor_source" is null) or ("world_sky_rule"."anchor_version_id" is not null and "world_sky_rule"."anchor" is null and "world_sky_rule"."scale"='elapsed-day' and coalesce("world_sky_rule"."anchor_source"->'start'->>'versionId'="world_sky_rule"."anchor_version_id",false))))
);
--> statement-breakpoint
CREATE TABLE "world_species_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'species' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"form" text DEFAULT '' NOT NULL,
	"biology" text DEFAULT '' NOT NULL,
	"propagation" text DEFAULT '' NOT NULL,
	"development" text DEFAULT '' NOT NULL,
	"aging" text DEFAULT '' NOT NULL,
	"adaptations" text DEFAULT '' NOT NULL,
	"habitats" text DEFAULT '' NOT NULL,
	"supernatural" text DEFAULT '' NOT NULL,
	"traits" text DEFAULT '' NOT NULL,
	"variations" text DEFAULT '' NOT NULL,
	"transformations" text DEFAULT '' NOT NULL,
	CONSTRAINT "lore_species_valid" CHECK ("world_species_version"."family"='species' and length(trim("world_species_version"."name")) between 1 and 160)
);
--> statement-breakpoint
CREATE TABLE "world_story_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'story' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	"story" text DEFAULT '' NOT NULL,
	"origin" text DEFAULT '' NOT NULL,
	"authorship" text DEFAULT '' NOT NULL,
	"narrator" text DEFAULT '' NOT NULL,
	"audience" text DEFAULT '' NOT NULL,
	"transmission" text DEFAULT '' NOT NULL,
	"context" text DEFAULT '' NOT NULL,
	"interpretations" text DEFAULT '' NOT NULL,
	"source_context" text DEFAULT '' NOT NULL,
	"protected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "lore_story_valid" CHECK ("world_story_version"."family"='story' and length(trim("world_story_version"."name")) between 1 and 160),
	CONSTRAINT "story_protected_fields_valid" CHECK (world_lore_fields_valid("world_story_version"."protected_fields",array['description','classification','story','origin','authorship','narrator','audience','transmission','context','interpretations','sourceContext']))
);
--> statement-breakpoint
CREATE TABLE "world_tradition_version" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'tradition' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"practice" text DEFAULT '' NOT NULL,
	"meaning" text DEFAULT '' NOT NULL,
	"transmission" text DEFAULT '' NOT NULL,
	"origins" text DEFAULT '' NOT NULL,
	"variations" text DEFAULT '' NOT NULL,
	"classification" text DEFAULT '' NOT NULL,
	CONSTRAINT "lore_tradition_valid" CHECK ("world_tradition_version"."family"='tradition' and length(trim("world_tradition_version"."name")) between 1 and 160)
);
--> statement-breakpoint
CREATE TABLE "atlas_pixel_artwork" (
	"asset_id" text NOT NULL,
	"version" integer NOT NULL,
	"frame_pixels" integer NOT NULL,
	"columns" integer NOT NULL,
	"rows" integer NOT NULL,
	"manifest" jsonb NOT NULL,
	CONSTRAINT "atlas_pixel_artwork_pkey" PRIMARY KEY("asset_id","version"),
	CONSTRAINT "atlas_pixel_artwork_frame_pixels_check" CHECK ("atlas_pixel_artwork"."frame_pixels" IN (32,64,128)),
	CONSTRAINT "atlas_pixel_artwork_columns_check" CHECK ("atlas_pixel_artwork"."columns" BETWEEN 1 AND 64),
	CONSTRAINT "atlas_pixel_artwork_rows_check" CHECK ("atlas_pixel_artwork"."rows" BETWEEN 1 AND 64),
	CONSTRAINT "atlas_pixel_artwork_manifest_check" CHECK (jsonb_typeof("atlas_pixel_artwork"."manifest")='object' AND octet_length("atlas_pixel_artwork"."manifest"::text)<=262144)
);
--> statement-breakpoint
CREATE TABLE "atlas_pixel_bundled_artwork" (
	"asset_id" text NOT NULL,
	"version" integer NOT NULL,
	"columns" integer NOT NULL,
	"rows" integer NOT NULL,
	"images" jsonb NOT NULL,
	CONSTRAINT "atlas_pixel_bundled_artwork_pkey" PRIMARY KEY("asset_id","version"),
	CONSTRAINT "atlas_pixel_bundled_artwork_check" CHECK ("atlas_pixel_bundled_artwork"."asset_id" ~ '^[a-f0-9-]{36}$' AND "atlas_pixel_bundled_artwork"."version">0 AND "atlas_pixel_bundled_artwork"."columns" BETWEEN 1 AND 64 AND "atlas_pixel_bundled_artwork"."rows" BETWEEN 1 AND 64 AND jsonb_typeof("atlas_pixel_bundled_artwork"."images")='object')
);
--> statement-breakpoint
CREATE TABLE "world_pixel_appearance" (
	"map_id" text PRIMARY KEY NOT NULL,
	"location_id" text NOT NULL,
	"world_id" text NOT NULL,
	"timeline_id" text NOT NULL,
	"era_id" text,
	"entry_id" text,
	CONSTRAINT "pixel_appearance_identity_uq" UNIQUE("map_id","location_id","world_id","timeline_id"),
	CONSTRAINT "pixel_appearance_distinct_map" CHECK ("world_pixel_appearance"."map_id" <> "world_pixel_appearance"."location_id"),
	CONSTRAINT "pixel_appearance_one_history_record" CHECK ("world_pixel_appearance"."era_id" IS NULL OR "world_pixel_appearance"."entry_id" IS NULL)
);
--> statement-breakpoint
CREATE TABLE "world_pixel_appearance_choice" (
	"location_id" text NOT NULL,
	"world_id" text NOT NULL,
	"timeline_id" text NOT NULL,
	"map_id" text NOT NULL,
	CONSTRAINT "world_pixel_appearance_choice_location_id_world_id_timeline_id_pk" PRIMARY KEY("location_id","world_id","timeline_id")
);
--> statement-breakpoint
CREATE TABLE "world_pixel_asset_use" (
	"map_id" text NOT NULL,
	"revision" integer NOT NULL,
	"asset_id" text NOT NULL,
	"asset_version" integer NOT NULL,
	CONSTRAINT "world_pixel_asset_use_pkey" PRIMARY KEY("map_id","revision","asset_id","asset_version")
);
--> statement-breakpoint
CREATE TABLE "world_pixel_chunk" (
	"hash" text PRIMARY KEY NOT NULL,
	"body" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "world_pixel_chunk_hash_check" CHECK ("world_pixel_chunk"."hash" ~ '^[a-f0-9]{64}$'),
	CONSTRAINT "world_pixel_chunk_body_check" CHECK (jsonb_typeof("world_pixel_chunk"."body")='object' AND (("world_pixel_chunk"."body"->>'version'='1' AND jsonb_typeof("world_pixel_chunk"."body"->'runs')='array' AND jsonb_array_length("world_pixel_chunk"."body"->'runs')<=1024 AND octet_length("world_pixel_chunk"."body"::text)<=262144) OR world_pixel_overlay_valid("world_pixel_chunk"."body")))
);
--> statement-breakpoint
CREATE TABLE "world_pixel_chunk_overview" (
	"hash" text PRIMARY KEY NOT NULL,
	"visual_hash" text NOT NULL,
	"summary" jsonb NOT NULL,
	CONSTRAINT "world_pixel_chunk_overview_visual_hash_check" CHECK ("world_pixel_chunk_overview"."visual_hash" ~ '^[a-f0-9]{64}$'),
	CONSTRAINT "world_pixel_chunk_overview_summary_check" CHECK (jsonb_typeof("world_pixel_chunk_overview"."summary")='object' AND ("world_pixel_chunk_overview"."summary"->>'coverage')::numeric BETWEEN 0 AND 1 AND octet_length("world_pixel_chunk_overview"."summary"::text)<=1024)
);
--> statement-breakpoint
CREATE TABLE "world_pixel_construction_use" (
	"map_id" text NOT NULL,
	"revision" integer NOT NULL,
	"instance_id" text NOT NULL,
	"collection_id" text NOT NULL,
	"collection_version" integer NOT NULL,
	"definition_id" text NOT NULL,
	"definition_version" integer NOT NULL,
	"kind" text NOT NULL,
	CONSTRAINT "world_pixel_construction_use_pkey" PRIMARY KEY("map_id","revision","instance_id"),
	CONSTRAINT "world_pixel_construction_use_kind_check" CHECK ("world_pixel_construction_use"."kind" IN ('kit','template')),
	CONSTRAINT "world_pixel_construction_use_check" CHECK ("world_pixel_construction_use"."instance_id" ~ '^[a-f0-9-]{36}$' AND "world_pixel_construction_use"."definition_id" ~ '^[a-f0-9-]{36}$' AND "world_pixel_construction_use"."definition_version">0)
);
--> statement-breakpoint
CREATE TABLE "world_pixel_map" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"geography_id" text,
	"document" jsonb NOT NULL,
	"revision" integer NOT NULL,
	"protected" boolean NOT NULL,
	"creator_id" text NOT NULL,
	"author_id" text NOT NULL,
	"archived_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "world_pixel_map_id_world_uq" UNIQUE("id","world_id"),
	CONSTRAINT "world_pixel_map_name_check" CHECK (length(trim("world_pixel_map"."name")) BETWEEN 1 AND 160),
	CONSTRAINT "world_pixel_map_description_check" CHECK (length("world_pixel_map"."description")<=12000),
	CONSTRAINT "world_pixel_map_revision_check" CHECK ("world_pixel_map"."revision">0)
);
--> statement-breakpoint
CREATE TABLE "world_pixel_map_checkpoint" (
	"id" text PRIMARY KEY NOT NULL,
	"map_id" text NOT NULL,
	"revision" integer NOT NULL,
	"label" text NOT NULL,
	"creator_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "world_pixel_map_checkpoint_label_check" CHECK (length(trim("world_pixel_map_checkpoint"."label")) BETWEEN 1 AND 160)
);
--> statement-breakpoint
CREATE TABLE "world_pixel_map_version" (
	"map_id" text NOT NULL,
	"revision" integer NOT NULL,
	"author_id" text NOT NULL,
	"snapshot" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "world_pixel_map_version_pkey" PRIMARY KEY("map_id","revision"),
	CONSTRAINT "world_pixel_map_version_revision_check" CHECK ("world_pixel_map_version"."revision">0),
	CONSTRAINT "world_pixel_map_version_snapshot_check" CHECK (jsonb_typeof("world_pixel_map_version"."snapshot")='object')
);
--> statement-breakpoint
CREATE TABLE "world_pixel_parent_use" (
	"map_id" text NOT NULL,
	"revision" integer NOT NULL,
	"world_id" text NOT NULL,
	"parent_id" text NOT NULL,
	CONSTRAINT "world_pixel_parent_use_pkey" PRIMARY KEY("map_id","revision"),
	CONSTRAINT "world_pixel_parent_use_check" CHECK ("world_pixel_parent_use"."map_id"<>"world_pixel_parent_use"."parent_id")
);
--> statement-breakpoint
CREATE TABLE "world_pixel_structure_use" (
	"map_id" text NOT NULL,
	"revision" integer NOT NULL,
	"object_id" text NOT NULL,
	"world_id" text NOT NULL,
	"town_id" text,
	"place_id" text,
	"shop_id" text,
	"geography_id" text,
	"interior_id" text,
	CONSTRAINT "world_pixel_structure_use_pkey" PRIMARY KEY("map_id","revision","object_id"),
	CONSTRAINT "world_pixel_structure_use_object_id_check" CHECK ("world_pixel_structure_use"."object_id" ~ '^[a-f0-9-]{36}$')
);
--> statement-breakpoint
CREATE TABLE "world_pixel_transition" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"source_map_id" text NOT NULL,
	"target_map_id" text NOT NULL,
	"source_x" integer NOT NULL,
	"source_y" integer NOT NULL,
	"target_x" integer NOT NULL,
	"target_y" integer NOT NULL,
	"name" text NOT NULL,
	"classification" text NOT NULL,
	"reciprocal" boolean NOT NULL,
	"protected" boolean NOT NULL,
	"creator_id" text NOT NULL,
	"author_id" text NOT NULL,
	"revision" integer NOT NULL,
	"archived_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "world_pixel_transition_details_check" CHECK ("world_pixel_transition"."id" ~ '^[a-f0-9-]{36}$' AND "world_pixel_transition"."revision">0 AND length(btrim("world_pixel_transition"."name")) BETWEEN 1 AND 160 AND length(btrim("world_pixel_transition"."classification")) BETWEEN 1 AND 80 AND "world_pixel_transition"."source_x">=0 AND "world_pixel_transition"."source_y">=0 AND "world_pixel_transition"."target_x">=0 AND "world_pixel_transition"."target_y">=0 AND ("world_pixel_transition"."source_map_id"<>"world_pixel_transition"."target_map_id" OR "world_pixel_transition"."source_x"<>"world_pixel_transition"."target_x" OR "world_pixel_transition"."source_y"<>"world_pixel_transition"."target_y"))
);
--> statement-breakpoint
CREATE TABLE "world_pixel_transition_version" (
	"transition_id" text NOT NULL,
	"revision" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "world_pixel_transition_version_pkey" PRIMARY KEY("transition_id","revision")
);
--> statement-breakpoint
CREATE TABLE "world" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"introduction" text DEFAULT '' NOT NULL,
	"historical_overview" text DEFAULT '' NOT NULL,
	"tone" text DEFAULT 'primary' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp,
	CONSTRAINT "world_identity_owner" UNIQUE("id","owner_id"),
	CONSTRAINT "world_identity_valid" CHECK (length(trim("world"."name")) BETWEEN 1 AND 160 AND "world"."revision" > 0 AND "world"."tone" IN ('primary','secondary','info','muted'))
);
--> statement-breakpoint
CREATE TABLE "world_chronology_preference" (
	"world_id" text PRIMARY KEY NOT NULL,
	"default_dating_system_id" text
);
--> statement-breakpoint
CREATE TABLE "world_dating_system" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"origin" text NOT NULL,
	"epoch_year" bigint NOT NULL,
	"numbering" text NOT NULL,
	"before_label" text NOT NULL,
	"after_label" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"referenced_at" timestamp,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp,
	CONSTRAINT "world_dating_id_world_uq" UNIQUE("id","world_id"),
	CONSTRAINT "world_dating_valid" CHECK (length(trim("world_dating_system"."name")) BETWEEN 1 AND 160 AND length(trim("world_dating_system"."origin")) BETWEEN 1 AND 1000 AND length(trim("world_dating_system"."before_label")) BETWEEN 1 AND 80 AND length(trim("world_dating_system"."after_label")) BETWEEN 1 AND 80 AND abs("world_dating_system"."epoch_year") <= 1000000000000 AND "world_dating_system"."numbering" IN ('year-zero','no-year-zero') AND "world_dating_system"."revision" > 0)
);
--> statement-breakpoint
CREATE TABLE "world_historical_entry" (
	"event_type" text DEFAULT '' NOT NULL,
	"prominence" text DEFAULT 'standard' NOT NULL,
	"visibility" text DEFAULT 'ordinary' NOT NULL,
	"timeline_id" text NOT NULL,
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"title" text NOT NULL,
	"account" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"historical_time" jsonb NOT NULL,
	"accuracy" text DEFAULT 'established' NOT NULL,
	"narrative" text DEFAULT 'recorded' NOT NULL,
	"dating_system_id" text,
	"source_dating" jsonb,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp,
	CONSTRAINT "world_entry_id_world_uq" UNIQUE("id","world_id"),
	CONSTRAINT "world_entry_dating_source_valid" CHECK (("world_historical_entry"."dating_system_id" IS NULL AND "world_historical_entry"."source_dating" IS NULL) OR ("world_historical_entry"."dating_system_id" IS NOT NULL AND "world_historical_entry"."source_dating" IS NOT NULL AND jsonb_typeof("world_historical_entry"."source_dating") = 'object' AND coalesce("world_historical_entry"."source_dating"->>'version' = '1' AND "world_historical_entry"."source_dating"->>'systemId' = "world_historical_entry"."dating_system_id", false))),
	CONSTRAINT "world_entry_event_type_valid" CHECK (length("world_historical_entry"."event_type")<=160),
	CONSTRAINT "world_entry_visibility_valid" CHECK ("world_historical_entry"."visibility" in ('ordinary','protected')),
	CONSTRAINT "world_entry_prominence_valid" CHECK ("world_historical_entry"."prominence" in ('featured','standard','index-only')),
	CONSTRAINT "world_entry_valid" CHECK (length(trim("world_historical_entry"."title")) BETWEEN 1 AND 160 AND length(trim("world_historical_entry"."account")) > 0 AND "world_historical_entry"."revision" > 0 AND "world_historical_entry"."accuracy" IN ('established','disputed','unverified','disproven') AND "world_historical_entry"."narrative" IN ('recorded','planned')),
	CONSTRAINT "world_entry_time_valid" CHECK (coalesce(jsonb_typeof("world_historical_entry"."historical_time") = 'object' AND "world_historical_entry"."historical_time"->>'version' = '1' AND "world_historical_entry"."historical_time"->>'scale' = 'world-year' AND CASE "world_historical_entry"."historical_time"->>'kind' WHEN 'undated' THEN NOT ("world_historical_entry"."historical_time" ?| array['year','startYear','endYear']) WHEN 'known' THEN jsonb_typeof("world_historical_entry"."historical_time"->'year') = 'number' AND ("world_historical_entry"."historical_time"->>'year')::numeric BETWEEN -1000000000000 AND 1000000000000 AND trunc(("world_historical_entry"."historical_time"->>'year')::numeric) = ("world_historical_entry"."historical_time"->>'year')::numeric AND NOT ("world_historical_entry"."historical_time" ?| array['startYear','endYear']) WHEN 'approximate' THEN jsonb_typeof("world_historical_entry"."historical_time"->'year') = 'number' AND ("world_historical_entry"."historical_time"->>'year')::numeric BETWEEN -1000000000000 AND 1000000000000 AND trunc(("world_historical_entry"."historical_time"->>'year')::numeric) = ("world_historical_entry"."historical_time"->>'year')::numeric AND NOT ("world_historical_entry"."historical_time" ?| array['startYear','endYear']) WHEN 'window' THEN jsonb_typeof("world_historical_entry"."historical_time"->'startYear') = 'number' AND jsonb_typeof("world_historical_entry"."historical_time"->'endYear') = 'number' AND ("world_historical_entry"."historical_time"->>'startYear')::numeric BETWEEN -1000000000000 AND 1000000000000 AND ("world_historical_entry"."historical_time"->>'endYear')::numeric BETWEEN -1000000000000 AND 1000000000000 AND trunc(("world_historical_entry"."historical_time"->>'startYear')::numeric) = ("world_historical_entry"."historical_time"->>'startYear')::numeric AND trunc(("world_historical_entry"."historical_time"->>'endYear')::numeric) = ("world_historical_entry"."historical_time"->>'endYear')::numeric AND ("world_historical_entry"."historical_time"->>'startYear')::numeric <= ("world_historical_entry"."historical_time"->>'endYear')::numeric AND NOT ("world_historical_entry"."historical_time" ? 'year') WHEN 'duration' THEN jsonb_typeof("world_historical_entry"."historical_time"->'startYear') = 'number' AND jsonb_typeof("world_historical_entry"."historical_time"->'endYear') = 'number' AND ("world_historical_entry"."historical_time"->>'startYear')::numeric BETWEEN -1000000000000 AND 1000000000000 AND ("world_historical_entry"."historical_time"->>'endYear')::numeric BETWEEN -1000000000000 AND 1000000000000 AND trunc(("world_historical_entry"."historical_time"->>'startYear')::numeric) = ("world_historical_entry"."historical_time"->>'startYear')::numeric AND trunc(("world_historical_entry"."historical_time"->>'endYear')::numeric) = ("world_historical_entry"."historical_time"->>'endYear')::numeric AND ("world_historical_entry"."historical_time"->>'startYear')::numeric <= ("world_historical_entry"."historical_time"->>'endYear')::numeric AND NOT ("world_historical_entry"."historical_time" ? 'year') ELSE false END, false))
);
--> statement-breakpoint
CREATE TABLE "world_entry_era" (
	"world_id" text NOT NULL,
	"entry_id" text NOT NULL,
	"era_id" text NOT NULL,
	CONSTRAINT "world_entry_era_entry_id_era_id_pk" PRIMARY KEY("entry_id","era_id")
);
--> statement-breakpoint
CREATE TABLE "world_historical_era" (
	"timeline_id" text NOT NULL,
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"start_year" bigint,
	"end_year" bigint,
	"tone" text DEFAULT 'primary' NOT NULL,
	"dating_system_id" text,
	"source_dating" jsonb,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp,
	CONSTRAINT "world_era_id_world_uq" UNIQUE("id","world_id"),
	CONSTRAINT "world_era_dating_source_valid" CHECK (("world_historical_era"."dating_system_id" IS NULL AND "world_historical_era"."source_dating" IS NULL) OR ("world_historical_era"."dating_system_id" IS NOT NULL AND "world_historical_era"."source_dating" IS NOT NULL AND jsonb_typeof("world_historical_era"."source_dating") = 'object' AND coalesce("world_historical_era"."source_dating"->>'version' = '1' AND "world_historical_era"."source_dating"->>'systemId' = "world_historical_era"."dating_system_id", false))),
	CONSTRAINT "world_era_valid" CHECK (length(trim("world_historical_era"."name")) BETWEEN 1 AND 160 AND "world_historical_era"."revision" > 0 AND "world_historical_era"."tone" IN ('primary','secondary','info','muted') AND ("world_historical_era"."start_year" IS NULL OR abs("world_historical_era"."start_year") <= 1000000000000) AND ("world_historical_era"."end_year" IS NULL OR abs("world_historical_era"."end_year") <= 1000000000000) AND ("world_historical_era"."start_year" IS NULL OR "world_historical_era"."end_year" IS NULL OR "world_historical_era"."start_year" <= "world_historical_era"."end_year"))
);
--> statement-breakpoint
CREATE TABLE "world_classification_tag" (
	"world_id" text NOT NULL,
	"tag_id" integer NOT NULL,
	CONSTRAINT "world_classification_tag_world_id_tag_id_pk" PRIMARY KEY("world_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "world_timeline" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"parent_id" text,
	"divergence_year" bigint,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"explanation" text DEFAULT '' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp,
	CONSTRAINT "world_timeline_id_world_uq" UNIQUE("id","world_id"),
	CONSTRAINT "world_timeline_valid" CHECK (length(trim("world_timeline"."name")) between 1 and 160 and "world_timeline"."revision">0 and (("world_timeline"."is_primary" and "world_timeline"."parent_id" is null and "world_timeline"."divergence_year" is null and "world_timeline"."archived_at" is null) or (not "world_timeline"."is_primary" and "world_timeline"."parent_id" is not null and "world_timeline"."parent_id"<>"world_timeline"."id" and "world_timeline"."divergence_year" is not null and abs("world_timeline"."divergence_year")<=1000000000000)))
);
--> statement-breakpoint
CREATE TABLE "atlas_source_rights" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"subject_kind" text NOT NULL,
	"subject_id" text NOT NULL,
	"subject_version" text NOT NULL,
	"evidence" jsonb,
	"original" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "atlas_source_subject_uq" UNIQUE("subject_kind","subject_id","subject_version"),
	CONSTRAINT "atlas_source_kind_valid" CHECK ("atlas_source_rights"."subject_kind" in ('reference','asset','geographic','raster','legacy-world'))
);
--> statement-breakpoint
CREATE TABLE "atlas_source_parent" (
	"source_id" text NOT NULL,
	"parent_id" text NOT NULL,
	CONSTRAINT "atlas_source_parent_source_id_parent_id_pk" PRIMARY KEY("source_id","parent_id"),
	CONSTRAINT "atlas_source_parent_distinct" CHECK ("atlas_source_parent"."source_id"<>"atlas_source_parent"."parent_id")
);
--> statement-breakpoint
CREATE TABLE "atlas_source_review" (
	"source_id" text NOT NULL,
	"revision" integer NOT NULL,
	"reviewer_id" text NOT NULL,
	"request_id" text NOT NULL,
	"input_hash" text NOT NULL,
	"review" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "atlas_source_review_source_id_revision_pk" PRIMARY KEY("source_id","revision"),
	CONSTRAINT "atlas_source_review_request_uq" UNIQUE("request_id"),
	CONSTRAINT "atlas_source_review_valid" CHECK ("atlas_source_review"."revision">0 and "atlas_source_review"."input_hash" ~ '^[a-f0-9]{64}$' and "atlas_source_review"."review"->>'decision' in ('approved','hold','rejected'))
);
--> statement-breakpoint
CREATE TABLE "atlas_source_use" (
	"world_id" text NOT NULL,
	"source_id" text NOT NULL,
	"kind" text NOT NULL,
	"target_id" text NOT NULL,
	"version" text NOT NULL,
	"note" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "atlas_source_use_world_id_source_id_kind_target_id_version_pk" PRIMARY KEY("world_id","source_id","kind","target_id","version")
);
--> statement-breakpoint
CREATE TABLE "world_story_context" (
	"version_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'story' NOT NULL,
	"alleged_time" jsonb NOT NULL,
	"protected" boolean DEFAULT false NOT NULL,
	"dating_system_id" text,
	"source_dating" jsonb,
	"calendar_source" jsonb,
	"start_version_id" text,
	"end_version_id" text,
	CONSTRAINT "story_context_valid" CHECK ("world_story_context"."family"='story' and world_lore_time_valid("world_story_context"."alleged_time") and (("world_story_context"."dating_system_id" is null)=("world_story_context"."source_dating" is null)) and ("world_story_context"."source_dating" is null or coalesce("world_story_context"."source_dating"->>'systemId'="world_story_context"."dating_system_id" and "world_story_context"."source_dating"->>'version'='1',false)) and (("world_story_context"."calendar_source" is null and "world_story_context"."start_version_id" is null and "world_story_context"."end_version_id" is null) or coalesce("world_story_context"."calendar_source"->>'version'='1' and "world_story_context"."calendar_source"->'start'->>'versionId'="world_story_context"."start_version_id" and "world_story_context"."calendar_source"->'start'->>'elapsedDay' ~ '^(0|-?[1-9][0-9]{0,19})$' and case "world_story_context"."calendar_source"->>'kind' when 'known' then "world_story_context"."end_version_id" is null and not ("world_story_context"."calendar_source" ? 'end') when 'approximate' then "world_story_context"."end_version_id" is null and not ("world_story_context"."calendar_source" ? 'end') when 'window' then "world_story_context"."end_version_id"="world_story_context"."calendar_source"->'end'->>'versionId' and ("world_story_context"."calendar_source"->'end'->>'elapsedDay')::numeric>=("world_story_context"."calendar_source"->'start'->>'elapsedDay')::numeric when 'duration' then "world_story_context"."end_version_id"="world_story_context"."calendar_source"->'end'->>'versionId' and ("world_story_context"."calendar_source"->'end'->>'elapsedDay')::numeric>=("world_story_context"."calendar_source"->'start'->>'elapsedDay')::numeric else false end,false)))
);
--> statement-breakpoint
CREATE TABLE "world_story_source" (
	"version_id" text NOT NULL,
	"world_id" text NOT NULL,
	"family" text DEFAULT 'story' NOT NULL,
	"id" text NOT NULL,
	"position" integer NOT NULL,
	"entity_id" text NOT NULL,
	"source_version_id" text NOT NULL,
	"source_revision" integer NOT NULL,
	"relationship_type" text NOT NULL,
	"account" text DEFAULT '' NOT NULL,
	"protected" boolean DEFAULT false NOT NULL,
	CONSTRAINT "world_story_source_version_id_id_pk" PRIMARY KEY("version_id","id"),
	CONSTRAINT "story_source_valid" CHECK ("world_story_source"."family"='story' and "world_story_source"."position" between 0 and 39 and "world_story_source"."source_revision">0 and "world_story_source"."source_version_id"<>"world_story_source"."version_id" and length(trim("world_story_source"."relationship_type")) between 1 and 160)
);
--> statement-breakpoint
CREATE TABLE "world_history_head" (
	"timeline_id" text NOT NULL,
	"world_id" text NOT NULL,
	"entity_id" text NOT NULL,
	"version_id" text NOT NULL,
	"mode" text NOT NULL,
	"revision" integer NOT NULL,
	"source_timeline_id" text,
	"source_version_id" text,
	"source_revision" integer,
	"covered_until" bigint,
	CONSTRAINT "world_history_head_timeline_id_entity_id_pk" PRIMARY KEY("timeline_id","entity_id"),
	CONSTRAINT "world_history_head_valid" CHECK ("world_history_head"."revision">0 and "world_history_head"."mode" in ('authored','inherited','partial','pending','excluded','interpretation') and (("world_history_head"."source_timeline_id" is null and "world_history_head"."source_version_id" is null and "world_history_head"."source_revision" is null and "world_history_head"."mode"='authored') or ("world_history_head"."source_timeline_id" is not null and "world_history_head"."source_version_id" is not null and "world_history_head"."source_revision">0)) and ("world_history_head"."covered_until" is null or abs("world_history_head"."covered_until")<=1000000000000))
);
--> statement-breakpoint
CREATE TABLE "world_history_version" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"entity_id" text NOT NULL,
	"entry_id" text,
	"era_id" text,
	"timeline_id" text NOT NULL,
	"payload" jsonb NOT NULL,
	"dating_system_id" text,
	"start_version_id" text,
	"end_version_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "world_history_version_identity_uq" UNIQUE("id","world_id","entity_id"),
	CONSTRAINT "history_prominence_valid" CHECK (coalesce("world_history_version"."payload"->>'prominence','standard') in ('featured','standard','index-only')),
	CONSTRAINT "world_history_version_valid" CHECK ((("world_history_version"."entry_id"="world_history_version"."entity_id" and "world_history_version"."era_id" is null) or ("world_history_version"."era_id"="world_history_version"."entity_id" and "world_history_version"."entry_id" is null)) and coalesce("world_history_version"."payload"->>'id'="world_history_version"."entity_id" and "world_history_version"."payload"->>'worldId'="world_history_version"."world_id" and ("world_history_version"."payload"->>'revision')::integer>0 and jsonb_typeof("world_history_version"."payload")='object',false))
);
--> statement-breakpoint
CREATE TABLE "world_history_version_era" (
	"version_id" text NOT NULL,
	"world_id" text NOT NULL,
	"entry_id" text NOT NULL,
	"era_id" text NOT NULL,
	CONSTRAINT "world_history_version_era_version_id_era_id_pk" PRIMARY KEY("version_id","era_id")
);
--> statement-breakpoint
CREATE TABLE "world_creation_operation" (
	"request_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"author_id" text NOT NULL,
	"input_hash" text NOT NULL,
	"result" jsonb NOT NULL,
	"snapshot" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_creation_operation_valid" CHECK ("world_creation_operation"."input_hash" ~ '^[a-f0-9]{64}$' AND jsonb_typeof("world_creation_operation"."result")='object')
);
--> statement-breakpoint
CREATE TABLE "world_place_person" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"geography_id" text NOT NULL,
	"resident_id" text,
	"individual_id" text,
	"individual_family" text DEFAULT 'individual' NOT NULL,
	"role" text DEFAULT '' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"primary_contact" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "world_place_person_individual_uq" UNIQUE("geography_id","individual_id"),
	CONSTRAINT "world_place_person_uq" UNIQUE("geography_id","resident_id"),
	CONSTRAINT "world_place_person_identity_valid" CHECK (num_nonnulls("world_place_person"."resident_id","world_place_person"."individual_id")=1 AND "world_place_person"."individual_family"='individual'),
	CONSTRAINT "world_place_person_valid" CHECK ("world_place_person"."revision">0 AND "world_place_person"."sort_order">=0 AND length("world_place_person"."role")<=160 AND length("world_place_person"."note")<=1000)
);
--> statement-breakpoint
CREATE TABLE "world_shop" (
	"geography_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"definition" jsonb NOT NULL,
	"god_notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"archive_reason" text DEFAULT '' NOT NULL,
	CONSTRAINT "world_shop_world_uq" UNIQUE("geography_id","world_id"),
	CONSTRAINT "world_shop_valid" CHECK ("world_shop"."revision">0 AND "world_shop"."sort_order">=0 AND length("world_shop"."god_notes")<=12000 AND length("world_shop"."archive_reason")<=1000 AND jsonb_typeof("world_shop"."definition")='object' AND coalesce(("world_shop"."definition"->>'balanceCredits')::numeric>=0,false) AND "world_shop"."definition"->>'storefrontState' IN ('open','closed') AND "world_shop"."definition"->>'characterPurchaseMode' IN ('immediate','god-approval-required') AND "world_shop"."definition"->>'soldItemHandling' IN ('add-to-shop-stock','remove-from-active-play') AND "world_shop"."definition"->>'changedSaleConfirmationMode' IN ('character-owner-accepts','god-approval-finalizes'))
);
--> statement-breakpoint
CREATE TABLE "world_shop_location" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"shop_id" text NOT NULL,
	"town_id" text NOT NULL,
	"place_id" text,
	"note" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"removed_at" timestamp with time zone,
	CONSTRAINT "world_shop_location_town_uq" UNIQUE("shop_id","town_id"),
	CONSTRAINT "world_shop_location_valid" CHECK ("world_shop_location"."revision">0 AND "world_shop_location"."sort_order">=0 AND length("world_shop_location"."note")<=1000)
);
--> statement-breakpoint
CREATE TABLE "world_shop_offering" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"shop_id" text NOT NULL,
	"item_id" integer NOT NULL,
	"definition" jsonb NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"removed_at" timestamp with time zone,
	CONSTRAINT "world_shop_offering_item_uq" UNIQUE("shop_id","item_id"),
	CONSTRAINT "world_shop_offering_world_uq" UNIQUE("id","world_id"),
	CONSTRAINT "world_shop_offering_valid" CHECK ("world_shop_offering"."revision">0 AND "world_shop_offering"."sort_order">=0 AND jsonb_typeof("world_shop_offering"."definition")='object' AND "world_shop_offering"."definition"->>'fulfillmentKind' IN ('inventory-transfer','service-narrative') AND jsonb_typeof("world_shop_offering"."definition"->'enabled')='boolean' AND jsonb_typeof("world_shop_offering"."definition"->'unlimitedStock')='boolean' AND coalesce((("world_shop_offering"."definition"->>'unlimitedStock')::boolean AND "world_shop_offering"."definition"->'limitedQuantity'='null'::jsonb) OR (NOT ("world_shop_offering"."definition"->>'unlimitedStock')::boolean AND ("world_shop_offering"."definition"->>'limitedQuantity')::numeric>=0 AND trunc(("world_shop_offering"."definition"->>'limitedQuantity')::numeric)=("world_shop_offering"."definition"->>'limitedQuantity')::numeric),false))
);
--> statement-breakpoint
CREATE TABLE "world_town_place" (
	"geography_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"town_id" text NOT NULL,
	"place_kind" text DEFAULT 'place-of-interest' NOT NULL,
	"category" text DEFAULT '' NOT NULL,
	"location_notes" text DEFAULT '' NOT NULL,
	"god_notes" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"archive_reason" text DEFAULT '' NOT NULL,
	CONSTRAINT "world_town_place_world_uq" UNIQUE("geography_id","world_id"),
	CONSTRAINT "world_town_place_town_uq" UNIQUE("geography_id","world_id","town_id"),
	CONSTRAINT "world_town_place_kind_valid" CHECK ("world_town_place"."place_kind" IN ('place-of-interest','building')),
	CONSTRAINT "world_town_place_valid" CHECK ("world_town_place"."revision">0 AND "world_town_place"."sort_order">=0 AND length("world_town_place"."category")<=120 AND length("world_town_place"."location_notes")<=1000 AND length("world_town_place"."god_notes")<=12000 AND length("world_town_place"."archive_reason")<=1000)
);
--> statement-breakpoint
CREATE TABLE "world_town_resident" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"lore_id" text,
	"lore_family" text DEFAULT 'individual' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"god_notes" text DEFAULT '' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"archived_at" timestamp with time zone,
	CONSTRAINT "world_town_resident_world_uq" UNIQUE("id","world_id"),
	CONSTRAINT "world_town_resident_valid" CHECK ("world_town_resident"."revision">0 AND length(trim("world_town_resident"."name")) BETWEEN 1 AND 160 AND length("world_town_resident"."description")<=12000 AND length("world_town_resident"."god_notes")<=12000 AND "world_town_resident"."lore_family"='individual')
);
--> statement-breakpoint
CREATE TABLE "world_place_operation" (
	"request_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"geography_id" text NOT NULL,
	"author_id" text NOT NULL,
	"kind" text NOT NULL,
	"input_hash" text NOT NULL,
	"result" jsonb NOT NULL,
	"snapshot" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_place_operation_valid" CHECK ("world_place_operation"."kind" IN ('save','archive','restore','place','place-new','remove') AND "world_place_operation"."input_hash" ~ '^[a-f0-9]{64}$' AND jsonb_typeof("world_place_operation"."result")='object' AND jsonb_typeof("world_place_operation"."snapshot")='object')
);
--> statement-breakpoint
CREATE TABLE "world_settlement_history" (
	"geography_id" text NOT NULL,
	"world_id" text NOT NULL,
	"entry_id" text NOT NULL,
	CONSTRAINT "world_settlement_history_geography_id_entry_id_pk" PRIMARY KEY("geography_id","entry_id")
);
--> statement-breakpoint
CREATE TABLE "world_settlement_profile" (
	"geography_id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"category" text DEFAULT 'settlement' NOT NULL,
	"background" text DEFAULT '' NOT NULL,
	"population" text DEFAULT '' NOT NULL,
	"god_notes" text DEFAULT '' NOT NULL,
	"culture_id" text,
	"culture_family" text DEFAULT 'culture' NOT NULL,
	"government_id" text,
	"government_family" text DEFAULT 'government' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"location_notes" text DEFAULT '' NOT NULL,
	"archive_reason" text DEFAULT '' NOT NULL,
	CONSTRAINT "world_settlement_profile_world_uq" UNIQUE("geography_id","world_id"),
	CONSTRAINT "world_settlement_profile_valid" CHECK (length("world_settlement_profile"."category")<=120 AND length("world_settlement_profile"."background")<=12000 AND length("world_settlement_profile"."population")<=1200 AND length("world_settlement_profile"."god_notes")<=12000 AND "world_settlement_profile"."culture_family"='culture' AND "world_settlement_profile"."government_family"='government' AND "world_settlement_profile"."revision">0)
);
--> statement-breakpoint
CREATE TABLE "world_usage_change" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"grant_id" text NOT NULL,
	"actor_id" text NOT NULL,
	"request_id" text NOT NULL,
	"input_hash" text NOT NULL,
	"note" text NOT NULL,
	"before_state" jsonb,
	"after_state" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_usage_request" UNIQUE("world_id","actor_id","request_id"),
	CONSTRAINT "world_usage_hash" CHECK ("world_usage_change"."input_hash" ~ '^[a-f0-9]{64}$'),
	CONSTRAINT "world_usage_note" CHECK (length("world_usage_change"."note") between 1 and 2000)
);
--> statement-breakpoint
CREATE TABLE "world_usage_grant" (
	"id" text PRIMARY KEY NOT NULL,
	"world_id" text NOT NULL,
	"recipient_id" text NOT NULL,
	"issuer_id" text NOT NULL,
	"source" text DEFAULT 'manual-owner' NOT NULL,
	"release_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"protected_content" boolean DEFAULT false NOT NULL,
	"state" text DEFAULT 'active' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_usage_recipient" UNIQUE("world_id","recipient_id"),
	CONSTRAINT "world_usage_identity" UNIQUE("world_id","id"),
	CONSTRAINT "world_usage_source" CHECK ("world_usage_grant"."source"='manual-owner'),
	CONSTRAINT "world_usage_state" CHECK ("world_usage_grant"."state" in ('active','revoked')),
	CONSTRAINT "world_usage_revision" CHECK ("world_usage_grant"."revision">0),
	CONSTRAINT "world_usage_distinct" CHECK ("world_usage_grant"."recipient_id"<>"world_usage_grant"."issuer_id"),
	CONSTRAINT "world_usage_releases" CHECK (jsonb_typeof("world_usage_grant"."release_ids")='array' and jsonb_array_length("world_usage_grant"."release_ids")<=200)
);
--> statement-breakpoint
-- Starting rows
INSERT INTO "attribute_score_reference" ("attribute_key","score","max_carry","max_lift","max_spheres","spell_weaving","teaching_base","loyalty_base") VALUES
('CHR','1',NULL,NULL,NULL,NULL,NULL,'0'),
('CHR','2',NULL,NULL,NULL,NULL,NULL,'0'),
('CHR','3',NULL,NULL,NULL,NULL,NULL,'0'),
('CHR','4',NULL,NULL,NULL,NULL,NULL,'0'),
('CHR','5',NULL,NULL,NULL,NULL,NULL,'0'),
('CHR','6',NULL,NULL,NULL,NULL,NULL,'0'),
('CHR','7',NULL,NULL,NULL,NULL,NULL,'0'),
('CHR','8',NULL,NULL,NULL,NULL,NULL,'0'),
('CHR','9',NULL,NULL,NULL,NULL,NULL,'0'),
('CHR','10',NULL,NULL,NULL,NULL,NULL,'1'),
('CHR','11',NULL,NULL,NULL,NULL,NULL,'1'),
('CHR','12',NULL,NULL,NULL,NULL,NULL,'1'),
('CHR','13',NULL,NULL,NULL,NULL,NULL,'1'),
('CHR','14',NULL,NULL,NULL,NULL,NULL,'1'),
('CHR','15',NULL,NULL,NULL,NULL,NULL,'2'),
('CHR','16',NULL,NULL,NULL,NULL,NULL,'2'),
('CHR','17',NULL,NULL,NULL,NULL,NULL,'2'),
('CHR','18',NULL,NULL,NULL,NULL,NULL,'2'),
('CHR','19',NULL,NULL,NULL,NULL,NULL,'2'),
('CHR','20',NULL,NULL,NULL,NULL,NULL,'3'),
('CHR','21',NULL,NULL,NULL,NULL,NULL,'3'),
('CHR','22',NULL,NULL,NULL,NULL,NULL,'3'),
('CHR','23',NULL,NULL,NULL,NULL,NULL,'3'),
('CHR','24',NULL,NULL,NULL,NULL,NULL,'3'),
('CHR','25',NULL,NULL,NULL,NULL,NULL,'4'),
('CHR','26',NULL,NULL,NULL,NULL,NULL,'4'),
('CHR','27',NULL,NULL,NULL,NULL,NULL,'4'),
('CHR','28',NULL,NULL,NULL,NULL,NULL,'4'),
('CHR','29',NULL,NULL,NULL,NULL,NULL,'4'),
('CHR','30',NULL,NULL,NULL,NULL,NULL,'6'),
('CHR','31',NULL,NULL,NULL,NULL,NULL,'6'),
('CHR','32',NULL,NULL,NULL,NULL,NULL,'6'),
('CHR','33',NULL,NULL,NULL,NULL,NULL,'6'),
('CHR','34',NULL,NULL,NULL,NULL,NULL,'6'),
('CHR','35',NULL,NULL,NULL,NULL,NULL,'8'),
('CHR','36',NULL,NULL,NULL,NULL,NULL,'8'),
('CHR','37',NULL,NULL,NULL,NULL,NULL,'8'),
('CHR','38',NULL,NULL,NULL,NULL,NULL,'8'),
('CHR','39',NULL,NULL,NULL,NULL,NULL,'8'),
('CHR','40',NULL,NULL,NULL,NULL,NULL,'10'),
('CHR','41',NULL,NULL,NULL,NULL,NULL,'10'),
('CHR','42',NULL,NULL,NULL,NULL,NULL,'10'),
('CHR','43',NULL,NULL,NULL,NULL,NULL,'10'),
('CHR','44',NULL,NULL,NULL,NULL,NULL,'10'),
('CHR','45',NULL,NULL,NULL,NULL,NULL,'12'),
('CHR','46',NULL,NULL,NULL,NULL,NULL,'12'),
('CHR','47',NULL,NULL,NULL,NULL,NULL,'12'),
('CHR','48',NULL,NULL,NULL,NULL,NULL,'12'),
('CHR','49',NULL,NULL,NULL,NULL,NULL,'12'),
('CHR','50',NULL,NULL,NULL,NULL,NULL,'14'),
('CHR','51',NULL,NULL,NULL,NULL,NULL,'14'),
('CHR','52',NULL,NULL,NULL,NULL,NULL,'14'),
('CHR','53',NULL,NULL,NULL,NULL,NULL,'14'),
('CHR','54',NULL,NULL,NULL,NULL,NULL,'14'),
('CHR','55',NULL,NULL,NULL,NULL,NULL,'16'),
('CHR','56',NULL,NULL,NULL,NULL,NULL,'16'),
('CHR','57',NULL,NULL,NULL,NULL,NULL,'16'),
('CHR','58',NULL,NULL,NULL,NULL,NULL,'16'),
('CHR','59',NULL,NULL,NULL,NULL,NULL,'16'),
('CHR','60',NULL,NULL,NULL,NULL,NULL,'18'),
('CHR','61',NULL,NULL,NULL,NULL,NULL,'18'),
('CHR','62',NULL,NULL,NULL,NULL,NULL,'18'),
('CHR','63',NULL,NULL,NULL,NULL,NULL,'18'),
('CHR','64',NULL,NULL,NULL,NULL,NULL,'18'),
('CHR','65',NULL,NULL,NULL,NULL,NULL,'20'),
('CHR','66',NULL,NULL,NULL,NULL,NULL,'20'),
('CHR','67',NULL,NULL,NULL,NULL,NULL,'20'),
('CHR','68',NULL,NULL,NULL,NULL,NULL,'20'),
('CHR','69',NULL,NULL,NULL,NULL,NULL,'20'),
('CHR','70',NULL,NULL,NULL,NULL,NULL,'22'),
('CHR','71',NULL,NULL,NULL,NULL,NULL,'22'),
('CHR','72',NULL,NULL,NULL,NULL,NULL,'22'),
('CHR','73',NULL,NULL,NULL,NULL,NULL,'22'),
('CHR','74',NULL,NULL,NULL,NULL,NULL,'22'),
('CHR','75',NULL,NULL,NULL,NULL,NULL,'24'),
('CHR','76',NULL,NULL,NULL,NULL,NULL,'24'),
('CHR','77',NULL,NULL,NULL,NULL,NULL,'24'),
('CHR','78',NULL,NULL,NULL,NULL,NULL,'24'),
('CHR','79',NULL,NULL,NULL,NULL,NULL,'24'),
('CHR','80',NULL,NULL,NULL,NULL,NULL,'26'),
('CHR','81',NULL,NULL,NULL,NULL,NULL,'26'),
('CHR','82',NULL,NULL,NULL,NULL,NULL,'26'),
('CHR','83',NULL,NULL,NULL,NULL,NULL,'26'),
('CHR','84',NULL,NULL,NULL,NULL,NULL,'26'),
('CHR','85',NULL,NULL,NULL,NULL,NULL,'28'),
('CHR','86',NULL,NULL,NULL,NULL,NULL,'28'),
('CHR','87',NULL,NULL,NULL,NULL,NULL,'28'),
('CHR','88',NULL,NULL,NULL,NULL,NULL,'28'),
('CHR','89',NULL,NULL,NULL,NULL,NULL,'28'),
('CHR','90',NULL,NULL,NULL,NULL,NULL,'30'),
('CHR','91',NULL,NULL,NULL,NULL,NULL,'30'),
('CHR','92',NULL,NULL,NULL,NULL,NULL,'30'),
('CHR','93',NULL,NULL,NULL,NULL,NULL,'30'),
('CHR','94',NULL,NULL,NULL,NULL,NULL,'30'),
('CHR','95',NULL,NULL,NULL,NULL,NULL,'32'),
('CHR','96',NULL,NULL,NULL,NULL,NULL,'32'),
('CHR','97',NULL,NULL,NULL,NULL,NULL,'32'),
('CHR','98',NULL,NULL,NULL,NULL,NULL,'32'),
('CHR','99',NULL,NULL,NULL,NULL,NULL,'32'),
('CHR','100',NULL,NULL,NULL,NULL,NULL,'34'),
('INT','1',NULL,NULL,'0','0',NULL,NULL),
('INT','2',NULL,NULL,'0','0',NULL,NULL),
('INT','3',NULL,NULL,'0','0',NULL,NULL),
('INT','4',NULL,NULL,'0','0',NULL,NULL),
('INT','5',NULL,NULL,'1','0',NULL,NULL),
('INT','6',NULL,NULL,'1','0',NULL,NULL),
('INT','7',NULL,NULL,'1','0',NULL,NULL),
('INT','8',NULL,NULL,'1','0',NULL,NULL),
('INT','9',NULL,NULL,'1','0',NULL,NULL),
('INT','10',NULL,NULL,'2','0',NULL,NULL),
('INT','11',NULL,NULL,'2','0',NULL,NULL),
('INT','12',NULL,NULL,'3','0',NULL,NULL),
('INT','13',NULL,NULL,'3','0',NULL,NULL),
('INT','14',NULL,NULL,'3','0',NULL,NULL),
('INT','15',NULL,NULL,'4','0',NULL,NULL),
('INT','16',NULL,NULL,'4','0',NULL,NULL),
('INT','17',NULL,NULL,'5','0',NULL,NULL),
('INT','18',NULL,NULL,'5','0',NULL,NULL),
('INT','19',NULL,NULL,'6','0',NULL,NULL),
('INT','20',NULL,NULL,'6','0',NULL,NULL),
('INT','21',NULL,NULL,'7','0',NULL,NULL),
('INT','22',NULL,NULL,'7','0',NULL,NULL),
('INT','23',NULL,NULL,'7','0',NULL,NULL),
('INT','24',NULL,NULL,'7','0',NULL,NULL),
('INT','25',NULL,NULL,'8','0',NULL,NULL),
('INT','26',NULL,NULL,'8','0',NULL,NULL),
('INT','27',NULL,NULL,'8','0',NULL,NULL),
('INT','28',NULL,NULL,'9','0',NULL,NULL),
('INT','29',NULL,NULL,'9','0',NULL,NULL),
('INT','30',NULL,NULL,'10','0',NULL,NULL),
('INT','31',NULL,NULL,'10','0',NULL,NULL),
('INT','32',NULL,NULL,'10','0',NULL,NULL),
('INT','33',NULL,NULL,'11','0',NULL,NULL),
('INT','34',NULL,NULL,'11','0',NULL,NULL),
('INT','35',NULL,NULL,'14','0',NULL,NULL),
('INT','36',NULL,NULL,'14','0',NULL,NULL),
('INT','37',NULL,NULL,'15','0',NULL,NULL),
('INT','38',NULL,NULL,'16','0',NULL,NULL),
('INT','39',NULL,NULL,'16','0',NULL,NULL),
('INT','40',NULL,NULL,'16','1',NULL,NULL),
('INT','41',NULL,NULL,'16','2',NULL,NULL),
('INT','42',NULL,NULL,'16','3',NULL,NULL),
('INT','43',NULL,NULL,'16','4',NULL,NULL),
('INT','44',NULL,NULL,'16','5',NULL,NULL),
('INT','45',NULL,NULL,'16','6',NULL,NULL),
('INT','46',NULL,NULL,'16','6',NULL,NULL),
('INT','47',NULL,NULL,'16','6',NULL,NULL),
('INT','48',NULL,NULL,'16','6',NULL,NULL),
('INT','49',NULL,NULL,'16','6',NULL,NULL),
('INT','50',NULL,NULL,'16','7',NULL,NULL),
('INT','51',NULL,NULL,'16','7',NULL,NULL),
('INT','52',NULL,NULL,'16','7',NULL,NULL),
('INT','53',NULL,NULL,'16','7',NULL,NULL),
('INT','54',NULL,NULL,'16','7',NULL,NULL),
('INT','55',NULL,NULL,'16','8',NULL,NULL),
('INT','56',NULL,NULL,'16','8',NULL,NULL),
('INT','57',NULL,NULL,'16','8',NULL,NULL),
('INT','58',NULL,NULL,'16','8',NULL,NULL),
('INT','59',NULL,NULL,'16','8',NULL,NULL),
('INT','60',NULL,NULL,'16','9',NULL,NULL),
('INT','61',NULL,NULL,'16','9',NULL,NULL),
('INT','62',NULL,NULL,'16','9',NULL,NULL),
('INT','63',NULL,NULL,'16','9',NULL,NULL),
('INT','64',NULL,NULL,'16','9',NULL,NULL),
('INT','65',NULL,NULL,'16','10',NULL,NULL),
('INT','66',NULL,NULL,'16','10',NULL,NULL),
('INT','67',NULL,NULL,'16','10',NULL,NULL),
('INT','68',NULL,NULL,'16','10',NULL,NULL),
('INT','69',NULL,NULL,'16','10',NULL,NULL),
('INT','70',NULL,NULL,'16','11',NULL,NULL),
('INT','71',NULL,NULL,'16','11',NULL,NULL),
('INT','72',NULL,NULL,'16','11',NULL,NULL),
('INT','73',NULL,NULL,'16','11',NULL,NULL),
('INT','74',NULL,NULL,'16','11',NULL,NULL),
('INT','75',NULL,NULL,'16','12',NULL,NULL),
('INT','76',NULL,NULL,'16','12',NULL,NULL),
('INT','77',NULL,NULL,'16','12',NULL,NULL),
('INT','78',NULL,NULL,'16','12',NULL,NULL),
('INT','79',NULL,NULL,'16','12',NULL,NULL),
('INT','80',NULL,NULL,'16','13',NULL,NULL),
('INT','81',NULL,NULL,'16','13',NULL,NULL),
('INT','82',NULL,NULL,'16','13',NULL,NULL),
('INT','83',NULL,NULL,'16','13',NULL,NULL),
('INT','84',NULL,NULL,'16','13',NULL,NULL),
('INT','85',NULL,NULL,'16','14',NULL,NULL),
('INT','86',NULL,NULL,'16','14',NULL,NULL),
('INT','87',NULL,NULL,'16','14',NULL,NULL),
('INT','88',NULL,NULL,'16','14',NULL,NULL),
('INT','89',NULL,NULL,'16','14',NULL,NULL),
('INT','90',NULL,NULL,'16','15',NULL,NULL),
('INT','91',NULL,NULL,'16','15',NULL,NULL),
('INT','92',NULL,NULL,'16','15',NULL,NULL),
('INT','93',NULL,NULL,'16','15',NULL,NULL),
('INT','94',NULL,NULL,'16','15',NULL,NULL),
('INT','95',NULL,NULL,'16','16',NULL,NULL),
('INT','96',NULL,NULL,'16','16',NULL,NULL),
('INT','97',NULL,NULL,'16','16',NULL,NULL),
('INT','98',NULL,NULL,'16','16',NULL,NULL),
('INT','99',NULL,NULL,'16','16',NULL,NULL),
('INT','100',NULL,NULL,'16','16',NULL,NULL),
('STR','1','1','2',NULL,NULL,NULL,NULL),
('STR','2','2','4',NULL,NULL,NULL,NULL),
('STR','3','3','6',NULL,NULL,NULL,NULL),
('STR','4','4','8',NULL,NULL,NULL,NULL),
('STR','5','5','10',NULL,NULL,NULL,NULL),
('STR','6','6','12',NULL,NULL,NULL,NULL),
('STR','7','7','14',NULL,NULL,NULL,NULL),
('STR','8','8','16',NULL,NULL,NULL,NULL),
('STR','9','9','18',NULL,NULL,NULL,NULL),
('STR','10','16','26',NULL,NULL,NULL,NULL),
('STR','11','24','35',NULL,NULL,NULL,NULL),
('STR','12','33','45',NULL,NULL,NULL,NULL),
('STR','13','43','56',NULL,NULL,NULL,NULL),
('STR','14','54','68',NULL,NULL,NULL,NULL),
('STR','15','67','83',NULL,NULL,NULL,NULL),
('STR','16','81','97',NULL,NULL,NULL,NULL),
('STR','17','96','113',NULL,NULL,NULL,NULL),
('STR','18','112','130',NULL,NULL,NULL,NULL),
('STR','19','129','148',NULL,NULL,NULL,NULL),
('STR','20','139','159',NULL,NULL,NULL,NULL),
('STR','21','159','180',NULL,NULL,NULL,NULL),
('STR','22','180','202',NULL,NULL,NULL,NULL),
('STR','23','202','225',NULL,NULL,NULL,NULL),
('STR','24','225','249',NULL,NULL,NULL,NULL),
('STR','25','250','275',NULL,NULL,NULL,NULL),
('STR','26','276','302',NULL,NULL,NULL,NULL),
('STR','27','303','330',NULL,NULL,NULL,NULL),
('STR','28','331','359',NULL,NULL,NULL,NULL),
('STR','29','360','389',NULL,NULL,NULL,NULL),
('STR','30','391','421',NULL,NULL,NULL,NULL),
('STR','31','423','454',NULL,NULL,NULL,NULL),
('STR','32','456','488',NULL,NULL,NULL,NULL),
('STR','33','490','523',NULL,NULL,NULL,NULL),
('STR','34','524','558',NULL,NULL,NULL,NULL),
('STR','35','561','596',NULL,NULL,NULL,NULL),
('STR','36','599','635',NULL,NULL,NULL,NULL),
('STR','37','638','675',NULL,NULL,NULL,NULL),
('STR','38','678','716',NULL,NULL,NULL,NULL),
('STR','39','719','758',NULL,NULL,NULL,NULL),
('STR','40','762','802',NULL,NULL,NULL,NULL),
('STR','41','806','847',NULL,NULL,NULL,NULL),
('STR','42','851','893',NULL,NULL,NULL,NULL),
('STR','43','897','940',NULL,NULL,NULL,NULL),
('STR','44','944','988',NULL,NULL,NULL,NULL),
('STR','45','993','1038',NULL,NULL,NULL,NULL),
('STR','46','1043','1089',NULL,NULL,NULL,NULL),
('STR','47','1094','1141',NULL,NULL,NULL,NULL),
('STR','48','1146','1194',NULL,NULL,NULL,NULL),
('STR','49','1199','1248',NULL,NULL,NULL,NULL),
('STR','50','1254','1304',NULL,NULL,NULL,NULL),
('STR','51','1631','1682',NULL,NULL,NULL,NULL),
('STR','52','1688','1740',NULL,NULL,NULL,NULL),
('STR','53','1746','1799',NULL,NULL,NULL,NULL),
('STR','54','1805','1859',NULL,NULL,NULL,NULL),
('STR','55','2325','2380',NULL,NULL,NULL,NULL),
('STR','56','2387','2443',NULL,NULL,NULL,NULL),
('STR','57','2450','2507',NULL,NULL,NULL,NULL),
('STR','58','2514','2572',NULL,NULL,NULL,NULL),
('STR','59','2879','2938',NULL,NULL,NULL,NULL),
('STR','60','3599','3659',NULL,NULL,NULL,NULL),
('STR','61','3667','3728',NULL,NULL,NULL,NULL),
('STR','62','3736','3798',NULL,NULL,NULL,NULL),
('STR','63','3806','3869',NULL,NULL,NULL,NULL),
('STR','64','3877','3941',NULL,NULL,NULL,NULL),
('STR','65','4927','4992',NULL,NULL,NULL,NULL),
('STR','66','5001','5067',NULL,NULL,NULL,NULL),
('STR','67','5079','5143',NULL,NULL,NULL,NULL),
('STR','68','5155','5223',NULL,NULL,NULL,NULL),
('STR','69','5232','5301',NULL,NULL,NULL,NULL),
('STR','70','6627','6697',NULL,NULL,NULL,NULL),
('STR','71','6707','6778',NULL,NULL,NULL,NULL),
('STR','72','6788','6860',NULL,NULL,NULL,NULL),
('STR','73','6870','6943',NULL,NULL,NULL,NULL),
('STR','74','6953','7027',NULL,NULL,NULL,NULL),
('STR','75','8785','8860',NULL,NULL,NULL,NULL),
('STR','76','8871','8947',NULL,NULL,NULL,NULL),
('STR','77','8957','9033',NULL,NULL,NULL,NULL),
('STR','78','9045','9123',NULL,NULL,NULL,NULL),
('STR','79','9134','9213',NULL,NULL,NULL,NULL),
('STR','80','11517','11597',NULL,NULL,NULL,NULL),
('STR','81','11609','11690',NULL,NULL,NULL,NULL),
('STR','82','11702','11784',NULL,NULL,NULL,NULL),
('STR','83','11796','11879',NULL,NULL,NULL,NULL),
('STR','84','11891','11975',NULL,NULL,NULL,NULL),
('STR','85','14970','15055',NULL,NULL,NULL,NULL),
('STR','86','15068','15154',NULL,NULL,NULL,NULL),
('STR','87','15167','15254',NULL,NULL,NULL,NULL),
('STR','88','15267','15355',NULL,NULL,NULL,NULL),
('STR','89','15368','15457',NULL,NULL,NULL,NULL),
('STR','90','19338','19428',NULL,NULL,NULL,NULL),
('STR','91','19442','19533',NULL,NULL,NULL,NULL),
('STR','92','19547','19639',NULL,NULL,NULL,NULL),
('STR','93','19653','19746',NULL,NULL,NULL,NULL),
('STR','94','19760','19854',NULL,NULL,NULL,NULL),
('STR','95','24835','24930',NULL,NULL,NULL,NULL),
('STR','96','24945','25041',NULL,NULL,NULL,NULL),
('STR','97','25056','25153',NULL,NULL,NULL,NULL),
('STR','98','25168','25266',NULL,NULL,NULL,NULL),
('STR','99','25281','25380',NULL,NULL,NULL,NULL),
('STR','100','38094','38194',NULL,NULL,NULL,NULL),
('WIS','1',NULL,NULL,NULL,NULL,'1',NULL),
('WIS','2',NULL,NULL,NULL,NULL,'1',NULL),
('WIS','3',NULL,NULL,NULL,NULL,'1',NULL),
('WIS','4',NULL,NULL,NULL,NULL,'1',NULL),
('WIS','5',NULL,NULL,NULL,NULL,'1',NULL),
('WIS','6',NULL,NULL,NULL,NULL,'1',NULL),
('WIS','7',NULL,NULL,NULL,NULL,'1',NULL),
('WIS','8',NULL,NULL,NULL,NULL,'1',NULL),
('WIS','9',NULL,NULL,NULL,NULL,'1',NULL),
('WIS','10',NULL,NULL,NULL,NULL,'2',NULL),
('WIS','11',NULL,NULL,NULL,NULL,'2',NULL),
('WIS','12',NULL,NULL,NULL,NULL,'2',NULL),
('WIS','13',NULL,NULL,NULL,NULL,'2',NULL),
('WIS','14',NULL,NULL,NULL,NULL,'2',NULL),
('WIS','15',NULL,NULL,NULL,NULL,'3',NULL),
('WIS','16',NULL,NULL,NULL,NULL,'3',NULL),
('WIS','17',NULL,NULL,NULL,NULL,'3',NULL),
('WIS','18',NULL,NULL,NULL,NULL,'3',NULL),
('WIS','19',NULL,NULL,NULL,NULL,'3',NULL),
('WIS','20',NULL,NULL,NULL,NULL,'4',NULL),
('WIS','21',NULL,NULL,NULL,NULL,'4',NULL),
('WIS','22',NULL,NULL,NULL,NULL,'4',NULL),
('WIS','23',NULL,NULL,NULL,NULL,'4',NULL),
('WIS','24',NULL,NULL,NULL,NULL,'4',NULL),
('WIS','25',NULL,NULL,NULL,NULL,'5',NULL),
('WIS','26',NULL,NULL,NULL,NULL,'5',NULL),
('WIS','27',NULL,NULL,NULL,NULL,'5',NULL),
('WIS','28',NULL,NULL,NULL,NULL,'5',NULL),
('WIS','29',NULL,NULL,NULL,NULL,'5',NULL),
('WIS','30',NULL,NULL,NULL,NULL,'7',NULL),
('WIS','31',NULL,NULL,NULL,NULL,'7',NULL),
('WIS','32',NULL,NULL,NULL,NULL,'7',NULL),
('WIS','33',NULL,NULL,NULL,NULL,'7',NULL),
('WIS','34',NULL,NULL,NULL,NULL,'7',NULL),
('WIS','35',NULL,NULL,NULL,NULL,'9',NULL),
('WIS','36',NULL,NULL,NULL,NULL,'9',NULL),
('WIS','37',NULL,NULL,NULL,NULL,'9',NULL),
('WIS','38',NULL,NULL,NULL,NULL,'9',NULL),
('WIS','39',NULL,NULL,NULL,NULL,'9',NULL),
('WIS','40',NULL,NULL,NULL,NULL,'11',NULL),
('WIS','41',NULL,NULL,NULL,NULL,'11',NULL),
('WIS','42',NULL,NULL,NULL,NULL,'11',NULL),
('WIS','43',NULL,NULL,NULL,NULL,'11',NULL),
('WIS','44',NULL,NULL,NULL,NULL,'11',NULL),
('WIS','45',NULL,NULL,NULL,NULL,'13',NULL),
('WIS','46',NULL,NULL,NULL,NULL,'13',NULL),
('WIS','47',NULL,NULL,NULL,NULL,'13',NULL),
('WIS','48',NULL,NULL,NULL,NULL,'13',NULL),
('WIS','49',NULL,NULL,NULL,NULL,'13',NULL),
('WIS','50',NULL,NULL,NULL,NULL,'15',NULL),
('WIS','51',NULL,NULL,NULL,NULL,'15',NULL),
('WIS','52',NULL,NULL,NULL,NULL,'15',NULL),
('WIS','53',NULL,NULL,NULL,NULL,'15',NULL),
('WIS','54',NULL,NULL,NULL,NULL,'15',NULL),
('WIS','55',NULL,NULL,NULL,NULL,'17',NULL),
('WIS','56',NULL,NULL,NULL,NULL,'17',NULL),
('WIS','57',NULL,NULL,NULL,NULL,'17',NULL),
('WIS','58',NULL,NULL,NULL,NULL,'17',NULL),
('WIS','59',NULL,NULL,NULL,NULL,'17',NULL),
('WIS','60',NULL,NULL,NULL,NULL,'19',NULL),
('WIS','61',NULL,NULL,NULL,NULL,'19',NULL),
('WIS','62',NULL,NULL,NULL,NULL,'19',NULL),
('WIS','63',NULL,NULL,NULL,NULL,'19',NULL),
('WIS','64',NULL,NULL,NULL,NULL,'19',NULL),
('WIS','65',NULL,NULL,NULL,NULL,'21',NULL),
('WIS','66',NULL,NULL,NULL,NULL,'21',NULL),
('WIS','67',NULL,NULL,NULL,NULL,'21',NULL),
('WIS','68',NULL,NULL,NULL,NULL,'21',NULL),
('WIS','69',NULL,NULL,NULL,NULL,'21',NULL),
('WIS','70',NULL,NULL,NULL,NULL,'23',NULL),
('WIS','71',NULL,NULL,NULL,NULL,'23',NULL),
('WIS','72',NULL,NULL,NULL,NULL,'23',NULL),
('WIS','73',NULL,NULL,NULL,NULL,'23',NULL),
('WIS','74',NULL,NULL,NULL,NULL,'23',NULL),
('WIS','75',NULL,NULL,NULL,NULL,'25',NULL),
('WIS','76',NULL,NULL,NULL,NULL,'25',NULL),
('WIS','77',NULL,NULL,NULL,NULL,'25',NULL),
('WIS','78',NULL,NULL,NULL,NULL,'25',NULL),
('WIS','79',NULL,NULL,NULL,NULL,'25',NULL),
('WIS','80',NULL,NULL,NULL,NULL,'27',NULL),
('WIS','81',NULL,NULL,NULL,NULL,'27',NULL),
('WIS','82',NULL,NULL,NULL,NULL,'27',NULL),
('WIS','83',NULL,NULL,NULL,NULL,'27',NULL),
('WIS','84',NULL,NULL,NULL,NULL,'27',NULL),
('WIS','85',NULL,NULL,NULL,NULL,'29',NULL),
('WIS','86',NULL,NULL,NULL,NULL,'29',NULL),
('WIS','87',NULL,NULL,NULL,NULL,'29',NULL),
('WIS','88',NULL,NULL,NULL,NULL,'29',NULL),
('WIS','89',NULL,NULL,NULL,NULL,'29',NULL),
('WIS','90',NULL,NULL,NULL,NULL,'31',NULL),
('WIS','91',NULL,NULL,NULL,NULL,'31',NULL),
('WIS','92',NULL,NULL,NULL,NULL,'31',NULL),
('WIS','93',NULL,NULL,NULL,NULL,'31',NULL),
('WIS','94',NULL,NULL,NULL,NULL,'31',NULL),
('WIS','95',NULL,NULL,NULL,NULL,'33',NULL),
('WIS','96',NULL,NULL,NULL,NULL,'33',NULL),
('WIS','97',NULL,NULL,NULL,NULL,'33',NULL),
('WIS','98',NULL,NULL,NULL,NULL,'33',NULL),
('WIS','99',NULL,NULL,NULL,NULL,'33',NULL),
('WIS','100',NULL,NULL,NULL,NULL,'35',NULL);
--> statement-breakpoint
INSERT INTO "challenge_rating_reference" ("challenge_rating","threat_band","attack_target_guidance","damage_guidance","initiative_guidance","soak_guidance","hp_toughness_guidance","kill_xp","current_creature_example","example_notes") VALUES
('1','','','','','','','2','',''),
('2','','','','','','','3','',''),
('3','','','','','','','4','',''),
('4','','','','','','','5','',''),
('5','','','','','','','7','',''),
('6','','','','','','','9','',''),
('7','','','','','','','11','',''),
('8','','','','','','','13','',''),
('9','','','','','','','15','',''),
('10','','','','','','','18','',''),
('11','','','','','','','21','',''),
('12','','','','','','','24','',''),
('13','','','','','','','27','',''),
('14','','','','','','','30','',''),
('15','','','','','','','34','',''),
('16','','','','','','','38','',''),
('17','','','','','','','42','',''),
('18','','','','','','','46','',''),
('19','','','','','','','50','',''),
('20','','','','','','','55','',''),
('21','','','','','','','60','',''),
('22','','','','','','','65','',''),
('23','','','','','','','70','',''),
('24','','','','','','','75','',''),
('25','','','','','','','81','',''),
('26','','','','','','','87','',''),
('27','','','','','','','93','',''),
('28','','','','','','','100','',''),
('29','','','','','','','107','',''),
('30','','','','','','','115','',''),
('31','','','','','','','123','',''),
('32','','','','','','','131','',''),
('33','','','','','','','139','',''),
('34','','','','','','','147','',''),
('35','','','','','','','156','',''),
('36','','','','','','','165','',''),
('37','','','','','','','174','',''),
('38','','','','','','','183','',''),
('39','','','','','','','192','',''),
('40','','','','','','','201','',''),
('41','','','','','','','211','',''),
('42','','','','','','','221','',''),
('43','','','','','','','231','',''),
('44','','','','','','','241','',''),
('45','','','','','','','252','',''),
('46','','','','','','','263','',''),
('47','','','','','','','274','',''),
('48','','','','','','','286','',''),
('49','','','','','','','298','',''),
('50','','','','','','','310','','');
--> statement-breakpoint
INSERT INTO "skill" ("id","name","classification","tier","primary_attribute","definition","source_system","source_external_id","archive_reason","is_system_canon") VALUES
('1','Precision Ranged','standard','1','DEX','The foundational discipline of targeting with distance weapons using control, timing, and keen awareness. Precision Ranged isn’t about firepower—it’s about placement. It trains hand-eye coordination, breath management, and muscle memory. From bow to blade, the shot lands where you intend it.','serrian-tide-core','skill-54ddbeedb989b48cf76384f1262a3c72191781ee4e112cd3aa039d373a781aa2','','false'),
('2','Firearm Mastery','standard','2','DEX','Firearm Mastery trains the controlled use of handguns, rifles, shotguns, and other conventional firearms. It covers sight alignment, trigger control, weapon presentation, recoil recovery, target acquisition, and maintaining accuracy under pressure. The Skill represents practical shooting proficiency across firearm families before more specialized training is applied.','serrian-tide-core','skill-fbd3588eba38cf211cb6f64520373ed82c7cc2bac48ca131670f0c8a28a53604','','false'),
('3','Handgun Mastery','standard','3','DEX','Handgun Mastery specializes in pistols, revolvers, and similar compact firearms. Training emphasizes presentation, sight recovery, controlled follow-up shots, shooting from constrained positions, and maintaining accuracy with short sight radii and one- or two-handed grips.','serrian-tide-core','skill-ff96545a45c174e7e66de155a9deba37cd699eee2c418b600f5b3ab1a5a963ba','','false'),
('4','Rifle Mastery','standard','3','DEX','Rifle Mastery specializes in shoulder-fired rifles and carbines. It emphasizes stable firing positions, sight alignment, controlled trigger use, target transitions, range judgment, and maintaining precision from supported and unsupported positions.','serrian-tide-core','skill-6291ff297a9d1030d6c8a1ace511a9234f51836ece7844a42922397c204d53c8','','false'),
('5','Shotgun Mastery','standard','3','DEX','Shotgun Mastery specializes in smoothbore and shotgun-pattern firearms. It covers rapid target acquisition, recoil recovery, ammunition handling, pattern awareness, and effective use of shot, slug, and other compatible loads at appropriate ranges.','serrian-tide-core','skill-ec73e36889d80b972f3fbc4d6da3c31772a8fcbc99b6981abaec0c5fb96b19dd','','false'),
('6','Automatic Fire Control','standard','3','DEX','Automatic Fire Control trains the deliberate use of burst and fully automatic fire. It emphasizes muzzle control, burst discipline, target tracking, controlled sweep, ammunition management, and maintaining useful accuracy while repeated recoil attempts to drive the weapon off target.','serrian-tide-core','skill-d85ebe7958af14cb0cd9e890f81cd1bc4a62dba3f7c9a6ee7388e818584ee2e4','','false');
--> statement-breakpoint
SELECT setval(pg_get_serial_sequence('skill','id'), (SELECT max("id") FROM "skill"));
--> statement-breakpoint
INSERT INTO "skill_relationship" ("id","skill_id","related_skill_id","relationship_type","sort_order") VALUES
('1','4','2','parent','0'),
('2','6','2','parent','0'),
('3','5','2','parent','0'),
('4','2','1','parent','0'),
('5','3','2','parent','0');
--> statement-breakpoint
SELECT setval(pg_get_serial_sequence('skill_relationship','id'), (SELECT max("id") FROM "skill_relationship"));
--> statement-breakpoint
INSERT INTO "derived_ability" ("id","name","description","mechanical_effect","source_system","source_external_id","acquisition_type","activation_type","archive_reason","is_system_canon") VALUES
('1','Durable Muscles','','','serrian-tide-derived-ability-canon','DA-STR-40-DURABLE-MUSCLES','automatic','passive','','false'),
('2','Ambidexterity','','','serrian-tide-derived-ability-canon','DA-DEX-40-AMBIDEXTERITY','automatic','passive','','false'),
('3','Poison Resistance','','','serrian-tide-derived-ability-canon','DA-CON-40-POISON-RESISTANCE','automatic','passive','','false'),
('4','Eidetic Memory','','','serrian-tide-derived-ability-canon','DA-INT-40-EIDETIC-MEMORY','automatic','passive','','false'),
('5','Indomitable Will','','','serrian-tide-derived-ability-canon','DA-WIS-40-INDOMITABLE-WILL','automatic','passive','','false'),
('6','Likeable','','','serrian-tide-derived-ability-canon','DA-CHR-40-LIKEABLE','automatic','passive','','false');
--> statement-breakpoint
SELECT setval(pg_get_serial_sequence('derived_ability','id'), (SELECT max("id") FROM "derived_ability"));
--> statement-breakpoint
INSERT INTO "derived_ability_trigger" ("id","derived_ability_id","trigger_type","attribute_key","minimum_score","sort_order") VALUES
('1','1','attribute','STR','40','0'),
('2','2','attribute','DEX','40','0'),
('3','3','attribute','CON','40','0'),
('4','4','attribute','INT','40','0'),
('5','5','attribute','WIS','40','0'),
('6','6','attribute','CHR','40','0');
--> statement-breakpoint
SELECT setval(pg_get_serial_sequence('derived_ability_trigger','id'), (SELECT max("id") FROM "derived_ability_trigger"));
--> statement-breakpoint
INSERT INTO "derived_ability_requirement" ("id","derived_ability_id","requirement_scope","requirement_type","group_number","attribute_key","operator","required_value","notes","sort_order") VALUES
('1','1','live','attribute','0','STR','gte','40','','0'),
('2','2','live','attribute','0','DEX','gte','40','','0'),
('3','3','live','attribute','0','CON','gte','40','','0'),
('4','4','live','attribute','0','INT','gte','40','','0'),
('5','5','live','attribute','0','WIS','gte','40','','0'),
('6','6','live','attribute','0','CHR','gte','40','','0');
--> statement-breakpoint
SELECT setval(pg_get_serial_sequence('derived_ability_requirement','id'), (SELECT max("id") FROM "derived_ability_requirement"));
--> statement-breakpoint
INSERT INTO "chat_room" ("id","slug","name","scope","is_archived") VALUES
('1','crossroads','Global Chat','global','false');
--> statement-breakpoint
SELECT setval(pg_get_serial_sequence('chat_room','id'), (SELECT max("id") FROM "chat_room"));
--> statement-breakpoint
INSERT INTO "sprite_bundled_asset" ("asset_id","version","collection_id","collection_version","sha256","bytes") VALUES
('02de5200-7ec5-4fe0-a27d-85df49cb45f4','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','3d63cd33d4413a0f7c75914c55ffdeccc69e565b8be1c525bab528e3034f1a05','12731'),
('03d1844b-3cb8-4092-aa75-2524175355a8','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','a9f30b1d929d7ce00ebf1c25f47ea40c438893230456323f7248e27586563880','10256'),
('046abb4f-818f-4b79-a6c9-50dcf74b9e01','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','815d1ae431ab7995f1a9faadf926bf2d8355e2df749812d22cad797f0998159d','1306'),
('047fa155-01fe-4806-a5ca-2c469ae4ff4b','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','71cf270588ebce9dce534d57524083b7293924cba5186e956a005186cf83ec2e','7497'),
('059b0af6-56b0-4036-aaf9-f3b1356f1b2b','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','913999fbf1d4c2775910038c0e68814320b082fd25100cb2525a1d33dbe9ea69','879'),
('0a52bc82-2f88-40e9-adfc-25ad85d57c10','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','b22a2a265c4be86d36ed40741d5ced8de83a10170f70217eb9a74d29bde55377','612'),
('0a6ac8d6-8d78-4513-a130-174415ce5700','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','0dee8297497415c3af1be219d78426a1df0e28181b89cc046e5eb1b811b68e4c','6532'),
('0aaab95d-4f17-4c9e-aa12-9b2eceeda355','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','676305ffc03073c0aab94604f5f2d93288ab4d6e65c9841dac527b7157a91d70','41652'),
('0bad4148-f2b7-4aef-a8fa-3a75c4d3eeff','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','f69071f59bdd95527e9fd88e96c56c8f50e69e472144d2649ca47bcb84299adf','7810'),
('0d993360-01a4-492a-af26-ccb048459974','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','1b014ca5a5a2a3adb973115a6bbbf9be5eae973879ab48db7e2ee640cfe3a8f1','628'),
('0dd2a5e2-87f3-4390-ada2-e292e3257b7f','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','1970034afaa37f632390ba6357685bcbcbb0ec27a4e359274fea95c745f14d14','11182'),
('0e90fa1e-b02a-4693-a925-ca7dd6fca7ed','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','6732e7adec5e818a272c0f4c305fe5399cad0e50f2cb5e85fe71a527ecec654e','619'),
('0ec818ff-bd49-4eb3-a9b3-caf2457e6173','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','d2bf6fe2067dbc8138dca3471953340d9caf9c134f78922156d75ba1a7f1208b','607'),
('0f1b5ee2-290a-4d2d-aa71-853b778b24d3','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','8caedd8e19b0fe66a39072fa1c7a30de94c4e745084fa8f0b6bcd43838c057f1','7488'),
('0f73dfef-4cb4-4204-a6c5-c6abf6fb5c64','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','80863f6b48488f35ca89fecdeac42fa887c6231b395b3d22a5c4651baef286d5','36191'),
('111ce1f8-7ddc-48db-a15f-63936c980334','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','e0abb26ce63672a0eca49879d1534ba70cfcfffad7ac6df6abf0d72632814d11','602'),
('11bb575f-3845-4496-ad2f-26c93a288bf7','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','68647ce4bcb1fdee25ca5b939f98005069db399aade026336034faffc11ec124','33245'),
('138990e6-8520-473c-a972-563298f6deec','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','4f3248c9d04746720b2224efc4642a46c7959bd0a9a6aa98fa00b9edcb3e52aa','628'),
('147abadf-c965-4c02-aecb-413bae3d71d4','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','3b8fa19d3f0c6663238b41c82a33b3185fbe0774ef692815f752614e7c28f818','13706'),
('1624a869-8747-4272-ae4e-4bf5496277a1','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','67a7353c378b805231144f3c9a77dde1ccafe8703c9e6f8b1fba1b77e2116d31','30992'),
('1650f920-5456-4caf-a5a3-2430f1deabe8','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','f543dba860c837221de53b76084bb5a35190c24fa64761e402b6a0494dff8a84','160616'),
('16689939-762f-4e73-a211-1b3f4925a4f5','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','c3f9c576409b6edb96d7452d3734efccd2ccc1105ac2d6681dbde0e388d62311','609'),
('19dff3ef-2133-4c21-aa3b-0a489f7273fd','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','cdec6f643325b50603a92c85631d7f594e8b7638da7ff330619c18010ac58d76','627'),
('1c17b9b8-a350-4c7a-a2ea-553968260c91','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','41dbdd0a8076417db7f2132b70303cdb9fcbed1a3d2f45cd426bf1078092cf9c','13339'),
('1c7478d8-10ba-40af-aaf6-64f824d96d4c','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','93e9e394ea6203082122c209cb3a1cf1d0c42c1d6e71a86d67669fec095bdbde','6618'),
('1c74d04e-faf8-4267-a618-736220fde881','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','fe1a81a27a7dc53b089bc1a2396b10f51589c5b05d3d3fba7140c5994314ea76','7896'),
('1c88e5ca-e95b-493d-abb1-d723915f8bb1','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','7344cc4d57b2a595ca4bb33e998e84362572f8af649b0ab551b9419ce89c1946','636'),
('1d702a64-80eb-4955-a7a7-47832911492c','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','30ba892541edd35328ac8fc27db5df861e6ef0b1cdfc0c5431b6161ea42222e2','35940'),
('1e5792e1-2432-4575-ac97-20d720e89ba0','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','ba0c29ce5643beb0cc1dbdeaaeab0a50e8a6b498a172485a853003593db44c42','616'),
('22045367-68da-4adb-ac81-8b1c7e5034a2','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','361bee4da3a3b1d1cbf922447dd818078957d061fd1ea9693f1eb4b6278e8daa','11869'),
('22ed7f9c-62bd-4ee6-afc0-8f222c502548','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','6baa0b9ab4e2939ca6362caef02dacfd45328357b5cbacc6ae946771f05843d9','11346'),
('2328708f-13b8-4be0-a6a0-cec86cf52677','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','35e4d28a63d1766c5026b8afef863c542c22ee3ed4961848d60ac9b1e4f842c0','5427'),
('242b11be-8f07-4b76-af4c-c5693e6da988','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','36aeb7727f128cefb390beb7da8c6849303658b0156638f611141f1e4f5e982c','30503'),
('24f55026-27e2-44a9-a931-8b971ecbc1a8','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','a9be9f24f7538a99550d16453e7c20fa44299ce2dd5dda1fe1361313e3129ac5','1397'),
('277689b2-69fc-4b6b-ad2d-fcd44b14dc63','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','183a22eb96397bde6708c6439c9c3f820af0c6a93831a9c863ec51cd1ec9903e','14278'),
('29cdf338-8936-4d57-a250-7ecb57eab847','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','4c16bae8049bb2d6dc9d73cb8957a6f510257c610ef9a27feb0ca792941f8e2a','631'),
('2a57c381-22d6-4052-a690-872700ef61e4','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','ddbeb6b5bcfa701a14dd4f2f937cf1234228319b65049981051d0654058a5e57','6500'),
('2b8bb01a-b11c-41c1-a5f1-078a60178416','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','328f76a492bac578f5c35d6000eeab740246227674b532170261bac33c7c64e2','608'),
('2c4667d8-bd8e-46f2-a096-a88d3516aebd','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','7e1495b2c930b97e9abaa513e7f112aa930189db666d6f42d943e810d47192c6','632'),
('2dbe2be4-1eb7-4a1c-a49a-3e818713569e','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','562275a9978f58d97236e8f069d3665b73df7d2de0bf0434cc2c27f0030df8c4','616'),
('2e705326-5146-48c8-a0e7-8ccee852257f','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','16d6b6b772b2492d0344a1d08d97892402dba0dba66859caaa8cdd624e9ae9d1','633'),
('2e790a83-5ca5-43d5-a161-6044920865de','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','8221da6e47e9fbb33069b6841a4089a7b1db306d36df4cd513127c052899efd6','7969'),
('2f8b4175-f5a7-43eb-a34c-931779e78418','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','3403b0386017ef24f2bb0dc2586ee87f85ced02684484f985139405c6332b9a2','11853'),
('30b720ba-4cf8-4baf-a8b9-7307b1e78e20','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','2896a22d0f4107b79ddd9806d0d6038b08cbad16ca4903dbf53559ad999c0395','11352'),
('32e15644-bba0-48ca-a926-742cdc8ac878','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','7a1ca6eb385193aa41c66e6d34256f6b41747b5f753dadb9f60da098e7d27111','28166'),
('333820fc-a7ea-41e4-aecd-6fe8690ec787','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','cb7d0f9a2ff3ae7b63b9527e4406908b99ba5ba4c4d6e90af1d607a44b5088f9','8535'),
('354379f5-ce03-46ff-a481-6930f234a517','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','7f964a6a65b777969aaac930c1b4ac944d4846bdabd791122b6a9c16c97cde24','613'),
('35fe7e93-fbde-48a2-a715-90647f00f560','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','0eb5af87cf74bbf71d63269d77156a2d4c9e0571b66a5c3d8d1882a35df2101b','9380'),
('370c3d02-99c8-4b42-a0dd-5e80a54e2e6e','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','ee1af7e00f61b5b9aca16e4f32e7a7fb915c32807e950bf251b1eff373a639cf','60666'),
('39d9346c-d1ae-4572-ab2e-015b08126ad3','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','32c1f52aff22bb0e715e48394ddbf52a637d75bd461393e21590db1ab943390f','924'),
('3c2badb7-c7fb-414b-a01b-0ae605322d37','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','6050555256117aa6935db07b179c02da289c3924c00a961297e690563eabeccc','10329'),
('3d768cf0-2091-405c-aeee-cdd73bb7b0f7','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','465c44a251b98ac10b3ed7105565d27a434c2229c4dfb02c5c7154d7607d0867','7617'),
('3d89e505-4330-4914-ad71-c72d9956fa7b','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','184a53e42937a5dca3e933c4b33b0638554bae783055154327f247e98dbbe0ac','8595'),
('3f51f1e8-ccad-4d7e-afe7-219de575efce','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','8800cdf53ac0e871f3a18115cf513d6a604679fe2a73aed61a863f83f1969cf4','9984'),
('3f6886af-e412-40ae-aba0-57fce50f071d','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','7755f4fe48517b5467b6e1113274e999fc204469d34933bb7172d27562662748','631'),
('402bb377-c439-490f-a075-a8f38df332d0','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','2fd551a190419e1d19eeb7068977a876bc9fbb2fb6c76a857ebcce0cf9ff77c0','16235'),
('40bfa25b-976a-45ee-ae0e-dade901146dc','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','af603705210557b76c3e6b3d11640d7b7275bd0936394491196ae7538cb66cca','20411'),
('41cd889f-316a-41e3-a076-3c647e673ef8','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','44eaa1c7327c7f19cb69e26f33886ca6a10878f768589ec23024100314c52be5','816'),
('42fca1ad-f9f4-422d-a42b-ddf9ffd84a72','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','9178052b235f308c3fe206f6bee058361510e60e88d2d85e50c7771df39018bd','604'),
('42fee856-5d43-439f-ac2a-495e4e7f7b38','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','76b3af5e618fe7882b821bb2718438c8d63549db2adb71015554a85ed3a1106e','7071'),
('43a4a125-13b1-42a1-a54e-c3a6c663a147','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','ae04649ee79c12abb82da90ab783547b7d3593773a4a3327e8c9e3be550a31ae','13940'),
('443827f6-f5b8-43cf-af5a-cc3f34844562','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','676305ffc03073c0aab94604f5f2d93288ab4d6e65c9841dac527b7157a91d70','41652'),
('45662153-2b98-4f45-af5c-313f011cc79d','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','5ec039c182561796cdae1b52bea88d2d73fa26a5ea5b2b23e923bea3752ceaa8','6519'),
('45831948-f721-47d3-a3d8-3bb497ab91e3','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','d7ac35cab755805404b7f4aa171f1e72335b0ba2fe8fbbf3f8f7689337669108','29053'),
('4828ae9a-d1f0-49c0-adf3-2248776add5f','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','1e912516a49737f8a65c89423211f722c906a8ef94f388147d28f72a8b9a7bfd','6359'),
('4993bdd0-a961-4b06-ad20-b0a7630bd5c9','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','0d65bb34935db0ccbe5ce0cf93271f689982576c20ec818b2e4cdec5bc8e6c6a','47817'),
('4d898541-34d4-41b4-a7e7-2a1142af885f','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','84deef7f369de001885803834c1435175f4114f1b333b34842ee036893006463','6565'),
('5081d7e0-4143-4d88-a871-2e688784218a','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','8a3a3e0a9ca6d62e1b55894bdb6e32fdfdb16a4defc1bf286b2ad50a08e4651a','29299'),
('50ca1970-68d2-4615-a626-a37c84aff326','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','020f3a134bbd680a7319fc48bc6f1389adb3fb4099443d10bc3ad74a445f829a','65224'),
('514fc2f6-2bfe-402f-a5bd-35c9cdf89a02','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','a77fe66917de379cf493817254a829fb249f7fd525073bde7233ddc5b0f1d2e6','927'),
('51b03209-923f-4efc-ad85-f176c22c4aa5','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','5193a94ba0e9079340875d4a830561968c265a0c4d1f66be682478c846f7bb44','1218'),
('532b8d8b-f03d-4407-aee9-de6e94620b33','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','daf7028df3040ba5258ef3aca4090fc4ef5fdb2b7e49c1a873840ff66abc27c0','6691'),
('56446969-ab69-4b39-a2ed-49d8ad2d3afb','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','f7b35096eb3c982e2760b2cfb15224a44b442ece9e1cdb4a2afac2aa633ece8f','3810'),
('564f8341-1304-4f53-ab4d-c3251bd6971a','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','f23ab402bd5ef04a5c662a3608761f75a165058121e91e34fb842149b4b35b82','6765'),
('5ab91f67-8de4-4f69-a9cc-757d66b21b5b','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','dbfaed23d2a1142888c51a555cdf5c36fdf430af2b40a607f66ccc735d271f37','42686'),
('5aecd64b-3265-406c-a6e0-33f12aaeed90','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','7b7180e85de3aa43c71ebd620d1308199024a4eb12cea5c9f165382386538ee1','4869'),
('5cfdd863-5ccf-414f-aca4-6914dc1e11d2','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','c963dc931fb8c50a4d2ce4674e02a986b3a34db162930b692d842e529f7a9e84','8336'),
('5df7eafc-01e8-426b-a0c0-9fc8aff2fa93','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','a399ad3ecbfcb8d286d0a2b1ffa41552a98332b4e4caf0bce678211ae136648c','94352'),
('5e658bf8-c60a-4c21-aaf9-92d401caba34','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','0ff42247d2c4a2a65ede30c98314514507d04aff800dc993cfac7678c0b47b34','4366'),
('5f75454a-ecd4-40ab-a783-f9de88a0c22f','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','46a0b286c551f172137e4f4db2d99c9b7a0cdedbd32db4d602c55210a6851e2a','104902'),
('608e12cb-3915-4bb9-a922-7ef3f3fab5ae','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','f19b214f16f7fd4062678590053c8bc051242468df8d45e8590ba76f3ab25d23','13415'),
('634d8f08-9292-4672-addf-7e2d5441e358','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','34bf738257717c7c5931706228617a5bc1eb78b6951963ce7ee17c19edaa7a5c','6874'),
('63afa028-c08d-4faf-a2ba-53075b020e37','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','a2ee16d368f1f0ddad0de40fb59fc968e04db92995eac2c816b6e6ae9291935b','7557'),
('64645cba-6de2-4627-a8e0-5a3a43660c19','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','c8626af83e80676e5f1e3fb7320ec24145dc0b4a95fdf44bee196b6e7a0d5cff','5738'),
('652a309c-b501-4505-a41c-d99bb9eefdfd','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','212c536cc85d59fe234c6fcb567f5277112678dd6202345c06fefa7132306e31','15309'),
('666fde1f-bee1-4337-a45a-3bb755d4e7b3','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','82b827a217e50edd0f071c48de6f8107c03547fb5a395fbb26fe38bf85e19cd3','6883'),
('68e6d20e-9829-421c-aaf7-769b0eba5c07','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','dd5d17925793659d1d3185c6665f65e19e45f7e32f2ee9642f1462d540a7a2dc','13135'),
('69a7fdae-faef-4283-a5e0-cb5f89035040','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','6e6070f6e0b708c7b4101be5a05ced4d77392242fbc997041dab8e478ff817aa','4638'),
('69df25fd-bb67-497b-a535-01ecdac24e79','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','699a254b59ebc281ef60d9322bf26ee35ebc3dd108862c5bcbbee5a44718cf33','46536'),
('6a956ab5-77fe-47de-a19b-c3e064c369c9','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','d977b1a5aa47494c5ca95f1408b5dfbba3b072e6af13714b2376eb94eeb42372','9558'),
('6b431b64-6ff0-41d8-a9b5-b3bde7703390','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','26a176476b1bcff3587399aa2187c67fc6eadcf368fb0466b2200b4fed28c423','30337'),
('6c025e25-cfca-409a-ab0d-70cbfaad5b38','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','7e95a162168f3e77563395c472115d8c52ec3055fae016342cc376a5ab4a168d','29455'),
('6eb3289f-ec00-4215-aa5c-299138ba1eb1','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','394cdf5770caf667d72a58a59e7fd4bdca13b8c343ad9d17abe2353b78703ead','39586'),
('6fe5c4a5-db4d-496c-a6f6-233ce1899c80','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','c182b324f2d476e77b1bc03e81d1d88a9fdcc39dc4a7a43ac66912435272491f','28835'),
('700aa3c7-2f52-4039-a4e7-7ebdb7a22e1c','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','24cf6bfc3908c8da4490445b36ac3d8bc785c9d6744ea7f1db3b18ef82161ebc','15890'),
('70922d4b-52f8-4d36-adba-2b6108dc0ce5','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','70c11a41b345e5593493bc5d7b71df48f7ed627a513b3da917c9fcb0031e46bb','10539'),
('70bfd1a0-6ab2-47ec-aec1-5c81aaacb8d2','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','42d2a2aac53b33041adc6908a42a2974f168fe355c05046b19ca63220abb0df0','10523'),
('727e2cb3-38d0-407d-afc7-2ffb7ae6f1e4','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','6c6ff5b235c44b8ddc23f76113f77c0d47ef21fac8c80a730a9793cd9aef4686','4804'),
('72c53163-4d86-481f-a6b9-1a3612f429c1','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','699a254b59ebc281ef60d9322bf26ee35ebc3dd108862c5bcbbee5a44718cf33','46536'),
('7396550a-08e4-44aa-ae53-20bc10d860b4','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','115b180d8c545cf01e60cf1c389e42cf545f0d1cfbad55b17b86788e0e74e580','10416'),
('73f9b6d0-8713-452f-ad6b-86af71587c31','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','e96097d9e9f41a387f5398433c049bb0558555a91c9281ba228a97f566443368','26482'),
('75d12510-af48-4303-a474-f18e7624a0d6','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','87bc89ca57d93574a2c3c041d6b5a45af3710d27890bb29efff3590c4b5fee31','12253'),
('7890b7a4-8dd3-417c-a106-f96f5839a25b','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','af2e8e3b99b78f3c649c816572aebd7b5eb05a24536fa85e2dba55681d6497bd','1334'),
('7a2b267e-7335-4f94-a853-1478920a1e88','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','74e09ec053cb5c35ab6a3f1817d3b959adc1543af5a6e4e9f47cf679927828e7','623'),
('7a9d9d35-cbe4-43b9-ae37-b8b02872fa2b','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','c9adbe54f7fef43248fcdb6ba3657d966ce73fbecc8f053fd0a7bf7d491b5e5b','27614'),
('7a9e283b-af9f-4d10-a86d-0c972c9100e4','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','74a90604d6501ace2f32d1bb0c74a64f0abdf08dc118c7a548eca9d4cc68826e','626'),
('7b372561-2993-4671-a056-27f37197b5d4','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','98cbf8bcb11ce4e031987961038fe28404d35375c1e0ca6a2d02391c94c33a7f','10543'),
('7e51a957-d184-4451-a9b9-bf4c2423e607','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','8a0821328b895de989357662067515d08843d8e823ad15c04b8f2400138a4b69','623'),
('82da5418-2712-44d8-ae49-a416ff9e75be','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','1f6deae8c5fbf24b6350e92ce175088aedfab258a33fd11eafc528a641d6ee49','632'),
('872c3c88-dff0-42cb-a937-0be405285718','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','0f483970f81304aa63d2d1e6759af62c67ac31257a9dfa8be2ee489da9847319','6826'),
('8a553016-5ae3-43a2-a668-c42ea27d8c8c','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','0b3b13a2aa1683014c8ccda4ab2c19b54dfd02980f2f667ce00b85883badccb9','6389'),
('8ab23990-7421-437b-aa8c-ef3649c155e8','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','3fbdea21a278452e823df290d3187a242cd1e454b4b4c38bdaffcb3b0a707805','10869'),
('8b363792-353d-441d-a68e-566d99f15e4e','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','02a682c7d2218186a0e1ad61dda2df0ca68da91b02571f524968f0c924b3ff21','9343'),
('8beeb0d3-251a-4a22-a5cc-bd56682e3d19','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','095f55b3b85ae7b334531e84c6e82a47b2f1bcad10a8028117a6095ad51d5b67','44762'),
('8ce71edf-d049-4042-a468-d5f9fe58b1ec','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','97d3f789c7cdd8b5f4ac2ff647817ee3e4356c7577afda8ee05c9e29cf8ec007','9396'),
('8ea06fa7-ee86-4899-a9cd-31aeca1f245c','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','eaba70cd315264f7ffc6f603101b279a41519b2d74221f16669ca080c1a26d62','10294'),
('8ed2cbb0-083d-4850-addd-0e07809704a4','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','4767cd169e1bf3e6340016ccd63c288a2201a24e033768319002b5824969cbe0','54011'),
('912f5dc9-5d47-4324-ad0b-dfaf58c3f36a','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','2ef9d173ac9f6ba7ef793b7800e8cf5e50541e27f98375fd67cb4dd7a70f588d','7175'),
('9154ad35-893e-49cd-a68d-f63ef022ad2b','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','301ade35fe279b26d26f6e18f9149caa4fdfbf3ba9ce95b16893c55c3657d02d','44188'),
('91599a48-d11f-45ac-a198-8cf0c04d46dc','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','b01462875c3a22cb100310ad805c5bf225f13c2512f5f2df214c1ff090efa449','30161'),
('9172ab9b-03e5-480a-ab78-50f46f34cdac','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','7dae4063250e3a9fdf4d9a28b36e7e3991d145d23eb7090ee2c92f216c1c2b6f','9060'),
('93e420c7-5f38-4a4c-aa66-8e81b3c75a9f','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','6ed7b2bc28967cd8592ae11637eb76e3a939f5cbf37d70fe11b96fc04a66d831','10713'),
('94374269-a4f6-4934-ab07-f728402be9b3','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','1d2c4f9e5ee7b0889c318383a84502529f9cc76200dc6bc370ac968b26609cf7','617'),
('9696d0e6-1516-48a6-aede-e771f43e338f','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','201103a724b83d1a9e0b1a155aa118695f11776b860f975a2d8075cdf9914144','8186'),
('96f5639e-ac58-4b46-ac22-e68af82d713a','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','fd39b6328e47e4161ab1628ab355af4621fedee823a64933c5fbebc22d6923f9','27628'),
('98357853-c218-4e48-a66d-9e1cec3c0125','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','d38419a66a4a65c89cc5635f292d2ac3d3d381a3fb92c8ded7e36e8f80d814e6','45502'),
('984c422a-be3d-4d4e-a42d-8894ecf1642f','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','ee5d96a96c36f281fe229339a918645042a4f6ff677208d779ceed9610786637','609'),
('98d450da-40d2-4789-a4c5-696145619d27','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','bff55e116ea80ee13ff10a814bdae4290532b571c70efe9a9aaf8de7bbb387a4','8724'),
('9cafd5de-b9e9-4d75-a34b-44d401d59010','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','f16a53835f87e8e25952d3572035cdfad9a9a6530654ca87598dd2f76fcdcbb9','38123'),
('9ce38004-593b-479d-a067-5e2c8ea4b798','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','5b3138b55c74a3a7ae849f723185e474c673142350bcc9da9c37986ae6c02c54','8036'),
('9d25e409-b5e6-4ac1-a42d-956b9cace911','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','1973f94823942727fefd41667bd7d4811c13c125d6078ea3f2dc2305f82593ff','10545'),
('9f99f751-bddd-4143-a526-a7c5cd79c6bd','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','6abe7fe249388a61c546686e587abe3d7f4f43e9d18b64664124b7d1d05a0bc3','56280'),
('a0e74ae3-18be-475d-a38e-1cdd41701b28','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','b91e5de6c9174ba7cf2c843a93ca12fb5495402f0cbb8212b3d8b7b5d8710d7d','27305'),
('a240ec09-e6f6-44e8-a05f-7894fd86f7de','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','8ef1529071a119f3516095055dea481b2e9ca263bc0f4ee7db6d82976051e3b7','632'),
('a48da4ea-d597-478b-a04b-ab1c0e990c78','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','35904ee064196bb4ff08fd8ffe38808d57778ee0b39dd6eb88264554863191b9','8963'),
('a5da3b24-6a80-4e9b-ab14-6d4ac3e4c806','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','78d996865b7b141182a8fd995c54cd497cec16e32a0114faf2ce81d56c72a4e4','6780'),
('abe5efcb-ba83-4df6-a244-fba68550b98d','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','abff4cf36e416753a595f2dfd3d40e1d04a3915de76772aea59315b92da89970','1918'),
('ac10e981-a0ac-4b2a-a3a8-7196f3617765','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','cc6b6f3a873b0d7b1ec983dcb05e3046f1d05b80796157c8f7494e6d9794b033','22033'),
('ac4daf09-57a3-4c28-a649-ba1a78e8f83a','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','32f8292dec3bf580052d3d722484f9939167a81bf731a8199e16b733ed008e67','617'),
('ae2f9606-7365-43f3-a874-bc8eab674a2f','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','b8019206bc82274c385c3dfadfa289f857357ebeb8b0f4873818a0857b55f70b','9778'),
('b24c5a40-ebd0-4791-a831-5b094c400a9f','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','2d6551eab0266e703d96cba5430ddb25fc7ee50888c08756044f4542894ba575','13297'),
('b2cfb4f3-dbd2-4eaf-a265-fb165e02f9a1','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','4d978eb7a2be27dfa8004a84197a1d1af83db07e8a592ad2c2d47561ff87cc96','1349'),
('b509d287-9044-438a-aece-102e9e11dd37','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','5c2c23679c13d0501fdd47fc53b91de4e5b2e6092f781c9fc66857ca776f01a1','86290'),
('b5a9ec45-c12c-4df0-a941-4b3ef9ca0dc6','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','35dac2a4d8f15f51db3df4ffe1421f8dbb51405b7b6fcde54d02f9c38159deb8','35899'),
('b9c08c66-aa96-424e-accc-c96f208f3bc2','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','a6bf76df4dcde682c6f81e05b61abbe11bd38a203f179a335a83b79f628651ed','4820'),
('ba8ff4e0-aa5d-46c2-a25f-6e125702b71e','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','8539780ea6e0c1e67c9d2b1c0edaf756ccc9d82de29a5ec3ff347ba0c500af37','34520'),
('bc0959b4-1813-400b-a4a1-1a74122d8c7d','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','63372c4c6ada3c50b0edaa2fc9cd7ec61bf635ccba1f0bc0b3f46ee34d015067','10593'),
('bc7c7703-7641-413e-aadf-de76ca18568c','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','ec2f200c84c30dd31f191e99639c3b28072d098e3183df0e0436f9f823eef2e8','10037'),
('bd64d531-c170-41c7-a05e-d2d323ca6930','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','9cba79cc620f03229f585865febb78e0e2266a2826d6f1a852fd836d27eb8983','11336'),
('bd808235-6ced-42e5-ae90-28b1ada930de','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','8eab29ac0b7e2a46c32a5a1e491c563e422ca3e81ef269c22e5f2b1e5b37acf0','5783'),
('bd839697-933e-4f3e-a745-4925d39884f1','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','f26cad9c752565f3fb4f0e07f27c049b4deafd670fb17dcbc928c9ee807afb53','62488'),
('bf48e37b-ebb3-4483-af95-2a71d37d7dec','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','a4b70505c40c8410e82079caffad6531499fe4d9f74623b5dc73f0c3dd9e52e5','7559'),
('bf624119-1357-4c15-ae2c-99ba8debd113','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','b31a50c004ae62df643416915bc95111cba4080746efac5301af3ae5d07bf77e','38667'),
('bf734db0-b8b1-4577-a5ab-7960f5fa17d1','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','88898f6d6bdec34cf430a7e111af327317f292f24351f18b088374971a9959c7','6665'),
('bf88f9e4-1b15-4f36-ab8b-a64ad1b86cdb','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','bddc0fe9040b058bf8ba454b2d114ecc989f5d52645d17d6f4f8477b9271efd2','6424'),
('c0a34593-40e2-4c24-aa39-86ced302bdc1','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','caf1fddeabf8f76e9ccfcc81b11f4eb718de16a0b5ce4bbb19199d549bd48609','881'),
('c1bc84a6-f84d-42de-ae8e-065b08be53dc','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','4801ef7d4c8d198986dba84f407cc09307214807ac8fab075d5e249e925c0962','622'),
('c387b6b0-7cfa-420b-a519-6582ff66f721','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','dc3cd7f5b553418fa6b2e967de8b7bd1f16f52c8ed6f53c9b4645e728202b19d','7132'),
('c644cc09-3e66-4893-a7b0-bedbcdd62d51','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','b94033b92b9171a4c0e071650e89d6ed2f467eefe1227b79fea1841c438eb4a9','7507'),
('c799db5b-4966-4626-af2a-df867ccb7671','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','16f2cb9484fa40cd336fd073abd102fbddaf133ce35ea74482b2236b37c0db48','7188'),
('c81e58c0-6fff-4f14-a8c7-5a175a89dc05','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','a780e3ee98ab9c4a6ab43d08805a89b5cceb0e3394749aa954c1297811913a09','605'),
('ca0f85d1-d655-4b56-a06e-69a8d3cafb95','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','55f0df64f2922f22ac7af8359eb54e6b89c89dd93c3c4509532f9f0ca91efcaa','84526'),
('cae59ba3-720f-4744-a24b-79ac1f767857','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','a8a20ba3069c6560fc01ab2ed94a3935190d762acd53467d34c5fed61591d0f3','39983'),
('cb7a4759-864a-4e78-a0ed-b1788442be96','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','4269d7f3f94fc2b044f243f81430703e8fbe5f6ae3c3c6e684715ec7d85103b9','46258'),
('cd7e52d4-56e2-45dd-a1ff-b514cff3ece9','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','2b489031448831a69cd4240231781c88b479dd31526dbf786096de55e9b8fe31','1279'),
('cdceda2b-f125-474c-a974-fbc5eb916c69','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','f1ef610c2342b12290acca26ed75ba260315c02704b7aeb44fa0234e3ac286ef','781'),
('cdf1816b-26ea-4d0c-af0b-2df80006bb03','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','b783bf4616b21ae3657e8ba6203063c40f3e0d2e1175fe4e30bd1df2363d4dd2','8678'),
('cede911a-966e-4544-adfe-cae95bc0bd01','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','5df4c44e12f520b8a9386e1a83831b75bbee5e8c89fd0e937553e6c97ca6d037','50946'),
('d3da5d24-b1f5-4d66-a0b5-7529a1bcf2f3','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','e51696cec8ff219229c6532dd2d7fdeebf1332600a82018a6676a08d0aa1fc72','1265'),
('d595efa1-33c9-4b4c-a738-58c4984869f1','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','ea1750c58ff1d14ca2eeff738b4dd3223f2f58e7b57cf0c940752658d48612ea','46657'),
('d72a3363-75ac-4923-a612-0f44502518bf','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','faa08f22e7798eb2299e6328c9440932427b7044df4f2ed5227094bf0f223ec2','620'),
('d8bc80ad-a161-4481-adfa-8196945e62c9','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','8d2f7a492703c24dcd404e4d9596f4bebdf207bc4141a606922c3bda9fc52feb','616'),
('db684115-eea7-4f09-a68c-e5c1555216ec','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','0246b433ffae50444c0a4bee794e531b62397ed720b7cc0a2d1b5a34961129d0','11431'),
('dc03d9d4-4b96-4a11-a573-b87dead085a4','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','ec7172759a2fbfb63dc3aa3cddaedd37e84bd7e506953695633fcfaa90ffa645','7275'),
('dc8cb0c7-5ff1-4c3d-ad26-421dfc3420b7','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','f21b18473f56983294aa6b481627c6428ae39e960d97a19576bcf70866fa7628','5656'),
('dcc84e85-10d8-4ca7-a78f-d39ee732ff15','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','0873eb339a44e65249227f945b9780543b84c0665177e26977d7a02d1f81e104','6288'),
('ddb3815c-5811-46a8-ab2f-69b79d1c4873','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','818fa37bef419291ebed20d41660aa94864f7f754f40ecf18b040ea0174fca39','12067'),
('def0bcc1-f153-4e35-a023-31cb97dca016','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','b9cde2462c4017613582b5639c62d7c2660b06179e7939e18061b048f90f820b','47171'),
('df95a66c-13e1-4176-a386-155c0263081e','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','06848c715bd5606d10c610356f7dda5dd921f42d4bc1020c1f6a7080b4d315a5','708'),
('e0815852-b58c-4d23-ab59-7488d9a438f0','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','e5fa923f1aa1b59d673502e171d1df848f37b48ccc277f0698ca0a9d1e3caa98','626'),
('e10bb19c-9425-4331-a2cd-c386b3def5c0','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','45c4701f01d9778d5f40de3a62399ad217512f333c5d023b655affd0eb8a3631','57158'),
('e1a79db8-ffe0-4a5f-aa87-ecf7a0bb71af','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','532257f1e1bf69aca420f9d0b5bc374bca6d46fd23d55c98a94f31f803817511','6663'),
('e42b414d-21ef-4e3c-a08f-49e0392bcd8e','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','7955b0553cd30caacee28d98170eaad641df683992ab2446846ef3f528911f7d','6038'),
('e4a49114-c140-4fd0-adc5-49fa52aa5f79','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','b43c65198f11d2afdec3d1b1a0cd3e3b6d9fc074b05c9c6093e0019b8dc8d20b','25586'),
('e4d58e38-ba6e-4c61-a264-f459deda65b5','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','f95fc079672e36a61e676896bf56013554bba0979bf9b4aec9f73105dca24060','38650'),
('e670e8b2-25e9-4560-aef9-9d179f34b89a','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','f4b84dcfadceb9560b1a20dfe1bd58fab4af8b771c42c6e44ed0d3d3e8d09ada','625'),
('e77b2381-9dab-496c-af66-d1f899455e74','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','50a9df1f3a89df6050ab89c234dad5e4ed5951a7b909f24e1d838da4d818430b','610'),
('ea2e5cee-17b4-4016-acec-c0d0798480d3','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','3b0bd3e26ff9edb6a5bfcf62a6216b24489181e6266d07b4a50de3824396d8e3','6240'),
('ea7d4f63-9b11-4e80-a01e-ae4e216ebf84','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','be2478300fa6af50be9a231a837f54ae90f96db8b845b33e97d32ae051f1f633','25482'),
('ec652519-ead0-4af2-a5c7-df228f6326e3','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','511ae8f66f43f821f0573cb7cc0790a9911089b30d0295ecf1161848d0ad7e0f','7848'),
('ed2ad31c-89df-427d-a3c3-e01a7547e7c4','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','588b90027adc84a59f2597707df4944bd86d59f69cd6cebdd8a8f7125c19e5aa','610'),
('ef93b02b-6ab1-4f7c-a9b6-4a47fc54812b','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','3df056b508c192a74dda64b5aeb8765495a419ef7944fb9c3a66d9cca0a9e51f','615'),
('f051e7cd-ef4e-469a-a2ac-a6018e761509','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','ed993fd73fb0d6215f7cf474f656e85c90b1df3cf3542749ea793b7696698d04','7953'),
('f0d21a56-d0b3-4d07-aa95-80d0a7e1284d','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','4759bf6bdd47542eb0c095c19db28e9762ffb9c0255e25672ff8ce09de56a074','1144'),
('f25000a2-5cab-483f-aedd-26a2a3b580bf','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','1ffc69d165ea29d61b1170d06da8e47795b20814a87e0b13ebb24b7d71f7459d','627'),
('f3864432-e58c-4f87-a5f5-1b9d4f1a8c85','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','f21634e6b7806ad20e2c8c522b350ece6c7b840d99f4e170a1ac5eb283464a5d','7480'),
('f431a083-1c12-4a97-a2f7-5bf0191d27b5','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','dd8cbfe9cb88a61e94425f1dcfb3a39309813f8d3b1c181af3dc2d0d3b4a608b','6914'),
('f515f077-e909-48b7-a2c7-6ded32f6b6d4','1','2649c42f-3d70-4fed-a26e-80777dbc1893','1','4c5c52b59de745140f55db335f90486fb95fc48f189d5900e3335567e8e784b8','9377'),
('f5419d0e-c6cf-4943-a135-f46ea44383f0','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','b730551f4859a3971f5fbf722fa2f014e49bc2ccf9addb02c6d8a372e02a0622','601'),
('f7bff469-ed93-4b59-abf9-9cb66b8f86d9','1','faa9101b-cfa4-4fa7-a395-8a0cbea1ecb1','1','0cc5e12c593074ec4869aa56161f2df4b2dc968e780445d09d3780f25b0a48b3','28173'),
('f9e6076c-106f-4ee6-a11a-9dd8d8286111','1','f5eeb7dc-dd41-4a7b-a19b-d95701469acd','1','d42495bf4217c0645c731a4ccb379f735597c2cfca4b89c1e630518f62484180','637'),
('fab1ea2b-fac2-4dad-a364-ca78691bdf2a','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','eb809f3097ad3e9eb846544a9e89c9eab7b33cbf14e3065102d6046698f71139','627'),
('fb8d91f4-9dc3-4d7e-a1ba-3ced6eb63a4f','1','66a86de5-3e79-4b9c-af56-85c97d33eb69','1','019a3b7a179e5689f564111e7c89e5456e639db5313416e3618096280b664134','10828'),
('fd1da51e-93c7-4aaf-aea4-a76e8bba06c2','1','28db1335-b8dd-444b-a3ee-4df0fb168d51','1','ad452e3467607a7a62a54d969f5471b63b0ac1010c69b8d0252c2a6c42b8b472','622');
--> statement-breakpoint
INSERT INTO "atlas_pixel_bundled_artwork" ("asset_id","version","columns","rows","images") VALUES
('1cc3a4c7-08f5-43de-a9e9-9fab71b80eea','1','4','4','{"32": {"bytes": 26571, "sha256": "c2f62910a8e9dffb4dc6dd92c038b447211cc17166a792b1549c423b9462362e"}, "64": {"bytes": 94059, "sha256": "7637789d90fd61440092c014f37abad6064bb13667a078d106a04195f7f166c4"}, "128": {"bytes": 349134, "sha256": "19cedbeae491d323962c2f44d310a674afcf44bda5b306d128f1cad5e7d38ea8"}}'),
('2f0ff803-6ef1-479d-aa1d-0c1d4ba67caf','1','4','4','{"32": {"bytes": 23924, "sha256": "fc94b1d958913a299d8855874df73a1e82d2227f452f2a8da62c4a78585e5da4"}, "64": {"bytes": 90088, "sha256": "d24221d6cdf7c82e87f7a4b551007416f67bba589845765fb4bc61f63947e58a"}, "128": {"bytes": 341571, "sha256": "34667a4fa966384c2f1f5bdd41a18883714b9fd8922eaaf4d75384b8902443be"}}'),
('32bea45d-5bae-4f35-a8f9-b0d21f78f2da','1','4','4','{"32": {"bytes": 30646, "sha256": "ad2fe690ec7985f0b28cfe4fd5034600f38a3ed46be00b6fc77db64b7c834e83"}, "64": {"bytes": 116011, "sha256": "a21898c1529fc5345f7783617e1bd6a9d378d9a5c15a580138130f99c3dc9b9d"}, "128": {"bytes": 434623, "sha256": "0d4d6965de489e0ec65ceb3c5c947ebbc83d243d677f789e0519ae3f2317194f"}}'),
('55f6cb66-8d5e-475d-aeb7-a7435d0d56c7','1','4','4','{"32": {"bytes": 26670, "sha256": "0852f89e90cf5dab38d5929e10f58b12ce3ab6c873eaf700707a84ceb1652f59"}, "64": {"bytes": 102164, "sha256": "e40b5a1322986ff22c59b88347278faffba0e1aaf715e53b7311b9061e9849be"}, "128": {"bytes": 392088, "sha256": "221d0b9241510c07db6749a1514640abb23c4c43433bf3c572c0087f009b00f8"}}'),
('5abca9b0-d59b-4b3a-a4ac-ffc1a9cf7784','1','4','4','{"32": {"bytes": 51552, "sha256": "ae34d3f00688308776ccfd9cda3c26e223bbbe7824affc8a17283ae866bf9852"}, "64": {"bytes": 197945, "sha256": "6ce30a18ced4da931c6c22e99e52b6d5a164036eb7cc5880bc80963384c57820"}, "128": {"bytes": 777127, "sha256": "80ac2f976c89c17a8851f6b36190cf2312f2ac5496843ba76b69bd4d5d642cae"}}'),
('8998cf56-74db-4266-aebc-19ca25789ac0','1','4','4','{"32": {"bytes": 19679, "sha256": "c16860e1ad1793837a2f376e3bce8fe20da0b31f99c92fe186c37bf7e8b7faf8"}, "64": {"bytes": 68846, "sha256": "942e0d36062ce164abae11cd39b16c6241d2c4bdeed3b1995f2e5ee9ffa9153a"}, "128": {"bytes": 254222, "sha256": "8abb5dcf97c7f0ad330296ee77cfd51a07c88472a443f36814a6baa50973f066"}}'),
('91836573-6a4e-4913-ac5b-ac864631b20b','1','4','4','{"32": {"bytes": 2566, "sha256": "9825e1cf90bec408336580b9e038dd4950944000c14c3f20115cce8a25d98f85"}, "64": {"bytes": 10298, "sha256": "8c795116f55aeeed30fbdf7d926633eeef0e75a69b6cfa81487a7403ee3a67b3"}, "128": {"bytes": 18541, "sha256": "072c7bd14cb7dbc87733cc1902286b065da0ec97a3c23da346303d8a07cfbdc4"}}'),
('a5780224-15d5-4327-a44c-ee1b13c2ba5c','1','5','3','{"32": {"bytes": 20805, "sha256": "fda520847c24ae6185dd5d0dad27f9ebc8bfa1ff3fe49f1acc619d1ded14b0ca"}, "64": {"bytes": 76897, "sha256": "a64fe100d00a7703692995e34be0a93d5e81b900499ce541c58e7475b61ffb32"}, "128": {"bytes": 287239, "sha256": "c5caef1af36bfeb5eaa1d9e41ca180ec8f48b2922bd989aef3c2e4c152a2e347"}}'),
('a788e131-150e-4b15-ae6b-583b73168d1a','1','4','4','{"32": {"bytes": 1137, "sha256": "15c176b7d7c7a824922398c5875ed4bbb233147bf5b291938fdf0ef3d1c79d13"}, "64": {"bytes": 4207, "sha256": "64a750788fc7fe3a24363d3d8a62098a76ef1d6dc57b4fe552762a6c2b9fea5f"}, "128": {"bytes": 9645, "sha256": "1cb21e89632d59deafbd5eef2a932c678712427a3f62fdf46052d0d136b1b6bf"}}'),
('b807c39c-5a68-492a-ade0-c8097a27c1fc','1','4','4','{"32": {"bytes": 879, "sha256": "10a497e14c37179c8af89dfa781b87183c3f83f30ff2b560cda0861e23d56fe4"}, "64": {"bytes": 2597, "sha256": "fb107ad5423ccfda43122cf04fbb72a3a289c0486259f14e4d229403efefbe50"}, "128": {"bytes": 5143, "sha256": "fdeed30c81449e6578aff0c59e36d7aef0693b6612d371c96457a99d7b397a6d"}}'),
('df31e413-7f27-48a1-a794-9c7594ebb744','1','4','4','{"32": {"bytes": 34551, "sha256": "fa2e367dbb564574293e9dc3be364c69f1bf6ed6840775df20d5989159ef88a4"}, "64": {"bytes": 133766, "sha256": "d6193439861c5e36fdeeb0dfd2a25f7b38dedda126393cb8d9819bf783000e29"}, "128": {"bytes": 515449, "sha256": "1f418f243f443bc95eed88873c471768b0f3844aab71c629f4f0cd74ef935275"}}'),
('fc02fccc-7839-45ac-a5e1-f8f99517d993','1','4','4','{"32": {"bytes": 34362, "sha256": "c71bceff0bc0c4e96383dfeeabfb88815ae1113c02a84d7b546f20500da78f18"}, "64": {"bytes": 120793, "sha256": "22bb4c40e132ccf8cb22b25a2dbaf1b30ca26012eb221ef977a9f3821e29c558"}, "128": {"bytes": 436491, "sha256": "18e39d5edb9888a327ab4dd4600e6c35b4fd8a914c623da5a85c1ef14cbd4af2"}}');
--> statement-breakpoint
INSERT INTO "membership_plan" ("id","name","description","position","campaigns","worlds","storage_bytes","publishing","subscribable","monthly_cents","annual_cents","active") VALUES
('ascendant','Ascendant','Complimentary lifetime membership awarded by the Website Owner.','40',NULL,'9','50000000000','true','false',NULL,NULL,'true'),
('creator','Creator','More room to build, and the ability to publish your creations in the Shop.','30','7','3','25000000000','true','true','999','9999','true'),
('god','G.O.D.','Room for more adventures and a World of your own.','20','3','1','10000000000','false','true','499','4999','true'),
('player','Player','Free access to play, build Characters and host your own Campaign.','10','1','0','2000000000','false','false',NULL,NULL,'true');
--> statement-breakpoint
INSERT INTO "hosting_product" ("resource","units","monthly_cents","active") VALUES
('campaigns','1','299','true'),
('storage','5000000000','99','true'),
('worlds','1','499','true');
--> statement-breakpoint
INSERT INTO "product_category" ("id","name","position","active") VALUES
('adventures','Adventures','20','true'),
('books','Books & Handouts','70','true'),
('characters','Character Expansions','50','true'),
('content','Content Packs','60','true'),
('maps','Maps & Artwork','40','true'),
('series','Adventure Series','30','true'),
('worlds','Worlds','10','true');
--> statement-breakpoint
INSERT INTO "setting" ("key","value") VALUES
('hosting.enforceLimits','false'),
('store.commissionBps','null'),
('store.currency','"USD"'),
('store.open','true'),
('store.refundRemovesAccess','null'),
('store.refundWindowDays','null');
--> statement-breakpoint
INSERT INTO "staff_role" ("name","description","permissions","retired") VALUES
('Community Moderator','Reviews reports, removes public messages and pauses posting for members who break the rules.','{admin.enter,community.moderate,community.restrict}','false'),
('Customer Support','Looks up orders and handles refund requests.','{admin.enter,users.read,store.orders,store.refund}','false'),
('Store Reviewer','Reviews creator products before they appear in the Shop.','{admin.enter,store.review}','false');
--> statement-breakpoint
-- Indexes
CREATE INDEX "admin_event_time" ON "admin_event" USING btree ("occurred_at" DESC NULLS LAST);
--> statement-breakpoint
CREATE INDEX "admin_event_target" ON "admin_event" USING btree ("target_id","id" DESC NULLS LAST);
--> statement-breakpoint
CREATE INDEX "admin_event_actor" ON "admin_event" USING btree ("actor_id","id" DESC NULLS LAST);
--> statement-breakpoint
CREATE INDEX "admin_event_action" ON "admin_event" USING btree ("action","id" DESC NULLS LAST);
--> statement-breakpoint
CREATE INDEX "member_profile_status" ON "member_profile" USING btree ("status");
--> statement-breakpoint
CREATE INDEX "staff_assignment_role" ON "staff_assignment" USING btree ("role_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "staff_role_name" ON "staff_role" USING btree (lower("name"));
--> statement-breakpoint
CREATE INDEX "artwork_collection_owner_idx" ON "artwork_collection" USING btree ("owner_id");
--> statement-breakpoint
CREATE INDEX "artwork_collection_asset_version_idx" ON "artwork_collection_asset" USING btree ("asset_id","asset_version");
--> statement-breakpoint
CREATE INDEX "artwork_operation_actor_idx" ON "artwork_operation" USING btree ("actor_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "account_issuer_accountId_uidx" ON "account" USING btree ("issuer","account_id");
--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");
--> statement-breakpoint
CREATE INDEX "user_role_user_id_idx" ON "user_role" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "campaign_created_by_user_id_idx" ON "campaign" USING btree ("created_by_user_id");
--> statement-breakpoint
CREATE INDEX "campaign_archive_idx" ON "campaign" USING btree ("archived_at","name","id");
--> statement-breakpoint
CREATE INDEX "campaign_allowed_system_campaign_id_idx" ON "campaign_allowed_system" USING btree ("campaign_id");
--> statement-breakpoint
CREATE INDEX "campaign_derived_currency_campaign_id_idx" ON "campaign_derived_currency" USING btree ("campaign_id");
--> statement-breakpoint
CREATE INDEX "campaign_player_user_id_idx" ON "campaign_player" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "campaign_skill_exclusion_skill_idx" ON "campaign_skill_exclusion" USING btree ("skill_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "chat_message_author_request_uq" ON "chat_message" USING btree ("author_user_id","client_request_id");
--> statement-breakpoint
CREATE INDEX "chat_message_room_history_idx" ON "chat_message" USING btree ("room_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "chat_message_author_history_idx" ON "chat_message" USING btree ("author_user_id","created_at","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "chat_room_slug_uq" ON "chat_room" USING btree ("slug");
--> statement-breakpoint
CREATE INDEX "chat_room_campaign_id_idx" ON "chat_room" USING btree ("campaign_id");
--> statement-breakpoint
CREATE INDEX "chat_room_member_user_room_idx" ON "chat_room_member" USING btree ("user_id","room_id");
--> statement-breakpoint
CREATE INDEX "board_entry_post" ON "board_entry" USING btree ("post_id","message_id");
--> statement-breakpoint
CREATE INDEX "conversation_reader_room" ON "conversation_reader" USING btree ("room_id");
--> statement-breakpoint
CREATE INDEX "friendship_second" ON "friendship" USING btree ("second_id");
--> statement-breakpoint
CREATE INDEX "member_block_other" ON "member_block" USING btree ("blocked_id");
--> statement-breakpoint
CREATE INDEX "member_notice_user" ON "member_notice" USING btree ("user_id","id");
--> statement-breakpoint
CREATE INDEX "member_notice_message" ON "member_notice" USING btree ("message_id");
--> statement-breakpoint
CREATE INDEX "member_restriction_user" ON "member_restriction" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "message_reply_to" ON "message_reply" USING btree ("replied_to");
--> statement-breakpoint
CREATE INDEX "message_report_open" ON "message_report" USING btree ("id") WHERE "message_report"."resolved_at" is null;
--> statement-breakpoint
CREATE INDEX "message_version_message" ON "message_version" USING btree ("message_id");
--> statement-breakpoint
CREATE INDEX "post_reader_post" ON "post_reader" USING btree ("post_id");
--> statement-breakpoint
CREATE INDEX "companion_profile_campaign_idx" ON "companion_profile" USING btree ("campaign_id");
--> statement-breakpoint
CREATE INDEX "companion_profile_event_campaign_idx" ON "companion_profile_event" USING btree ("campaign_id");
--> statement-breakpoint
CREATE INDEX "companion_disposition_event_campaign_idx" ON "companion_disposition_event" USING btree ("campaign_id");
--> statement-breakpoint
CREATE INDEX "owned_creature_disposition_campaign_idx" ON "owned_creature_disposition" USING btree ("campaign_id");
--> statement-breakpoint
CREATE INDEX "container_substance_character_idx" ON "inventory_container_substance" USING btree ("character_id");
--> statement-breakpoint
CREATE INDEX "instance_location_contents_idx" ON "inventory_instance_location" USING btree ("character_id","container_instance_id");
--> statement-breakpoint
CREATE INDEX "stack_location_contents_idx" ON "inventory_stack_location" USING btree ("character_id","container_instance_id");
--> statement-breakpoint
CREATE INDEX "creature_evolution_requirement_order" ON "creature_evolution_requirements" USING btree ("path_id","group_number","sort_order");
--> statement-breakpoint
CREATE INDEX "creature_evolution_requirement_skill" ON "creature_evolution_requirements" USING btree ("skill_id");
--> statement-breakpoint
CREATE INDEX "creature_evolution_requirement_item" ON "creature_evolution_requirements" USING btree ("item_id");
--> statement-breakpoint
CREATE INDEX "creatures_name_idx" ON "creatures" USING btree ("canonical_name");
--> statement-breakpoint
CREATE INDEX "creatures_family_idx" ON "creatures" USING btree ("family");
--> statement-breakpoint
CREATE INDEX "creatures_type_idx" ON "creatures" USING btree ("creature_type");
--> statement-breakpoint
CREATE INDEX "creatures_size_idx" ON "creatures" USING btree ("size");
--> statement-breakpoint
CREATE INDEX "creatures_archive_idx" ON "creatures" USING btree ("archived_at","canonical_name","id");
--> statement-breakpoint
CREATE INDEX "creature_abilities_creature_id_idx" ON "creature_abilities" USING btree ("creature_id");
--> statement-breakpoint
CREATE INDEX "creature_ability_effects_ability_id_idx" ON "creature_ability_effects" USING btree ("ability_id");
--> statement-breakpoint
CREATE INDEX "creature_attacks_creature_id_idx" ON "creature_attacks" USING btree ("creature_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "creature_attributes_base_uq" ON "creature_attributes" USING btree ("creature_id","attribute_key") WHERE "creature_attributes"."variant_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "creature_attributes_variant_uq" ON "creature_attributes" USING btree ("variant_id","attribute_key") WHERE "creature_attributes"."variant_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "creature_attributes_creature_id_idx" ON "creature_attributes" USING btree ("creature_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "creature_defenses_seed_identity_uq" ON "creature_defenses" USING btree ("seed_identity") WHERE "creature_defenses"."seed_identity" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "creature_defenses_creature_id_idx" ON "creature_defenses" USING btree ("creature_id");
--> statement-breakpoint
CREATE INDEX "creature_evolution_source_order" ON "creature_evolution_paths" USING btree ("source_creature_id","sort_order","id");
--> statement-breakpoint
CREATE INDEX "creature_evolution_destination" ON "creature_evolution_paths" USING btree ("destination_creature_id");
--> statement-breakpoint
CREATE INDEX "creature_form_owner_order" ON "creature_forms" USING btree ("creature_id","sort_order");
--> statement-breakpoint
CREATE UNIQUE INDEX "creature_hit_locations_base_uq" ON "creature_hit_locations" USING btree ("creature_id","hit_location_number") WHERE "creature_hit_locations"."variant_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "creature_hit_locations_variant_uq" ON "creature_hit_locations" USING btree ("variant_id","hit_location_number") WHERE "creature_hit_locations"."variant_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "creature_hit_locations_creature_id_idx" ON "creature_hit_locations" USING btree ("creature_id");
--> statement-breakpoint
CREATE INDEX "creature_hp_pools_creature_id_idx" ON "creature_hp_pools" USING btree ("creature_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "creature_movement_base_uq" ON "creature_movement" USING btree ("creature_id","movement_mode") WHERE "creature_movement"."variant_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "creature_movement_variant_uq" ON "creature_movement" USING btree ("variant_id","movement_mode") WHERE "creature_movement"."variant_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "creature_movement_creature_id_idx" ON "creature_movement" USING btree ("creature_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "creature_skill_links_base_uq" ON "creature_skill_links" USING btree ("creature_id","skill_id") WHERE "creature_skill_links"."variant_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "creature_skill_links_variant_uq" ON "creature_skill_links" USING btree ("variant_id","skill_id") WHERE "creature_skill_links"."variant_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "creature_skill_links_creature_id_idx" ON "creature_skill_links" USING btree ("creature_id");
--> statement-breakpoint
CREATE INDEX "creature_skill_links_skill_id_idx" ON "creature_skill_links" USING btree ("skill_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "creature_uses_seed_identity_uq" ON "creature_uses" USING btree ("seed_identity") WHERE "creature_uses"."seed_identity" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "creature_uses_creature_id_idx" ON "creature_uses" USING btree ("creature_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "creature_variants_name_uq" ON "creature_variants" USING btree ("creature_id","variant_name");
--> statement-breakpoint
CREATE INDEX "creature_variants_creature_id_idx" ON "creature_variants" USING btree ("creature_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_allowed_derived_ability_order_uq" ON "campaign_allowed_derived_ability" USING btree ("campaign_id","sort_order");
--> statement-breakpoint
CREATE INDEX "campaign_allowed_derived_ability_ability_idx" ON "campaign_allowed_derived_ability" USING btree ("derived_ability_id","campaign_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "character_derived_ability_active_uq" ON "character_derived_ability" USING btree ("character_id","derived_ability_id") WHERE "character_derived_ability"."revoked_at" IS NULL;
--> statement-breakpoint
CREATE INDEX "character_derived_ability_character_history_idx" ON "character_derived_ability" USING btree ("character_id","acquired_at","id");
--> statement-breakpoint
CREATE INDEX "character_derived_ability_definition_history_idx" ON "character_derived_ability" USING btree ("derived_ability_id","revoked_at","id");
--> statement-breakpoint
CREATE INDEX "character_derived_ability_recharge_character_idx" ON "character_derived_ability_recharge" USING btree ("character_id","derived_ability_id","refresh_scope","refresh_key","recharged_at","id");
--> statement-breakpoint
CREATE INDEX "character_derived_ability_use_character_idx" ON "character_derived_ability_use" USING btree ("character_id","derived_ability_id","used_at","id");
--> statement-breakpoint
CREATE INDEX "character_derived_ability_use_encounter_idx" ON "character_derived_ability_use" USING btree ("encounter_id","round_number","used_at");
--> statement-breakpoint
CREATE INDEX "character_derived_ability_use_scene_idx" ON "character_derived_ability_use" USING btree ("scene_id","used_at");
--> statement-breakpoint
CREATE INDEX "derived_ability_name_idx" ON "derived_ability" USING btree ("name","id");
--> statement-breakpoint
CREATE INDEX "derived_ability_created_by_user_idx" ON "derived_ability" USING btree ("created_by_user_id");
--> statement-breakpoint
CREATE INDEX "derived_ability_archive_idx" ON "derived_ability" USING btree ("archived_at","name","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "derived_ability_source_identity_uq" ON "derived_ability" USING btree ("source_system","source_external_id") WHERE "derived_ability"."source_system" IS NOT NULL AND "derived_ability"."source_external_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "derived_ability_cost_ability_idx" ON "derived_ability_cost" USING btree ("derived_ability_id","sort_order","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "derived_ability_cost_order_uq" ON "derived_ability_cost" USING btree ("derived_ability_id","sort_order");
--> statement-breakpoint
CREATE UNIQUE INDEX "derived_ability_effect_order_uq" ON "derived_ability_effect" USING btree ("derived_ability_id","sort_order");
--> statement-breakpoint
CREATE INDEX "derived_ability_effect_ability_idx" ON "derived_ability_effect" USING btree ("derived_ability_id");
--> statement-breakpoint
CREATE INDEX "derived_ability_requirement_ability_idx" ON "derived_ability_requirement" USING btree ("derived_ability_id","requirement_scope","group_number","sort_order","id");
--> statement-breakpoint
CREATE INDEX "derived_ability_requirement_skill_idx" ON "derived_ability_requirement" USING btree ("skill_id","derived_ability_id");
--> statement-breakpoint
CREATE INDEX "derived_ability_requirement_prerequisite_idx" ON "derived_ability_requirement" USING btree ("required_derived_ability_id","derived_ability_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "derived_ability_requirement_order_uq" ON "derived_ability_requirement" USING btree ("derived_ability_id","requirement_scope","group_number","sort_order");
--> statement-breakpoint
CREATE INDEX "derived_ability_trigger_ability_idx" ON "derived_ability_trigger" USING btree ("derived_ability_id","sort_order","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "derived_ability_trigger_order_uq" ON "derived_ability_trigger" USING btree ("derived_ability_id","sort_order");
--> statement-breakpoint
CREATE INDEX "derived_ability_use_condition_ability_idx" ON "derived_ability_use_condition" USING btree ("derived_ability_id","sort_order","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "derived_ability_use_condition_order_uq" ON "derived_ability_use_condition" USING btree ("derived_ability_id","sort_order");
--> statement-breakpoint
CREATE INDEX "derived_ability_use_limit_ability_idx" ON "derived_ability_use_limit" USING btree ("derived_ability_id","sort_order","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "derived_ability_use_limit_order_uq" ON "derived_ability_use_limit" USING btree ("derived_ability_id","sort_order");
--> statement-breakpoint
CREATE INDEX "creature_evolution_event_individual" ON "creature_evolution_events" USING btree ("character_id","id");
--> statement-breakpoint
CREATE INDEX "creature_evolution_event_campaign" ON "creature_evolution_events" USING btree ("campaign_id");
--> statement-breakpoint
CREATE INDEX "creature_evolution_event_path" ON "creature_evolution_events" USING btree ("path_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "creature_evolution_event_return_once" ON "creature_evolution_events" USING btree ("reverses_event_id") WHERE "creature_evolution_events"."reverses_event_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "race_evolution_event_individual" ON "race_evolution_events" USING btree ("character_id","id");
--> statement-breakpoint
CREATE INDEX "race_evolution_event_campaign" ON "race_evolution_events" USING btree ("campaign_id");
--> statement-breakpoint
CREATE INDEX "race_evolution_event_path" ON "race_evolution_events" USING btree ("path_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "race_evolution_event_return_once" ON "race_evolution_events" USING btree ("reverses_event_id") WHERE "race_evolution_events"."reverses_event_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "creature_form_access_skill" ON "creature_form_access_requirements" USING btree ("skill_id");
--> statement-breakpoint
CREATE INDEX "creature_form_access_derived_ability" ON "creature_form_access_requirements" USING btree ("required_derived_ability_id");
--> statement-breakpoint
CREATE INDEX "race_form_access_skill" ON "race_form_access_requirements" USING btree ("skill_id");
--> statement-breakpoint
CREATE INDEX "race_form_access_derived_ability" ON "race_form_access_requirements" USING btree ("required_derived_ability_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "form_event_return_once" ON "form_transition_event" USING btree ("entered_event_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "form_event_character_identity" ON "form_transition_event" USING btree ("id","character_id");
--> statement-breakpoint
CREATE INDEX "form_event_individual" ON "form_transition_event" USING btree ("character_id","id");
--> statement-breakpoint
CREATE INDEX "form_event_campaign" ON "form_transition_event" USING btree ("campaign_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "form_request_pending_individual" ON "form_transition_request" USING btree ("character_id") WHERE "form_transition_request"."status"='pending';
--> statement-breakpoint
CREATE UNIQUE INDEX "form_request_pending_action" ON "form_transition_request" USING btree ("pending_action_id");
--> statement-breakpoint
CREATE INDEX "form_request_campaign" ON "form_transition_request" USING btree ("campaign_id");
--> statement-breakpoint
CREATE INDEX "form_reset_individual" ON "form_use_reset_event" USING btree ("character_id","id");
--> statement-breakpoint
CREATE INDEX "container_access_character_idx" ON "inventory_container_access" USING btree ("character_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "custody_event_request_uq" ON "inventory_custody_event" USING btree ("character_id","request_key");
--> statement-breakpoint
CREATE INDEX "custody_event_character_idx" ON "inventory_custody_event" USING btree ("character_id");
--> statement-breakpoint
CREATE INDEX "instance_custody_character_idx" ON "inventory_instance_custody" USING btree ("character_id");
--> statement-breakpoint
CREATE INDEX "stack_custody_character_idx" ON "inventory_stack_custody" USING btree ("character_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "armor_locations_order_uq" ON "armor_locations" USING btree ("item_id","sort_order");
--> statement-breakpoint
CREATE UNIQUE INDEX "armor_location_reference_name_uq" ON "armor_location_reference" USING btree ("location_name");
--> statement-breakpoint
CREATE UNIQUE INDEX "armor_location_reference_order_uq" ON "armor_location_reference" USING btree ("sort_order");
--> statement-breakpoint
CREATE UNIQUE INDEX "armor_profiles_item_id_uq" ON "armor_profiles" USING btree ("item_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "items_source_identity_uq" ON "items" USING btree ("source_system","source_external_id") WHERE "items"."source_system" IS NOT NULL AND "items"."source_external_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "items_name_idx" ON "items" USING btree ("name");
--> statement-breakpoint
CREATE INDEX "items_catalog_scope_idx" ON "items" USING btree ("catalog_scope");
--> statement-breakpoint
CREATE INDEX "items_equipment_group_idx" ON "items" USING btree ("equipment_group");
--> statement-breakpoint
CREATE INDEX "items_record_type_idx" ON "items" USING btree ("record_type");
--> statement-breakpoint
CREATE INDEX "items_category_idx" ON "items" USING btree ("category");
--> statement-breakpoint
CREATE INDEX "items_archive_idx" ON "items" USING btree ("archived_at","name","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "item_armor_damage_modifiers_order_uq" ON "item_armor_damage_modifiers" USING btree ("item_id","sort_order");
--> statement-breakpoint
CREATE INDEX "item_armor_damage_modifiers_item_id_idx" ON "item_armor_damage_modifiers" USING btree ("item_id");
--> statement-breakpoint
CREATE INDEX "item_creature_grant_creature_idx" ON "item_creature_grant" USING btree ("creature_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "item_effects_order_uq" ON "item_effects" USING btree ("item_id","sort_order");
--> statement-breakpoint
CREATE INDEX "item_effects_item_id_idx" ON "item_effects" USING btree ("item_id");
--> statement-breakpoint
CREATE INDEX "item_passive_effects_item_order_idx" ON "item_passive_effects" USING btree ("item_id","sort_order","id");
--> statement-breakpoint
CREATE INDEX "item_powers_item_order_idx" ON "item_powers" USING btree ("item_id","sort_order","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "item_power_effects_order_uq" ON "item_power_effects" USING btree ("item_power_id","sort_order");
--> statement-breakpoint
CREATE INDEX "item_power_effects_power_idx" ON "item_power_effects" USING btree ("item_power_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "item_properties_order_uq" ON "item_properties" USING btree ("item_id","sort_order");
--> statement-breakpoint
CREATE INDEX "item_properties_item_id_idx" ON "item_properties" USING btree ("item_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "item_tags_catalog_name_uq" ON "item_tags_catalog" USING btree ("name");
--> statement-breakpoint
CREATE INDEX "item_tag_links_tag_id_idx" ON "item_tag_links" USING btree ("tag_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "weapon_firing_modes_profile_name_uq" ON "weapon_firing_modes" USING btree ("weapon_profile_id","normalized_name");
--> statement-breakpoint
CREATE UNIQUE INDEX "weapon_firing_modes_id_profile_uq" ON "weapon_firing_modes" USING btree ("id","weapon_profile_id");
--> statement-breakpoint
CREATE INDEX "weapon_firing_modes_profile_order_idx" ON "weapon_firing_modes" USING btree ("weapon_profile_id","sort_order","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "weapon_profiles_item_id_uq" ON "weapon_profiles" USING btree ("item_id");
--> statement-breakpoint
CREATE INDEX "weapon_profiles_ammunition_item_id_idx" ON "weapon_profiles" USING btree ("ammunition_item_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "weapon_skill_path_mappings_default_endpoint_uq" ON "weapon_skill_path_mappings" USING btree ("weapon_profile_id","endpoint_skill_id") WHERE "weapon_skill_path_mappings"."firing_mode_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "weapon_skill_path_mappings_mode_endpoint_uq" ON "weapon_skill_path_mappings" USING btree ("weapon_profile_id","firing_mode_id","endpoint_skill_id") WHERE "weapon_skill_path_mappings"."firing_mode_id" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "weapon_skill_path_mappings_default_order_uq" ON "weapon_skill_path_mappings" USING btree ("weapon_profile_id","sort_order") WHERE "weapon_skill_path_mappings"."firing_mode_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "weapon_skill_path_mappings_mode_order_uq" ON "weapon_skill_path_mappings" USING btree ("weapon_profile_id","firing_mode_id","sort_order") WHERE "weapon_skill_path_mappings"."firing_mode_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "weapon_skill_path_mappings_scope_idx" ON "weapon_skill_path_mappings" USING btree ("weapon_profile_id","firing_mode_id","sort_order","id");
--> statement-breakpoint
CREATE INDEX "weapon_skill_path_mappings_endpoint_idx" ON "weapon_skill_path_mappings" USING btree ("endpoint_skill_id","weapon_profile_id");
--> statement-breakpoint
CREATE INDEX "lifecycle_audit_event_target_idx" ON "lifecycle_audit_event" USING btree ("entity_kind","target_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "lifecycle_audit_event_campaign_idx" ON "lifecycle_audit_event" USING btree ("campaign_id_snapshot","created_at","id");
--> statement-breakpoint
CREATE INDEX "lifecycle_audit_event_actor_idx" ON "lifecycle_audit_event" USING btree ("actor_user_id","created_at","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "allowance_subscription" ON "allowance" USING btree ("subscription_id");
--> statement-breakpoint
CREATE INDEX "allowance_user" ON "allowance" USING btree ("user_id","resource");
--> statement-breakpoint
CREATE UNIQUE INDEX "membership_plan_name" ON "membership_plan" USING btree (lower("name"));
--> statement-breakpoint
CREATE UNIQUE INDEX "membership_term_subscription" ON "membership_term" USING btree ("subscription_id");
--> statement-breakpoint
CREATE INDEX "membership_term_user" ON "membership_term" USING btree ("user_id","starts_at");
--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_provider_reference" ON "subscription" USING btree ("provider","provider_reference");
--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_one_plan" ON "subscription" USING btree ("user_id") WHERE "subscription"."kind" = 'plan' and "subscription"."status" <> 'ended';
--> statement-breakpoint
CREATE INDEX "subscription_user" ON "subscription" USING btree ("user_id","created_at");
--> statement-breakpoint
CREATE INDEX "user_password_recovery_code_user_idx" ON "user_password_recovery_code" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "race_evolution_source_order" ON "race_evolution_paths" USING btree ("source_race_id","sort_order","id");
--> statement-breakpoint
CREATE INDEX "race_evolution_destination" ON "race_evolution_paths" USING btree ("destination_race_id");
--> statement-breakpoint
CREATE INDEX "race_evolution_requirement_order" ON "race_evolution_requirements" USING btree ("path_id","group_number","sort_order");
--> statement-breakpoint
CREATE INDEX "race_evolution_requirement_skill" ON "race_evolution_requirements" USING btree ("skill_id");
--> statement-breakpoint
CREATE INDEX "race_evolution_requirement_item" ON "race_evolution_requirements" USING btree ("item_id");
--> statement-breakpoint
CREATE INDEX "race_evolution_requirement_ability" ON "race_evolution_requirements" USING btree ("derived_ability_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "races_source_identity_uq" ON "races" USING btree ("source_system","source_external_id") WHERE "races"."source_system" IS NOT NULL AND "races"."source_external_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "races_name_idx" ON "races" USING btree ("name");
--> statement-breakpoint
CREATE INDEX "races_parent_race_idx" ON "races" USING btree ("parent_race_id");
--> statement-breakpoint
CREATE INDEX "races_size_idx" ON "races" USING btree ("size");
--> statement-breakpoint
CREATE INDEX "races_archive_idx" ON "races" USING btree ("archived_at","name","id");
--> statement-breakpoint
CREATE INDEX "race_attribute_caps_race_id_idx" ON "race_attribute_caps" USING btree ("race_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "race_attribute_caps_race_attribute_uq" ON "race_attribute_caps" USING btree ("race_id","attribute_key");
--> statement-breakpoint
CREATE UNIQUE INDEX "race_form_key_uq" ON "race_forms" USING btree ("race_id","key");
--> statement-breakpoint
CREATE UNIQUE INDEX "race_form_movement_key_uq" ON "race_form_movement_modes" USING btree ("form_id","key");
--> statement-breakpoint
CREATE UNIQUE INDEX "race_form_attack_key_uq" ON "race_form_natural_attacks" USING btree ("form_id","key");
--> statement-breakpoint
CREATE INDEX "race_form_attack_skill_idx" ON "race_form_natural_attacks" USING btree ("skill_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "race_form_protection_key_uq" ON "race_form_natural_protections" USING btree ("form_id","key");
--> statement-breakpoint
CREATE UNIQUE INDEX "race_form_skill_link_uq" ON "race_form_skill_links" USING btree ("form_id","skill_id","link_type");
--> statement-breakpoint
CREATE INDEX "race_form_skill_idx" ON "race_form_skill_links" USING btree ("skill_id");
--> statement-breakpoint
CREATE INDEX "race_movement_modes_race_id_idx" ON "race_movement_modes" USING btree ("race_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "race_natural_attack_key_uq" ON "race_natural_attacks" USING btree ("race_id","key");
--> statement-breakpoint
CREATE INDEX "race_natural_attack_skill_idx" ON "race_natural_attacks" USING btree ("skill_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "race_natural_protection_key_uq" ON "race_natural_protections" USING btree ("race_id","key");
--> statement-breakpoint
CREATE INDEX "race_skill_links_race_id_idx" ON "race_skill_links" USING btree ("race_id");
--> statement-breakpoint
CREATE INDEX "race_skill_links_skill_id_idx" ON "race_skill_links" USING btree ("skill_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "race_skill_links_identity_uq" ON "race_skill_links" USING btree ("race_id","skill_id","link_type");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_allowed_race_order_uq" ON "campaign_allowed_race" USING btree ("campaign_id","sort_order");
--> statement-breakpoint
CREATE INDEX "campaign_allowed_race_race_idx" ON "campaign_allowed_race" USING btree ("race_id","campaign_id");
--> statement-breakpoint
CREATE INDEX "campaign_character_campaign_id_idx" ON "campaign_character" USING btree ("campaign_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_character_id_campaign_uq" ON "campaign_character" USING btree ("id","campaign_id");
--> statement-breakpoint
CREATE INDEX "campaign_character_creature_owner_idx" ON "campaign_character" USING btree ("owner_character_id","campaign_id");
--> statement-breakpoint
CREATE INDEX "campaign_character_player_user_id_idx" ON "campaign_character" USING btree ("player_user_id");
--> statement-breakpoint
CREATE INDEX "campaign_character_player_campaign_idx" ON "campaign_character" USING btree ("player_user_id","campaign_id","is_npc");
--> statement-breakpoint
CREATE INDEX "campaign_character_campaign_archive_idx" ON "campaign_character" USING btree ("campaign_id","is_npc","archived_at","name","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_character_active_condition_id_character_uq" ON "campaign_character_active_condition" USING btree ("id","character_id");
--> statement-breakpoint
CREATE INDEX "campaign_character_active_condition_state_idx" ON "campaign_character_active_condition" USING btree ("character_id","resolved_at","created_at");
--> statement-breakpoint
CREATE INDEX "campaign_character_active_health_pool_damage_idx" ON "campaign_character_active_health_pool" USING btree ("character_id","damage");
--> statement-breakpoint
CREATE INDEX "campaign_character_active_mana_system_idx" ON "campaign_character_active_mana" USING btree ("system","character_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_character_active_modifier_id_character_uq" ON "campaign_character_active_modifier" USING btree ("id","character_id");
--> statement-breakpoint
CREATE INDEX "campaign_character_active_modifier_state_idx" ON "campaign_character_active_modifier" USING btree ("character_id","ended_at","modifier_channel","target_key");
--> statement-breakpoint
CREATE INDEX "campaign_character_currency_currency_idx" ON "campaign_character_currency_holding" USING btree ("currency_id","character_id");
--> statement-breakpoint
CREATE INDEX "campaign_character_injury_state_idx" ON "campaign_character_injury" USING btree ("character_id","resolved","created_at");
--> statement-breakpoint
CREATE INDEX "campaign_character_injury_pool_idx" ON "campaign_character_injury" USING btree ("character_id","pool_key");
--> statement-breakpoint
CREATE INDEX "campaign_character_item_catalog_idx" ON "campaign_character_item" USING btree ("item_id","character_id");
--> statement-breakpoint
CREATE INDEX "campaign_character_item_equipment_state_item_idx" ON "campaign_character_item_equipment_state" USING btree ("item_id","character_id");
--> statement-breakpoint
CREATE INDEX "campaign_character_item_instance_character_idx" ON "campaign_character_item_instance" USING btree ("character_id","item_id");
--> statement-breakpoint
CREATE INDEX "campaign_character_item_instance_catalog_idx" ON "campaign_character_item_instance" USING btree ("item_id","character_id");
--> statement-breakpoint
CREATE INDEX "campaign_character_item_instance_provenance_idx" ON "campaign_character_item_instance" USING btree ("provenance_source_instance_id");
--> statement-breakpoint
CREATE INDEX "campaign_character_profile_race_idx" ON "campaign_character_profile" USING btree ("race_id","character_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_character_skill_root_uq" ON "campaign_character_skill_allocation" USING btree ("character_id","skill_id") WHERE "campaign_character_skill_allocation"."parent_allocation_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_character_skill_branch_uq" ON "campaign_character_skill_allocation" USING btree ("character_id","skill_id","parent_allocation_id") WHERE "campaign_character_skill_allocation"."parent_allocation_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "campaign_character_skill_allocation_character_idx" ON "campaign_character_skill_allocation" USING btree ("character_id","parent_allocation_id","skill_id");
--> statement-breakpoint
CREATE INDEX "campaign_character_skill_allocation_skill_idx" ON "campaign_character_skill_allocation" USING btree ("skill_id","character_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_character_spell_document_identity_uq" ON "campaign_character_spell_document" USING btree ("character_id","document_id");
--> statement-breakpoint
CREATE INDEX "campaign_character_spell_document_character_idx" ON "campaign_character_spell_document" USING btree ("character_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_character_weapon_override_weapon_scope_uq" ON "campaign_character_weapon_override" USING btree ("campaign_id","character_id","weapon_profile_id") WHERE "campaign_character_weapon_override"."firing_mode_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_character_weapon_override_mode_scope_uq" ON "campaign_character_weapon_override" USING btree ("campaign_id","character_id","weapon_profile_id","firing_mode_id") WHERE "campaign_character_weapon_override"."firing_mode_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "campaign_character_weapon_override_lookup_idx" ON "campaign_character_weapon_override" USING btree ("campaign_id","character_id","weapon_profile_id","firing_mode_id");
--> statement-breakpoint
CREATE INDEX "campaign_creature_definition_idx" ON "campaign_creature" USING btree ("creature_id","campaign_id");
--> statement-breakpoint
CREATE INDEX "campaign_creature_npc_profile_creature_idx" ON "campaign_creature_npc_profile" USING btree ("creature_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_inventory_item_order_uq" ON "campaign_inventory_item" USING btree ("campaign_id","sort_order");
--> statement-breakpoint
CREATE INDEX "campaign_inventory_item_item_idx" ON "campaign_inventory_item" USING btree ("item_id","campaign_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_inventory_tag_order_uq" ON "campaign_inventory_tag" USING btree ("campaign_id","sort_order");
--> statement-breakpoint
CREATE INDEX "campaign_inventory_tag_tag_idx" ON "campaign_inventory_tag" USING btree ("tag_id","campaign_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_race_order_uq" ON "campaign_race" USING btree ("campaign_id","sort_order");
--> statement-breakpoint
CREATE INDEX "campaign_race_race_idx" ON "campaign_race" USING btree ("race_id","campaign_id");
--> statement-breakpoint
CREATE INDEX "shop_campaign_archive_idx" ON "shop" USING btree ("campaign_id","archived_at","name","id");
--> statement-breakpoint
CREATE INDEX "shop_archived_by_user_id_idx" ON "shop" USING btree ("archived_by_user_id");
--> statement-breakpoint
CREATE INDEX "shop_offering_shop_order_idx" ON "shop_offering" USING btree ("shop_id","sort_order","id");
--> statement-breakpoint
CREATE INDEX "shop_offering_item_idx" ON "shop_offering" USING btree ("item_id","shop_id");
--> statement-breakpoint
CREATE INDEX "shop_offering_campaign_enabled_idx" ON "shop_offering" USING btree ("campaign_id","item_id","enabled");
--> statement-breakpoint
CREATE UNIQUE INDEX "shop_staff_assignment_one_primary_uq" ON "shop_staff_assignment" USING btree ("shop_id") WHERE "shop_staff_assignment"."is_primary_contact" = true;
--> statement-breakpoint
CREATE INDEX "shop_staff_assignment_shop_order_idx" ON "shop_staff_assignment" USING btree ("shop_id","sort_order","id");
--> statement-breakpoint
CREATE INDEX "shop_staff_assignment_npc_idx" ON "shop_staff_assignment" USING btree ("npc_character_id","shop_id");
--> statement-breakpoint
CREATE INDEX "skill_classification_idx" ON "skill" USING btree ("classification","name","id");
--> statement-breakpoint
CREATE INDEX "skill_created_by_user_idx" ON "skill" USING btree ("created_by_user_id","name","id");
--> statement-breakpoint
CREATE INDEX "skill_archive_idx" ON "skill" USING btree ("archived_at","name","id");
--> statement-breakpoint
CREATE INDEX "skill_name_idx" ON "skill" USING btree ("name","id");
--> statement-breakpoint
CREATE INDEX "skill_primary_attribute_idx" ON "skill" USING btree ("primary_attribute","name","id");
--> statement-breakpoint
CREATE INDEX "skill_secondary_attribute_idx" ON "skill" USING btree ("secondary_attribute","name","id");
--> statement-breakpoint
CREATE INDEX "skill_tier_idx" ON "skill" USING btree ("tier","name","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "skill_source_identity_idx" ON "skill" USING btree ("source_system","source_external_id") WHERE 
          "skill"."source_system" IS NOT NULL
          AND "skill"."source_external_id" IS NOT NULL
        ;
--> statement-breakpoint
CREATE UNIQUE INDEX "skill_extension_unique_idx" ON "skill_extension" USING btree ("skill_id","extension_type");
--> statement-breakpoint
CREATE INDEX "skill_extension_type_idx" ON "skill_extension" USING btree ("extension_type","skill_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "skill_relationship_unique_idx" ON "skill_relationship" USING btree ("skill_id","related_skill_id","relationship_type");
--> statement-breakpoint
CREATE INDEX "skill_relationship_skill_idx" ON "skill_relationship" USING btree ("skill_id","relationship_type","sort_order","id");
--> statement-breakpoint
CREATE INDEX "skill_relationship_related_idx" ON "skill_relationship" USING btree ("related_skill_id","relationship_type","sort_order","id");
--> statement-breakpoint
CREATE INDEX "sprite_pin_asset_idx" ON "sprite_appearance_pin" USING btree ("asset_id","asset_version");
--> statement-breakpoint
CREATE UNIQUE INDEX "entitlement_line" ON "entitlement" USING btree ("order_line_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "entitlement_bundle_item" ON "entitlement" USING btree ("parent_id","product_id");
--> statement-breakpoint
CREATE INDEX "entitlement_owner" ON "entitlement" USING btree ("user_id","product_id");
--> statement-breakpoint
CREATE INDEX "ledger_entry_seller" ON "ledger_entry" USING btree ("seller_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "ledger_entry_once" ON "ledger_entry" USING btree ("kind","line_id") WHERE "ledger_entry"."kind" in ('sale','commission');
--> statement-breakpoint
CREATE UNIQUE INDEX "ledger_entry_refund_once" ON "ledger_entry" USING btree ("kind","refund_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "order_line_product" ON "order_line" USING btree ("order_id","product_id");
--> statement-breakpoint
CREATE INDEX "order_line_seller" ON "order_line" USING btree ("seller_id");
--> statement-breakpoint
CREATE INDEX "payment_event_order" ON "payment_event" USING btree ("order_id");
--> statement-breakpoint
CREATE INDEX "product_listing" ON "product" USING btree ("status","category_id");
--> statement-breakpoint
CREATE INDEX "product_seller" ON "product" USING btree ("seller_id");
--> statement-breakpoint
CREATE INDEX "product_file_product" ON "product_file" USING btree ("product_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "product_version_number" ON "product_version" USING btree ("product_id","number");
--> statement-breakpoint
CREATE UNIQUE INDEX "product_version_open" ON "product_version" USING btree ("product_id") WHERE "product_version"."status" in ('draft','in-review','returned');
--> statement-breakpoint
CREATE INDEX "product_version_review" ON "product_version" USING btree ("submitted_at") WHERE "product_version"."status" = 'in-review';
--> statement-breakpoint
CREATE UNIQUE INDEX "promotion_code" ON "promotion" USING btree (upper("code"));
--> statement-breakpoint
CREATE UNIQUE INDEX "refund_open" ON "refund" USING btree ("line_id") WHERE "refund"."status" = 'requested';
--> statement-breakpoint
CREATE INDEX "refund_order" ON "refund" USING btree ("order_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "store_order_request" ON "store_order" USING btree ("user_id","request_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "store_order_provider_reference" ON "store_order" USING btree ("provider","provider_reference");
--> statement-breakpoint
CREATE INDEX "store_order_user" ON "store_order" USING btree ("user_id","created_at");
--> statement-breakpoint
CREATE INDEX "store_order_status" ON "store_order" USING btree ("status","created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX "closeout_award_recipient_uq" ON "tabletop_closeout_award" USING btree ("decision_id","character_id");
--> statement-breakpoint
CREATE INDEX "closeout_award_character_idx" ON "tabletop_closeout_award" USING btree ("character_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "closeout_award_session_once_uq" ON "tabletop_closeout_award_decision" USING btree ("session_id") WHERE "tabletop_closeout_award_decision"."scene_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "closeout_award_scene_once_uq" ON "tabletop_closeout_award_decision" USING btree ("scene_id") WHERE "tabletop_closeout_award_decision"."scene_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "campaign_session_prepared_shop_order_idx" ON "campaign_session_prepared_shop" USING btree ("session_id","sort_order","shop_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_prepared_shop_source_idx" ON "campaign_session_prepared_shop" USING btree ("shop_id","session_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_prepared_town_order_idx" ON "campaign_session_prepared_town" USING btree ("session_id","sort_order","town_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_prepared_town_source_idx" ON "campaign_session_prepared_town" USING btree ("town_id","session_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_shop_order_idx" ON "campaign_session_scene_shop" USING btree ("scene_id","sort_order","shop_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_shop_source_idx" ON "campaign_session_scene_shop" USING btree ("shop_id","scene_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_town_order_idx" ON "campaign_session_scene_town" USING btree ("scene_id","sort_order","town_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_town_source_idx" ON "campaign_session_scene_town" USING btree ("town_id","scene_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_town_npc_order_idx" ON "campaign_session_scene_town_npc" USING btree ("scene_id","town_id","sort_order","npc_character_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_town_npc_source_idx" ON "campaign_session_scene_town_npc" USING btree ("npc_character_id","scene_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_town_place_order_idx" ON "campaign_session_scene_town_place" USING btree ("scene_id","town_id","sort_order","place_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_town_place_source_idx" ON "campaign_session_scene_town_place" USING btree ("place_id","scene_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_town_shop_order_idx" ON "campaign_session_scene_town_shop" USING btree ("scene_id","town_id","sort_order","shop_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_town_shop_source_idx" ON "campaign_session_scene_town_shop" USING btree ("shop_id","scene_id");
--> statement-breakpoint
CREATE INDEX "campaign_character_firearm_event_history_idx" ON "campaign_character_firearm_event" USING btree ("item_instance_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "campaign_character_firearm_event_campaign_idx" ON "campaign_character_firearm_event" USING btree ("campaign_id","created_at","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_character_firearm_preparation_idempotency_uq" ON "campaign_character_firearm_preparation" USING btree ("campaign_id","idempotency_key");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_character_firearm_preparation_one_open_uq" ON "campaign_character_firearm_preparation" USING btree ("item_instance_id") WHERE "campaign_character_firearm_preparation"."status" IN ('pending','interrupted','requires-god-ruling');
--> statement-breakpoint
CREATE INDEX "campaign_character_firearm_preparation_encounter_idx" ON "campaign_character_firearm_preparation" USING btree ("encounter_id","status","created_at");
--> statement-breakpoint
CREATE INDEX "campaign_character_firearm_state_character_idx" ON "campaign_character_firearm_state" USING btree ("campaign_id","character_id","item_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_character_firearm_state_initialization_uq" ON "campaign_character_firearm_state" USING btree ("campaign_id","initialization_key");
--> statement-breakpoint
CREATE INDEX "campaign_session_campaign_id_idx" ON "campaign_session" USING btree ("campaign_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_id_campaign_uq" ON "campaign_session" USING btree ("id","campaign_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_campaign_status_idx" ON "campaign_session" USING btree ("campaign_id","status");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_campaign_sequence_uq" ON "campaign_session" USING btree ("campaign_id","sequence_number");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_one_active_per_campaign_uq" ON "campaign_session" USING btree ("campaign_id") WHERE "campaign_session"."status" = 'active';
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_called_check_batch_idempotency_uq" ON "campaign_session_called_check_batch" USING btree ("campaign_id","issued_by_user_id","idempotency_key");
--> statement-breakpoint
CREATE INDEX "campaign_session_called_check_batch_history_idx" ON "campaign_session_called_check_batch" USING btree ("session_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "campaign_session_called_check_event_history_idx" ON "campaign_session_called_check_event" USING btree ("request_id","created_at","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_called_check_request_root_recipient_uq" ON "campaign_session_called_check_request" USING btree ("batch_id","recipient_character_id") WHERE "campaign_session_called_check_request"."parent_request_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_called_check_request_successor_uq" ON "campaign_session_called_check_request" USING btree ("parent_request_id") WHERE "campaign_session_called_check_request"."parent_request_id" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_called_check_request_roll_uq" ON "campaign_session_called_check_request" USING btree ("roll_id") WHERE "campaign_session_called_check_request"."roll_id" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_called_check_request_response_idempotency_uq" ON "campaign_session_called_check_request" USING btree ("response_idempotency_key") WHERE "campaign_session_called_check_request"."response_idempotency_key" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "campaign_session_called_check_request_pending_idx" ON "campaign_session_called_check_request" USING btree ("session_id","status","recipient_character_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_called_check_request_history_idx" ON "campaign_session_called_check_request" USING btree ("batch_id","recipient_character_id","issued_at","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_effect_duration_binding_condition_uq" ON "campaign_session_effect_duration_binding" USING btree ("condition_id") WHERE "campaign_session_effect_duration_binding"."condition_id" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_effect_duration_binding_modifier_uq" ON "campaign_session_effect_duration_binding" USING btree ("modifier_id") WHERE "campaign_session_effect_duration_binding"."modifier_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "campaign_session_effect_duration_binding_encounter_status_idx" ON "campaign_session_effect_duration_binding" USING btree ("encounter_id","status","duration_kind");
--> statement-breakpoint
CREATE INDEX "campaign_session_effect_duration_binding_scene_status_idx" ON "campaign_session_effect_duration_binding" USING btree ("scene_id","status","duration_kind");
--> statement-breakpoint
CREATE INDEX "campaign_session_effect_duration_binding_character_status_idx" ON "campaign_session_effect_duration_binding" USING btree ("character_id","status");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_id_scene_session_campaign_uq" ON "campaign_session_encounter" USING btree ("id","scene_id","session_id","campaign_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_scene_sequence_uq" ON "campaign_session_encounter" USING btree ("scene_id","sequence_number");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_one_active_per_scene_uq" ON "campaign_session_encounter" USING btree ("scene_id") WHERE "campaign_session_encounter"."status" = 'active';
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_scene_status_idx" ON "campaign_session_encounter" USING btree ("scene_id","status");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_scene_order_idx" ON "campaign_session_encounter" USING btree ("scene_id","sequence_number");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_action_declaration_pending_action_uq" ON "campaign_session_encounter_action_declaration" USING btree ("pending_action_id") WHERE "campaign_session_encounter_action_declaration"."pending_action_id" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_action_declaration_supersedes_uq" ON "campaign_session_encounter_action_declaration" USING btree ("supersedes_declaration_id") WHERE "campaign_session_encounter_action_declaration"."supersedes_declaration_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_action_declaration_status_idx" ON "campaign_session_encounter_action_declaration" USING btree ("encounter_id","status","created_at");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_action_declaration_actor_idx" ON "campaign_session_encounter_action_declaration" USING btree ("encounter_id","actor_character_id","created_at");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_action_declaration_event_history_idx" ON "campaign_session_encounter_action_declaration_event" USING btree ("declaration_id","created_at","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "encounter_checkpoint_open_uq" ON "campaign_session_encounter_declaration_checkpoint" USING btree ("encounter_id") WHERE "campaign_session_encounter_declaration_checkpoint"."revealed_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_effect_key_uq" ON "campaign_session_encounter_effect" USING btree ("plan_id","effect_key");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_effect_status_idx" ON "campaign_session_encounter_effect" USING btree ("plan_id","status","id");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_effect_target_idx" ON "campaign_session_encounter_effect" USING btree ("encounter_id","target_participant_id","created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_effect_plan_declaration_uq" ON "campaign_session_encounter_effect_plan" USING btree ("declaration_id","firearm_portion");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_effect_plan_pending_action_uq" ON "campaign_session_encounter_effect_plan" USING btree ("pending_action_id","firearm_portion");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_effect_plan_status_idx" ON "campaign_session_encounter_effect_plan" USING btree ("encounter_id","status","created_at");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_effect_plan_event_history_idx" ON "campaign_session_encounter_effect_plan_event" USING btree ("plan_id","created_at","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_firearm_attack_idempotency_uq" ON "campaign_session_encounter_firearm_attack" USING btree ("campaign_id","idempotency_key");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_firearm_attack_trigger_declaration_uq" ON "campaign_session_encounter_firearm_attack" USING btree ("trigger_declaration_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_firearm_attack_aim_declaration_uq" ON "campaign_session_encounter_firearm_attack" USING btree ("aim_declaration_id") WHERE "campaign_session_encounter_firearm_attack"."aim_declaration_id" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_firearm_attack_roll_uq" ON "campaign_session_encounter_firearm_attack" USING btree ("attack_roll_id") WHERE "campaign_session_encounter_firearm_attack"."attack_roll_id" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_firearm_attack_effect_plan_uq" ON "campaign_session_encounter_firearm_attack" USING btree ("effect_plan_id") WHERE "campaign_session_encounter_firearm_attack"."effect_plan_id" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_firearm_attack_one_open_instance_uq" ON "campaign_session_encounter_firearm_attack" USING btree ("item_instance_id") WHERE "campaign_session_encounter_firearm_attack"."status" IN ('aiming','trigger-ready','committed');
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_firearm_attack_history_idx" ON "campaign_session_encounter_firearm_attack" USING btree ("encounter_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_firearm_attack_actor_idx" ON "campaign_session_encounter_firearm_attack" USING btree ("actor_participant_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_firearm_attack_event_history_idx" ON "campaign_session_encounter_firearm_attack_event" USING btree ("attack_id","created_at","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_firearm_bullet_order_uq" ON "campaign_session_encounter_firearm_bullet" USING btree ("attack_id","bullet_index");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_firearm_bullet_attack_idx" ON "campaign_session_encounter_firearm_bullet" USING btree ("attack_id","status","bullet_index");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_initiative_runtime_identity_uq" ON "campaign_session_encounter_initiative" USING btree ("encounter_id","scene_id","session_id","campaign_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_initiative_campaign_status_idx" ON "campaign_session_encounter_initiative" USING btree ("campaign_id","status");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_initiative_participant_runtime_identity_uq" ON "campaign_session_encounter_initiative_participant" USING btree ("encounter_id","scene_id","session_id","campaign_id","character_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_initiative_participant_current_idx" ON "campaign_session_encounter_initiative_participant" USING btree ("encounter_id","current_initiative");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_initiative_participant_status_idx" ON "campaign_session_encounter_initiative_participant" USING btree ("encounter_id","participation_status");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_participant_id_uq" ON "campaign_session_encounter_participant" USING btree ("participant_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_participant_runtime_identity_uq" ON "campaign_session_encounter_participant" USING btree ("encounter_id","scene_id","session_id","campaign_id","character_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_participant_order_idx" ON "campaign_session_encounter_participant" USING btree ("encounter_id","sort_order");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_participant_scene_member_idx" ON "campaign_session_encounter_participant" USING btree ("scene_id","character_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_pending_action_one_active_actor_uq" ON "campaign_session_encounter_pending_action" USING btree ("encounter_id","actor_character_id") WHERE "campaign_session_encounter_pending_action"."status" = 'active';
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_pending_action_hierarchy_uq" ON "campaign_session_encounter_pending_action" USING btree ("id","encounter_id","scene_id","session_id","campaign_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_pending_action_actor_hierarchy_uq" ON "campaign_session_encounter_pending_action" USING btree ("id","encounter_id","scene_id","session_id","campaign_id","actor_character_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_pending_action_timeline_idx" ON "campaign_session_encounter_pending_action" USING btree ("encounter_id","status","expected_completion_initiative");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_pending_action_actor_history_idx" ON "campaign_session_encounter_pending_action" USING btree ("encounter_id","actor_character_id","created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_pending_action_source_action_uq" ON "campaign_session_encounter_pending_action_source" USING btree ("pending_action_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_pending_action_source_history_idx" ON "campaign_session_encounter_pending_action_source" USING btree ("encounter_id","resolution_status","created_at");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_pending_action_source_character_idx" ON "campaign_session_encounter_pending_action_source" USING btree ("encounter_id","source_character_id","created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_reaction_one_declared_reactor_uq" ON "campaign_session_encounter_reaction" USING btree ("pending_action_id","reactor_character_id") WHERE "campaign_session_encounter_reaction"."status" = 'declared';
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_reaction_hierarchy_uq" ON "campaign_session_encounter_reaction" USING btree ("id","encounter_id","scene_id","session_id","campaign_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_reaction_history_idx" ON "campaign_session_encounter_reaction" USING btree ("encounter_id","pending_action_id","created_at");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_reaction_event_history_idx" ON "campaign_session_encounter_reaction_event" USING btree ("reaction_id","created_at","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_responder_opportunity_character_uq" ON "campaign_session_encounter_responder_opportunity" USING btree ("declaration_id","window_sequence","responder_character_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_responder_opportunity_status_idx" ON "campaign_session_encounter_responder_opportunity" USING btree ("declaration_id","status","reached_at_initiative");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_encounter_reward_character_kind_uq" ON "campaign_session_encounter_reward" USING btree ("encounter_id","character_id","reward_kind") WHERE "campaign_session_encounter_reward"."decision_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "combat_reward_decision_recipient_uq" ON "campaign_session_encounter_reward" USING btree ("decision_id","character_id","reward_kind");
--> statement-breakpoint
CREATE INDEX "campaign_session_encounter_reward_history_idx" ON "campaign_session_encounter_reward" USING btree ("encounter_id","awarded_at","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "combat_reward_decision_source_uq" ON "campaign_session_encounter_reward_decision" USING btree ("encounter_id","source_key");
--> statement-breakpoint
CREATE UNIQUE INDEX "combat_reward_decision_request_uq" ON "campaign_session_encounter_reward_decision" USING btree ("encounter_id","request_key");
--> statement-breakpoint
CREATE INDEX "campaign_session_high_low_event_history_idx" ON "campaign_session_high_low_event" USING btree ("request_id","created_at","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_high_low_request_issue_idempotency_uq" ON "campaign_session_high_low_request" USING btree ("campaign_id","created_by_user_id","issue_idempotency_key");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_high_low_request_successor_uq" ON "campaign_session_high_low_request" USING btree ("parent_request_id") WHERE "campaign_session_high_low_request"."parent_request_id" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_high_low_request_roll_uq" ON "campaign_session_high_low_request" USING btree ("roll_id") WHERE "campaign_session_high_low_request"."roll_id" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_high_low_request_call_idempotency_uq" ON "campaign_session_high_low_request" USING btree ("call_idempotency_key") WHERE "campaign_session_high_low_request"."call_idempotency_key" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_high_low_request_response_idempotency_uq" ON "campaign_session_high_low_request" USING btree ("response_idempotency_key") WHERE "campaign_session_high_low_request"."response_idempotency_key" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "campaign_session_high_low_request_pending_idx" ON "campaign_session_high_low_request" USING btree ("session_id","status","participant_character_id");
--> statement-breakpoint
CREATE INDEX "campaign_session_high_low_request_history_idx" ON "campaign_session_high_low_request" USING btree ("session_id","created_at","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "periodic_health_effect_application_uq" ON "campaign_session_periodic_health_effect" USING btree ("encounter_id","application_key");
--> statement-breakpoint
CREATE INDEX "periodic_health_effect_encounter_idx" ON "campaign_session_periodic_health_effect" USING btree ("encounter_id","status","frequency");
--> statement-breakpoint
CREATE INDEX "periodic_health_effect_character_idx" ON "campaign_session_periodic_health_effect" USING btree ("character_id","status");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_player_ruling_request_idempotency_uq" ON "campaign_session_player_ruling_request" USING btree ("campaign_id","requested_by_user_id","idempotency_key");
--> statement-breakpoint
CREATE INDEX "campaign_session_player_ruling_request_encounter_status_idx" ON "campaign_session_player_ruling_request" USING btree ("encounter_id","status","created_at","id");
--> statement-breakpoint
CREATE INDEX "campaign_session_player_ruling_request_character_idx" ON "campaign_session_player_ruling_request" USING btree ("character_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "campaign_session_player_ruling_request_event_history_idx" ON "campaign_session_player_ruling_request_event" USING btree ("request_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "campaign_session_roll_session_history_idx" ON "campaign_session_roll" USING btree ("session_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "campaign_session_roll_scene_history_idx" ON "campaign_session_roll" USING btree ("scene_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "campaign_session_roll_encounter_history_idx" ON "campaign_session_roll" USING btree ("encounter_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "campaign_session_roll_roller_history_idx" ON "campaign_session_roll" USING btree ("roller_character_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "campaign_session_roll_action_idx" ON "campaign_session_roll" USING btree ("pending_action_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "campaign_session_roll_reaction_idx" ON "campaign_session_roll" USING btree ("reaction_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "campaign_session_roll_visibility_status_idx" ON "campaign_session_roll" USING btree ("session_id","visibility","status");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_roll_amendment_owner_uq" ON "campaign_session_roll" USING btree ("id","campaign_id","session_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_roll_amendment_chain_uq" ON "campaign_session_roll_amendment" USING btree ("id","roll_id","campaign_id","session_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_roll_amendment_first_uq" ON "campaign_session_roll_amendment" USING btree ("roll_id") WHERE "campaign_session_roll_amendment"."previous_amendment_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_roll_amendment_successor_uq" ON "campaign_session_roll_amendment" USING btree ("previous_amendment_id") WHERE "campaign_session_roll_amendment"."previous_amendment_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "campaign_session_roll_amendment_history_idx" ON "campaign_session_roll_amendment" USING btree ("roll_id","id");
--> statement-breakpoint
CREATE INDEX "campaign_session_roll_amendment_session_idx" ON "campaign_session_roll_amendment" USING btree ("session_id","roll_id","id");
--> statement-breakpoint
CREATE INDEX "campaign_session_roster_session_order_idx" ON "campaign_session_roster" USING btree ("session_id","sort_order");
--> statement-breakpoint
CREATE INDEX "campaign_session_roster_character_idx" ON "campaign_session_roster" USING btree ("character_id","campaign_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_scene_id_session_campaign_uq" ON "campaign_session_scene" USING btree ("id","session_id","campaign_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_scene_session_sequence_uq" ON "campaign_session_scene" USING btree ("session_id","sequence_number");
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_session_status_idx" ON "campaign_session_scene" USING btree ("session_id","status");
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_session_order_idx" ON "campaign_session_scene" USING btree ("session_id","sequence_number");
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_member_scene_order_idx" ON "campaign_session_scene_member" USING btree ("scene_id","sort_order");
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_member_roster_idx" ON "campaign_session_scene_member" USING btree ("session_id","character_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "defense_skill_path_mapping_identity_uq" ON "defense_skill_path_mapping" USING btree ("defense_type","endpoint_skill_id");
--> statement-breakpoint
CREATE INDEX "defense_skill_path_mapping_review_idx" ON "defense_skill_path_mapping" USING btree ("defense_type","review_state","sort_order","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_pending_invitation" ON "campaign_invitation" USING btree ("campaign_id","recipient") WHERE "campaign_invitation"."status"='pending';
--> statement-breakpoint
CREATE INDEX "campaign_invitation_recipient" ON "campaign_invitation" USING btree ("recipient","status");
--> statement-breakpoint
CREATE INDEX "session_chat_history" ON "session_chat_message" USING btree ("session_id","id");
--> statement-breakpoint
CREATE INDEX "session_chat_rate" ON "session_chat_message" USING btree ("actor","created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX "supplement_once" ON "tabletop_award_supplement" USING btree ("session_id","character_id","fingerprint");
--> statement-breakpoint
CREATE UNIQUE INDEX "live_decision_revision" ON "tabletop_live_decision" USING btree ("session_id","kind","subject","revision");
--> statement-breakpoint
CREATE INDEX "live_decision_actor" ON "tabletop_live_decision" USING btree ("session_id","actor","kind");
--> statement-breakpoint
CREATE UNIQUE INDEX "map_state_subject" ON "tabletop_map_state" USING btree ("campaign_id","subject");
--> statement-breakpoint
CREATE INDEX "map_state_session" ON "tabletop_map_state" USING btree ("session_id","actor");
--> statement-breakpoint
CREATE INDEX "moment_history" ON "tabletop_moment" USING btree ("session_id","created_at");
--> statement-breakpoint
CREATE INDEX "prep_session_idx" ON "tabletop_preparation" USING btree ("campaign_id","session_id","kind");
--> statement-breakpoint
CREATE UNIQUE INDEX "prep_opening_scene" ON "tabletop_preparation" USING btree ("session_id") WHERE "tabletop_preparation"."kind"='opening';
--> statement-breakpoint
CREATE UNIQUE INDEX "tabletop_receipt_once" ON "tabletop_receipt" USING btree ("actor","request");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_scene_shop_visit_one_active_shop_uq" ON "campaign_session_scene_shop_visit" USING btree ("scene_id","shop_id") WHERE "campaign_session_scene_shop_visit"."status" = 'active';
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_shop_visit_scene_status_idx" ON "campaign_session_scene_shop_visit" USING btree ("scene_id","status","started_at","id");
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_shop_visit_shop_history_idx" ON "campaign_session_scene_shop_visit" USING btree ("shop_id","started_at","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_scene_shop_visit_member_one_active_character_uq" ON "campaign_session_scene_shop_visit_member" USING btree ("character_id") WHERE "campaign_session_scene_shop_visit_member"."status" = 'active';
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_session_scene_shop_visit_member_one_active_visit_character_uq" ON "campaign_session_scene_shop_visit_member" USING btree ("visit_id","character_id") WHERE "campaign_session_scene_shop_visit_member"."status" = 'active';
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_shop_visit_member_visit_status_idx" ON "campaign_session_scene_shop_visit_member" USING btree ("visit_id","status","entered_at","id");
--> statement-breakpoint
CREATE INDEX "campaign_session_scene_shop_visit_member_character_history_idx" ON "campaign_session_scene_shop_visit_member" USING btree ("character_id","entered_at","id");
--> statement-breakpoint
CREATE INDEX "shop_commerce_operation_campaign_history_idx" ON "shop_commerce_operation" USING btree ("campaign_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "shop_money_event_character_history_idx" ON "shop_money_event" USING btree ("character_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "shop_money_event_shop_history_idx" ON "shop_money_event" USING btree ("shop_id","created_at","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "shop_resale_creature_active_individual_uq" ON "shop_resale_creature" USING btree ("creature_character_id") WHERE "shop_resale_creature"."status" = 'in-stock';
--> statement-breakpoint
CREATE INDEX "shop_resale_creature_stock_idx" ON "shop_resale_creature" USING btree ("shop_id","item_id","status");
--> statement-breakpoint
CREATE INDEX "shop_resale_item_instance_stock_idx" ON "shop_resale_item_instance" USING btree ("shop_id","item_id","status","id");
--> statement-breakpoint
CREATE INDEX "shop_transaction_shop_history_idx" ON "shop_transaction" USING btree ("shop_id","completed_at","id");
--> statement-breakpoint
CREATE INDEX "shop_transaction_character_history_idx" ON "shop_transaction" USING btree ("character_id","completed_at","id");
--> statement-breakpoint
CREATE INDEX "shop_transaction_creature_individual_idx" ON "shop_transaction_creature" USING btree ("creature_character_id");
--> statement-breakpoint
CREATE INDEX "shop_transaction_line_item_idx" ON "shop_transaction_line" USING btree ("item_id","transaction_id");
--> statement-breakpoint
CREATE INDEX "shop_transaction_line_source_instance_idx" ON "shop_transaction_line" USING btree ("source_item_instance_id");
--> statement-breakpoint
CREATE INDEX "shop_transaction_line_acquired_instance_idx" ON "shop_transaction_line" USING btree ("acquired_item_instance_id");
--> statement-breakpoint
CREATE INDEX "shop_transaction_request_shop_status_idx" ON "shop_transaction_request" USING btree ("shop_id","status","created_at","id");
--> statement-breakpoint
CREATE INDEX "shop_transaction_request_character_status_idx" ON "shop_transaction_request" USING btree ("character_id","status","created_at","id");
--> statement-breakpoint
CREATE INDEX "shop_transaction_request_visit_status_idx" ON "shop_transaction_request" USING btree ("visit_id","status","created_at","id");
--> statement-breakpoint
CREATE INDEX "shop_transaction_request_line_item_idx" ON "shop_transaction_request_line" USING btree ("item_id","request_id");
--> statement-breakpoint
CREATE INDEX "shop_transaction_request_line_instance_idx" ON "shop_transaction_request_line" USING btree ("item_instance_id");
--> statement-breakpoint
CREATE INDEX "shop_request_line_creature_idx" ON "shop_transaction_request_line" USING btree ("creature_character_id");
--> statement-breakpoint
CREATE INDEX "tabletop_source_use_event_history_idx" ON "tabletop_source_use_event" USING btree ("request_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "tabletop_source_use_retry_uq" ON "tabletop_source_use_request" USING btree ("requested_by_user_id","idempotency_key");
--> statement-breakpoint
CREATE INDEX "tabletop_source_use_session_status_idx" ON "tabletop_source_use_request" USING btree ("session_id","status","id");
--> statement-breakpoint
CREATE INDEX "tabletop_source_use_character_idx" ON "tabletop_source_use_request" USING btree ("character_id","id");
--> statement-breakpoint
CREATE INDEX "town_campaign_archive_idx" ON "town" USING btree ("campaign_id","archived_at","name","id");
--> statement-breakpoint
CREATE INDEX "town_archived_by_user_id_idx" ON "town" USING btree ("archived_by_user_id");
--> statement-breakpoint
CREATE INDEX "town_npc_association_town_order_idx" ON "town_npc_association" USING btree ("town_id","sort_order","id");
--> statement-breakpoint
CREATE INDEX "town_npc_association_npc_idx" ON "town_npc_association" USING btree ("npc_character_id","town_id");
--> statement-breakpoint
CREATE INDEX "town_place_town_archive_order_idx" ON "town_place" USING btree ("town_id","archived_at","sort_order","id");
--> statement-breakpoint
CREATE INDEX "town_place_campaign_idx" ON "town_place" USING btree ("campaign_id","town_id");
--> statement-breakpoint
CREATE INDEX "town_place_archived_by_user_id_idx" ON "town_place" USING btree ("archived_by_user_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "town_shop_membership_shop_uq" ON "town_shop_membership" USING btree ("shop_id") WHERE not "town_shop_membership"."continuity_entrance";
--> statement-breakpoint
CREATE INDEX "town_shop_membership_town_order_idx" ON "town_shop_membership" USING btree ("town_id","sort_order","id");
--> statement-breakpoint
CREATE INDEX "town_shop_membership_campaign_idx" ON "town_shop_membership" USING btree ("campaign_id","shop_id");
--> statement-breakpoint
CREATE INDEX "transfer_run_time" ON "transfer_run" USING btree ("started_at" DESC NULLS LAST);
--> statement-breakpoint
CREATE INDEX "atlas_asset_owner_idx" ON "atlas_asset" USING btree ("owner_id");
--> statement-breakpoint
CREATE INDEX "calendar_adoption_world_idx" ON "world_calendar_adoption" USING btree ("world_id");
--> statement-breakpoint
CREATE INDEX "calendar_reform_world_idx" ON "world_calendar_reform" USING btree ("world_id");
--> statement-breakpoint
CREATE INDEX "world_calendar_world_idx" ON "world_calendar" USING btree ("world_id");
--> statement-breakpoint
CREATE INDEX "world_calendar_version_world_idx" ON "world_calendar_version" USING btree ("world_id");
--> statement-breakpoint
CREATE INDEX "world_campaign_context_world_idx" ON "world_campaign_context" USING btree ("world_id","campaign_id");
--> statement-breakpoint
CREATE INDEX "world_campaign_context_creator_idx" ON "world_campaign_context" USING btree ("creator_id");
--> statement-breakpoint
CREATE INDEX "world_campaign_context_change_idx" ON "world_campaign_context_change" USING btree ("context_id","id");
--> statement-breakpoint
CREATE INDEX "world_access_audit_world_time" ON "world_access_audit" USING btree ("world_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "world_access_audit_invitation_rate" ON "world_access_audit" USING btree ("actor_id","action","created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX "world_access_invitation_pending_target" ON "world_access_invitation" USING btree ("world_id","invitee_id") WHERE "world_access_invitation"."state"='pending';
--> statement-breakpoint
CREATE INDEX "world_access_invitation_inbox" ON "world_access_invitation" USING btree ("invitee_id","state","created_at");
--> statement-breakpoint
CREATE INDEX "world_access_invitation_world" ON "world_access_invitation" USING btree ("world_id","state");
--> statement-breakpoint
CREATE INDEX "world_access_participant_user" ON "world_access_participant" USING btree ("user_id","state","world_id");
--> statement-breakpoint
CREATE INDEX "world_continuity_audit" ON "world_continuity_operation" USING btree ("context_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "world_continuity_preview_actor" ON "world_continuity_preview" USING btree ("actor_id","created_at");
--> statement-breakpoint
CREATE INDEX "world_continuity_units" ON "world_continuity_record" USING btree ("context_id","unit_key");
--> statement-breakpoint
CREATE INDEX "world_source_units" ON "world_source_record" USING btree ("release_id","unit_key","key");
--> statement-breakpoint
CREATE INDEX "world_source_discovery" ON "world_source_release" USING btree ("world_id","timeline_id","published","scope","created_at","id");
--> statement-breakpoint
CREATE INDEX "world_continuity_unit_release" ON "world_continuity_unit" USING btree ("context_id","release_id");
--> statement-breakpoint
CREATE INDEX "world_gameplay_mapping_world_idx" ON "world_gameplay_mapping" USING btree ("world_id","family");
--> statement-breakpoint
CREATE INDEX "world_geography_world_idx" ON "world_geography" USING btree ("world_id");
--> statement-breakpoint
CREATE INDEX "world_content_record" ON "world_content" USING btree ("kind","record_id");
--> statement-breakpoint
CREATE INDEX "world_content_moment_entry" ON "world_content_moment" USING btree ("world_id","entry_id");
--> statement-breakpoint
CREATE INDEX "world_link_head_world_idx" ON "world_link_head" USING btree ("world_id","timeline_id");
--> statement-breakpoint
CREATE INDEX "world_link_version_lore_idx" ON "world_link_version" USING btree ("world_id","lore_id");
--> statement-breakpoint
CREATE INDEX "history_entity_target_idx" ON "world_history_version_entity" USING btree ("world_id","target_id");
--> statement-breakpoint
CREATE INDEX "history_entity_category_idx" ON "world_history_version_entity" USING btree ("world_id","entity_category");
--> statement-breakpoint
CREATE INDEX "history_entity_type_idx" ON "world_history_version_entity" USING btree ("world_id","event_type");
--> statement-breakpoint
CREATE INDEX "lore_change_entity_idx" ON "world_lore_change" USING btree ("world_id","entity_id","id");
--> statement-breakpoint
CREATE INDEX "lore_geography_place_idx" ON "world_lore_geography" USING btree ("world_id","geography_id");
--> statement-breakpoint
CREATE INDEX "lore_geography_destination_idx" ON "world_lore_geography" USING btree ("world_id","destination_id");
--> statement-breakpoint
CREATE INDEX "lore_head_world_idx" ON "world_lore_head" USING btree ("world_id","timeline_id");
--> statement-breakpoint
CREATE INDEX "lore_history_source_idx" ON "world_lore_history" USING btree ("world_id","entity_id");
--> statement-breakpoint
CREATE INDEX "lore_identity_world_idx" ON "world_lore_identity" USING btree ("world_id","family");
--> statement-breakpoint
CREATE INDEX "lore_participant_target_idx" ON "world_lore_participant" USING btree ("world_id","target_id");
--> statement-breakpoint
CREATE INDEX "lore_version_entity_idx" ON "world_lore_version" USING btree ("world_id","entity_id","created_at");
--> statement-breakpoint
CREATE INDEX "pixel_appearance_location_idx" ON "world_pixel_appearance" USING btree ("world_id","location_id","timeline_id");
--> statement-breakpoint
CREATE INDEX "world_pixel_asset_use_asset_idx" ON "world_pixel_asset_use" USING btree ("asset_id","asset_version");
--> statement-breakpoint
CREATE INDEX "world_pixel_construction_use_collection_idx" ON "world_pixel_construction_use" USING btree ("collection_id","collection_version");
--> statement-breakpoint
CREATE INDEX "world_pixel_map_world_idx" ON "world_pixel_map" USING btree ("world_id","archived_at");
--> statement-breakpoint
CREATE INDEX "world_pixel_map_geography_idx" ON "world_pixel_map" USING btree ("geography_id");
--> statement-breakpoint
CREATE INDEX "world_pixel_map_parent_idx" ON "world_pixel_map" USING btree ("world_id",("document"->'parent'->>'mapId')) WHERE "world_pixel_map"."archived_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "world_pixel_map_level_order_idx" ON "world_pixel_map" USING btree ("world_id",("document"->'level'->>'rootId'),(("document"->'level'->>'order')::integer)) WHERE "world_pixel_map"."archived_at" IS NULL AND "world_pixel_map"."document" ? 'level';
--> statement-breakpoint
CREATE INDEX "world_pixel_map_checkpoint_map_idx" ON "world_pixel_map_checkpoint" USING btree ("map_id","created_at");
--> statement-breakpoint
CREATE INDEX "world_pixel_parent_use_parent_idx" ON "world_pixel_parent_use" USING btree ("parent_id","world_id");
--> statement-breakpoint
CREATE INDEX "world_pixel_structure_use_world_idx" ON "world_pixel_structure_use" USING btree ("world_id");
--> statement-breakpoint
CREATE INDEX "world_pixel_transition_source_idx" ON "world_pixel_transition" USING btree ("world_id","source_map_id") WHERE "world_pixel_transition"."archived_at" IS NULL;
--> statement-breakpoint
CREATE INDEX "world_pixel_transition_target_idx" ON "world_pixel_transition" USING btree ("world_id","target_map_id") WHERE "world_pixel_transition"."archived_at" IS NULL;
--> statement-breakpoint
CREATE INDEX "world_owner_idx" ON "world" USING btree ("owner_id","archived_at","updated_at");
--> statement-breakpoint
CREATE INDEX "world_registry_name_idx" ON "world" USING btree (lower("name") text_pattern_ops,"id");
--> statement-breakpoint
CREATE INDEX "world_registry_name_sort_idx" ON "world" USING btree (lower("name"),"id");
--> statement-breakpoint
CREATE INDEX "world_registry_created_idx" ON "world" USING btree ("created_at","id");
--> statement-breakpoint
CREATE INDEX "world_registry_activity_idx" ON "world" USING btree ("updated_at","id");
--> statement-breakpoint
CREATE INDEX "world_dating_world_idx" ON "world_dating_system" USING btree ("world_id");
--> statement-breakpoint
CREATE INDEX "world_entry_timeline_idx" ON "world_historical_entry" USING btree ("timeline_id","updated_at");
--> statement-breakpoint
CREATE INDEX "world_entry_world_idx" ON "world_historical_entry" USING btree ("world_id");
--> statement-breakpoint
CREATE INDEX "world_entry_era_world_idx" ON "world_entry_era" USING btree ("world_id");
--> statement-breakpoint
CREATE INDEX "world_era_timeline_idx" ON "world_historical_era" USING btree ("timeline_id","start_year");
--> statement-breakpoint
CREATE INDEX "world_era_world_idx" ON "world_historical_era" USING btree ("world_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "world_timeline_primary_uq" ON "world_timeline" USING btree ("world_id") WHERE "world_timeline"."is_primary";
--> statement-breakpoint
CREATE INDEX "world_timeline_world_idx" ON "world_timeline" USING btree ("world_id","parent_id");
--> statement-breakpoint
CREATE INDEX "atlas_source_owner_idx" ON "atlas_source_rights" USING btree ("owner_id");
--> statement-breakpoint
CREATE INDEX "atlas_source_use_source_idx" ON "atlas_source_use" USING btree ("source_id");
--> statement-breakpoint
CREATE INDEX "story_source_original_idx" ON "world_story_source" USING btree ("world_id","entity_id");
--> statement-breakpoint
CREATE INDEX "world_history_head_world_idx" ON "world_history_head" USING btree ("world_id","timeline_id");
--> statement-breakpoint
CREATE INDEX "world_history_version_entity_idx" ON "world_history_version" USING btree ("world_id","entity_id","created_at");
--> statement-breakpoint
CREATE INDEX "history_search_text_idx" ON "world_history_version" USING gin (to_tsvector('simple', coalesce("payload"->>'title','') || ' ' || coalesce("payload"->>'account','') || ' ' || coalesce("payload"->>'notes','')));
--> statement-breakpoint
CREATE UNIQUE INDEX "world_place_person_primary_uq" ON "world_place_person" USING btree ("geography_id") WHERE "world_place_person"."primary_contact";
--> statement-breakpoint
CREATE INDEX "world_place_operation_town_idx" ON "world_place_operation" USING btree ("world_id","geography_id","created_at");
--> statement-breakpoint
CREATE INDEX "world_usage_history" ON "world_usage_change" USING btree ("world_id","created_at","id");
--> statement-breakpoint
CREATE INDEX "world_usage_inbox" ON "world_usage_grant" USING btree ("recipient_id","state","world_id");
--> statement-breakpoint
-- Links between tables
ALTER TABLE "admin_event" ADD CONSTRAINT "admin_event_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admin_event" ADD CONSTRAINT "admin_event_target_id_user_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "member_portrait" ADD CONSTRAINT "member_portrait_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "member_profile" ADD CONSTRAINT "member_profile_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "setting" ADD CONSTRAINT "setting_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "staff_assignment" ADD CONSTRAINT "staff_assignment_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "staff_assignment" ADD CONSTRAINT "staff_assignment_role_id_staff_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."staff_role"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "staff_assignment" ADD CONSTRAINT "staff_assignment_assigned_by_user_id_fk" FOREIGN KEY ("assigned_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "website_owner" ADD CONSTRAINT "website_owner_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "site_appearance_setting" ADD CONSTRAINT "site_appearance_setting_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "artwork_collection" ADD CONSTRAINT "artwork_collection_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "artwork_collection_asset" ADD CONSTRAINT "artwork_collection_asset_collection_id_collection_version_artwork_collection_version_collection_id_version_fk" FOREIGN KEY ("collection_id","collection_version") REFERENCES "public"."artwork_collection_version"("collection_id","version") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "artwork_collection_asset" ADD CONSTRAINT "artwork_collection_asset_asset_id_asset_version_atlas_asset_version_asset_id_version_fk" FOREIGN KEY ("asset_id","asset_version") REFERENCES "public"."atlas_asset_version"("asset_id","version") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "artwork_collection_version" ADD CONSTRAINT "artwork_collection_version_collection_id_artwork_collection_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."artwork_collection"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "artwork_collection_version" ADD CONSTRAINT "artwork_collection_version_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "artwork_grant" ADD CONSTRAINT "artwork_grant_recipient_id_user_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "artwork_grant" ADD CONSTRAINT "artwork_grant_issuer_id_user_id_fk" FOREIGN KEY ("issuer_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "artwork_grant" ADD CONSTRAINT "artwork_grant_collection_id_version_artwork_collection_version_collection_id_version_fk" FOREIGN KEY ("collection_id","version") REFERENCES "public"."artwork_collection_version"("collection_id","version") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "artwork_license_review" ADD CONSTRAINT "artwork_license_review_asset_id_version_atlas_asset_version_asset_id_version_fk" FOREIGN KEY ("asset_id","version") REFERENCES "public"."atlas_asset_version"("asset_id","version") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "artwork_license_review" ADD CONSTRAINT "artwork_license_review_source_id_review_revision_atlas_source_review_source_id_revision_fk" FOREIGN KEY ("source_id","review_revision") REFERENCES "public"."atlas_source_review"("source_id","revision") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "artwork_operation" ADD CONSTRAINT "artwork_operation_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "artwork_publication" ADD CONSTRAINT "artwork_publication_collection_id_version_artwork_collection_version_collection_id_version_fk" FOREIGN KEY ("collection_id","version") REFERENCES "public"."artwork_collection_version"("collection_id","version") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign" ADD CONSTRAINT "campaign_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign" ADD CONSTRAINT "campaign_archived_by_user_id_user_id_fk" FOREIGN KEY ("archived_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_allowed_system" ADD CONSTRAINT "campaign_allowed_system_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_derived_currency" ADD CONSTRAINT "campaign_derived_currency_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_player" ADD CONSTRAINT "campaign_player_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_player" ADD CONSTRAINT "campaign_player_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_skill_exclusion" ADD CONSTRAINT "campaign_skill_exclusion_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_skill_exclusion" ADD CONSTRAINT "campaign_skill_exclusion_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "catalog_visibility_scope_activation" ADD CONSTRAINT "catalog_scope_activation_actor_fk" FOREIGN KEY ("activated_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "user_catalog_preferences" ADD CONSTRAINT "user_catalog_preferences_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "chat_message" ADD CONSTRAINT "chat_message_room_id_chat_room_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."chat_room"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "chat_message" ADD CONSTRAINT "chat_message_author_user_id_user_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "chat_message" ADD CONSTRAINT "chat_message_deleted_by_user_id_user_id_fk" FOREIGN KEY ("deleted_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "chat_room" ADD CONSTRAINT "chat_room_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "chat_room_member" ADD CONSTRAINT "chat_room_member_room_id_chat_room_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."chat_room"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "chat_room_member" ADD CONSTRAINT "chat_room_member_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "announcement_room" ADD CONSTRAINT "announcement_room_room_id_chat_room_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."chat_room"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "board_entry" ADD CONSTRAINT "board_entry_message_id_chat_message_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."chat_message"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "board_entry" ADD CONSTRAINT "board_entry_post_id_chat_message_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."chat_message"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "community_preference" ADD CONSTRAINT "community_preference_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "conversation_reader" ADD CONSTRAINT "conversation_reader_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "conversation_reader" ADD CONSTRAINT "conversation_reader_room_id_chat_room_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."chat_room"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "friendship" ADD CONSTRAINT "friendship_first_id_user_id_fk" FOREIGN KEY ("first_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "friendship" ADD CONSTRAINT "friendship_second_id_user_id_fk" FOREIGN KEY ("second_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "friendship" ADD CONSTRAINT "friendship_requested_by_user_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "member_block" ADD CONSTRAINT "member_block_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "member_block" ADD CONSTRAINT "member_block_blocked_id_user_id_fk" FOREIGN KEY ("blocked_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "member_notice" ADD CONSTRAINT "member_notice_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "member_notice" ADD CONSTRAINT "member_notice_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "member_notice" ADD CONSTRAINT "member_notice_message_id_chat_message_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."chat_message"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "member_presence" ADD CONSTRAINT "member_presence_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "member_restriction" ADD CONSTRAINT "member_restriction_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "member_restriction" ADD CONSTRAINT "member_restriction_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "member_restriction" ADD CONSTRAINT "member_restriction_lifted_by_user_id_fk" FOREIGN KEY ("lifted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "message_reply" ADD CONSTRAINT "message_reply_message_id_chat_message_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."chat_message"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "message_reply" ADD CONSTRAINT "message_reply_replied_to_chat_message_id_fk" FOREIGN KEY ("replied_to") REFERENCES "public"."chat_message"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "message_report" ADD CONSTRAINT "message_report_reporter_id_user_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "message_report" ADD CONSTRAINT "message_report_subject_id_user_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "message_report" ADD CONSTRAINT "message_report_message_id_chat_message_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."chat_message"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "message_report" ADD CONSTRAINT "message_report_resolved_by_user_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "message_version" ADD CONSTRAINT "message_version_message_id_chat_message_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."chat_message"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "post_reader" ADD CONSTRAINT "post_reader_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "post_reader" ADD CONSTRAINT "post_reader_post_id_chat_message_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."chat_message"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "room_detail" ADD CONSTRAINT "room_detail_room_id_chat_room_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."chat_room"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "companion_profile" ADD CONSTRAINT "companion_profile_character_id_campaign_creature_npc_profile_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_creature_npc_profile"("character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "companion_profile" ADD CONSTRAINT "companion_profile_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "companion_profile" ADD CONSTRAINT "companion_profile_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "companion_profile" ADD CONSTRAINT "companion_profile_campaign_fk" FOREIGN KEY ("character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "companion_profile_event" ADD CONSTRAINT "companion_profile_event_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "companion_profile_event" ADD CONSTRAINT "companion_profile_event_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "companion_profile_event" ADD CONSTRAINT "companion_profile_event_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "companion_profile_role" ADD CONSTRAINT "companion_profile_role_character_id_companion_profile_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."companion_profile"("character_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "companion_disposition_event" ADD CONSTRAINT "companion_disposition_event_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "companion_disposition_event" ADD CONSTRAINT "companion_disposition_event_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "companion_disposition_event" ADD CONSTRAINT "companion_disposition_event_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_vessel_profile" ADD CONSTRAINT "creature_vessel_profile_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "owned_creature_disposition" ADD CONSTRAINT "owned_creature_disposition_character_id_campaign_creature_npc_profile_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_creature_npc_profile"("character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "owned_creature_disposition" ADD CONSTRAINT "owned_creature_disposition_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "owned_creature_disposition" ADD CONSTRAINT "owned_creature_disposition_vessel_item_id_creature_vessel_profile_item_id_fk" FOREIGN KEY ("vessel_item_id") REFERENCES "public"."creature_vessel_profile"("item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "owned_creature_disposition" ADD CONSTRAINT "owned_creature_disposition_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "owned_creature_disposition" ADD CONSTRAINT "owned_creature_disposition_campaign_fk" FOREIGN KEY ("character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "owned_creature_disposition" ADD CONSTRAINT "owned_creature_vessel_exact_fk" FOREIGN KEY ("vessel_instance_id","vessel_item_id") REFERENCES "public"."campaign_character_item_instance"("id","item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "container_profiles" ADD CONSTRAINT "container_profiles_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_container_substance" ADD CONSTRAINT "inventory_container_substance_item_id_container_profiles_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."container_profiles"("item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_container_substance" ADD CONSTRAINT "container_substance_owned_fk" FOREIGN KEY ("instance_id","character_id","item_id") REFERENCES "public"."campaign_character_item_instance"("id","character_id","item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_instance_location" ADD CONSTRAINT "inventory_instance_location_container_item_id_container_profiles_item_id_fk" FOREIGN KEY ("container_item_id") REFERENCES "public"."container_profiles"("item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_instance_location" ADD CONSTRAINT "instance_location_owned_fk" FOREIGN KEY ("instance_id","character_id","item_id") REFERENCES "public"."campaign_character_item_instance"("id","character_id","item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_instance_location" ADD CONSTRAINT "instance_location_container_fk" FOREIGN KEY ("container_instance_id","character_id","container_item_id") REFERENCES "public"."campaign_character_item_instance"("id","character_id","item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_stack_location" ADD CONSTRAINT "inventory_stack_location_container_item_id_container_profiles_item_id_fk" FOREIGN KEY ("container_item_id") REFERENCES "public"."container_profiles"("item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_stack_location" ADD CONSTRAINT "stack_location_owned_fk" FOREIGN KEY ("character_id","item_id") REFERENCES "public"."campaign_character_item"("character_id","item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_stack_location" ADD CONSTRAINT "stack_location_container_fk" FOREIGN KEY ("container_instance_id","character_id","container_item_id") REFERENCES "public"."campaign_character_item_instance"("id","character_id","item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_evolution_requirements" ADD CONSTRAINT "creature_evolution_requirements_path_id_creature_evolution_paths_id_fk" FOREIGN KEY ("path_id") REFERENCES "public"."creature_evolution_paths"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_evolution_requirements" ADD CONSTRAINT "creature_evolution_requirements_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_evolution_requirements" ADD CONSTRAINT "creature_evolution_requirements_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creatures" ADD CONSTRAINT "creatures_challenge_rating_challenge_rating_reference_challenge_rating_fk" FOREIGN KEY ("challenge_rating") REFERENCES "public"."challenge_rating_reference"("challenge_rating") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creatures" ADD CONSTRAINT "creatures_canon_marked_by_user_id_user_id_fk" FOREIGN KEY ("canon_marked_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creatures" ADD CONSTRAINT "creatures_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creatures" ADD CONSTRAINT "creatures_archived_by_user_id_user_id_fk" FOREIGN KEY ("archived_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creatures" ADD CONSTRAINT "creatures_parent_creature_id_creatures_id_fk" FOREIGN KEY ("parent_creature_id") REFERENCES "public"."creatures"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_abilities" ADD CONSTRAINT "creature_abilities_creature_id_creatures_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_abilities" ADD CONSTRAINT "creature_abilities_variant_owner_fk" FOREIGN KEY ("variant_id","creature_id") REFERENCES "public"."creature_variants"("id","creature_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_ability_effects" ADD CONSTRAINT "creature_ability_effects_ability_id_creature_abilities_id_fk" FOREIGN KEY ("ability_id") REFERENCES "public"."creature_abilities"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_attacks" ADD CONSTRAINT "creature_attacks_creature_id_creatures_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_attacks" ADD CONSTRAINT "creature_attacks_variant_owner_fk" FOREIGN KEY ("variant_id","creature_id") REFERENCES "public"."creature_variants"("id","creature_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_attributes" ADD CONSTRAINT "creature_attributes_creature_id_creatures_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_attributes" ADD CONSTRAINT "creature_attributes_variant_owner_fk" FOREIGN KEY ("variant_id","creature_id") REFERENCES "public"."creature_variants"("id","creature_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_defenses" ADD CONSTRAINT "creature_defenses_creature_id_creatures_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_defenses" ADD CONSTRAINT "creature_defenses_variant_owner_fk" FOREIGN KEY ("variant_id","creature_id") REFERENCES "public"."creature_variants"("id","creature_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_evolution_paths" ADD CONSTRAINT "creature_evolution_paths_source_creature_id_creatures_id_fk" FOREIGN KEY ("source_creature_id") REFERENCES "public"."creatures"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_evolution_paths" ADD CONSTRAINT "creature_evolution_paths_destination_creature_id_creatures_id_fk" FOREIGN KEY ("destination_creature_id") REFERENCES "public"."creatures"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_forms" ADD CONSTRAINT "creature_forms_creature_id_creatures_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_form_skill_links" ADD CONSTRAINT "creature_form_skill_links_form_id_creature_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."creature_forms"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_form_skill_links" ADD CONSTRAINT "creature_form_skill_links_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_hit_locations" ADD CONSTRAINT "creature_hit_locations_creature_id_creatures_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_hit_locations" ADD CONSTRAINT "creature_hit_locations_variant_owner_fk" FOREIGN KEY ("variant_id","creature_id") REFERENCES "public"."creature_variants"("id","creature_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_hit_locations" ADD CONSTRAINT "creature_hit_locations_hp_pool_owner_fk" FOREIGN KEY ("hp_pool_id","creature_id") REFERENCES "public"."creature_hp_pools"("id","creature_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_hit_locations" ADD CONSTRAINT "creature_hit_locations_hp_pool_variant_fk" FOREIGN KEY ("hp_pool_id","variant_id") REFERENCES "public"."creature_hp_pools"("id","variant_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_hp_pools" ADD CONSTRAINT "creature_hp_pools_creature_id_creatures_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_hp_pools" ADD CONSTRAINT "creature_hp_pools_variant_owner_fk" FOREIGN KEY ("variant_id","creature_id") REFERENCES "public"."creature_variants"("id","creature_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_movement" ADD CONSTRAINT "creature_movement_creature_id_creatures_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_movement" ADD CONSTRAINT "creature_movement_variant_owner_fk" FOREIGN KEY ("variant_id","creature_id") REFERENCES "public"."creature_variants"("id","creature_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_skill_links" ADD CONSTRAINT "creature_skill_links_creature_id_creatures_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_skill_links" ADD CONSTRAINT "creature_skill_links_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_skill_links" ADD CONSTRAINT "creature_skill_links_variant_owner_fk" FOREIGN KEY ("variant_id","creature_id") REFERENCES "public"."creature_variants"("id","creature_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_uses" ADD CONSTRAINT "creature_uses_creature_id_creatures_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_uses" ADD CONSTRAINT "creature_uses_variant_owner_fk" FOREIGN KEY ("variant_id","creature_id") REFERENCES "public"."creature_variants"("id","creature_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_variants" ADD CONSTRAINT "creature_variants_creature_id_creatures_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_variants" ADD CONSTRAINT "creature_variants_challenge_rating_override_challenge_rating_reference_challenge_rating_fk" FOREIGN KEY ("challenge_rating_override") REFERENCES "public"."challenge_rating_reference"("challenge_rating") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_allowed_derived_ability" ADD CONSTRAINT "campaign_allowed_derived_ability_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_allowed_derived_ability" ADD CONSTRAINT "campaign_allowed_derived_ability_derived_ability_id_derived_ability_id_fk" FOREIGN KEY ("derived_ability_id") REFERENCES "public"."derived_ability"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "character_derived_ability" ADD CONSTRAINT "character_derived_ability_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "character_derived_ability" ADD CONSTRAINT "character_derived_ability_derived_ability_id_derived_ability_id_fk" FOREIGN KEY ("derived_ability_id") REFERENCES "public"."derived_ability"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "character_derived_ability" ADD CONSTRAINT "character_derived_ability_acquired_by_user_id_user_id_fk" FOREIGN KEY ("acquired_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "character_derived_ability" ADD CONSTRAINT "character_derived_ability_revoked_by_user_id_user_id_fk" FOREIGN KEY ("revoked_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "character_derived_ability_recharge" ADD CONSTRAINT "character_derived_ability_recharge_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "character_derived_ability_recharge" ADD CONSTRAINT "character_derived_ability_recharge_derived_ability_id_derived_ability_id_fk" FOREIGN KEY ("derived_ability_id") REFERENCES "public"."derived_ability"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "character_derived_ability_recharge" ADD CONSTRAINT "character_derived_ability_recharge_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "character_derived_ability_recharge" ADD CONSTRAINT "character_derived_ability_recharge_session_id_campaign_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."campaign_session"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "character_derived_ability_recharge" ADD CONSTRAINT "character_derived_ability_recharge_scene_id_campaign_session_scene_id_fk" FOREIGN KEY ("scene_id") REFERENCES "public"."campaign_session_scene"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "character_derived_ability_recharge" ADD CONSTRAINT "character_derived_ability_recharge_encounter_id_campaign_session_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "public"."campaign_session_encounter"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "character_derived_ability_use" ADD CONSTRAINT "character_derived_ability_use_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "character_derived_ability_use" ADD CONSTRAINT "character_derived_ability_use_derived_ability_id_derived_ability_id_fk" FOREIGN KEY ("derived_ability_id") REFERENCES "public"."derived_ability"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "character_derived_ability_use" ADD CONSTRAINT "character_derived_ability_use_ownership_id_character_derived_ability_id_fk" FOREIGN KEY ("ownership_id") REFERENCES "public"."character_derived_ability"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "character_derived_ability_use" ADD CONSTRAINT "character_derived_ability_use_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "character_derived_ability_use" ADD CONSTRAINT "character_derived_ability_use_session_id_campaign_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."campaign_session"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "character_derived_ability_use" ADD CONSTRAINT "character_derived_ability_use_scene_id_campaign_session_scene_id_fk" FOREIGN KEY ("scene_id") REFERENCES "public"."campaign_session_scene"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "character_derived_ability_use" ADD CONSTRAINT "character_derived_ability_use_encounter_id_campaign_session_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "public"."campaign_session_encounter"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "derived_ability" ADD CONSTRAINT "derived_ability_canon_marked_by_user_id_user_id_fk" FOREIGN KEY ("canon_marked_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "derived_ability" ADD CONSTRAINT "derived_ability_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "derived_ability" ADD CONSTRAINT "derived_ability_archived_by_user_id_user_id_fk" FOREIGN KEY ("archived_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "derived_ability_cost" ADD CONSTRAINT "derived_ability_cost_derived_ability_id_derived_ability_id_fk" FOREIGN KEY ("derived_ability_id") REFERENCES "public"."derived_ability"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "derived_ability_effect" ADD CONSTRAINT "derived_ability_effect_derived_ability_id_derived_ability_id_fk" FOREIGN KEY ("derived_ability_id") REFERENCES "public"."derived_ability"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "derived_ability_requirement" ADD CONSTRAINT "derived_ability_requirement_derived_ability_id_derived_ability_id_fk" FOREIGN KEY ("derived_ability_id") REFERENCES "public"."derived_ability"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "derived_ability_requirement" ADD CONSTRAINT "derived_ability_requirement_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "derived_ability_requirement" ADD CONSTRAINT "derived_ability_requirement_required_derived_ability_id_derived_ability_id_fk" FOREIGN KEY ("required_derived_ability_id") REFERENCES "public"."derived_ability"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "derived_ability_trigger" ADD CONSTRAINT "derived_ability_trigger_derived_ability_id_derived_ability_id_fk" FOREIGN KEY ("derived_ability_id") REFERENCES "public"."derived_ability"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "derived_ability_use_condition" ADD CONSTRAINT "derived_ability_use_condition_derived_ability_id_derived_ability_id_fk" FOREIGN KEY ("derived_ability_id") REFERENCES "public"."derived_ability"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "derived_ability_use_limit" ADD CONSTRAINT "derived_ability_use_limit_derived_ability_id_derived_ability_id_fk" FOREIGN KEY ("derived_ability_id") REFERENCES "public"."derived_ability"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_evolution_events" ADD CONSTRAINT "creature_evolution_events_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_evolution_events" ADD CONSTRAINT "creature_evolution_events_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_evolution_events" ADD CONSTRAINT "creature_evolution_events_executed_by_user_id_user_id_fk" FOREIGN KEY ("executed_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_evolution_events" ADD CONSTRAINT "creature_evolution_events_reverses_event_id_creature_evolution_events_id_fk" FOREIGN KEY ("reverses_event_id") REFERENCES "public"."creature_evolution_events"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_evolution_events" ADD CONSTRAINT "creature_evolution_events_path_id_creature_evolution_paths_id_fk" FOREIGN KEY ("path_id") REFERENCES "public"."creature_evolution_paths"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_evolution_events" ADD CONSTRAINT "creature_evolution_events_source_creature_id_creatures_id_fk" FOREIGN KEY ("source_creature_id") REFERENCES "public"."creatures"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_evolution_events" ADD CONSTRAINT "creature_evolution_events_destination_creature_id_creatures_id_fk" FOREIGN KEY ("destination_creature_id") REFERENCES "public"."creatures"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_evolution_events" ADD CONSTRAINT "race_evolution_events_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_evolution_events" ADD CONSTRAINT "race_evolution_events_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_evolution_events" ADD CONSTRAINT "race_evolution_events_executed_by_user_id_user_id_fk" FOREIGN KEY ("executed_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_evolution_events" ADD CONSTRAINT "race_evolution_events_reverses_event_id_race_evolution_events_id_fk" FOREIGN KEY ("reverses_event_id") REFERENCES "public"."race_evolution_events"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_evolution_events" ADD CONSTRAINT "race_evolution_events_path_id_race_evolution_paths_id_fk" FOREIGN KEY ("path_id") REFERENCES "public"."race_evolution_paths"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_evolution_events" ADD CONSTRAINT "race_evolution_events_source_race_id_races_id_fk" FOREIGN KEY ("source_race_id") REFERENCES "public"."races"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_evolution_events" ADD CONSTRAINT "race_evolution_events_destination_race_id_races_id_fk" FOREIGN KEY ("destination_race_id") REFERENCES "public"."races"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_form_access_requirements" ADD CONSTRAINT "creature_form_access_requirements_form_id_creature_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."creature_forms"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_form_access_requirements" ADD CONSTRAINT "creature_form_access_requirements_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "creature_form_access_requirements" ADD CONSTRAINT "creature_form_access_requirements_required_derived_ability_id_derived_ability_id_fk" FOREIGN KEY ("required_derived_ability_id") REFERENCES "public"."derived_ability"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_form_access_requirements" ADD CONSTRAINT "race_form_access_requirements_form_id_race_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."race_forms"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_form_access_requirements" ADD CONSTRAINT "race_form_access_requirements_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_form_access_requirements" ADD CONSTRAINT "race_form_access_requirements_required_derived_ability_id_derived_ability_id_fk" FOREIGN KEY ("required_derived_ability_id") REFERENCES "public"."derived_ability"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_active_form" ADD CONSTRAINT "campaign_character_active_form_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_active_form" ADD CONSTRAINT "active_form_exact_entry" FOREIGN KEY ("entry_event_id","character_id") REFERENCES "public"."form_transition_event"("id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "form_transition_event" ADD CONSTRAINT "form_transition_event_request_id_form_transition_request_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."form_transition_request"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "form_transition_event" ADD CONSTRAINT "form_transition_event_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "form_transition_event" ADD CONSTRAINT "form_transition_event_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "form_transition_event" ADD CONSTRAINT "form_transition_event_entered_event_id_form_transition_event_id_fk" FOREIGN KEY ("entered_event_id") REFERENCES "public"."form_transition_event"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "form_transition_event" ADD CONSTRAINT "form_transition_event_source_race_id_races_id_fk" FOREIGN KEY ("source_race_id") REFERENCES "public"."races"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "form_transition_event" ADD CONSTRAINT "form_transition_event_source_creature_id_creatures_id_fk" FOREIGN KEY ("source_creature_id") REFERENCES "public"."creatures"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "form_transition_request" ADD CONSTRAINT "form_transition_request_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "form_transition_request" ADD CONSTRAINT "form_transition_request_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "form_transition_request" ADD CONSTRAINT "form_transition_request_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "form_transition_request" ADD CONSTRAINT "form_transition_request_encounter_id_campaign_session_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "public"."campaign_session_encounter"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "form_transition_request" ADD CONSTRAINT "form_transition_request_pending_action_id_campaign_session_encounter_pending_action_id_fk" FOREIGN KEY ("pending_action_id") REFERENCES "public"."campaign_session_encounter_pending_action"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "form_use_reset_event" ADD CONSTRAINT "form_use_reset_event_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "form_use_reset_event" ADD CONSTRAINT "form_use_reset_event_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "form_use_reset_event" ADD CONSTRAINT "form_use_reset_event_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "form_use_reset_event" ADD CONSTRAINT "form_use_reset_event_after_entry_event_id_form_transition_event_id_fk" FOREIGN KEY ("after_entry_event_id") REFERENCES "public"."form_transition_event"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_container_access" ADD CONSTRAINT "inventory_container_access_item_id_container_profiles_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."container_profiles"("item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_container_access" ADD CONSTRAINT "container_access_owned_fk" FOREIGN KEY ("instance_id","character_id","item_id") REFERENCES "public"."campaign_character_item_instance"("id","character_id","item_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_custody_event" ADD CONSTRAINT "inventory_custody_event_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_custody_event" ADD CONSTRAINT "inventory_custody_event_session_id_campaign_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."campaign_session"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_custody_event" ADD CONSTRAINT "inventory_custody_event_scene_id_campaign_session_scene_id_fk" FOREIGN KEY ("scene_id") REFERENCES "public"."campaign_session_scene"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_instance_custody" ADD CONSTRAINT "inventory_instance_custody_session_id_campaign_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."campaign_session"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_instance_custody" ADD CONSTRAINT "inventory_instance_custody_scene_id_campaign_session_scene_id_fk" FOREIGN KEY ("scene_id") REFERENCES "public"."campaign_session_scene"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_instance_custody" ADD CONSTRAINT "instance_custody_owned_fk" FOREIGN KEY ("instance_id","character_id","item_id") REFERENCES "public"."campaign_character_item_instance"("id","character_id","item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_stack_custody" ADD CONSTRAINT "inventory_stack_custody_session_id_campaign_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."campaign_session"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_stack_custody" ADD CONSTRAINT "inventory_stack_custody_scene_id_campaign_session_scene_id_fk" FOREIGN KEY ("scene_id") REFERENCES "public"."campaign_session_scene"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inventory_stack_custody" ADD CONSTRAINT "stack_custody_owned_fk" FOREIGN KEY ("character_id","item_id") REFERENCES "public"."campaign_character_item"("character_id","item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "armor_locations" ADD CONSTRAINT "armor_locations_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "armor_locations" ADD CONSTRAINT "armor_locations_location_code_armor_location_reference_location_code_fk" FOREIGN KEY ("location_code") REFERENCES "public"."armor_location_reference"("location_code") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "armor_profiles" ADD CONSTRAINT "armor_profiles_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_parent_item_id_items_id_fk" FOREIGN KEY ("parent_item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_canon_marked_by_user_id_user_id_fk" FOREIGN KEY ("canon_marked_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_archived_by_user_id_user_id_fk" FOREIGN KEY ("archived_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_armor_damage_modifiers" ADD CONSTRAINT "item_armor_damage_modifiers_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_creature_grant" ADD CONSTRAINT "item_creature_grant_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_creature_grant" ADD CONSTRAINT "item_creature_grant_creature_id_creatures_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_effects" ADD CONSTRAINT "item_effects_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_passive_effects" ADD CONSTRAINT "item_passive_effects_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_powers" ADD CONSTRAINT "item_powers_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_power_constructions" ADD CONSTRAINT "item_power_constructions_item_power_id_item_powers_id_fk" FOREIGN KEY ("item_power_id") REFERENCES "public"."item_powers"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_power_effects" ADD CONSTRAINT "item_power_effects_item_power_id_item_powers_id_fk" FOREIGN KEY ("item_power_id") REFERENCES "public"."item_powers"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_power_resources" ADD CONSTRAINT "item_power_resources_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_power_sources" ADD CONSTRAINT "item_power_sources_item_power_id_item_powers_id_fk" FOREIGN KEY ("item_power_id") REFERENCES "public"."item_powers"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_power_sources" ADD CONSTRAINT "item_power_sources_source_skill_id_skill_id_fk" FOREIGN KEY ("source_skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_properties" ADD CONSTRAINT "item_properties_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_properties" ADD CONSTRAINT "item_properties_related_item_id_items_id_fk" FOREIGN KEY ("related_item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_properties" ADD CONSTRAINT "item_properties_related_creature_canonical_id_creatures_canonical_id_fk" FOREIGN KEY ("related_creature_canonical_id") REFERENCES "public"."creatures"("canonical_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_runtime_profiles" ADD CONSTRAINT "item_runtime_profiles_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_tag_links" ADD CONSTRAINT "item_tag_links_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "item_tag_links" ADD CONSTRAINT "item_tag_links_tag_id_item_tags_catalog_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."item_tags_catalog"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "weapon_firing_modes" ADD CONSTRAINT "weapon_firing_modes_weapon_profile_id_weapon_profiles_id_fk" FOREIGN KEY ("weapon_profile_id") REFERENCES "public"."weapon_profiles"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "weapon_profiles" ADD CONSTRAINT "weapon_profiles_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "weapon_profiles" ADD CONSTRAINT "weapon_profiles_ammunition_item_id_items_id_fk" FOREIGN KEY ("ammunition_item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "weapon_skill_path_mappings" ADD CONSTRAINT "weapon_skill_path_mappings_endpoint_skill_id_skill_id_fk" FOREIGN KEY ("endpoint_skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "weapon_skill_path_mappings" ADD CONSTRAINT "weapon_skill_path_mappings_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "weapon_skill_path_mappings" ADD CONSTRAINT "weapon_skill_path_mappings_profile_fk" FOREIGN KEY ("weapon_profile_id") REFERENCES "public"."weapon_profiles"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "weapon_skill_path_mappings" ADD CONSTRAINT "weapon_skill_path_mappings_mode_profile_fk" FOREIGN KEY ("firing_mode_id","weapon_profile_id") REFERENCES "public"."weapon_firing_modes"("id","weapon_profile_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "lifecycle_audit_event" ADD CONSTRAINT "lifecycle_audit_event_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "firearm_magazine_attachment" ADD CONSTRAINT "firearm_magazine_weapon_identity_fk" FOREIGN KEY ("weapon_instance_id","campaign_id","character_id","weapon_item_id","weapon_profile_id") REFERENCES "public"."campaign_character_firearm_state"("item_instance_id","campaign_id","character_id","item_id","weapon_profile_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "firearm_magazine_attachment" ADD CONSTRAINT "firearm_magazine_copy_identity_fk" FOREIGN KEY ("magazine_instance_id","character_id","magazine_item_id") REFERENCES "public"."campaign_character_item_instance"("id","character_id","item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "firearm_magazine_attachment" ADD CONSTRAINT "firearm_magazine_physical_fit_fk" FOREIGN KEY ("weapon_profile_id","magazine_item_id") REFERENCES "public"."weapon_magazines"("weapon_profile_id","magazine_item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "magazine_ammunition" ADD CONSTRAINT "magazine_ammunition_magazine_item_id_magazine_profiles_item_id_fk" FOREIGN KEY ("magazine_item_id") REFERENCES "public"."magazine_profiles"("item_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "magazine_ammunition" ADD CONSTRAINT "magazine_ammunition_ammunition_item_id_items_id_fk" FOREIGN KEY ("ammunition_item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "magazine_inventory_operation" ADD CONSTRAINT "magazine_inventory_operation_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "magazine_inventory_operation" ADD CONSTRAINT "magazine_inventory_operation_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "magazine_profiles" ADD CONSTRAINT "magazine_profiles_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "weapon_magazines" ADD CONSTRAINT "weapon_magazines_weapon_profile_id_weapon_profiles_id_fk" FOREIGN KEY ("weapon_profile_id") REFERENCES "public"."weapon_profiles"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "weapon_magazines" ADD CONSTRAINT "weapon_magazines_magazine_item_id_magazine_profiles_item_id_fk" FOREIGN KEY ("magazine_item_id") REFERENCES "public"."magazine_profiles"("item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "allowance" ADD CONSTRAINT "allowance_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "allowance" ADD CONSTRAINT "allowance_subscription_id_subscription_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."subscription"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "allowance" ADD CONSTRAINT "allowance_granted_by_user_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "membership_term" ADD CONSTRAINT "membership_term_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "membership_term" ADD CONSTRAINT "membership_term_plan_id_membership_plan_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."membership_plan"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "membership_term" ADD CONSTRAINT "membership_term_subscription_id_subscription_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."subscription"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "membership_term" ADD CONSTRAINT "membership_term_granted_by_user_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_plan_id_membership_plan_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."membership_plan"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_resource_hosting_product_resource_fk" FOREIGN KEY ("resource") REFERENCES "public"."hosting_product"("resource") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_next_plan_id_membership_plan_id_fk" FOREIGN KEY ("next_plan_id") REFERENCES "public"."membership_plan"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "user_password_recovery_code" ADD CONSTRAINT "user_password_recovery_code_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_evolution_paths" ADD CONSTRAINT "race_evolution_paths_source_race_id_races_id_fk" FOREIGN KEY ("source_race_id") REFERENCES "public"."races"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_evolution_paths" ADD CONSTRAINT "race_evolution_paths_destination_race_id_races_id_fk" FOREIGN KEY ("destination_race_id") REFERENCES "public"."races"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_evolution_requirements" ADD CONSTRAINT "race_evolution_requirements_path_id_race_evolution_paths_id_fk" FOREIGN KEY ("path_id") REFERENCES "public"."race_evolution_paths"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_evolution_requirements" ADD CONSTRAINT "race_evolution_requirements_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_evolution_requirements" ADD CONSTRAINT "race_evolution_requirements_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_evolution_requirements" ADD CONSTRAINT "race_evolution_requirements_derived_ability_id_derived_ability_id_fk" FOREIGN KEY ("derived_ability_id") REFERENCES "public"."derived_ability"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "races" ADD CONSTRAINT "races_parent_race_id_races_id_fk" FOREIGN KEY ("parent_race_id") REFERENCES "public"."races"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "races" ADD CONSTRAINT "races_canon_marked_by_user_id_user_id_fk" FOREIGN KEY ("canon_marked_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "races" ADD CONSTRAINT "races_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "races" ADD CONSTRAINT "races_archived_by_user_id_user_id_fk" FOREIGN KEY ("archived_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_attribute_caps" ADD CONSTRAINT "race_attribute_caps_race_id_races_id_fk" FOREIGN KEY ("race_id") REFERENCES "public"."races"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_forms" ADD CONSTRAINT "race_forms_race_id_races_id_fk" FOREIGN KEY ("race_id") REFERENCES "public"."races"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_form_movement_modes" ADD CONSTRAINT "race_form_movement_modes_form_id_race_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."race_forms"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_form_natural_attacks" ADD CONSTRAINT "race_form_natural_attacks_form_id_race_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."race_forms"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_form_natural_attacks" ADD CONSTRAINT "race_form_natural_attacks_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_form_natural_protections" ADD CONSTRAINT "race_form_natural_protections_form_id_race_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."race_forms"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_form_natural_protection_locations" ADD CONSTRAINT "race_form_natural_protection_locations_protection_id_race_form_natural_protections_id_fk" FOREIGN KEY ("protection_id") REFERENCES "public"."race_form_natural_protections"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_form_skill_links" ADD CONSTRAINT "race_form_skill_links_form_id_race_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."race_forms"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_form_skill_links" ADD CONSTRAINT "race_form_skill_links_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_movement_modes" ADD CONSTRAINT "race_movement_modes_race_id_races_id_fk" FOREIGN KEY ("race_id") REFERENCES "public"."races"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_natural_attacks" ADD CONSTRAINT "race_natural_attacks_race_id_races_id_fk" FOREIGN KEY ("race_id") REFERENCES "public"."races"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_natural_attacks" ADD CONSTRAINT "race_natural_attacks_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_natural_protections" ADD CONSTRAINT "race_natural_protections_race_id_races_id_fk" FOREIGN KEY ("race_id") REFERENCES "public"."races"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_natural_protection_locations" ADD CONSTRAINT "race_natural_protection_locations_protection_id_race_natural_protections_id_fk" FOREIGN KEY ("protection_id") REFERENCES "public"."race_natural_protections"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_skill_links" ADD CONSTRAINT "race_skill_links_race_id_races_id_fk" FOREIGN KEY ("race_id") REFERENCES "public"."races"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "race_skill_links" ADD CONSTRAINT "race_skill_links_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_allowed_race" ADD CONSTRAINT "campaign_allowed_race_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_allowed_race" ADD CONSTRAINT "campaign_allowed_race_race_id_races_id_fk" FOREIGN KEY ("race_id") REFERENCES "public"."races"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character" ADD CONSTRAINT "campaign_character_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character" ADD CONSTRAINT "campaign_character_player_user_id_user_id_fk" FOREIGN KEY ("player_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character" ADD CONSTRAINT "campaign_character_archived_by_user_id_user_id_fk" FOREIGN KEY ("archived_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character" ADD CONSTRAINT "campaign_character_campaign_player_fk" FOREIGN KEY ("campaign_id","player_user_id") REFERENCES "public"."campaign_player"("campaign_id","user_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character" ADD CONSTRAINT "campaign_character_creature_owner_fk" FOREIGN KEY ("owner_character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_active_condition" ADD CONSTRAINT "campaign_character_active_condition_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_active_health" ADD CONSTRAINT "campaign_character_active_health_character_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_active_health_pool" ADD CONSTRAINT "campaign_character_active_health_pool_health_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character_active_health"("character_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_active_mana" ADD CONSTRAINT "campaign_character_active_mana_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_active_modifier" ADD CONSTRAINT "campaign_character_active_modifier_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_attribute" ADD CONSTRAINT "campaign_character_attribute_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_currency_holding" ADD CONSTRAINT "campaign_character_currency_holding_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_currency_holding" ADD CONSTRAINT "campaign_character_currency_holding_currency_id_campaign_derived_currency_id_fk" FOREIGN KEY ("currency_id") REFERENCES "public"."campaign_derived_currency"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_injury" ADD CONSTRAINT "campaign_character_injury_health_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character_active_health"("character_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_item" ADD CONSTRAINT "campaign_character_item_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_item" ADD CONSTRAINT "campaign_character_item_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_item_equipment_state" ADD CONSTRAINT "campaign_character_item_equipment_state_ownership_fk" FOREIGN KEY ("character_id","item_id") REFERENCES "public"."campaign_character_item"("character_id","item_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_item_instance" ADD CONSTRAINT "campaign_character_item_instance_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_item_instance" ADD CONSTRAINT "campaign_character_item_instance_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_item_instance" ADD CONSTRAINT "campaign_character_item_instance_loaded_ammunition_item_id_items_id_fk" FOREIGN KEY ("loaded_ammunition_item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_item_instance" ADD CONSTRAINT "campaign_character_item_instance_provenance_source_instance_id_campaign_character_item_instance_id_fk" FOREIGN KEY ("provenance_source_instance_id") REFERENCES "public"."campaign_character_item_instance"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_profile" ADD CONSTRAINT "campaign_character_profile_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_profile" ADD CONSTRAINT "campaign_character_profile_race_id_races_id_fk" FOREIGN KEY ("race_id") REFERENCES "public"."races"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_skill_allocation" ADD CONSTRAINT "campaign_character_skill_allocation_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_skill_allocation" ADD CONSTRAINT "campaign_character_skill_allocation_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_skill_allocation" ADD CONSTRAINT "campaign_character_skill_allocation_parent_fk" FOREIGN KEY ("parent_allocation_id","character_id") REFERENCES "public"."campaign_character_skill_allocation"("id","character_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_spell_document" ADD CONSTRAINT "campaign_character_spell_document_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_weapon_override" ADD CONSTRAINT "campaign_character_weapon_override_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_weapon_override" ADD CONSTRAINT "campaign_character_weapon_override_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_weapon_override" ADD CONSTRAINT "campaign_character_weapon_override_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_weapon_override" ADD CONSTRAINT "campaign_character_weapon_override_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_weapon_override" ADD CONSTRAINT "campaign_character_weapon_override_character_campaign_fk" FOREIGN KEY ("character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_weapon_override" ADD CONSTRAINT "campaign_character_weapon_override_profile_item_fk" FOREIGN KEY ("weapon_profile_id","item_id") REFERENCES "public"."weapon_profiles"("id","item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_weapon_override" ADD CONSTRAINT "campaign_character_weapon_override_mode_profile_fk" FOREIGN KEY ("firing_mode_id","weapon_profile_id") REFERENCES "public"."weapon_firing_modes"("id","weapon_profile_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_weapon_override" ADD CONSTRAINT "campaign_character_weapon_override_allocation_character_fk" FOREIGN KEY ("skill_allocation_id","character_id") REFERENCES "public"."campaign_character_skill_allocation"("id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_weapon_override" ADD CONSTRAINT "campaign_character_weapon_override_attribute_character_fk" FOREIGN KEY ("character_id","attribute_key") REFERENCES "public"."campaign_character_attribute"("character_id","attribute_key") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_creature" ADD CONSTRAINT "campaign_creature_creature_id_creatures_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_creature" ADD CONSTRAINT "campaign_creature_selection_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign_creature_selection"("campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_creature_npc_profile" ADD CONSTRAINT "campaign_creature_npc_profile_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_creature_npc_profile" ADD CONSTRAINT "campaign_creature_npc_profile_creature_id_creatures_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_creature_selection" ADD CONSTRAINT "campaign_creature_selection_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_inventory_item" ADD CONSTRAINT "campaign_inventory_item_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_inventory_item" ADD CONSTRAINT "campaign_inventory_item_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_inventory_tag" ADD CONSTRAINT "campaign_inventory_tag_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_inventory_tag" ADD CONSTRAINT "campaign_inventory_tag_tag_id_item_tags_catalog_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."item_tags_catalog"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_race" ADD CONSTRAINT "campaign_race_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_race" ADD CONSTRAINT "campaign_race_race_id_races_id_fk" FOREIGN KEY ("race_id") REFERENCES "public"."races"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop" ADD CONSTRAINT "shop_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop" ADD CONSTRAINT "shop_archived_by_user_id_user_id_fk" FOREIGN KEY ("archived_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_offering" ADD CONSTRAINT "shop_offering_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_offering" ADD CONSTRAINT "shop_offering_shop_campaign_fk" FOREIGN KEY ("shop_id","campaign_id") REFERENCES "public"."shop"("id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_staff_assignment" ADD CONSTRAINT "shop_staff_assignment_shop_campaign_fk" FOREIGN KEY ("shop_id","campaign_id") REFERENCES "public"."shop"("id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_staff_assignment" ADD CONSTRAINT "shop_staff_assignment_npc_campaign_fk" FOREIGN KEY ("npc_character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "skill" ADD CONSTRAINT "skill_canon_marked_by_user_id_user_id_fk" FOREIGN KEY ("canon_marked_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "skill" ADD CONSTRAINT "skill_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "skill" ADD CONSTRAINT "skill_archived_by_user_id_user_id_fk" FOREIGN KEY ("archived_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "skill_extension" ADD CONSTRAINT "skill_extension_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "skill_relationship" ADD CONSTRAINT "skill_relationship_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "skill_relationship" ADD CONSTRAINT "skill_relationship_related_skill_id_skill_id_fk" FOREIGN KEY ("related_skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "sprite_appearance_pin" ADD CONSTRAINT "sprite_pin_appearance_fk" FOREIGN KEY ("target_id","revision") REFERENCES "public"."sprite_appearance_version"("target_id","revision") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "sprite_appearance_pin" ADD CONSTRAINT "sprite_pin_collection_fk" FOREIGN KEY ("collection_id","collection_version","library_asset_id") REFERENCES "public"."artwork_collection_asset"("collection_id","collection_version","asset_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "sprite_appearance_pin" ADD CONSTRAINT "sprite_pin_version_fk" FOREIGN KEY ("library_asset_id","asset_version") REFERENCES "public"."atlas_asset_version"("asset_id","version") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "sprite_appearance_pin" ADD CONSTRAINT "sprite_pin_bundled_fk" FOREIGN KEY ("bundled_asset_id","asset_version") REFERENCES "public"."sprite_bundled_asset"("asset_id","version") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "sprite_appearance_target" ADD CONSTRAINT "sprite_appearance_target_race_id_fkey" FOREIGN KEY ("race_id") REFERENCES "public"."races"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "sprite_appearance_target" ADD CONSTRAINT "sprite_appearance_target_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "sprite_appearance_target" ADD CONSTRAINT "sprite_appearance_target_creature_id_fkey" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "sprite_appearance_target" ADD CONSTRAINT "sprite_appearance_target_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "sprite_appearance_version" ADD CONSTRAINT "sprite_appearance_version_target_id_fkey" FOREIGN KEY ("target_id") REFERENCES "public"."sprite_appearance_target"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "sprite_appearance_version" ADD CONSTRAINT "sprite_appearance_version_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "cart_item" ADD CONSTRAINT "cart_item_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "cart_item" ADD CONSTRAINT "cart_item_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "entitlement" ADD CONSTRAINT "entitlement_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "entitlement" ADD CONSTRAINT "entitlement_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "entitlement" ADD CONSTRAINT "entitlement_version_id_product_version_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."product_version"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "entitlement" ADD CONSTRAINT "entitlement_order_line_id_order_line_id_fk" FOREIGN KEY ("order_line_id") REFERENCES "public"."order_line"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "entitlement" ADD CONSTRAINT "entitlement_parent_id_entitlement_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."entitlement"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "entitlement" ADD CONSTRAINT "entitlement_granted_by_user_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_seller_id_user_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_line_id_order_line_id_fk" FOREIGN KEY ("line_id") REFERENCES "public"."order_line"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_refund_id_refund_id_fk" FOREIGN KEY ("refund_id") REFERENCES "public"."refund"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "order_line" ADD CONSTRAINT "order_line_order_id_store_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."store_order"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "order_line" ADD CONSTRAINT "order_line_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "order_line" ADD CONSTRAINT "order_line_version_id_product_version_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."product_version"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "order_line" ADD CONSTRAINT "order_line_seller_id_user_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "payment_event" ADD CONSTRAINT "payment_event_order_id_store_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."store_order"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_seller_id_user_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_category_id_product_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."product_category"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_cover_file_id_product_file_id_fk" FOREIGN KEY ("cover_file_id") REFERENCES "public"."product_file"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_live_version_id_product_version_id_fk" FOREIGN KEY ("live_version_id") REFERENCES "public"."product_version"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "product_file" ADD CONSTRAINT "product_file_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "product_file" ADD CONSTRAINT "product_file_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "product_version" ADD CONSTRAINT "product_version_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "product_version" ADD CONSTRAINT "product_version_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "product_version" ADD CONSTRAINT "product_version_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "promotion" ADD CONSTRAINT "promotion_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "promotion" ADD CONSTRAINT "promotion_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "refund" ADD CONSTRAINT "refund_order_id_store_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."store_order"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "refund" ADD CONSTRAINT "refund_line_id_order_line_id_fk" FOREIGN KEY ("line_id") REFERENCES "public"."order_line"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "refund" ADD CONSTRAINT "refund_requested_by_user_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "refund" ADD CONSTRAINT "refund_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "store_order" ADD CONSTRAINT "store_order_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "store_order" ADD CONSTRAINT "store_order_subscription_id_subscription_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."subscription"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "store_order" ADD CONSTRAINT "store_order_promotion_id_promotion_id_fk" FOREIGN KEY ("promotion_id") REFERENCES "public"."promotion"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_closeout_award" ADD CONSTRAINT "closeout_award_decision_fk" FOREIGN KEY ("decision_id","campaign_id") REFERENCES "public"."tabletop_closeout_award_decision"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_closeout_award" ADD CONSTRAINT "closeout_award_character_fk" FOREIGN KEY ("character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_closeout_award_decision" ADD CONSTRAINT "tabletop_closeout_award_decision_awarded_by_user_id_user_id_fk" FOREIGN KEY ("awarded_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_closeout_award_decision" ADD CONSTRAINT "closeout_award_session_fk" FOREIGN KEY ("session_id","campaign_id") REFERENCES "public"."campaign_session"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_closeout_award_decision" ADD CONSTRAINT "closeout_award_scene_fk" FOREIGN KEY ("scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_scene"("id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_prepared_shop" ADD CONSTRAINT "campaign_session_prepared_shop_session_fk" FOREIGN KEY ("session_id","campaign_id") REFERENCES "public"."campaign_session"("id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_prepared_shop" ADD CONSTRAINT "campaign_session_prepared_shop_shop_fk" FOREIGN KEY ("shop_id","campaign_id") REFERENCES "public"."shop"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_prepared_town" ADD CONSTRAINT "campaign_session_prepared_town_session_fk" FOREIGN KEY ("session_id","campaign_id") REFERENCES "public"."campaign_session"("id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_prepared_town" ADD CONSTRAINT "campaign_session_prepared_town_town_fk" FOREIGN KEY ("town_id","campaign_id") REFERENCES "public"."town"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_shop" ADD CONSTRAINT "campaign_session_scene_shop_scene_fk" FOREIGN KEY ("scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_scene"("id","session_id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_shop" ADD CONSTRAINT "campaign_session_scene_shop_prepared_fk" FOREIGN KEY ("session_id","campaign_id","shop_id") REFERENCES "public"."campaign_session_prepared_shop"("session_id","campaign_id","shop_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_shop" ADD CONSTRAINT "campaign_session_scene_shop_source_fk" FOREIGN KEY ("shop_id","campaign_id") REFERENCES "public"."shop"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_town" ADD CONSTRAINT "campaign_session_scene_town_scene_fk" FOREIGN KEY ("scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_scene"("id","session_id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_town" ADD CONSTRAINT "campaign_session_scene_town_prepared_fk" FOREIGN KEY ("session_id","campaign_id","town_id") REFERENCES "public"."campaign_session_prepared_town"("session_id","campaign_id","town_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_town" ADD CONSTRAINT "campaign_session_scene_town_source_fk" FOREIGN KEY ("town_id","campaign_id") REFERENCES "public"."town"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_town_npc" ADD CONSTRAINT "campaign_session_scene_town_npc_placement_fk" FOREIGN KEY ("scene_id","session_id","campaign_id","town_id") REFERENCES "public"."campaign_session_scene_town"("scene_id","session_id","campaign_id","town_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_town_npc" ADD CONSTRAINT "campaign_session_scene_town_npc_source_fk" FOREIGN KEY ("npc_character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_town_place" ADD CONSTRAINT "campaign_session_scene_town_place_placement_fk" FOREIGN KEY ("scene_id","session_id","campaign_id","town_id") REFERENCES "public"."campaign_session_scene_town"("scene_id","session_id","campaign_id","town_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_town_place" ADD CONSTRAINT "campaign_session_scene_town_place_source_fk" FOREIGN KEY ("place_id","town_id","campaign_id") REFERENCES "public"."town_place"("id","town_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_town_shop" ADD CONSTRAINT "campaign_session_scene_town_shop_placement_fk" FOREIGN KEY ("scene_id","session_id","campaign_id","town_id") REFERENCES "public"."campaign_session_scene_town"("scene_id","session_id","campaign_id","town_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_town_shop" ADD CONSTRAINT "campaign_session_scene_town_shop_source_fk" FOREIGN KEY ("shop_id","campaign_id") REFERENCES "public"."shop"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_event" ADD CONSTRAINT "campaign_character_firearm_event_state_fk" FOREIGN KEY ("item_instance_id","campaign_id","character_id") REFERENCES "public"."campaign_character_firearm_state"("item_instance_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_event" ADD CONSTRAINT "campaign_character_firearm_event_preparation_fk" FOREIGN KEY ("preparation_id","item_instance_id","campaign_id","character_id") REFERENCES "public"."campaign_character_firearm_preparation"("id","item_instance_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_event" ADD CONSTRAINT "campaign_character_firearm_event_actor_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_preparation" ADD CONSTRAINT "campaign_character_firearm_preparation_state_fk" FOREIGN KEY ("item_instance_id","campaign_id","character_id","item_id","weapon_profile_id") REFERENCES "public"."campaign_character_firearm_state"("item_instance_id","campaign_id","character_id","item_id","weapon_profile_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_preparation" ADD CONSTRAINT "campaign_character_firearm_preparation_encounter_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter"("id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_preparation" ADD CONSTRAINT "campaign_character_firearm_preparation_declaration_fk" FOREIGN KEY ("action_declaration_id","pending_action_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_action_declaration"("id","pending_action_id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_preparation" ADD CONSTRAINT "campaign_character_firearm_preparation_target_mode_fk" FOREIGN KEY ("target_firing_mode_id","weapon_profile_id") REFERENCES "public"."weapon_firing_modes"("id","weapon_profile_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_preparation" ADD CONSTRAINT "campaign_character_firearm_preparation_ammunition_profile_fk" FOREIGN KEY ("ammunition_profile_id","ammunition_item_id") REFERENCES "public"."weapon_profiles"("id","item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_preparation" ADD CONSTRAINT "campaign_character_firearm_preparation_created_by_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_preparation" ADD CONSTRAINT "campaign_character_firearm_preparation_resolved_by_fk" FOREIGN KEY ("resolved_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_state" ADD CONSTRAINT "campaign_character_firearm_state_character_campaign_fk" FOREIGN KEY ("character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_state" ADD CONSTRAINT "campaign_character_firearm_state_owned_instance_fk" FOREIGN KEY ("item_instance_id","character_id","item_id") REFERENCES "public"."campaign_character_item_instance"("id","character_id","item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_state" ADD CONSTRAINT "campaign_character_firearm_state_profile_item_fk" FOREIGN KEY ("weapon_profile_id","item_id") REFERENCES "public"."weapon_profiles"("id","item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_state" ADD CONSTRAINT "campaign_character_firearm_state_mode_profile_fk" FOREIGN KEY ("selected_firing_mode_id","weapon_profile_id") REFERENCES "public"."weapon_firing_modes"("id","weapon_profile_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_state" ADD CONSTRAINT "campaign_character_firearm_state_ammunition_profile_fk" FOREIGN KEY ("loaded_ammunition_profile_id","loaded_ammunition_item_id") REFERENCES "public"."weapon_profiles"("id","item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_state" ADD CONSTRAINT "campaign_character_firearm_state_ammunition_item_fk" FOREIGN KEY ("loaded_ammunition_item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_state" ADD CONSTRAINT "campaign_character_firearm_state_initialized_by_fk" FOREIGN KEY ("initialized_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_character_firearm_state" ADD CONSTRAINT "campaign_character_firearm_state_updated_by_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session" ADD CONSTRAINT "campaign_session_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_called_check_batch" ADD CONSTRAINT "campaign_session_called_check_batch_endpoint_skill_id_skill_id_fk" FOREIGN KEY ("endpoint_skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_called_check_batch" ADD CONSTRAINT "campaign_session_called_check_batch_session_fk" FOREIGN KEY ("session_id","campaign_id") REFERENCES "public"."campaign_session"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_called_check_batch" ADD CONSTRAINT "campaign_session_called_check_batch_scene_fk" FOREIGN KEY ("scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_scene"("id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_called_check_batch" ADD CONSTRAINT "campaign_session_called_check_batch_encounter_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter"("id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_called_check_batch" ADD CONSTRAINT "campaign_session_called_check_batch_issuer_fk" FOREIGN KEY ("issued_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_called_check_event" ADD CONSTRAINT "campaign_session_called_check_event_request_fk" FOREIGN KEY ("request_id","campaign_id","session_id") REFERENCES "public"."campaign_session_called_check_request"("id","campaign_id","session_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_called_check_event" ADD CONSTRAINT "campaign_session_called_check_event_actor_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_called_check_request" ADD CONSTRAINT "campaign_session_called_check_request_batch_fk" FOREIGN KEY ("batch_id","campaign_id","session_id") REFERENCES "public"."campaign_session_called_check_batch"("id","campaign_id","session_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_called_check_request" ADD CONSTRAINT "campaign_session_called_check_request_scene_fk" FOREIGN KEY ("scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_scene"("id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_called_check_request" ADD CONSTRAINT "campaign_session_called_check_request_encounter_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter"("id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_called_check_request" ADD CONSTRAINT "campaign_session_called_check_request_roster_fk" FOREIGN KEY ("session_id","recipient_character_id") REFERENCES "public"."campaign_session_roster"("session_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_called_check_request" ADD CONSTRAINT "campaign_session_called_check_request_roll_fk" FOREIGN KEY ("roll_id","campaign_id","session_id") REFERENCES "public"."campaign_session_roll"("id","campaign_id","session_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_called_check_request" ADD CONSTRAINT "campaign_session_called_check_request_parent_fk" FOREIGN KEY ("parent_request_id","campaign_id","session_id") REFERENCES "public"."campaign_session_called_check_request"("id","campaign_id","session_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_called_check_request" ADD CONSTRAINT "campaign_session_called_check_request_revealer_fk" FOREIGN KEY ("revealed_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_effect_duration_binding" ADD CONSTRAINT "campaign_session_effect_duration_binding_scene_fk" FOREIGN KEY ("scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_scene"("id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_effect_duration_binding" ADD CONSTRAINT "campaign_session_effect_duration_binding_encounter_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter"("id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_effect_duration_binding" ADD CONSTRAINT "campaign_session_effect_duration_binding_character_fk" FOREIGN KEY ("character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_effect_duration_binding" ADD CONSTRAINT "campaign_session_effect_duration_binding_condition_fk" FOREIGN KEY ("condition_id","character_id") REFERENCES "public"."campaign_character_active_condition"("id","character_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_effect_duration_binding" ADD CONSTRAINT "campaign_session_effect_duration_binding_modifier_fk" FOREIGN KEY ("modifier_id","character_id") REFERENCES "public"."campaign_character_active_modifier"("id","character_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter" ADD CONSTRAINT "campaign_session_encounter_scene_fk" FOREIGN KEY ("scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_scene"("id","session_id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_action_declaration" ADD CONSTRAINT "encounter_declaration_checkpoint_fk" FOREIGN KEY ("checkpoint_id","encounter_id") REFERENCES "public"."campaign_session_encounter_declaration_checkpoint"("id","encounter_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_action_declaration" ADD CONSTRAINT "campaign_session_encounter_action_declaration_actor_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","actor_character_id") REFERENCES "public"."campaign_session_encounter_initiative_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_action_declaration" ADD CONSTRAINT "campaign_session_encounter_action_declaration_pending_action_fk" FOREIGN KEY ("pending_action_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_pending_action"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_action_declaration" ADD CONSTRAINT "campaign_session_encounter_action_declaration_revision_fk" FOREIGN KEY ("supersedes_declaration_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_action_declaration"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_action_declaration" ADD CONSTRAINT "campaign_session_encounter_action_declaration_created_by_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_action_declaration" ADD CONSTRAINT "campaign_session_encounter_action_declaration_locked_by_fk" FOREIGN KEY ("locked_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_action_declaration" ADD CONSTRAINT "campaign_session_encounter_action_declaration_committed_by_fk" FOREIGN KEY ("committed_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_action_declaration" ADD CONSTRAINT "campaign_session_encounter_action_declaration_ended_by_fk" FOREIGN KEY ("ended_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_action_declaration" ADD CONSTRAINT "campaign_session_encounter_action_declaration_defense_resolved_by_fk" FOREIGN KEY ("defense_resolved_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_action_declaration_event" ADD CONSTRAINT "campaign_session_encounter_action_declaration_event_declaration_fk" FOREIGN KEY ("declaration_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_action_declaration"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_action_declaration_event" ADD CONSTRAINT "campaign_session_encounter_action_declaration_event_actor_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_declaration_checkpoint" ADD CONSTRAINT "campaign_session_encounter_declaration_checkpoint_encounter_id_campaign_session_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "public"."campaign_session_encounter"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_effect" ADD CONSTRAINT "campaign_session_encounter_effect_plan_fk" FOREIGN KEY ("plan_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_effect_plan"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_effect" ADD CONSTRAINT "campaign_session_encounter_effect_target_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","target_participant_id") REFERENCES "public"."campaign_session_encounter_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_effect" ADD CONSTRAINT "campaign_session_encounter_effect_amended_by_fk" FOREIGN KEY ("amended_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_effect_plan" ADD CONSTRAINT "campaign_session_encounter_effect_plan_declaration_fk" FOREIGN KEY ("declaration_id","pending_action_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_action_declaration"("id","pending_action_id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_effect_plan" ADD CONSTRAINT "campaign_session_encounter_effect_plan_actor_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","actor_participant_id") REFERENCES "public"."campaign_session_encounter_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_effect_plan" ADD CONSTRAINT "campaign_session_encounter_effect_plan_created_by_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_effect_plan" ADD CONSTRAINT "campaign_session_encounter_effect_plan_reviewed_by_fk" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_effect_plan" ADD CONSTRAINT "campaign_session_encounter_effect_plan_applied_by_fk" FOREIGN KEY ("applied_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_effect_plan_event" ADD CONSTRAINT "campaign_session_encounter_effect_plan_event_plan_fk" FOREIGN KEY ("plan_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_effect_plan"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_effect_plan_event" ADD CONSTRAINT "campaign_session_encounter_effect_plan_event_actor_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_attack" ADD CONSTRAINT "campaign_session_encounter_firearm_attack_encounter_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter"("id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_attack" ADD CONSTRAINT "campaign_session_encounter_firearm_attack_actor_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","actor_participant_id") REFERENCES "public"."campaign_session_encounter_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_attack" ADD CONSTRAINT "campaign_session_encounter_firearm_attack_target_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","target_participant_id") REFERENCES "public"."campaign_session_encounter_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_attack" ADD CONSTRAINT "campaign_session_encounter_firearm_attack_state_fk" FOREIGN KEY ("item_instance_id","campaign_id","actor_participant_id","item_id","weapon_profile_id") REFERENCES "public"."campaign_character_firearm_state"("item_instance_id","campaign_id","character_id","item_id","weapon_profile_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_attack" ADD CONSTRAINT "campaign_session_encounter_firearm_attack_mode_fk" FOREIGN KEY ("firing_mode_id","weapon_profile_id") REFERENCES "public"."weapon_firing_modes"("id","weapon_profile_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_attack" ADD CONSTRAINT "campaign_session_encounter_firearm_attack_ammunition_fk" FOREIGN KEY ("ammunition_profile_id","ammunition_item_id") REFERENCES "public"."weapon_profiles"("id","item_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_attack" ADD CONSTRAINT "campaign_session_encounter_firearm_attack_aim_declaration_fk" FOREIGN KEY ("aim_declaration_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_action_declaration"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_attack" ADD CONSTRAINT "campaign_session_encounter_firearm_attack_aim_pending_fk" FOREIGN KEY ("aim_pending_action_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_pending_action"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_attack" ADD CONSTRAINT "campaign_session_encounter_firearm_attack_trigger_declaration_fk" FOREIGN KEY ("trigger_declaration_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_action_declaration"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_attack" ADD CONSTRAINT "campaign_session_encounter_firearm_attack_trigger_pending_fk" FOREIGN KEY ("trigger_pending_action_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_pending_action"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_attack" ADD CONSTRAINT "campaign_session_encounter_firearm_attack_roll_fk" FOREIGN KEY ("attack_roll_id") REFERENCES "public"."campaign_session_roll"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_attack" ADD CONSTRAINT "campaign_session_encounter_firearm_attack_effect_plan_fk" FOREIGN KEY ("effect_plan_id") REFERENCES "public"."campaign_session_encounter_effect_plan"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_attack" ADD CONSTRAINT "campaign_session_encounter_firearm_attack_created_by_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_attack" ADD CONSTRAINT "campaign_session_encounter_firearm_attack_fired_by_fk" FOREIGN KEY ("fired_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_attack" ADD CONSTRAINT "campaign_session_encounter_firearm_attack_cancelled_by_fk" FOREIGN KEY ("cancelled_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_attack_event" ADD CONSTRAINT "campaign_session_encounter_firearm_attack_event_attack_fk" FOREIGN KEY ("attack_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_firearm_attack"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_attack_event" ADD CONSTRAINT "campaign_session_encounter_firearm_attack_event_actor_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_bullet" ADD CONSTRAINT "campaign_session_encounter_firearm_bullet_attack_fk" FOREIGN KEY ("attack_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_firearm_attack"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_firearm_bullet" ADD CONSTRAINT "campaign_session_encounter_firearm_bullet_reaction_fk" FOREIGN KEY ("cancelled_by_reaction_id") REFERENCES "public"."campaign_session_encounter_reaction"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_initiative" ADD CONSTRAINT "campaign_session_encounter_initiative_encounter_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter"("id","scene_id","session_id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_initiative_participant" ADD CONSTRAINT "campaign_session_encounter_initiative_participant_runtime_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_initiative"("encounter_id","scene_id","session_id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_initiative_participant" ADD CONSTRAINT "campaign_session_encounter_initiative_participant_encounter_participant_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","character_id") REFERENCES "public"."campaign_session_encounter_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_participant" ADD CONSTRAINT "campaign_session_encounter_participant_creature_id_creatures_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_participant" ADD CONSTRAINT "campaign_session_encounter_participant_encounter_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter"("id","scene_id","session_id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_pending_action" ADD CONSTRAINT "campaign_session_encounter_pending_action_actor_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","actor_character_id") REFERENCES "public"."campaign_session_encounter_initiative_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_pending_action_source" ADD CONSTRAINT "campaign_session_encounter_pending_action_source_action_fk" FOREIGN KEY ("pending_action_id","encounter_id","scene_id","session_id","campaign_id","source_character_id") REFERENCES "public"."campaign_session_encounter_pending_action"("id","encounter_id","scene_id","session_id","campaign_id","actor_character_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_pending_action_source" ADD CONSTRAINT "campaign_session_encounter_pending_action_source_participant_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","source_character_id") REFERENCES "public"."campaign_session_encounter_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reaction" ADD CONSTRAINT "campaign_session_encounter_reaction_opposes_reaction_id_campaign_session_encounter_reaction_id_fk" FOREIGN KEY ("opposes_reaction_id") REFERENCES "public"."campaign_session_encounter_reaction"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reaction" ADD CONSTRAINT "campaign_session_encounter_reaction_action_fk" FOREIGN KEY ("pending_action_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_pending_action"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reaction" ADD CONSTRAINT "encounter_reaction_checkpoint_fk" FOREIGN KEY ("checkpoint_id","encounter_id") REFERENCES "public"."campaign_session_encounter_declaration_checkpoint"("id","encounter_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reaction" ADD CONSTRAINT "campaign_session_encounter_reaction_protected_target_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","protected_target_character_id") REFERENCES "public"."campaign_session_encounter_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reaction" ADD CONSTRAINT "campaign_session_encounter_reaction_target_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","target_character_id") REFERENCES "public"."campaign_session_encounter_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reaction" ADD CONSTRAINT "campaign_session_encounter_reaction_declared_by_fk" FOREIGN KEY ("declared_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reaction" ADD CONSTRAINT "campaign_session_encounter_reaction_god_approved_by_fk" FOREIGN KEY ("god_approved_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reaction" ADD CONSTRAINT "campaign_session_encounter_reaction_ruled_by_fk" FOREIGN KEY ("ruled_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reaction" ADD CONSTRAINT "campaign_session_encounter_reaction_reactor_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","reactor_character_id") REFERENCES "public"."campaign_session_encounter_initiative_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reaction_event" ADD CONSTRAINT "campaign_session_encounter_reaction_event_reaction_fk" FOREIGN KEY ("reaction_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_reaction"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reaction_event" ADD CONSTRAINT "campaign_session_encounter_reaction_event_actor_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_responder_opportunity" ADD CONSTRAINT "campaign_session_encounter_responder_opportunity_declaration_fk" FOREIGN KEY ("declaration_id","pending_action_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_action_declaration"("id","pending_action_id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_responder_opportunity" ADD CONSTRAINT "campaign_session_encounter_responder_opportunity_responder_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","responder_character_id") REFERENCES "public"."campaign_session_encounter_initiative_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_responder_opportunity" ADD CONSTRAINT "campaign_session_encounter_responder_opportunity_reaction_fk" FOREIGN KEY ("reaction_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_reaction"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_responder_opportunity" ADD CONSTRAINT "campaign_session_encounter_responder_opportunity_created_by_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_responder_opportunity" ADD CONSTRAINT "campaign_session_encounter_responder_opportunity_reconciled_by_fk" FOREIGN KEY ("reconciled_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reward" ADD CONSTRAINT "campaign_session_encounter_reward_encounter_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter"("id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reward" ADD CONSTRAINT "campaign_session_encounter_reward_participant_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","character_id") REFERENCES "public"."campaign_session_encounter_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reward" ADD CONSTRAINT "campaign_session_encounter_reward_profile_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character_profile"("character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reward" ADD CONSTRAINT "combat_reward_decision_receipt_fk" FOREIGN KEY ("decision_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_reward_decision"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reward_decision" ADD CONSTRAINT "combat_reward_decision_encounter_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter"("id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reward_decision" ADD CONSTRAINT "combat_reward_decision_defeated_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","defeated_participant_id") REFERENCES "public"."campaign_session_encounter_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_encounter_reward_decision" ADD CONSTRAINT "combat_reward_decision_awarded_by_fk" FOREIGN KEY ("awarded_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_high_low_event" ADD CONSTRAINT "campaign_session_high_low_event_request_fk" FOREIGN KEY ("request_id","campaign_id","session_id") REFERENCES "public"."campaign_session_high_low_request"("id","campaign_id","session_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_high_low_event" ADD CONSTRAINT "campaign_session_high_low_event_actor_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_high_low_request" ADD CONSTRAINT "campaign_session_high_low_request_session_fk" FOREIGN KEY ("session_id","campaign_id") REFERENCES "public"."campaign_session"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_high_low_request" ADD CONSTRAINT "campaign_session_high_low_request_scene_fk" FOREIGN KEY ("scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_scene"("id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_high_low_request" ADD CONSTRAINT "campaign_session_high_low_request_encounter_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter"("id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_high_low_request" ADD CONSTRAINT "campaign_session_high_low_request_roster_fk" FOREIGN KEY ("session_id","participant_character_id") REFERENCES "public"."campaign_session_roster"("session_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_high_low_request" ADD CONSTRAINT "campaign_session_high_low_request_roll_fk" FOREIGN KEY ("roll_id","campaign_id","session_id") REFERENCES "public"."campaign_session_roll"("id","campaign_id","session_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_high_low_request" ADD CONSTRAINT "campaign_session_high_low_request_parent_fk" FOREIGN KEY ("parent_request_id","campaign_id","session_id") REFERENCES "public"."campaign_session_high_low_request"("id","campaign_id","session_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_high_low_request" ADD CONSTRAINT "campaign_session_high_low_request_caller_fk" FOREIGN KEY ("caller_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_high_low_request" ADD CONSTRAINT "campaign_session_high_low_request_creator_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_periodic_health_effect" ADD CONSTRAINT "periodic_health_effect_participant_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","character_id") REFERENCES "public"."campaign_session_encounter_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_player_ruling_request" ADD CONSTRAINT "campaign_session_player_ruling_request_encounter_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter"("id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_player_ruling_request" ADD CONSTRAINT "campaign_session_player_ruling_request_character_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","character_id") REFERENCES "public"."campaign_session_encounter_initiative_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_player_ruling_request" ADD CONSTRAINT "campaign_session_player_ruling_request_target_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","target_participant_id") REFERENCES "public"."campaign_session_encounter_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_player_ruling_request" ADD CONSTRAINT "campaign_session_player_ruling_request_declaration_fk" FOREIGN KEY ("linked_declaration_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_action_declaration"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_player_ruling_request" ADD CONSTRAINT "campaign_session_player_ruling_request_reaction_fk" FOREIGN KEY ("linked_reaction_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_reaction"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_player_ruling_request" ADD CONSTRAINT "campaign_session_player_ruling_request_firearm_attack_fk" FOREIGN KEY ("linked_firearm_attack_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_firearm_attack"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_player_ruling_request" ADD CONSTRAINT "campaign_session_player_ruling_request_requested_by_fk" FOREIGN KEY ("requested_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_player_ruling_request" ADD CONSTRAINT "campaign_session_player_ruling_request_resolved_by_fk" FOREIGN KEY ("resolved_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_player_ruling_request_event" ADD CONSTRAINT "campaign_session_player_ruling_request_event_request_fk" FOREIGN KEY ("request_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_player_ruling_request"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_player_ruling_request_event" ADD CONSTRAINT "campaign_session_player_ruling_request_event_actor_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_roll" ADD CONSTRAINT "campaign_session_roll_session_fk" FOREIGN KEY ("session_id","campaign_id") REFERENCES "public"."campaign_session"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_roll" ADD CONSTRAINT "campaign_session_roll_scene_fk" FOREIGN KEY ("scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_scene"("id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_roll" ADD CONSTRAINT "campaign_session_roll_encounter_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter"("id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_roll" ADD CONSTRAINT "campaign_session_roll_roller_encounter_participant_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","roller_character_id") REFERENCES "public"."campaign_session_encounter_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_roll" ADD CONSTRAINT "campaign_session_roll_target_encounter_participant_fk" FOREIGN KEY ("encounter_id","scene_id","session_id","campaign_id","target_character_id") REFERENCES "public"."campaign_session_encounter_participant"("encounter_id","scene_id","session_id","campaign_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_roll" ADD CONSTRAINT "campaign_session_roll_pending_action_fk" FOREIGN KEY ("pending_action_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_pending_action"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_roll" ADD CONSTRAINT "campaign_session_roll_reaction_fk" FOREIGN KEY ("reaction_id","encounter_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_encounter_reaction"("id","encounter_id","scene_id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_roll" ADD CONSTRAINT "campaign_session_roll_recorded_by_fk" FOREIGN KEY ("recorded_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_roll" ADD CONSTRAINT "campaign_session_roll_voided_by_fk" FOREIGN KEY ("voided_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_roll_amendment" ADD CONSTRAINT "campaign_session_roll_amendment_roll_fk" FOREIGN KEY ("roll_id","campaign_id","session_id") REFERENCES "public"."campaign_session_roll"("id","campaign_id","session_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_roll_amendment" ADD CONSTRAINT "campaign_session_roll_amendment_previous_fk" FOREIGN KEY ("previous_amendment_id","roll_id","campaign_id","session_id") REFERENCES "public"."campaign_session_roll_amendment"("id","roll_id","campaign_id","session_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_roll_amendment" ADD CONSTRAINT "campaign_session_roll_amendment_created_by_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_roster" ADD CONSTRAINT "campaign_session_roster_session_campaign_fk" FOREIGN KEY ("session_id","campaign_id") REFERENCES "public"."campaign_session"("id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_roster" ADD CONSTRAINT "campaign_session_roster_character_campaign_fk" FOREIGN KEY ("character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene" ADD CONSTRAINT "campaign_session_scene_session_campaign_fk" FOREIGN KEY ("session_id","campaign_id") REFERENCES "public"."campaign_session"("id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_member" ADD CONSTRAINT "campaign_session_scene_member_scene_fk" FOREIGN KEY ("scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_scene"("id","session_id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_member" ADD CONSTRAINT "campaign_session_scene_member_roster_fk" FOREIGN KEY ("session_id","character_id") REFERENCES "public"."campaign_session_roster"("session_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "defense_skill_path_mapping" ADD CONSTRAINT "defense_skill_path_mapping_endpoint_skill_id_skill_id_fk" FOREIGN KEY ("endpoint_skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "defense_skill_path_mapping" ADD CONSTRAINT "defense_skill_path_mapping_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_invitation" ADD CONSTRAINT "campaign_invitation_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_invitation" ADD CONSTRAINT "campaign_invitation_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_invitation" ADD CONSTRAINT "campaign_invitation_recipient_user_id_fk" FOREIGN KEY ("recipient") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "session_chat_message" ADD CONSTRAINT "session_chat_message_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "session_chat_message" ADD CONSTRAINT "session_chat_message_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "session_chat_message" ADD CONSTRAINT "session_chat_message_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "session_chat_message" ADD CONSTRAINT "session_chat_parent_fk" FOREIGN KEY ("scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_scene"("id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_award_supplement" ADD CONSTRAINT "tabletop_award_supplement_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_award_supplement" ADD CONSTRAINT "tabletop_award_supplement_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_award_supplement" ADD CONSTRAINT "tabletop_award_supplement_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_award_supplement" ADD CONSTRAINT "supplement_session_fk" FOREIGN KEY ("session_id","campaign_id") REFERENCES "public"."campaign_session"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_live_decision" ADD CONSTRAINT "tabletop_live_decision_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_live_decision" ADD CONSTRAINT "tabletop_live_decision_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_live_decision" ADD CONSTRAINT "live_decision_session_fk" FOREIGN KEY ("session_id","campaign_id") REFERENCES "public"."campaign_session"("id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_map_state" ADD CONSTRAINT "tabletop_map_state_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_map_state" ADD CONSTRAINT "tabletop_map_state_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_map_state" ADD CONSTRAINT "map_state_session_fk" FOREIGN KEY ("session_id","campaign_id") REFERENCES "public"."campaign_session"("id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_moment" ADD CONSTRAINT "tabletop_moment_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_moment" ADD CONSTRAINT "tabletop_moment_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_moment" ADD CONSTRAINT "moment_session_fk" FOREIGN KEY ("session_id","campaign_id") REFERENCES "public"."campaign_session"("id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_preparation" ADD CONSTRAINT "tabletop_preparation_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_preparation" ADD CONSTRAINT "tabletop_preparation_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_preparation" ADD CONSTRAINT "prep_session_fk" FOREIGN KEY ("session_id","campaign_id") REFERENCES "public"."campaign_session"("id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_preparation" ADD CONSTRAINT "prep_scene_fk" FOREIGN KEY ("scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_scene"("id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_receipt" ADD CONSTRAINT "tabletop_receipt_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_receipt" ADD CONSTRAINT "tabletop_receipt_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_shop_visit" ADD CONSTRAINT "campaign_session_scene_shop_visit_scene_fk" FOREIGN KEY ("scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_scene"("id","session_id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_shop_visit" ADD CONSTRAINT "campaign_session_scene_shop_visit_shop_fk" FOREIGN KEY ("shop_id","campaign_id") REFERENCES "public"."shop"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_shop_visit" ADD CONSTRAINT "campaign_session_scene_shop_visit_town_fk" FOREIGN KEY ("town_id","campaign_id") REFERENCES "public"."town"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_shop_visit" ADD CONSTRAINT "campaign_session_scene_shop_visit_started_by_fk" FOREIGN KEY ("started_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_shop_visit" ADD CONSTRAINT "campaign_session_scene_shop_visit_ended_by_fk" FOREIGN KEY ("ended_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_shop_visit_member" ADD CONSTRAINT "campaign_session_scene_shop_visit_member_visit_fk" FOREIGN KEY ("visit_id","scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_scene_shop_visit"("id","scene_id","session_id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_shop_visit_member" ADD CONSTRAINT "campaign_session_scene_shop_visit_member_character_fk" FOREIGN KEY ("character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_shop_visit_member" ADD CONSTRAINT "campaign_session_scene_shop_visit_member_entered_by_fk" FOREIGN KEY ("entered_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_session_scene_shop_visit_member" ADD CONSTRAINT "campaign_session_scene_shop_visit_member_exited_by_fk" FOREIGN KEY ("exited_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_commerce_operation" ADD CONSTRAINT "shop_commerce_operation_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_commerce_operation" ADD CONSTRAINT "shop_commerce_operation_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_money_event" ADD CONSTRAINT "shop_money_event_operation_id_shop_commerce_operation_id_fk" FOREIGN KEY ("operation_id") REFERENCES "public"."shop_commerce_operation"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_money_event" ADD CONSTRAINT "shop_money_event_transaction_id_shop_transaction_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."shop_transaction"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_money_event" ADD CONSTRAINT "shop_money_event_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_money_event" ADD CONSTRAINT "shop_money_event_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_money_event" ADD CONSTRAINT "shop_money_event_shop_id_shop_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shop"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_money_event" ADD CONSTRAINT "shop_money_event_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_resale_creature" ADD CONSTRAINT "shop_resale_creature_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_resale_creature" ADD CONSTRAINT "shop_resale_creature_acquired_transaction_id_shop_transaction_id_fk" FOREIGN KEY ("acquired_transaction_id") REFERENCES "public"."shop_transaction"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_resale_creature" ADD CONSTRAINT "shop_resale_creature_sold_transaction_id_shop_transaction_id_fk" FOREIGN KEY ("sold_transaction_id") REFERENCES "public"."shop_transaction"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_resale_creature" ADD CONSTRAINT "shop_resale_creature_shop_campaign_fk" FOREIGN KEY ("shop_id","campaign_id") REFERENCES "public"."shop"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_resale_creature" ADD CONSTRAINT "shop_resale_creature_individual_campaign_fk" FOREIGN KEY ("creature_character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_resale_creature" ADD CONSTRAINT "shop_resale_creature_seller_campaign_fk" FOREIGN KEY ("source_character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_resale_item_instance" ADD CONSTRAINT "shop_resale_item_instance_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_resale_item_instance" ADD CONSTRAINT "shop_resale_item_instance_source_item_instance_id_campaign_character_item_instance_id_fk" FOREIGN KEY ("source_item_instance_id") REFERENCES "public"."campaign_character_item_instance"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_resale_item_instance" ADD CONSTRAINT "shop_resale_item_instance_acquired_transaction_id_shop_transaction_id_fk" FOREIGN KEY ("acquired_transaction_id") REFERENCES "public"."shop_transaction"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_resale_item_instance" ADD CONSTRAINT "shop_resale_item_instance_sold_transaction_id_shop_transaction_id_fk" FOREIGN KEY ("sold_transaction_id") REFERENCES "public"."shop_transaction"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_resale_item_instance" ADD CONSTRAINT "shop_resale_item_instance_shop_campaign_fk" FOREIGN KEY ("shop_id","campaign_id") REFERENCES "public"."shop"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_resale_item_instance" ADD CONSTRAINT "shop_resale_item_instance_character_campaign_fk" FOREIGN KEY ("source_character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction" ADD CONSTRAINT "shop_transaction_request_id_shop_transaction_request_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."shop_transaction_request"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction" ADD CONSTRAINT "shop_transaction_execution_operation_id_shop_commerce_operation_id_fk" FOREIGN KEY ("execution_operation_id") REFERENCES "public"."shop_commerce_operation"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction" ADD CONSTRAINT "shop_transaction_completed_by_user_id_user_id_fk" FOREIGN KEY ("completed_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction" ADD CONSTRAINT "shop_transaction_request_scope_fk" FOREIGN KEY ("request_id","campaign_id","shop_id","character_id") REFERENCES "public"."shop_transaction_request"("id","campaign_id","shop_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_creature" ADD CONSTRAINT "shop_transaction_creature_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_creature" ADD CONSTRAINT "shop_transaction_creature_transaction_line_id_shop_transaction_line_id_fk" FOREIGN KEY ("transaction_line_id") REFERENCES "public"."shop_transaction_line"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_creature" ADD CONSTRAINT "shop_transaction_creature_creature_id_creatures_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_creature" ADD CONSTRAINT "shop_transaction_creature_campaign_fk" FOREIGN KEY ("creature_character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_line" ADD CONSTRAINT "shop_transaction_line_transaction_id_shop_transaction_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."shop_transaction"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_line" ADD CONSTRAINT "shop_transaction_line_request_line_id_shop_transaction_request_line_id_fk" FOREIGN KEY ("request_line_id") REFERENCES "public"."shop_transaction_request_line"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_line" ADD CONSTRAINT "shop_transaction_line_offering_id_shop_offering_id_fk" FOREIGN KEY ("offering_id") REFERENCES "public"."shop_offering"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_line" ADD CONSTRAINT "shop_transaction_line_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_line" ADD CONSTRAINT "shop_transaction_line_source_item_instance_id_campaign_character_item_instance_id_fk" FOREIGN KEY ("source_item_instance_id") REFERENCES "public"."campaign_character_item_instance"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_line" ADD CONSTRAINT "shop_transaction_line_acquired_item_instance_id_campaign_character_item_instance_id_fk" FOREIGN KEY ("acquired_item_instance_id") REFERENCES "public"."campaign_character_item_instance"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_request" ADD CONSTRAINT "shop_transaction_request_visit_id_campaign_session_scene_shop_visit_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."campaign_session_scene_shop_visit"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_request" ADD CONSTRAINT "shop_transaction_request_visit_member_id_campaign_session_scene_shop_visit_member_id_fk" FOREIGN KEY ("visit_member_id") REFERENCES "public"."campaign_session_scene_shop_visit_member"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_request" ADD CONSTRAINT "shop_transaction_request_origin_operation_id_shop_commerce_operation_id_fk" FOREIGN KEY ("origin_operation_id") REFERENCES "public"."shop_commerce_operation"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_request" ADD CONSTRAINT "shop_transaction_request_requested_by_user_id_user_id_fk" FOREIGN KEY ("requested_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_request" ADD CONSTRAINT "shop_transaction_request_resolved_by_user_id_user_id_fk" FOREIGN KEY ("resolved_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_request" ADD CONSTRAINT "shop_transaction_request_shop_campaign_fk" FOREIGN KEY ("shop_id","campaign_id") REFERENCES "public"."shop"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_request" ADD CONSTRAINT "shop_transaction_request_character_campaign_fk" FOREIGN KEY ("character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_request_line" ADD CONSTRAINT "shop_transaction_request_line_request_id_shop_transaction_request_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."shop_transaction_request"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_request_line" ADD CONSTRAINT "shop_transaction_request_line_offering_id_shop_offering_id_fk" FOREIGN KEY ("offering_id") REFERENCES "public"."shop_offering"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_request_line" ADD CONSTRAINT "shop_transaction_request_line_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_request_line" ADD CONSTRAINT "shop_transaction_request_line_item_instance_id_campaign_character_item_instance_id_fk" FOREIGN KEY ("item_instance_id") REFERENCES "public"."campaign_character_item_instance"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_request_line" ADD CONSTRAINT "shop_transaction_request_line_granted_creature_id_creatures_id_fk" FOREIGN KEY ("granted_creature_id") REFERENCES "public"."creatures"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_request_line" ADD CONSTRAINT "shop_transaction_request_line_creature_character_id_campaign_character_id_fk" FOREIGN KEY ("creature_character_id") REFERENCES "public"."campaign_character"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "shop_transaction_request_line" ADD CONSTRAINT "shop_transaction_request_line_resale_creature_id_shop_resale_creature_id_fk" FOREIGN KEY ("resale_creature_id") REFERENCES "public"."shop_resale_creature"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_source_use_event" ADD CONSTRAINT "tabletop_source_use_event_request_id_tabletop_source_use_request_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."tabletop_source_use_request"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_source_use_event" ADD CONSTRAINT "tabletop_source_use_event_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_source_use_request" ADD CONSTRAINT "tabletop_source_use_request_requested_by_user_id_user_id_fk" FOREIGN KEY ("requested_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_source_use_request" ADD CONSTRAINT "tabletop_source_use_request_ruled_by_user_id_user_id_fk" FOREIGN KEY ("ruled_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_source_use_request" ADD CONSTRAINT "tabletop_source_use_session_fk" FOREIGN KEY ("session_id","campaign_id") REFERENCES "public"."campaign_session"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_source_use_request" ADD CONSTRAINT "tabletop_source_use_scene_fk" FOREIGN KEY ("scene_id","session_id","campaign_id") REFERENCES "public"."campaign_session_scene"("id","session_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_source_use_request" ADD CONSTRAINT "tabletop_source_use_character_fk" FOREIGN KEY ("character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "tabletop_source_use_request" ADD CONSTRAINT "tabletop_source_use_roster_fk" FOREIGN KEY ("session_id","character_id") REFERENCES "public"."campaign_session_roster"("session_id","character_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "town" ADD CONSTRAINT "town_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "town" ADD CONSTRAINT "town_archived_by_user_id_user_id_fk" FOREIGN KEY ("archived_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "town_npc_association" ADD CONSTRAINT "town_npc_association_town_campaign_fk" FOREIGN KEY ("town_id","campaign_id") REFERENCES "public"."town"("id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "town_npc_association" ADD CONSTRAINT "town_npc_association_npc_campaign_fk" FOREIGN KEY ("npc_character_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "town_place" ADD CONSTRAINT "town_place_archived_by_user_id_user_id_fk" FOREIGN KEY ("archived_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "town_place" ADD CONSTRAINT "town_place_town_campaign_fk" FOREIGN KEY ("town_id","campaign_id") REFERENCES "public"."town"("id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "town_shop_membership" ADD CONSTRAINT "town_shop_membership_town_campaign_fk" FOREIGN KEY ("town_id","campaign_id") REFERENCES "public"."town"("id","campaign_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "town_shop_membership" ADD CONSTRAINT "town_shop_membership_shop_campaign_fk" FOREIGN KEY ("shop_id","campaign_id") REFERENCES "public"."shop"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "town_shop_membership" ADD CONSTRAINT "town_shop_membership_place_campaign_fk" FOREIGN KEY ("place_id","town_id","campaign_id") REFERENCES "public"."town_place"("id","town_id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "transfer_conflict" ADD CONSTRAINT "transfer_conflict_run_id_transfer_run_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."transfer_run"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "atlas_asset" ADD CONSTRAINT "atlas_asset_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "atlas_asset_version" ADD CONSTRAINT "atlas_asset_version_asset_id_atlas_asset_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."atlas_asset"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_calendar_adoption" ADD CONSTRAINT "calendar_adoption_version_world_fk" FOREIGN KEY ("version_id","world_id") REFERENCES "public"."world_calendar_version"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_calendar_anchor" ADD CONSTRAINT "world_calendar_anchor_world_id_world_day_reference_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world_day_reference"("world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_calendar_anchor" ADD CONSTRAINT "calendar_anchor_version_world_fk" FOREIGN KEY ("version_id","world_id") REFERENCES "public"."world_calendar_version"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_calendar_entry_date" ADD CONSTRAINT "calendar_entry_date_entry_world_fk" FOREIGN KEY ("entry_id","world_id") REFERENCES "public"."world_historical_entry"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_calendar_entry_date" ADD CONSTRAINT "calendar_entry_date_start_anchor_world_fk" FOREIGN KEY ("start_version_id","world_id") REFERENCES "public"."world_calendar_anchor"("version_id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_calendar_entry_date" ADD CONSTRAINT "calendar_entry_date_end_anchor_world_fk" FOREIGN KEY ("end_version_id","world_id") REFERENCES "public"."world_calendar_anchor"("version_id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_calendar_history" ADD CONSTRAINT "calendar_history_version_world_fk" FOREIGN KEY ("version_id","world_id") REFERENCES "public"."world_calendar_version"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_calendar_reform" ADD CONSTRAINT "calendar_reform_predecessor_world_fk" FOREIGN KEY ("predecessor_id","world_id") REFERENCES "public"."world_calendar_version"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_calendar_reform" ADD CONSTRAINT "calendar_reform_successor_world_fk" FOREIGN KEY ("successor_id","world_id") REFERENCES "public"."world_calendar_version"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_calendar_reform" ADD CONSTRAINT "calendar_reform_entry_world_fk" FOREIGN KEY ("entry_id","world_id") REFERENCES "public"."world_historical_entry"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_day_reference" ADD CONSTRAINT "world_day_reference_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_calendar" ADD CONSTRAINT "world_calendar_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_calendar_preference" ADD CONSTRAINT "world_calendar_preference_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_calendar_preference" ADD CONSTRAINT "world_calendar_default_world_fk" FOREIGN KEY ("default_version_id","world_id") REFERENCES "public"."world_calendar_version"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_calendar_version" ADD CONSTRAINT "world_calendar_version_calendar_world_fk" FOREIGN KEY ("calendar_id","world_id") REFERENCES "public"."world_calendar"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_authoring_selection" ADD CONSTRAINT "world_authoring_selection_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_authoring_selection" ADD CONSTRAINT "world_authoring_selection_context_id_world_campaign_context_id_fk" FOREIGN KEY ("context_id") REFERENCES "public"."world_campaign_context"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_campaign_context" ADD CONSTRAINT "world_campaign_context_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_campaign_context" ADD CONSTRAINT "world_campaign_context_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_campaign_context" ADD CONSTRAINT "world_campaign_context_creator_id_user_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_campaign_context" ADD CONSTRAINT "world_campaign_context_timeline_fk" FOREIGN KEY ("timeline_id","world_id") REFERENCES "public"."world_timeline"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_campaign_context_change" ADD CONSTRAINT "world_campaign_context_change_context_id_world_campaign_context_id_fk" FOREIGN KEY ("context_id") REFERENCES "public"."world_campaign_context"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_campaign_context_change" ADD CONSTRAINT "world_campaign_context_change_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_campaign_home" ADD CONSTRAINT "world_campaign_home_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_campaign_home" ADD CONSTRAINT "world_campaign_home_context_fk" FOREIGN KEY ("context_id","campaign_id") REFERENCES "public"."world_campaign_context"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_access_audit" ADD CONSTRAINT "world_access_audit_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_access_audit" ADD CONSTRAINT "world_access_audit_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_access_audit" ADD CONSTRAINT "world_access_audit_target_id_user_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_editor_lease" ADD CONSTRAINT "world_editor_lease_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_editor_lease" ADD CONSTRAINT "world_editor_lease_holder_id_user_id_fk" FOREIGN KEY ("holder_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_access_invitation" ADD CONSTRAINT "world_access_invitation_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_access_invitation" ADD CONSTRAINT "world_access_invitation_inviter_id_user_id_fk" FOREIGN KEY ("inviter_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_access_invitation" ADD CONSTRAINT "world_access_invitation_invitee_id_user_id_fk" FOREIGN KEY ("invitee_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_access_invitation" ADD CONSTRAINT "world_access_invitation_owner_fk" FOREIGN KEY ("world_id","inviter_id") REFERENCES "public"."world"("id","owner_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_access_participant" ADD CONSTRAINT "world_access_participant_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_access_participant" ADD CONSTRAINT "world_access_participant_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_access_participant" ADD CONSTRAINT "world_access_participant_granted_by_user_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_access_participant" ADD CONSTRAINT "world_access_participant_invitation_fk" FOREIGN KEY ("world_id","invitation_id","user_id") REFERENCES "public"."world_access_invitation"("world_id","id","invitee_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_access_participant" ADD CONSTRAINT "world_access_participant_owner_fk" FOREIGN KEY ("world_id","granted_by") REFERENCES "public"."world"("id","owner_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_campaign_continuity" ADD CONSTRAINT "world_campaign_continuity_context_id_world_campaign_context_id_fk" FOREIGN KEY ("context_id") REFERENCES "public"."world_campaign_context"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_campaign_continuity" ADD CONSTRAINT "world_campaign_continuity_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_campaign_continuity" ADD CONSTRAINT "world_campaign_continuity_release_id_world_source_release_id_fk" FOREIGN KEY ("release_id") REFERENCES "public"."world_source_release"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_continuity_operation" ADD CONSTRAINT "world_continuity_operation_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_continuity_operation" ADD CONSTRAINT "world_continuity_operation_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_continuity_operation" ADD CONSTRAINT "world_continuity_operation_context_id_world_campaign_context_id_fk" FOREIGN KEY ("context_id") REFERENCES "public"."world_campaign_context"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_continuity_preview" ADD CONSTRAINT "world_continuity_preview_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_continuity_preview" ADD CONSTRAINT "world_continuity_preview_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_continuity_preview" ADD CONSTRAINT "world_continuity_preview_release_id_world_source_release_id_fk" FOREIGN KEY ("release_id") REFERENCES "public"."world_source_release"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_continuity_record" ADD CONSTRAINT "world_continuity_record_context_id_world_campaign_continuity_context_id_fk" FOREIGN KEY ("context_id") REFERENCES "public"."world_campaign_continuity"("context_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_continuity_record" ADD CONSTRAINT "world_continuity_record_release_id_world_source_release_id_fk" FOREIGN KEY ("release_id") REFERENCES "public"."world_source_release"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_continuity_record" ADD CONSTRAINT "world_continuity_record_source_hash_world_source_blob_hash_fk" FOREIGN KEY ("source_hash") REFERENCES "public"."world_source_blob"("hash") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_continuity_record" ADD CONSTRAINT "world_continuity_record_local_hash_world_source_blob_hash_fk" FOREIGN KEY ("local_hash") REFERENCES "public"."world_source_blob"("hash") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_source_record" ADD CONSTRAINT "world_source_record_release_id_world_source_release_id_fk" FOREIGN KEY ("release_id") REFERENCES "public"."world_source_release"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_source_record" ADD CONSTRAINT "world_source_record_hash_world_source_blob_hash_fk" FOREIGN KEY ("hash") REFERENCES "public"."world_source_blob"("hash") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_source_release" ADD CONSTRAINT "world_source_release_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_source_release" ADD CONSTRAINT "world_source_release_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_source_release" ADD CONSTRAINT "world_source_release_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_source_release" ADD CONSTRAINT "world_source_timeline_fk" FOREIGN KEY ("timeline_id","world_id") REFERENCES "public"."world_timeline"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_continuity_unit" ADD CONSTRAINT "world_continuity_unit_context_id_world_campaign_continuity_context_id_fk" FOREIGN KEY ("context_id") REFERENCES "public"."world_campaign_continuity"("context_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_continuity_unit" ADD CONSTRAINT "world_continuity_unit_release_id_world_source_release_id_fk" FOREIGN KEY ("release_id") REFERENCES "public"."world_source_release"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_continuity_unit" ADD CONSTRAINT "world_continuity_unit_local_hash_world_source_blob_hash_fk" FOREIGN KEY ("local_hash") REFERENCES "public"."world_source_blob"("hash") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_gameplay_mapping" ADD CONSTRAINT "world_gameplay_mapping_context_id_world_campaign_continuity_context_id_fk" FOREIGN KEY ("context_id") REFERENCES "public"."world_campaign_continuity"("context_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_gameplay_mapping" ADD CONSTRAINT "world_gameplay_mapping_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_gameplay_mapping" ADD CONSTRAINT "world_gameplay_mapping_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_gameplay_mapping" ADD CONSTRAINT "world_gameplay_mapping_place_id_town_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."town_place"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_gameplay_mapping" ADD CONSTRAINT "world_gameplay_mapping_offering_id_shop_offering_id_fk" FOREIGN KEY ("offering_id") REFERENCES "public"."shop_offering"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_gameplay_mapping" ADD CONSTRAINT "world_gameplay_mapping_context_id_campaign_id_world_campaign_context_id_campaign_id_fk" FOREIGN KEY ("context_id","campaign_id") REFERENCES "public"."world_campaign_context"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_gameplay_mapping" ADD CONSTRAINT "world_gameplay_mapping_town_id_campaign_id_town_id_campaign_id_fk" FOREIGN KEY ("town_id","campaign_id") REFERENCES "public"."town"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_gameplay_mapping" ADD CONSTRAINT "world_gameplay_mapping_shop_id_campaign_id_shop_id_campaign_id_fk" FOREIGN KEY ("shop_id","campaign_id") REFERENCES "public"."shop"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_gameplay_mapping" ADD CONSTRAINT "world_gameplay_mapping_npc_id_campaign_id_campaign_character_id_campaign_id_fk" FOREIGN KEY ("npc_id","campaign_id") REFERENCES "public"."campaign_character"("id","campaign_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_geography" ADD CONSTRAINT "world_geography_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_geography" ADD CONSTRAINT "world_geography_parent_world_fk" FOREIGN KEY ("parent_id","world_id") REFERENCES "public"."world_geography"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_content" ADD CONSTRAINT "world_content_world_id_world_library_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world_library"("world_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_content_moment" ADD CONSTRAINT "world_content_moment_record" FOREIGN KEY ("world_id","kind","record_id") REFERENCES "public"."world_content"("world_id","kind","record_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_library" ADD CONSTRAINT "world_library_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_link_head" ADD CONSTRAINT "world_link_head_timeline_fk" FOREIGN KEY ("timeline_id","world_id") REFERENCES "public"."world_timeline"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_link_head" ADD CONSTRAINT "world_link_head_version_fk" FOREIGN KEY ("version_id","world_id","link_id") REFERENCES "public"."world_link_version"("id","world_id","link_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_link_identity" ADD CONSTRAINT "world_link_identity_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_link_identity" ADD CONSTRAINT "world_link_identity_creator_id_user_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_link_identity" ADD CONSTRAINT "world_link_origin_fk" FOREIGN KEY ("origin_timeline_id","world_id") REFERENCES "public"."world_timeline"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_link_version" ADD CONSTRAINT "world_link_version_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_link_version" ADD CONSTRAINT "world_link_version_identity_fk" FOREIGN KEY ("link_id","world_id") REFERENCES "public"."world_link_identity"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_link_version" ADD CONSTRAINT "world_link_version_timeline_fk" FOREIGN KEY ("timeline_id","world_id") REFERENCES "public"."world_timeline"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_link_version" ADD CONSTRAINT "world_link_lore_identity_fk" FOREIGN KEY ("lore_id","world_id") REFERENCES "public"."world_lore_identity"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_link_version" ADD CONSTRAINT "world_link_lore_source_fk" FOREIGN KEY ("lore_version_id","world_id","lore_id") REFERENCES "public"."world_lore_version"("id","world_id","entity_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_link_version" ADD CONSTRAINT "world_link_calendar_fk" FOREIGN KEY ("calendar_id","world_id") REFERENCES "public"."world_calendar"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_link_version" ADD CONSTRAINT "world_link_calendar_version_fk" FOREIGN KEY ("calendar_version_id","world_id") REFERENCES "public"."world_calendar_version"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_link_version" ADD CONSTRAINT "world_link_dating_fk" FOREIGN KEY ("dating_system_id","world_id") REFERENCES "public"."world_dating_system"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_link_version" ADD CONSTRAINT "world_link_adoption_fk" FOREIGN KEY ("adoption_id","world_id") REFERENCES "public"."world_calendar_adoption"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_agreement_version" ADD CONSTRAINT "lore_agreement_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_appointment_version" ADD CONSTRAINT "lore_appointment_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_assignment_version" ADD CONSTRAINT "lore_assignment_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_belief_version" ADD CONSTRAINT "lore_belief_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_celestial_version" ADD CONSTRAINT "lore_celestial_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_civilization_version" ADD CONSTRAINT "lore_civilization_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_claim_version" ADD CONSTRAINT "lore_claim_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_conflict_version" ADD CONSTRAINT "lore_conflict_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_cosmic_connection_version" ADD CONSTRAINT "lore_cosmicConnection_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_cosmic_framework_version" ADD CONSTRAINT "lore_cosmicFramework_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_cosmic_principle_version" ADD CONSTRAINT "lore_cosmicPrinciple_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_culture_version" ADD CONSTRAINT "lore_culture_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_government_version" ADD CONSTRAINT "lore_government_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_history_version_entity" ADD CONSTRAINT "history_entity_version_fk" FOREIGN KEY ("version_id","world_id","entry_id") REFERENCES "public"."world_history_version"("id","world_id","entity_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_history_version_entity" ADD CONSTRAINT "history_entity_lore_fk" FOREIGN KEY ("lore_id","world_id") REFERENCES "public"."world_lore_identity"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_history_version_entity" ADD CONSTRAINT "history_entity_geography_fk" FOREIGN KEY ("geography_id","world_id") REFERENCES "public"."world_geography"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_individual_name" ADD CONSTRAINT "individual_name_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_individual_version" ADD CONSTRAINT "lore_individual_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_institution_version" ADD CONSTRAINT "lore_institution_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_language_version" ADD CONSTRAINT "lore_language_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_change" ADD CONSTRAINT "world_lore_change_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_change" ADD CONSTRAINT "lore_change_head_fk" FOREIGN KEY ("timeline_id","entity_id") REFERENCES "public"."world_lore_head"("timeline_id","entity_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_change" ADD CONSTRAINT "lore_change_version_fk" FOREIGN KEY ("version_id","world_id","entity_id") REFERENCES "public"."world_lore_version"("id","world_id","entity_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_geography" ADD CONSTRAINT "lore_geography_version_fk" FOREIGN KEY ("version_id","world_id") REFERENCES "public"."world_lore_version"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_geography" ADD CONSTRAINT "lore_geography_place_fk" FOREIGN KEY ("geography_id","world_id") REFERENCES "public"."world_geography"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_geography" ADD CONSTRAINT "lore_geography_destination_fk" FOREIGN KEY ("destination_id","world_id") REFERENCES "public"."world_geography"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_head" ADD CONSTRAINT "lore_head_timeline_fk" FOREIGN KEY ("timeline_id","world_id") REFERENCES "public"."world_timeline"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_head" ADD CONSTRAINT "lore_head_version_fk" FOREIGN KEY ("version_id","world_id","entity_id") REFERENCES "public"."world_lore_version"("id","world_id","entity_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_head" ADD CONSTRAINT "lore_head_source_version_fk" FOREIGN KEY ("source_version_id","world_id","entity_id") REFERENCES "public"."world_lore_version"("id","world_id","entity_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_head" ADD CONSTRAINT "lore_head_source_timeline_fk" FOREIGN KEY ("source_timeline_id","world_id") REFERENCES "public"."world_timeline"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_history" ADD CONSTRAINT "lore_history_version_fk" FOREIGN KEY ("version_id","world_id") REFERENCES "public"."world_lore_version"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_history" ADD CONSTRAINT "lore_history_source_fk" FOREIGN KEY ("history_version_id","world_id","entity_id") REFERENCES "public"."world_history_version"("id","world_id","entity_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_identity" ADD CONSTRAINT "world_lore_identity_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_identity" ADD CONSTRAINT "world_lore_identity_creator_id_user_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_identity" ADD CONSTRAINT "lore_identity_timeline_fk" FOREIGN KEY ("origin_timeline_id","world_id") REFERENCES "public"."world_timeline"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_participant" ADD CONSTRAINT "lore_participant_version_fk" FOREIGN KEY ("version_id","world_id") REFERENCES "public"."world_lore_version"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_participant" ADD CONSTRAINT "lore_participant_target_fk" FOREIGN KEY ("target_id","world_id") REFERENCES "public"."world_lore_identity"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_period" ADD CONSTRAINT "lore_period_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_section" ADD CONSTRAINT "lore_section_version_fk" FOREIGN KEY ("version_id","world_id") REFERENCES "public"."world_lore_version"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_version" ADD CONSTRAINT "world_lore_version_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_version" ADD CONSTRAINT "lore_version_identity_fk" FOREIGN KEY ("entity_id","world_id","family") REFERENCES "public"."world_lore_identity"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_version" ADD CONSTRAINT "lore_version_timeline_fk" FOREIGN KEY ("timeline_id","world_id") REFERENCES "public"."world_timeline"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_version" ADD CONSTRAINT "lore_version_dating_fk" FOREIGN KEY ("dating_system_id","world_id") REFERENCES "public"."world_dating_system"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_version" ADD CONSTRAINT "lore_version_calendar_start_fk" FOREIGN KEY ("start_version_id","world_id") REFERENCES "public"."world_calendar_anchor"("version_id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_lore_version" ADD CONSTRAINT "lore_version_calendar_end_fk" FOREIGN KEY ("end_version_id","world_id") REFERENCES "public"."world_calendar_anchor"("version_id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_membership_version" ADD CONSTRAINT "lore_membership_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_network_version" ADD CONSTRAINT "lore_network_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_office_version" ADD CONSTRAINT "lore_office_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_organization_role_version" ADD CONSTRAINT "lore_organizationRole_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_organization_version" ADD CONSTRAINT "lore_organization_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_origin_version" ADD CONSTRAINT "lore_origin_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_people_version" ADD CONSTRAINT "lore_people_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_polity_version" ADD CONSTRAINT "lore_polity_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_population_version" ADD CONSTRAINT "lore_population_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_realm_version" ADD CONSTRAINT "lore_realm_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_relationship_period" ADD CONSTRAINT "relationship_period_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_relationship_version" ADD CONSTRAINT "lore_relationship_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_sky_calendar_binding" ADD CONSTRAINT "sky_binding_source_fk" FOREIGN KEY ("version_id","world_id") REFERENCES "public"."world_lore_version"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_sky_calendar_binding" ADD CONSTRAINT "sky_binding_calendar_fk" FOREIGN KEY ("calendar_version_id","world_id") REFERENCES "public"."world_calendar_version"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_sky_calendar_link_version" ADD CONSTRAINT "lore_skyCalendarLink_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_sky_cycle_version" ADD CONSTRAINT "lore_skyCycle_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_sky_observation_version" ADD CONSTRAINT "lore_skyObservation_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_sky_phase" ADD CONSTRAINT "sky_phase_rule_fk" FOREIGN KEY ("version_id") REFERENCES "public"."world_sky_rule"("version_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_sky_phase" ADD CONSTRAINT "sky_phase_source_fk" FOREIGN KEY ("version_id","world_id") REFERENCES "public"."world_lore_version"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_sky_rule" ADD CONSTRAINT "sky_rule_source_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_sky_rule" ADD CONSTRAINT "sky_rule_anchor_fk" FOREIGN KEY ("anchor_version_id","world_id") REFERENCES "public"."world_calendar_anchor"("version_id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_sky_rule" ADD CONSTRAINT "sky_rule_day_reference_fk" FOREIGN KEY ("day_reference_world_id") REFERENCES "public"."world_day_reference"("world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_species_version" ADD CONSTRAINT "lore_species_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_story_version" ADD CONSTRAINT "lore_story_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_tradition_version" ADD CONSTRAINT "lore_tradition_version_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "atlas_pixel_artwork" ADD CONSTRAINT "atlas_pixel_artwork_asset_id_version_fkey" FOREIGN KEY ("asset_id","version") REFERENCES "public"."atlas_asset_version"("asset_id","version") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_appearance" ADD CONSTRAINT "pixel_appearance_map_fk" FOREIGN KEY ("map_id","world_id") REFERENCES "public"."world_pixel_map"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_appearance" ADD CONSTRAINT "pixel_appearance_location_fk" FOREIGN KEY ("location_id","world_id") REFERENCES "public"."world_pixel_map"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_appearance" ADD CONSTRAINT "pixel_appearance_timeline_fk" FOREIGN KEY ("timeline_id","world_id") REFERENCES "public"."world_timeline"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_appearance" ADD CONSTRAINT "pixel_appearance_era_fk" FOREIGN KEY ("era_id","world_id") REFERENCES "public"."world_historical_era"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_appearance" ADD CONSTRAINT "pixel_appearance_entry_fk" FOREIGN KEY ("entry_id","world_id") REFERENCES "public"."world_historical_entry"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_appearance_choice" ADD CONSTRAINT "pixel_appearance_choice_fk" FOREIGN KEY ("map_id","location_id","world_id","timeline_id") REFERENCES "public"."world_pixel_appearance"("map_id","location_id","world_id","timeline_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_asset_use" ADD CONSTRAINT "world_pixel_asset_use_map_id_revision_fkey" FOREIGN KEY ("map_id","revision") REFERENCES "public"."world_pixel_map_version"("map_id","revision") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_asset_use" ADD CONSTRAINT "world_pixel_asset_use_asset_id_asset_version_fkey" FOREIGN KEY ("asset_id","asset_version") REFERENCES "public"."atlas_asset_version"("asset_id","version") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_chunk_overview" ADD CONSTRAINT "world_pixel_chunk_overview_hash_fkey" FOREIGN KEY ("hash") REFERENCES "public"."world_pixel_chunk"("hash") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_construction_use" ADD CONSTRAINT "world_pixel_construction_use_map_id_revision_fkey" FOREIGN KEY ("map_id","revision") REFERENCES "public"."world_pixel_map_version"("map_id","revision") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_construction_use" ADD CONSTRAINT "world_pixel_construction_use_collection_fkey" FOREIGN KEY ("collection_id","collection_version") REFERENCES "public"."artwork_collection_version"("collection_id","version") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_map" ADD CONSTRAINT "world_pixel_map_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_map" ADD CONSTRAINT "world_pixel_map_creator_id_user_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_map" ADD CONSTRAINT "world_pixel_map_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_map" ADD CONSTRAINT "world_pixel_map_location_fk" FOREIGN KEY ("geography_id","world_id") REFERENCES "public"."world_geography"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_map_checkpoint" ADD CONSTRAINT "world_pixel_map_checkpoint_creator_id_user_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_map_checkpoint" ADD CONSTRAINT "world_pixel_map_checkpoint_map_id_revision_fkey" FOREIGN KEY ("map_id","revision") REFERENCES "public"."world_pixel_map_version"("map_id","revision") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_map_version" ADD CONSTRAINT "world_pixel_map_version_map_id_world_pixel_map_id_fk" FOREIGN KEY ("map_id") REFERENCES "public"."world_pixel_map"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_map_version" ADD CONSTRAINT "world_pixel_map_version_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_parent_use" ADD CONSTRAINT "world_pixel_parent_use_map_id_revision_fkey" FOREIGN KEY ("map_id","revision") REFERENCES "public"."world_pixel_map_version"("map_id","revision") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_parent_use" ADD CONSTRAINT "world_pixel_parent_use_map_id_world_id_fkey" FOREIGN KEY ("map_id","world_id") REFERENCES "public"."world_pixel_map"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_parent_use" ADD CONSTRAINT "world_pixel_parent_use_parent_id_world_id_fkey" FOREIGN KEY ("parent_id","world_id") REFERENCES "public"."world_pixel_map"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_structure_use" ADD CONSTRAINT "world_pixel_structure_use_map_id_revision_fkey" FOREIGN KEY ("map_id","revision") REFERENCES "public"."world_pixel_map_version"("map_id","revision") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_structure_use" ADD CONSTRAINT "world_pixel_structure_use_map_id_world_id_fkey" FOREIGN KEY ("map_id","world_id") REFERENCES "public"."world_pixel_map"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_structure_use" ADD CONSTRAINT "world_pixel_structure_use_town_id_world_id_fkey" FOREIGN KEY ("town_id","world_id") REFERENCES "public"."world_settlement_profile"("geography_id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_structure_use" ADD CONSTRAINT "world_pixel_structure_use_place_id_world_id_fkey" FOREIGN KEY ("place_id","world_id") REFERENCES "public"."world_town_place"("geography_id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_structure_use" ADD CONSTRAINT "world_pixel_structure_use_shop_id_world_id_fkey" FOREIGN KEY ("shop_id","world_id") REFERENCES "public"."world_shop"("geography_id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_structure_use" ADD CONSTRAINT "world_pixel_structure_use_shop_id_town_id_fkey" FOREIGN KEY ("shop_id","town_id") REFERENCES "public"."world_shop_location"("shop_id","town_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_structure_use" ADD CONSTRAINT "world_pixel_structure_use_geography_id_world_id_fkey" FOREIGN KEY ("geography_id","world_id") REFERENCES "public"."world_geography"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_transition" ADD CONSTRAINT "world_pixel_transition_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_transition" ADD CONSTRAINT "world_pixel_transition_creator_id_user_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_transition" ADD CONSTRAINT "world_pixel_transition_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_transition" ADD CONSTRAINT "world_pixel_transition_source_fk" FOREIGN KEY ("source_map_id","world_id") REFERENCES "public"."world_pixel_map"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_transition" ADD CONSTRAINT "world_pixel_transition_target_fk" FOREIGN KEY ("target_map_id","world_id") REFERENCES "public"."world_pixel_map"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_pixel_transition_version" ADD CONSTRAINT "world_pixel_transition_version_parent_fk" FOREIGN KEY ("transition_id") REFERENCES "public"."world_pixel_transition"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world" ADD CONSTRAINT "world_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_chronology_preference" ADD CONSTRAINT "world_chronology_preference_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_chronology_preference" ADD CONSTRAINT "world_default_dating_world_fk" FOREIGN KEY ("default_dating_system_id","world_id") REFERENCES "public"."world_dating_system"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_dating_system" ADD CONSTRAINT "world_dating_system_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_historical_entry" ADD CONSTRAINT "world_historical_entry_timeline_id_world_timeline_id_fk" FOREIGN KEY ("timeline_id") REFERENCES "public"."world_timeline"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_historical_entry" ADD CONSTRAINT "world_historical_entry_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_historical_entry" ADD CONSTRAINT "world_entry_timeline_world_fk" FOREIGN KEY ("timeline_id","world_id") REFERENCES "public"."world_timeline"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_historical_entry" ADD CONSTRAINT "world_entry_dating_world_fk" FOREIGN KEY ("dating_system_id","world_id") REFERENCES "public"."world_dating_system"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_entry_era" ADD CONSTRAINT "world_entry_era_entry_world_fk" FOREIGN KEY ("entry_id","world_id") REFERENCES "public"."world_historical_entry"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_entry_era" ADD CONSTRAINT "world_entry_era_era_world_fk" FOREIGN KEY ("era_id","world_id") REFERENCES "public"."world_historical_era"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_historical_era" ADD CONSTRAINT "world_historical_era_timeline_id_world_timeline_id_fk" FOREIGN KEY ("timeline_id") REFERENCES "public"."world_timeline"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_historical_era" ADD CONSTRAINT "world_historical_era_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_historical_era" ADD CONSTRAINT "world_era_timeline_world_fk" FOREIGN KEY ("timeline_id","world_id") REFERENCES "public"."world_timeline"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_historical_era" ADD CONSTRAINT "world_era_dating_world_fk" FOREIGN KEY ("dating_system_id","world_id") REFERENCES "public"."world_dating_system"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_classification_tag" ADD CONSTRAINT "world_classification_tag_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_classification_tag" ADD CONSTRAINT "world_classification_tag_tag_id_item_tags_catalog_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."item_tags_catalog"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_timeline" ADD CONSTRAINT "world_timeline_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_timeline" ADD CONSTRAINT "world_timeline_parent_id_world_timeline_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."world_timeline"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_timeline" ADD CONSTRAINT "world_timeline_parent_world_fk" FOREIGN KEY ("parent_id","world_id") REFERENCES "public"."world_timeline"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "atlas_source_rights" ADD CONSTRAINT "atlas_source_rights_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "atlas_source_parent" ADD CONSTRAINT "atlas_source_parent_source_id_atlas_source_rights_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."atlas_source_rights"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "atlas_source_parent" ADD CONSTRAINT "atlas_source_parent_parent_id_atlas_source_rights_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."atlas_source_rights"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "atlas_source_review" ADD CONSTRAINT "atlas_source_review_source_id_atlas_source_rights_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."atlas_source_rights"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "atlas_source_review" ADD CONSTRAINT "atlas_source_review_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "atlas_source_use" ADD CONSTRAINT "atlas_source_use_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "atlas_source_use" ADD CONSTRAINT "atlas_source_use_source_id_atlas_source_rights_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."atlas_source_rights"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_story_context" ADD CONSTRAINT "story_context_source_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_story_context" ADD CONSTRAINT "story_context_dating_fk" FOREIGN KEY ("dating_system_id","world_id") REFERENCES "public"."world_dating_system"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_story_context" ADD CONSTRAINT "story_context_start_fk" FOREIGN KEY ("start_version_id","world_id") REFERENCES "public"."world_calendar_version"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_story_context" ADD CONSTRAINT "story_context_end_fk" FOREIGN KEY ("end_version_id","world_id") REFERENCES "public"."world_calendar_version"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_story_source" ADD CONSTRAINT "story_source_owner_fk" FOREIGN KEY ("version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_story_source" ADD CONSTRAINT "story_source_original_fk" FOREIGN KEY ("source_version_id","world_id","entity_id") REFERENCES "public"."world_lore_version"("id","world_id","entity_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_story_source" ADD CONSTRAINT "story_source_family_fk" FOREIGN KEY ("source_version_id","world_id","family") REFERENCES "public"."world_lore_version"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_history_head" ADD CONSTRAINT "history_head_timeline_fk" FOREIGN KEY ("timeline_id","world_id") REFERENCES "public"."world_timeline"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_history_head" ADD CONSTRAINT "history_head_version_fk" FOREIGN KEY ("version_id","world_id","entity_id") REFERENCES "public"."world_history_version"("id","world_id","entity_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_history_head" ADD CONSTRAINT "history_head_source_timeline_fk" FOREIGN KEY ("source_timeline_id","world_id") REFERENCES "public"."world_timeline"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_history_head" ADD CONSTRAINT "history_head_source_version_fk" FOREIGN KEY ("source_version_id","world_id","entity_id") REFERENCES "public"."world_history_version"("id","world_id","entity_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_history_version" ADD CONSTRAINT "history_version_timeline_fk" FOREIGN KEY ("timeline_id","world_id") REFERENCES "public"."world_timeline"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_history_version" ADD CONSTRAINT "history_version_entry_fk" FOREIGN KEY ("entry_id","world_id") REFERENCES "public"."world_historical_entry"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_history_version" ADD CONSTRAINT "history_version_era_fk" FOREIGN KEY ("era_id","world_id") REFERENCES "public"."world_historical_era"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_history_version" ADD CONSTRAINT "history_version_dating_fk" FOREIGN KEY ("dating_system_id","world_id") REFERENCES "public"."world_dating_system"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_history_version" ADD CONSTRAINT "history_version_start_fk" FOREIGN KEY ("start_version_id","world_id") REFERENCES "public"."world_calendar_anchor"("version_id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_history_version" ADD CONSTRAINT "history_version_end_fk" FOREIGN KEY ("end_version_id","world_id") REFERENCES "public"."world_calendar_anchor"("version_id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_history_version_era" ADD CONSTRAINT "history_version_link_fk" FOREIGN KEY ("version_id","world_id","entry_id") REFERENCES "public"."world_history_version"("id","world_id","entity_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_history_version_era" ADD CONSTRAINT "history_version_link_era_fk" FOREIGN KEY ("era_id","world_id") REFERENCES "public"."world_historical_era"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_creation_operation" ADD CONSTRAINT "world_creation_operation_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_creation_operation" ADD CONSTRAINT "world_creation_operation_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_place_person" ADD CONSTRAINT "world_place_person_individual_fk" FOREIGN KEY ("individual_id","world_id","individual_family") REFERENCES "public"."world_lore_identity"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_place_person" ADD CONSTRAINT "world_place_person_geography_id_world_id_world_geography_id_world_id_fk" FOREIGN KEY ("geography_id","world_id") REFERENCES "public"."world_geography"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_place_person" ADD CONSTRAINT "world_place_person_resident_id_world_id_world_town_resident_id_world_id_fk" FOREIGN KEY ("resident_id","world_id") REFERENCES "public"."world_town_resident"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_shop" ADD CONSTRAINT "world_shop_geography_id_world_id_world_geography_id_world_id_fk" FOREIGN KEY ("geography_id","world_id") REFERENCES "public"."world_geography"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_shop_location" ADD CONSTRAINT "world_shop_location_shop_fk" FOREIGN KEY ("shop_id","world_id") REFERENCES "public"."world_shop"("geography_id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_shop_location" ADD CONSTRAINT "world_shop_location_town_fk" FOREIGN KEY ("town_id","world_id") REFERENCES "public"."world_settlement_profile"("geography_id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_shop_location" ADD CONSTRAINT "world_shop_location_place_fk" FOREIGN KEY ("place_id","world_id","town_id") REFERENCES "public"."world_town_place"("geography_id","world_id","town_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_shop_offering" ADD CONSTRAINT "world_shop_offering_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_shop_offering" ADD CONSTRAINT "world_shop_offering_shop_id_world_id_world_shop_geography_id_world_id_fk" FOREIGN KEY ("shop_id","world_id") REFERENCES "public"."world_shop"("geography_id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_town_place" ADD CONSTRAINT "world_town_place_geography_id_world_id_world_geography_id_world_id_fk" FOREIGN KEY ("geography_id","world_id") REFERENCES "public"."world_geography"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_town_place" ADD CONSTRAINT "world_town_place_town_id_world_id_world_settlement_profile_geography_id_world_id_fk" FOREIGN KEY ("town_id","world_id") REFERENCES "public"."world_settlement_profile"("geography_id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_town_resident" ADD CONSTRAINT "world_town_resident_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_town_resident" ADD CONSTRAINT "world_town_resident_lore_id_world_id_lore_family_world_lore_identity_id_world_id_family_fk" FOREIGN KEY ("lore_id","world_id","lore_family") REFERENCES "public"."world_lore_identity"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_place_operation" ADD CONSTRAINT "world_place_operation_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_place_operation" ADD CONSTRAINT "world_place_operation_town_fk" FOREIGN KEY ("geography_id","world_id") REFERENCES "public"."world_settlement_profile"("geography_id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_settlement_history" ADD CONSTRAINT "world_settlement_history_town_fk" FOREIGN KEY ("geography_id","world_id") REFERENCES "public"."world_settlement_profile"("geography_id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_settlement_history" ADD CONSTRAINT "world_settlement_history_entry_fk" FOREIGN KEY ("entry_id","world_id") REFERENCES "public"."world_historical_entry"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_settlement_profile" ADD CONSTRAINT "world_settlement_profile_place_fk" FOREIGN KEY ("geography_id","world_id") REFERENCES "public"."world_geography"("id","world_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_settlement_profile" ADD CONSTRAINT "world_settlement_profile_culture_fk" FOREIGN KEY ("culture_id","world_id","culture_family") REFERENCES "public"."world_lore_identity"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_settlement_profile" ADD CONSTRAINT "world_settlement_profile_government_fk" FOREIGN KEY ("government_id","world_id","government_family") REFERENCES "public"."world_lore_identity"("id","world_id","family") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_usage_change" ADD CONSTRAINT "world_usage_change_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_usage_change" ADD CONSTRAINT "world_usage_change_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_usage_change" ADD CONSTRAINT "world_usage_change_grant_fk" FOREIGN KEY ("world_id","grant_id") REFERENCES "public"."world_usage_grant"("world_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_usage_grant" ADD CONSTRAINT "world_usage_grant_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_usage_grant" ADD CONSTRAINT "world_usage_grant_recipient_id_user_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_usage_grant" ADD CONSTRAINT "world_usage_grant_issuer_id_user_id_fk" FOREIGN KEY ("issuer_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "world_usage_grant" ADD CONSTRAINT "world_usage_owner_fk" FOREIGN KEY ("world_id","issuer_id") REFERENCES "public"."world"("id","owner_id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
-- Triggers
CREATE CONSTRAINT TRIGGER artwork_collection_complete AFTER INSERT OR UPDATE ON public.artwork_collection DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_artwork_collection_heads();
--> statement-breakpoint
CREATE TRIGGER artwork_collection_head_guard BEFORE DELETE OR UPDATE ON public.artwork_collection FOR EACH ROW EXECUTE FUNCTION guard_artwork_collection_head();
--> statement-breakpoint
CREATE TRIGGER artwork_collection_asset_immutable BEFORE DELETE OR UPDATE ON public.artwork_collection_asset FOR EACH ROW EXECUTE FUNCTION guard_artwork_library_immutable();
--> statement-breakpoint
CREATE TRIGGER artwork_collection_version_immutable BEFORE DELETE OR UPDATE ON public.artwork_collection_version FOR EACH ROW EXECUTE FUNCTION guard_artwork_library_immutable();
--> statement-breakpoint
CREATE TRIGGER artwork_construction_version_guard BEFORE INSERT ON public.artwork_collection_version FOR EACH ROW EXECUTE FUNCTION artwork_construction_version_guard();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER artwork_version_complete AFTER INSERT ON public.artwork_collection_version DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_artwork_collection_version();
--> statement-breakpoint
CREATE TRIGGER artwork_license_review_immutable BEFORE DELETE OR UPDATE ON public.artwork_license_review FOR EACH ROW EXECUTE FUNCTION guard_artwork_library_immutable();
--> statement-breakpoint
CREATE TRIGGER artwork_operation_guard BEFORE DELETE OR UPDATE ON public.artwork_operation FOR EACH ROW EXECUTE FUNCTION guard_artwork_operation();
--> statement-breakpoint
CREATE TRIGGER artwork_publication_immutable BEFORE DELETE OR UPDATE ON public.artwork_publication FOR EACH ROW EXECUTE FUNCTION guard_artwork_library_immutable();
--> statement-breakpoint
CREATE TRIGGER atlas_pixel_artwork_immutable BEFORE DELETE OR UPDATE ON public.atlas_pixel_artwork FOR EACH ROW EXECUTE FUNCTION world_pixel_immutable();
--> statement-breakpoint
CREATE TRIGGER atlas_pixel_bundled_artwork_immutable BEFORE DELETE OR UPDATE ON public.atlas_pixel_bundled_artwork FOR EACH ROW EXECUTE FUNCTION world_pixel_immutable();
--> statement-breakpoint
CREATE TRIGGER atlas_source_parent_immutable BEFORE DELETE OR UPDATE ON public.atlas_source_parent FOR EACH ROW EXECUTE FUNCTION atlas_source_immutable();
--> statement-breakpoint
CREATE TRIGGER atlas_source_review_immutable BEFORE DELETE OR UPDATE ON public.atlas_source_review FOR EACH ROW EXECUTE FUNCTION atlas_source_immutable();
--> statement-breakpoint
CREATE TRIGGER atlas_source_immutable BEFORE DELETE OR UPDATE ON public.atlas_source_rights FOR EACH ROW EXECUTE FUNCTION atlas_source_immutable();
--> statement-breakpoint
CREATE TRIGGER atlas_source_use_immutable BEFORE DELETE OR UPDATE ON public.atlas_source_use FOR EACH ROW EXECUTE FUNCTION atlas_source_immutable();
--> statement-breakpoint
CREATE TRIGGER bound_creature_identity_guard BEFORE UPDATE ON public.campaign_character FOR EACH ROW EXECUTE FUNCTION guard_bound_creature_identity();
--> statement-breakpoint
CREATE TRIGGER companion_character_identity_guard BEFORE UPDATE ON public.campaign_character FOR EACH ROW EXECUTE FUNCTION guard_companion_character_identity();
--> statement-breakpoint
CREATE TRIGGER companion_profile_owner_review AFTER UPDATE OF owner_character_id ON public.campaign_character FOR EACH ROW EXECUTE FUNCTION mark_companion_profile_owner_review();
--> statement-breakpoint
CREATE TRIGGER active_form_entry BEFORE INSERT OR UPDATE ON public.campaign_character_active_form FOR EACH ROW EXECUTE FUNCTION verify_active_form_entry();
--> statement-breakpoint
CREATE TRIGGER guard_firearm_internal_rounds_update BEFORE UPDATE OF loaded_rounds ON public.campaign_character_firearm_state FOR EACH ROW EXECUTE FUNCTION guard_firearm_internal_rounds();
--> statement-breakpoint
CREATE TRIGGER containment_stack_ownership_guard BEFORE INSERT OR DELETE OR UPDATE ON public.campaign_character_item FOR EACH ROW EXECUTE FUNCTION guard_containment_stack_ownership();
--> statement-breakpoint
CREATE TRIGGER containment_stack_quantity_equipment_guard AFTER INSERT OR UPDATE OF quantity ON public.campaign_character_item FOR EACH ROW EXECUTE FUNCTION guard_containment_equipment();
--> statement-breakpoint
CREATE TRIGGER creature_vessel_stack_guard BEFORE INSERT OR UPDATE ON public.campaign_character_item FOR EACH ROW EXECUTE FUNCTION guard_creature_vessel_stack();
--> statement-breakpoint
CREATE TRIGGER containment_equipment_stack_guard AFTER INSERT OR UPDATE ON public.campaign_character_item_equipment_state FOR EACH ROW EXECUTE FUNCTION guard_containment_equipment();
--> statement-breakpoint
CREATE TRIGGER bound_vessel_copy_guard BEFORE DELETE OR UPDATE ON public.campaign_character_item_instance FOR EACH ROW EXECUTE FUNCTION guard_bound_vessel_copy();
--> statement-breakpoint
CREATE TRIGGER containment_equipment_instance_guard AFTER INSERT OR UPDATE OF equipment_state ON public.campaign_character_item_instance FOR EACH ROW EXECUTE FUNCTION guard_containment_equipment();
--> statement-breakpoint
CREATE TRIGGER containment_instance_ownership_guard BEFORE INSERT OR DELETE OR UPDATE ON public.campaign_character_item_instance FOR EACH ROW EXECUTE FUNCTION guard_containment_instance_ownership();
--> statement-breakpoint
CREATE TRIGGER guard_attached_magazine_copy_update BEFORE DELETE OR UPDATE OF retired_at, character_id, item_id, id ON public.campaign_character_item_instance FOR EACH ROW EXECUTE FUNCTION guard_attached_magazine_copies();
--> statement-breakpoint
CREATE TRIGGER owned_magazine_guard BEFORE INSERT OR DELETE OR UPDATE ON public.campaign_character_item_instance FOR EACH ROW EXECUTE FUNCTION protect_owned_magazine();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER character_special_ability_race_score AFTER INSERT OR UPDATE OF race_id ON public.campaign_character_profile DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION guard_character_special_ability_scores();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER character_special_ability_allocation_score AFTER INSERT OR UPDATE ON public.campaign_character_skill_allocation DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION guard_character_special_ability_scores();
--> statement-breakpoint
CREATE TRIGGER campaign_inventory_item_shop_dependency_guard BEFORE DELETE ON public.campaign_inventory_item FOR EACH ROW EXECUTE FUNCTION campaign_inventory_item_shop_dependency_guard();
--> statement-breakpoint
CREATE TRIGGER companion_event_update_guard BEFORE UPDATE ON public.companion_disposition_event FOR EACH ROW EXECUTE FUNCTION guard_companion_event_update();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER companion_choices_configured AFTER INSERT OR UPDATE ON public.companion_profile DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION guard_companion_role_configuration();
--> statement-breakpoint
CREATE TRIGGER companion_profile_identity_guard BEFORE INSERT OR UPDATE ON public.companion_profile FOR EACH ROW EXECUTE FUNCTION guard_companion_profile_identity();
--> statement-breakpoint
CREATE TRIGGER companion_profile_event_update_guard BEFORE UPDATE ON public.companion_profile_event FOR EACH ROW EXECUTE FUNCTION guard_companion_profile_event_update();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER companion_roles_configured AFTER INSERT OR DELETE OR UPDATE ON public.companion_profile_role DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION guard_companion_role_configuration();
--> statement-breakpoint
CREATE TRIGGER container_profile_guard BEFORE INSERT OR DELETE OR UPDATE ON public.container_profiles FOR EACH ROW EXECUTE FUNCTION guard_container_profile();
--> statement-breakpoint
CREATE TRIGGER creature_evolution_event_immutable BEFORE UPDATE ON public.creature_evolution_events FOR EACH ROW EXECUTE FUNCTION prevent_evolution_event_update();
--> statement-breakpoint
CREATE TRIGGER creature_evolution_return_provenance BEFORE INSERT ON public.creature_evolution_events FOR EACH ROW EXECUTE FUNCTION verify_evolution_return_provenance();
--> statement-breakpoint
CREATE TRIGGER creature_vessel_profile_guard BEFORE INSERT OR DELETE OR UPDATE ON public.creature_vessel_profile FOR EACH ROW EXECUTE FUNCTION guard_creature_vessel_profile();
--> statement-breakpoint
CREATE TRIGGER guard_firearm_magazine_attachment_insert BEFORE INSERT OR UPDATE ON public.firearm_magazine_attachment FOR EACH ROW EXECUTE FUNCTION guard_firearm_magazine_attachment();
--> statement-breakpoint
CREATE TRIGGER form_event_immutable BEFORE UPDATE ON public.form_transition_event FOR EACH ROW EXECUTE FUNCTION prevent_form_event_update();
--> statement-breakpoint
CREATE TRIGGER form_event_provenance BEFORE INSERT ON public.form_transition_event FOR EACH ROW EXECUTE FUNCTION verify_form_transition_event();
--> statement-breakpoint
CREATE TRIGGER form_reset_immutable BEFORE UPDATE ON public.form_use_reset_event FOR EACH ROW EXECUTE FUNCTION prevent_form_event_update();
--> statement-breakpoint
CREATE TRIGGER form_reset_provenance BEFORE INSERT ON public.form_use_reset_event FOR EACH ROW EXECUTE FUNCTION verify_form_use_reset_event();
--> statement-breakpoint
CREATE TRIGGER inventory_substance_guard BEFORE INSERT OR DELETE OR UPDATE ON public.inventory_container_substance FOR EACH ROW EXECUTE FUNCTION guard_inventory_substance();
--> statement-breakpoint
CREATE TRIGGER custody_instance_equipment_guard AFTER INSERT OR UPDATE ON public.inventory_instance_custody FOR EACH ROW EXECUTE FUNCTION guard_containment_equipment();
--> statement-breakpoint
CREATE TRIGGER inventory_instance_custody_guard BEFORE INSERT OR DELETE OR UPDATE ON public.inventory_instance_custody FOR EACH ROW EXECUTE FUNCTION guard_inventory_custody();
--> statement-breakpoint
CREATE TRIGGER containment_location_instance_equipment_guard AFTER INSERT OR UPDATE ON public.inventory_instance_location FOR EACH ROW EXECUTE FUNCTION guard_containment_equipment();
--> statement-breakpoint
CREATE TRIGGER inventory_instance_location_guard BEFORE INSERT OR DELETE OR UPDATE ON public.inventory_instance_location FOR EACH ROW EXECUTE FUNCTION guard_inventory_location();
--> statement-breakpoint
CREATE TRIGGER custody_stack_equipment_guard AFTER INSERT OR UPDATE ON public.inventory_stack_custody FOR EACH ROW EXECUTE FUNCTION guard_containment_equipment();
--> statement-breakpoint
CREATE TRIGGER inventory_stack_custody_guard BEFORE INSERT OR DELETE OR UPDATE ON public.inventory_stack_custody FOR EACH ROW EXECUTE FUNCTION guard_inventory_custody();
--> statement-breakpoint
CREATE TRIGGER containment_location_stack_equipment_guard AFTER INSERT OR UPDATE ON public.inventory_stack_location FOR EACH ROW EXECUTE FUNCTION guard_containment_equipment();
--> statement-breakpoint
CREATE TRIGGER inventory_stack_location_guard BEFORE INSERT OR DELETE OR UPDATE ON public.inventory_stack_location FOR EACH ROW EXECUTE FUNCTION guard_inventory_location();
--> statement-breakpoint
CREATE TRIGGER magazine_catalog_item_guard BEFORE DELETE OR UPDATE ON public.items FOR EACH ROW EXECUTE FUNCTION protect_magazine_catalog_item();
--> statement-breakpoint
CREATE TRIGGER magazine_ammunition_guard BEFORE DELETE OR UPDATE ON public.magazine_ammunition FOR EACH ROW EXECUTE FUNCTION protect_magazine_ammunition();
--> statement-breakpoint
CREATE TRIGGER magazine_profile_guard BEFORE DELETE OR UPDATE ON public.magazine_profiles FOR EACH ROW EXECUTE FUNCTION protect_magazine_profile();
--> statement-breakpoint
CREATE TRIGGER owned_creature_disposition_guard BEFORE INSERT OR UPDATE ON public.owned_creature_disposition FOR EACH ROW EXECUTE FUNCTION guard_owned_creature_disposition();
--> statement-breakpoint
CREATE TRIGGER race_evolution_event_immutable BEFORE UPDATE ON public.race_evolution_events FOR EACH ROW EXECUTE FUNCTION prevent_evolution_event_update();
--> statement-breakpoint
CREATE TRIGGER race_evolution_return_provenance BEFORE INSERT ON public.race_evolution_events FOR EACH ROW EXECUTE FUNCTION verify_evolution_return_provenance();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER race_special_ability_grant_score AFTER INSERT OR UPDATE ON public.race_skill_links DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION guard_special_ability_grant_scores();
--> statement-breakpoint
CREATE TRIGGER shop_restore_offering_eligibility_guard BEFORE UPDATE OF archived_at ON public.shop FOR EACH ROW EXECUTE FUNCTION shop_restore_offering_eligibility_guard();
--> statement-breakpoint
CREATE TRIGGER shop_offering_item_eligibility_guard BEFORE INSERT OR UPDATE OF item_id, campaign_id, enabled ON public.shop_offering FOR EACH ROW EXECUTE FUNCTION shop_assert_offering_item_eligible();
--> statement-breakpoint
CREATE TRIGGER shop_staff_assignment_npc_eligibility_guard BEFORE INSERT OR UPDATE OF npc_character_id, campaign_id ON public.shop_staff_assignment FOR EACH ROW EXECUTE FUNCTION shop_assert_staff_npc_eligible();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER skill_special_ability_score AFTER UPDATE OF classification ON public.skill DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION guard_special_ability_grant_scores();
--> statement-breakpoint
CREATE TRIGGER town_npc_association_eligibility_guard BEFORE INSERT OR UPDATE OF town_id, npc_character_id, campaign_id ON public.town_npc_association FOR EACH ROW EXECUTE FUNCTION town_assert_npc_association_eligible();
--> statement-breakpoint
CREATE TRIGGER town_place_parent_eligibility_guard BEFORE INSERT OR UPDATE OF town_id, campaign_id ON public.town_place FOR EACH ROW EXECUTE FUNCTION town_assert_place_parent_editable();
--> statement-breakpoint
CREATE TRIGGER town_shop_membership_eligibility_guard BEFORE INSERT OR UPDATE OF town_id, shop_id, campaign_id ON public.town_shop_membership FOR EACH ROW EXECUTE FUNCTION town_assert_shop_membership_eligible();
--> statement-breakpoint
CREATE TRIGGER world_continuity_entrance_authority BEFORE INSERT OR UPDATE ON public.town_shop_membership FOR EACH ROW EXECUTE FUNCTION world_continuity_entrance_guard();
--> statement-breakpoint
CREATE TRIGGER verification_deleted_user_reference_guard BEFORE INSERT OR UPDATE OF value ON public.verification FOR EACH ROW EXECUTE FUNCTION guard_verification_deleted_user_reference();
--> statement-breakpoint
CREATE TRIGGER world_continuity_content_changed AFTER UPDATE ON public.world FOR EACH ROW EXECUTE FUNCTION world_continuity_content_revision();
--> statement-breakpoint
CREATE TRIGGER world_primary_timeline_create AFTER INSERT ON public.world FOR EACH ROW EXECUTE FUNCTION world_primary_timeline_create();
--> statement-breakpoint
CREATE TRIGGER world_access_audit_no_update_delete BEFORE DELETE OR UPDATE ON public.world_access_audit FOR EACH ROW EXECUTE FUNCTION world_access_audit_immutable();
--> statement-breakpoint
CREATE TRIGGER agreement_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_agreement_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER appointment_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_appointment_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER assignment_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_assignment_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_authoring_selection_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_authoring_selection FOR EACH ROW EXECUTE FUNCTION world_campaign_pointer_guard();
--> statement-breakpoint
CREATE TRIGGER belief_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_belief_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_campaign_context_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_campaign_context FOR EACH ROW EXECUTE FUNCTION world_campaign_context_guard();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER world_continuity_initialization_complete AFTER INSERT ON public.world_campaign_context DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION world_continuity_initialization_guard();
--> statement-breakpoint
CREATE TRIGGER world_campaign_audit_immutable BEFORE DELETE OR UPDATE ON public.world_campaign_context_change FOR EACH ROW EXECUTE FUNCTION world_campaign_audit_immutable();
--> statement-breakpoint
CREATE TRIGGER world_campaign_home_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_campaign_home FOR EACH ROW EXECUTE FUNCTION world_campaign_pointer_guard();
--> statement-breakpoint
CREATE TRIGGER celestial_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_celestial_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER civilization_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_civilization_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER claim_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_claim_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER conflict_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_conflict_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_continuity_operation_immutable BEFORE DELETE OR UPDATE ON public.world_continuity_operation FOR EACH ROW EXECUTE FUNCTION world_source_immutable();
--> statement-breakpoint
CREATE TRIGGER world_continuity_preview_immutable BEFORE DELETE OR UPDATE ON public.world_continuity_preview FOR EACH ROW EXECUTE FUNCTION world_source_immutable();
--> statement-breakpoint
CREATE TRIGGER world_continuity_unit_identity BEFORE INSERT OR DELETE OR UPDATE ON public.world_continuity_unit FOR EACH ROW EXECUTE FUNCTION world_continuity_unit_guard();
--> statement-breakpoint
CREATE TRIGGER cosmic_connection_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_cosmic_connection_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER cosmic_framework_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_cosmic_framework_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER cosmic_principle_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_cosmic_principle_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_creation_operation_immutable BEFORE DELETE OR UPDATE OR TRUNCATE ON public.world_creation_operation FOR EACH STATEMENT EXECUTE FUNCTION world_place_operation_immutable();
--> statement-breakpoint
CREATE TRIGGER culture_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_culture_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_gameplay_mapping_authority BEFORE INSERT ON public.world_gameplay_mapping FOR EACH ROW EXECUTE FUNCTION world_gameplay_mapping_guard();
--> statement-breakpoint
CREATE TRIGGER world_gameplay_mapping_immutable BEFORE DELETE OR UPDATE ON public.world_gameplay_mapping FOR EACH ROW EXECUTE FUNCTION world_source_immutable();
--> statement-breakpoint
CREATE TRIGGER world_geography_parent_acyclic BEFORE INSERT OR UPDATE OF parent_id, world_id ON public.world_geography FOR EACH ROW EXECUTE FUNCTION world_geography_acyclic();
--> statement-breakpoint
CREATE TRIGGER government_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_government_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_entry_origin_guard BEFORE INSERT OR UPDATE ON public.world_historical_entry FOR EACH ROW EXECUTE FUNCTION world_history_origin_guard();
--> statement-breakpoint
CREATE TRIGGER world_era_origin_guard BEFORE INSERT OR UPDATE ON public.world_historical_era FOR EACH ROW EXECUTE FUNCTION world_history_origin_guard();
--> statement-breakpoint
CREATE TRIGGER world_history_head_guard BEFORE INSERT OR UPDATE ON public.world_history_head FOR EACH ROW EXECUTE FUNCTION world_history_head_guard();
--> statement-breakpoint
CREATE TRIGGER world_history_head_retained BEFORE DELETE ON public.world_history_head FOR EACH ROW EXECUTE FUNCTION world_history_immutable();
--> statement-breakpoint
CREATE TRIGGER world_history_version_guard BEFORE INSERT ON public.world_history_version FOR EACH ROW EXECUTE FUNCTION world_history_version_guard();
--> statement-breakpoint
CREATE TRIGGER world_history_version_immutable BEFORE DELETE OR UPDATE ON public.world_history_version FOR EACH ROW EXECUTE FUNCTION world_history_immutable();
--> statement-breakpoint
CREATE TRIGGER event_entity_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_history_version_entity FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_history_link_guard BEFORE INSERT ON public.world_history_version_era FOR EACH ROW EXECUTE FUNCTION world_history_link_guard();
--> statement-breakpoint
CREATE TRIGGER world_history_version_era_immutable BEFORE DELETE OR UPDATE ON public.world_history_version_era FOR EACH ROW EXECUTE FUNCTION world_history_immutable();
--> statement-breakpoint
CREATE TRIGGER individual_name_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_individual_name FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER individual_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_individual_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER institution_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_institution_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER language_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_language_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_link_head_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_link_head FOR EACH ROW EXECUTE FUNCTION world_link_head_guard();
--> statement-breakpoint
CREATE TRIGGER world_link_identity_immutable BEFORE DELETE OR UPDATE ON public.world_link_identity FOR EACH ROW EXECUTE FUNCTION world_link_immutable();
--> statement-breakpoint
CREATE TRIGGER world_link_source_guard BEFORE INSERT ON public.world_link_version FOR EACH ROW EXECUTE FUNCTION world_link_source_guard();
--> statement-breakpoint
CREATE TRIGGER world_link_version_immutable BEFORE DELETE OR UPDATE ON public.world_link_version FOR EACH ROW EXECUTE FUNCTION world_link_immutable();
--> statement-breakpoint
CREATE TRIGGER lore_change_author_guard BEFORE INSERT ON public.world_lore_change FOR EACH ROW EXECUTE FUNCTION world_lore_author_guard();
--> statement-breakpoint
CREATE TRIGGER lore_change_immutable BEFORE DELETE OR UPDATE ON public.world_lore_change FOR EACH ROW EXECUTE FUNCTION world_lore_immutable();
--> statement-breakpoint
CREATE TRIGGER lore_geography_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_lore_geography FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER lore_head_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_lore_head FOR EACH ROW EXECUTE FUNCTION world_lore_head_guard();
--> statement-breakpoint
CREATE TRIGGER lore_history_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_lore_history FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER lore_identity_author_guard BEFORE INSERT ON public.world_lore_identity FOR EACH ROW EXECUTE FUNCTION world_lore_author_guard();
--> statement-breakpoint
CREATE TRIGGER lore_identity_immutable BEFORE DELETE OR UPDATE ON public.world_lore_identity FOR EACH ROW EXECUTE FUNCTION world_lore_immutable();
--> statement-breakpoint
CREATE TRIGGER participant_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_lore_participant FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER lore_period_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_lore_period FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER section_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_lore_section FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER lore_version_author_guard BEFORE INSERT ON public.world_lore_version FOR EACH ROW EXECUTE FUNCTION world_lore_author_guard();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER lore_version_complete AFTER INSERT ON public.world_lore_version DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION world_lore_version_complete();
--> statement-breakpoint
CREATE TRIGGER lore_version_immutable BEFORE DELETE OR UPDATE ON public.world_lore_version FOR EACH ROW EXECUTE FUNCTION world_lore_immutable();
--> statement-breakpoint
CREATE TRIGGER membership_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_membership_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER network_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_network_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER office_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_office_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER organization_role_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_organization_role_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER organization_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_organization_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER origin_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_origin_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER people_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_people_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_pixel_appearance_valid BEFORE INSERT OR DELETE OR UPDATE ON public.world_pixel_appearance FOR EACH ROW EXECUTE FUNCTION world_pixel_appearance_guard();
--> statement-breakpoint
CREATE TRIGGER world_pixel_asset_use_immutable BEFORE DELETE OR UPDATE ON public.world_pixel_asset_use FOR EACH ROW EXECUTE FUNCTION world_pixel_immutable();
--> statement-breakpoint
CREATE TRIGGER world_pixel_chunk_immutable BEFORE DELETE OR UPDATE ON public.world_pixel_chunk FOR EACH ROW EXECUTE FUNCTION world_pixel_immutable();
--> statement-breakpoint
CREATE TRIGGER world_pixel_chunk_index_overview AFTER INSERT ON public.world_pixel_chunk FOR EACH ROW EXECUTE FUNCTION world_pixel_chunk_index_overview();
--> statement-breakpoint
CREATE TRIGGER world_pixel_chunk_overview_immutable BEFORE DELETE OR UPDATE ON public.world_pixel_chunk_overview FOR EACH ROW EXECUTE FUNCTION world_pixel_immutable();
--> statement-breakpoint
CREATE TRIGGER world_pixel_construction_use_immutable BEFORE DELETE OR UPDATE ON public.world_pixel_construction_use FOR EACH ROW EXECUTE FUNCTION world_pixel_immutable();
--> statement-breakpoint
CREATE TRIGGER world_pixel_connection_guard BEFORE INSERT OR UPDATE ON public.world_pixel_map FOR EACH ROW EXECUTE FUNCTION world_pixel_connection_guard();
--> statement-breakpoint
CREATE TRIGGER world_pixel_construction_pin_guard BEFORE INSERT OR UPDATE ON public.world_pixel_map FOR EACH ROW EXECUTE FUNCTION world_pixel_construction_pin_guard();
--> statement-breakpoint
CREATE TRIGGER world_pixel_map_appearance_links BEFORE INSERT OR UPDATE ON public.world_pixel_map FOR EACH ROW EXECUTE FUNCTION world_pixel_appearance_links_guard();
--> statement-breakpoint
CREATE TRIGGER world_pixel_map_construction_valid BEFORE INSERT OR UPDATE ON public.world_pixel_map FOR EACH ROW EXECUTE FUNCTION world_pixel_construction_guard();
--> statement-breakpoint
CREATE TRIGGER world_pixel_map_floor_plan_valid BEFORE INSERT OR UPDATE ON public.world_pixel_map FOR EACH ROW EXECUTE FUNCTION world_pixel_floor_plan_guard();
--> statement-breakpoint
CREATE TRIGGER world_pixel_map_history AFTER INSERT OR UPDATE ON public.world_pixel_map FOR EACH ROW EXECUTE FUNCTION world_pixel_map_history();
--> statement-breakpoint
CREATE TRIGGER world_pixel_map_level_valid BEFORE INSERT OR UPDATE ON public.world_pixel_map FOR EACH ROW EXECUTE FUNCTION world_pixel_level_guard();
--> statement-breakpoint
CREATE TRIGGER world_pixel_map_structures_valid BEFORE INSERT OR UPDATE ON public.world_pixel_map FOR EACH ROW EXECUTE FUNCTION world_pixel_structures_guard();
--> statement-breakpoint
CREATE TRIGGER world_pixel_map_valid BEFORE INSERT OR DELETE OR UPDATE ON public.world_pixel_map FOR EACH ROW EXECUTE FUNCTION world_pixel_map_guard();
--> statement-breakpoint
CREATE TRIGGER world_pixel_parent_history AFTER INSERT OR UPDATE ON public.world_pixel_map FOR EACH ROW EXECUTE FUNCTION world_pixel_parent_history();
--> statement-breakpoint
CREATE TRIGGER world_pixel_pinned_construction_history AFTER INSERT OR UPDATE ON public.world_pixel_map FOR EACH ROW EXECUTE FUNCTION world_pixel_pinned_construction_history();
--> statement-breakpoint
CREATE TRIGGER world_pixel_structure_history AFTER INSERT OR UPDATE ON public.world_pixel_map FOR EACH ROW EXECUTE FUNCTION world_pixel_structures_history();
--> statement-breakpoint
CREATE TRIGGER world_pixel_transition_map_valid BEFORE UPDATE ON public.world_pixel_map FOR EACH ROW EXECUTE FUNCTION world_pixel_transition_map_guard();
--> statement-breakpoint
CREATE TRIGGER world_pixel_checkpoint_immutable BEFORE DELETE OR UPDATE ON public.world_pixel_map_checkpoint FOR EACH ROW EXECUTE FUNCTION world_pixel_immutable();
--> statement-breakpoint
CREATE TRIGGER world_pixel_version_immutable BEFORE DELETE OR UPDATE ON public.world_pixel_map_version FOR EACH ROW EXECUTE FUNCTION world_pixel_immutable();
--> statement-breakpoint
CREATE TRIGGER world_pixel_parent_use_immutable BEFORE DELETE OR UPDATE ON public.world_pixel_parent_use FOR EACH ROW EXECUTE FUNCTION world_pixel_immutable();
--> statement-breakpoint
CREATE TRIGGER world_pixel_structure_use_immutable BEFORE DELETE OR UPDATE ON public.world_pixel_structure_use FOR EACH ROW EXECUTE FUNCTION world_pixel_immutable();
--> statement-breakpoint
CREATE TRIGGER world_pixel_transition_appearance_links BEFORE INSERT OR UPDATE ON public.world_pixel_transition FOR EACH ROW EXECUTE FUNCTION world_pixel_appearance_links_guard();
--> statement-breakpoint
CREATE TRIGGER world_pixel_transition_no_delete BEFORE DELETE ON public.world_pixel_transition FOR EACH ROW EXECUTE FUNCTION world_pixel_immutable();
--> statement-breakpoint
CREATE TRIGGER world_pixel_transition_snapshot AFTER INSERT OR UPDATE ON public.world_pixel_transition FOR EACH ROW EXECUTE FUNCTION world_pixel_transition_history();
--> statement-breakpoint
CREATE TRIGGER world_pixel_transition_valid BEFORE INSERT OR UPDATE ON public.world_pixel_transition FOR EACH ROW EXECUTE FUNCTION world_pixel_transition_guard();
--> statement-breakpoint
CREATE TRIGGER world_pixel_transition_history_immutable BEFORE DELETE OR UPDATE ON public.world_pixel_transition_version FOR EACH ROW EXECUTE FUNCTION world_pixel_immutable();
--> statement-breakpoint
CREATE TRIGGER world_place_operation_immutable BEFORE DELETE OR UPDATE OR TRUNCATE ON public.world_place_operation FOR EACH STATEMENT EXECUTE FUNCTION world_place_operation_immutable();
--> statement-breakpoint
CREATE TRIGGER polity_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_polity_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER population_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_population_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER realm_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_realm_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER relationship_period_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_relationship_period FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER relationship_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_relationship_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_settlement_profile_identity BEFORE INSERT OR UPDATE ON public.world_settlement_profile FOR EACH ROW EXECUTE FUNCTION world_settlement_profile_identity_valid();
--> statement-breakpoint
CREATE TRIGGER world_sky_calendar_binding_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_sky_calendar_binding FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_sky_calendar_link_version_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_sky_calendar_link_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_sky_cycle_version_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_sky_cycle_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_sky_observation_version_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_sky_observation_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_sky_phase_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_sky_phase FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_sky_rule_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_sky_rule FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_source_blob_immutable BEFORE DELETE OR UPDATE ON public.world_source_blob FOR EACH ROW EXECUTE FUNCTION world_source_immutable();
--> statement-breakpoint
CREATE TRIGGER world_source_record_immutable BEFORE DELETE OR UPDATE ON public.world_source_record FOR EACH ROW EXECUTE FUNCTION world_source_immutable();
--> statement-breakpoint
CREATE TRIGGER world_source_release_immutable BEFORE DELETE OR UPDATE ON public.world_source_release FOR EACH ROW EXECUTE FUNCTION world_source_immutable();
--> statement-breakpoint
CREATE TRIGGER species_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_species_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_story_context_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_story_context FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_story_source_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_story_source FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_story_version_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_story_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_timeline_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_timeline FOR EACH ROW EXECUTE FUNCTION world_timeline_guard();
--> statement-breakpoint
CREATE TRIGGER tradition_source_guard BEFORE INSERT OR DELETE OR UPDATE ON public.world_tradition_version FOR EACH ROW EXECUTE FUNCTION world_lore_child_guard();
--> statement-breakpoint
CREATE TRIGGER world_usage_change_immutable BEFORE DELETE OR UPDATE ON public.world_usage_change FOR EACH ROW EXECUTE FUNCTION world_usage_audit_immutable();
--> statement-breakpoint
-- Views
CREATE VIEW "public"."world_lore_display" AS
SELECT world_species_version.version_id,
    world_species_version.name,
    world_species_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    '[]'::jsonb AS protected_fields
   FROM world_species_version
UNION ALL
 SELECT world_people_version.version_id,
    world_people_version.name,
    world_people_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    '[]'::jsonb AS protected_fields
   FROM world_people_version
UNION ALL
 SELECT world_origin_version.version_id,
    world_origin_version.name,
    ''::text AS classification,
    ''::text AS aliases,
    ''::text AS titles,
    '[]'::jsonb AS protected_fields
   FROM world_origin_version
UNION ALL
 SELECT world_relationship_version.version_id,
    world_relationship_version.name,
    ''::text AS classification,
    ''::text AS aliases,
    ''::text AS titles,
    '[]'::jsonb AS protected_fields
   FROM world_relationship_version
UNION ALL
 SELECT world_culture_version.version_id,
    world_culture_version.name,
    world_culture_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    '[]'::jsonb AS protected_fields
   FROM world_culture_version
UNION ALL
 SELECT world_civilization_version.version_id,
    world_civilization_version.name,
    world_civilization_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    '[]'::jsonb AS protected_fields
   FROM world_civilization_version
UNION ALL
 SELECT world_language_version.version_id,
    world_language_version.name,
    world_language_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    '[]'::jsonb AS protected_fields
   FROM world_language_version
UNION ALL
 SELECT world_population_version.version_id,
    world_population_version.name,
    world_population_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    '[]'::jsonb AS protected_fields
   FROM world_population_version
UNION ALL
 SELECT world_belief_version.version_id,
    world_belief_version.name,
    world_belief_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    '[]'::jsonb AS protected_fields
   FROM world_belief_version
UNION ALL
 SELECT world_tradition_version.version_id,
    world_tradition_version.name,
    world_tradition_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    '[]'::jsonb AS protected_fields
   FROM world_tradition_version
UNION ALL
 SELECT world_individual_version.version_id,
    world_individual_version.name,
    world_individual_version.classification,
    world_individual_version.aliases,
    world_individual_version.titles,
    world_individual_version.protected_fields
   FROM world_individual_version
UNION ALL
 SELECT world_polity_version.version_id,
    world_polity_version.name,
    world_polity_version.classification,
    world_polity_version.aliases,
    ''::text AS titles,
    world_polity_version.protected_fields
   FROM world_polity_version
UNION ALL
 SELECT world_government_version.version_id,
    world_government_version.name,
    world_government_version.classification,
    world_government_version.aliases,
    ''::text AS titles,
    world_government_version.protected_fields
   FROM world_government_version
UNION ALL
 SELECT world_institution_version.version_id,
    world_institution_version.name,
    world_institution_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    world_institution_version.protected_fields
   FROM world_institution_version
UNION ALL
 SELECT world_office_version.version_id,
    world_office_version.name,
    world_office_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    world_office_version.protected_fields
   FROM world_office_version
UNION ALL
 SELECT world_appointment_version.version_id,
    world_appointment_version.name,
    world_appointment_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    world_appointment_version.protected_fields
   FROM world_appointment_version
UNION ALL
 SELECT world_claim_version.version_id,
    world_claim_version.name,
    world_claim_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    world_claim_version.protected_fields
   FROM world_claim_version
UNION ALL
 SELECT world_agreement_version.version_id,
    world_agreement_version.name,
    world_agreement_version.classification,
    world_agreement_version.aliases,
    ''::text AS titles,
    world_agreement_version.protected_fields
   FROM world_agreement_version
UNION ALL
 SELECT world_conflict_version.version_id,
    world_conflict_version.name,
    world_conflict_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    world_conflict_version.protected_fields
   FROM world_conflict_version
UNION ALL
 SELECT world_organization_version.version_id,
    world_organization_version.name,
    world_organization_version.classification,
    world_organization_version.aliases,
    ''::text AS titles,
    world_organization_version.protected_fields
   FROM world_organization_version
UNION ALL
 SELECT world_organization_role_version.version_id,
    world_organization_role_version.name,
    world_organization_role_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    world_organization_role_version.protected_fields
   FROM world_organization_role_version
UNION ALL
 SELECT world_membership_version.version_id,
    world_membership_version.name,
    world_membership_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    world_membership_version.protected_fields
   FROM world_membership_version
UNION ALL
 SELECT world_assignment_version.version_id,
    world_assignment_version.name,
    world_assignment_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    world_assignment_version.protected_fields
   FROM world_assignment_version
UNION ALL
 SELECT world_network_version.version_id,
    world_network_version.name,
    world_network_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    world_network_version.protected_fields
   FROM world_network_version
UNION ALL
 SELECT world_cosmic_framework_version.version_id,
    world_cosmic_framework_version.name,
    world_cosmic_framework_version.classification,
    world_cosmic_framework_version.aliases,
    ''::text AS titles,
    world_cosmic_framework_version.protected_fields
   FROM world_cosmic_framework_version
UNION ALL
 SELECT world_realm_version.version_id,
    world_realm_version.name,
    world_realm_version.classification,
    world_realm_version.aliases,
    ''::text AS titles,
    world_realm_version.protected_fields
   FROM world_realm_version
UNION ALL
 SELECT world_celestial_version.version_id,
    world_celestial_version.name,
    world_celestial_version.classification,
    world_celestial_version.aliases,
    ''::text AS titles,
    world_celestial_version.protected_fields
   FROM world_celestial_version
UNION ALL
 SELECT world_cosmic_principle_version.version_id,
    world_cosmic_principle_version.name,
    world_cosmic_principle_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    world_cosmic_principle_version.protected_fields
   FROM world_cosmic_principle_version
UNION ALL
 SELECT world_cosmic_connection_version.version_id,
    world_cosmic_connection_version.name,
    world_cosmic_connection_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    world_cosmic_connection_version.protected_fields
   FROM world_cosmic_connection_version
UNION ALL
 SELECT world_sky_cycle_version.version_id,
    world_sky_cycle_version.name,
    world_sky_cycle_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    world_sky_cycle_version.protected_fields
   FROM world_sky_cycle_version
UNION ALL
 SELECT world_sky_observation_version.version_id,
    world_sky_observation_version.name,
    world_sky_observation_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    world_sky_observation_version.protected_fields
   FROM world_sky_observation_version
UNION ALL
 SELECT world_sky_calendar_link_version.version_id,
    world_sky_calendar_link_version.name,
    world_sky_calendar_link_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    world_sky_calendar_link_version.protected_fields
   FROM world_sky_calendar_link_version
UNION ALL
 SELECT world_story_version.version_id,
    world_story_version.name,
    world_story_version.classification,
    ''::text AS aliases,
    ''::text AS titles,
    world_story_version.protected_fields
   FROM world_story_version;
