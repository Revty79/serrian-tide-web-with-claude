"use client";

import { GuidedField } from "@/components/field-guidance";
import { fieldHelp } from "@/features/guidance/field-help";

import { CampaignSkillSelector } from "../campaign-skill-selector";
import type { CampaignSkillExclusion } from "@/features/campaigns/campaign-skill-access";
import type { CampaignSystem } from "@/db/campaign-schema";
import type { FateShare } from "@/features/characters/fate-points";
import { useCallback, useEffect, useRef, useState, useTransition, type ChangeEvent, type FormEvent } from "react";

import { getCampaignControlHref } from "@/features/campaigns/campaign-workflow";

import type { CampaignReferenceData } from "../actions";
import { CampaignInventorySelector } from "../campaign-inventory-selector";
import {CampaignCreatures} from "../campaign-creature-selector";
import { CampaignRaceSelector } from "../campaign-race-selector";
import { createCampaign, createCampaignOrExplain } from "./actions";
import { CampaignWorldStart, KeepOrReplace, WorldScopeNote, type WorldPick } from "@/platform/ui/campaign-world-start";
import type { WorldLists } from "@/platform/worlds/library";

const CAMPAIGN_SYSTEM_OPTIONS = [
  "Tier 1",
  "Tier 2",
  "Tier 3",
  "Spellcraft",
  "Talismanism",
  "Faith",
  "Psyonics",
  "Special Abilities",
  "Bardic Resonance",
  "Derived Abilities",
] as const;

type CurrencyRow = {
  name: string;
  description: string;
  creditsPerUnit: string;
};

/** The parts of the form a World can fill in, compared without caring about their order. */
function signature(lists: WorldLists) {
  const sorted = (ids: readonly number[]) => [...ids].sort((a, b) => a - b);
  return JSON.stringify([sorted(lists.races), sorted(lists.playableRaces), sorted(lists.creatures), sorted(lists.itemTags), sorted(lists.items), [...lists.systems].sort(), lists.skillExclusions.map((row) => row.pathKey).sort(), lists.currency.system, lists.currency.system === "Credits" ? [] : lists.currency.currencies]);
}
const emptyCurrency = (): CurrencyRow => ({ name: "", description: "", creditsPerUnit: "" });
type ListedPart = keyof WorldPick["fill"]["listed"];

export function CampaignCreateForm({
  references,
  actorId,
  initialWorldId,
}: {
  references: CampaignReferenceData;
  actorId:string;
  initialWorldId?: string;
}) {
  const [currencySystem, setCurrencySystem] =
    useState<"Credits" | "Derived Currency">(
      "Credits",
    );

  const [fateShare, setFateShare] = useState<FateShare | "">("");
  const [gearWears, setGearWears] = useState("on");
  const [fateMethod, setFateMethod] =
    useState<"Assigned" | "Rolled">(
      "Assigned",
    );

  const [currencies, setCurrencies] =
    useState<CurrencyRow[]>([emptyCurrency()]);

  const [skillExclusions, setSkillExclusions] = useState<CampaignSkillExclusion[]>([]);
  const [worldReady, setWorldReady] = useState(true);
  const [allowedSystems, setAllowedSystems] = useState<CampaignSystem[]>([]);
  const [creatures,setCreatures]=useState(()=>references.creatures?.records.filter(c=>!c.archived).map(c=>c.id)??[]);
  const [raceSearch, setRaceSearch] = useState("");
  const [campaignRaceIds, setCampaignRaceIds] = useState<number[]>([]);
  const [allowedRaceIds, setAllowedRaceIds] = useState<number[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [selectedItemIds, setSelectedItemIds] = useState<number[]>([]);

  const [world, setWorld] = useState<WorldPick | null>(null);
  const [everything, setEverything] = useState<ListedPart[]>([]);
  const [waiting, setWaiting] = useState<WorldLists | null>(null);
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();

  function defaults(): WorldLists {
    return { races: [], playableRaces: [], creatures: references.creatures?.records.filter((c) => !c.archived).map((c) => c.id) ?? [], itemTags: [], items: [], systems: [], skillExclusions: [], currency: { system: "Credits", currencies: [] } };
  }
  const filled = useRef("");
  function fillFrom(lists: WorldLists) {
    setCampaignRaceIds(lists.races); setAllowedRaceIds(lists.playableRaces); setCreatures(lists.creatures); setSelectedTagIds(lists.itemTags); setSelectedItemIds(lists.items);
    setAllowedSystems(lists.systems); setSkillExclusions(lists.skillExclusions); setCurrencySystem(lists.currency.system);
    setCurrencies(lists.currency.currencies.length ? lists.currency.currencies.map((row) => ({ ...row, creditsPerUnit: String(row.creditsPerUnit) })) : [emptyCurrency()]);
    filled.current = signature(lists); setWaiting(null);
  }
  /** A World fills in what exists there. Choices someone already made are never replaced without asking. */
  function pickWorld(pick: WorldPick | null) {
    const start = defaults(), { lists, listed } = pick?.fill ?? {};
    const next: WorldLists = !lists || !listed ? start : { ...lists, races: listed.races ? lists.races : start.races, playableRaces: listed.races ? lists.playableRaces : start.playableRaces, creatures: listed.creatures ? lists.creatures : start.creatures };
    const chosen = signature({ races: campaignRaceIds, playableRaces: allowedRaceIds, creatures, itemTags: selectedTagIds, items: selectedItemIds, systems: allowedSystems, skillExclusions, currency: { system: currencySystem, currencies: currencies.map((row) => ({ ...row, creditsPerUnit: Number(row.creditsPerUnit) })) } });
    setWorld(pick); setEverything([]); setWaiting(null);
    if (chosen === signature(next)) filled.current = chosen;
    else if (chosen === (filled.current || signature(start))) fillFrom(next);
    else if (lists) setWaiting(next);
  }
  const latestPick = useRef(pickWorld);
  useEffect(() => { latestPick.current = pickWorld; });
  const onPick = useCallback((pick: WorldPick | null) => latestPick.current(pick), []);

  const listed = (part: ListedPart) => Boolean(world?.fill.listed[part]);
  /** The records a part offers. Undefined means the whole library. Whatever is chosen always stays visible. */
  function offered<T>(part: ListedPart, own: readonly T[] | undefined, chosen: readonly T[]): T[] | undefined {
    return own && listed(part) && !everything.includes(part) ? [...new Set([...own, ...chosen])] : undefined;
  }
  const scopeNote = (part: ListedPart, what: string) => <WorldScopeNote world={world} listed={listed(part)} what={what} everything={everything.includes(part)} onChange={(all) => setEverything((current) => all ? [...current, part] : current.filter((entry) => entry !== part))} />;
  const worldLists = world?.fill.lists;
  const offeredRaces = offered("races", worldLists?.races, campaignRaceIds);
  const offeredCreatures = offered("creatures", worldLists?.creatures, creatures);
  const offeredSystems = offered("systems", worldLists?.systems, allowedSystems);

  /** Keeps everything that was typed when the Campaign can't be created yet. */
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError("");
    startSaving(async () => {
      try {
        const result = await createCampaignOrExplain(data);
        if (result) setError(result.error);
      } catch {
        setError("The site couldn’t be reached. Everything you entered is still here. Check your Campaigns before trying again.");
      }
    });
  }

  function addCampaignRace(raceId: number) {
    setCampaignRaceIds((current) => (current.includes(raceId) ? current : [...current, raceId]));
  }

  function removeCampaignRace(raceId: number) {
    setCampaignRaceIds((current) => current.filter((id) => id !== raceId));
    setAllowedRaceIds((current) => current.filter((id) => id !== raceId));
  }

  function togglePlayableRace(raceId: number) {
    if (!campaignRaceIds.includes(raceId)) return;
    setAllowedRaceIds((current) =>
      current.includes(raceId)
        ? current.filter((id) => id !== raceId)
        : [...current, raceId],
    );
  }

  function addCurrency() {
    setCurrencies((current) => [
      ...current,
      {
        name: "",
        description: "",
        creditsPerUnit: "",
      },
    ]);
  }

  function removeCurrency(index: number) {
    setCurrencies((current) =>
      current.filter(
        (_, currentIndex) =>
          currentIndex !== index,
      ),
    );
  }

  function updateCurrency(
    index: number,
    field: keyof CurrencyRow,
    value: string,
  ) {
    setCurrencies((current) =>
      current.map((currency, currentIndex) =>
        currentIndex === index
          ? {
              ...currency,
              [field]: value,
            }
          : currency,
      ),
    );
  }

  return (
    <form
      action={createCampaign}
      onSubmit={submit}
      className="campaign-create space-y-4"
    >
      {campaignRaceIds.map((id) => (
        <input key={`campaign-race-${id}`} type="hidden" name="campaignRaceIds" value={id} />
      ))}
      {allowedRaceIds.map((id) => (
        <input key={`race-${id}`} type="hidden" name="allowedRaceIds" value={id} />
      ))}
      {selectedTagIds.map((id) => (
        <input key={`tag-${id}`} type="hidden" name="inventoryTagIds" value={id} />
      ))}
      {selectedItemIds.map((id) => (
        <input key={`item-${id}`} type="hidden" name="inventoryItemIds" value={id} />
      ))}

      <input type="hidden" name="skillExclusions" value={JSON.stringify(skillExclusions)} />
      <input type="hidden" name="worldActor" value={actorId}/>

      {/* WORLD: first, because it decides what the rest starts with */}
      <CampaignWorldStart key={actorId} actorId={actorId} initialWorldId={initialWorldId} onPick={onPick} onReady={setWorldReady}/>
      {waiting && world && <KeepOrReplace world={world.name} onReplace={() => fillFrom(waiting)} onKeep={() => setWaiting(null)}/>}

      {/* CAMPAIGN BASICS */}
      <section
        className="
          rounded-3xl
          border
          border-white/10
          bg-black/35
          p-6
          shadow-2xl
          backdrop-blur-md
          sm:p-8
        "
      >
        <p className="text-xs uppercase tracking-[0.14em] text-purple-200">
          Campaign Foundation
        </p>

        <h2 className="font-sans mt-2 text-3xl text-slate-100">
          Campaign Basics
        </h2>

        <div className="mt-7 grid gap-5 md:grid-cols-2">
          <Field
            label="Campaign Name"
            name="name"
            type="text"
          />

          <label className="block md:col-span-2">
            <span className="text-sm text-slate-300">
              Campaign Overview
            </span>
            <textarea
              name="overview"
              rows={8}
              className="mt-2 min-h-40 w-full resize-y rounded-xl border border-white/15 bg-black/50 px-4 py-3 text-sm leading-6 text-slate-100 outline-none transition focus:border-amber-300/50"
            />
            <small className="mt-2 block text-xs leading-5 text-slate-400">
              Player-visible introduction to the Campaign, its setting, premise, tone, and starting context.
            </small>
          </label>

          <Field
            label="Attribute Points"
            name="attributePoints"
            type="number"
          />

          <Field
            label="Skill Points"
            name="skillPoints"
            type="number"
          />

          <Field
            label="Max Starting Points per Skill"
            name="maxStartingSkill"
            type="number"
          />

          <Field
            label="Points Needed to Unlock Next Tier"
            name="pointsToUnlockNextTier"
            type="number"
          />

          <Field
            label="Max Points in a Standard Skill"
            name="maxPointsInSkill"
            type="number"
          />

          <Field
            label="Starting Credit Amount"
            name="startingCreditAmount"
            type="number"
          />
        </div>
      </section>

      {/* RACE AVAILABILITY */}
      <section
        className="
          rounded-3xl
          border
          border-white/10
          bg-black/35
          p-6
          shadow-2xl
          backdrop-blur-md
          sm:p-8
        "
      >
        <p className="text-xs uppercase tracking-[0.14em] text-purple-200">
          Race Availability
        </p>
        <h2 className="font-sans mt-2 text-3xl text-slate-100">
          Campaign Race Workspace
        </h2>
        <p className="mt-3 text-sm text-slate-400">Open a parent Race to see its variants. Check each Race you want to include, then choose which Campaign Races are playable.</p>
        <div className="mt-4 empty:hidden">{scopeNote("races", "Races")}</div>
        <GuidedField label="Search Races" help={fieldHelp("campaign", "Search Races")} className="mt-5 block">
          <input
            type="search"
            value={raceSearch}
            onChange={(event) => setRaceSearch(event.target.value)}
            placeholder="Search Races"
            className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-amber-300/50"
          />
        </GuidedField>

        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <CampaignRaceSelector
            title={offeredRaces && world ? `Races of ${world.name}` : "All Races"}
            subtitle={offeredRaces ? "What exists in this World" : "Creator's visible catalog"}
            races={references.races}
            search={raceSearch}
            availableIds={offeredRaces}
            selectedIds={campaignRaceIds}
            onToggle={(id) => {
              if (campaignRaceIds.includes(id)) {
                removeCampaignRace(id);
              } else {
                addCampaignRace(id);
              }
            }}
          />

          <CampaignRaceSelector
            title="Campaign Races"
            subtitle="Campaign-world races"
            races={references.races}
            search={raceSearch}
            availableIds={campaignRaceIds}
            selectedIds={campaignRaceIds}
            onToggle={(id) => {
              if (campaignRaceIds.includes(id)) {
                removeCampaignRace(id);
              } else {
                addCampaignRace(id);
              }
            }}
          />

          <CampaignRaceSelector
            title="Playable Races"
            subtitle="Player-selectable subset"
            races={references.races}
            search={raceSearch}
            availableIds={campaignRaceIds}
            selectedIds={allowedRaceIds}
            onToggle={(id) => {
              togglePlayableRace(id);
            }}
          />
        </div>
      </section>

      <section className="campaign-section st-card">
        {references.creatures&&<input type="hidden" name="campaignCreatureIds" value={JSON.stringify(creatures)}/>}
        <div className="mb-4 empty:hidden">{scopeNote("creatures", "Creatures")}</div>
        <CampaignCreatures catalog={references.creatures && offeredCreatures ? { ...references.creatures, records: references.creatures.records.filter((c) => offeredCreatures.includes(c.id)) } : references.creatures} listTitle={offeredCreatures && world ? `Creatures of ${world.name}` : undefined} selected={creatures} campaign={null} change={setCreatures}/>
      </section>

      {/* CAMPAIGN RULES */}
      <section
        className="
          rounded-3xl
          border
          border-white/10
          bg-black/35
          p-6
          shadow-2xl
          backdrop-blur-md
          sm:p-8
        "
      >
        <p className="text-xs uppercase tracking-[0.14em] text-purple-200">
          Mechanical Rules
        </p>

        <h2 className="font-sans mt-2 text-3xl text-slate-100">
          Campaign Rules
        </h2>

        <div className="mt-7 grid gap-6 md:grid-cols-2">
          <label className="block">
            <span className="text-sm text-slate-300">
              Currency System
            </span>

            <select
              name="currencySystem"
              value={currencySystem}
              onChange={(event) =>
                setCurrencySystem(
                  event.target.value as
                    | "Credits"
                    | "Derived Currency",
                )
              }
              className="
                mt-2
                h-11
                w-full
                rounded-xl
                border
                border-white/15
                bg-black/50
                px-4
                text-sm
                text-slate-100
                outline-none
                transition
                focus:border-amber-300/50
              "
            >
              <option value="Credits">
                Credits
              </option>

              <option value="Derived Currency">
                Derived Currency
              </option>
            </select>
          </label>

          <label className="block">
            <span className="text-sm text-slate-300">
              Fate Points
            </span>

            <select
              name="fatePointMethod"
              value={fateMethod}
              onChange={(event) =>
                setFateMethod(
                  event.target.value as
                    | "Assigned"
                    | "Rolled",
                )
              }
              className="
                mt-2
                h-11
                w-full
                rounded-xl
                border
                border-white/15
                bg-black/50
                px-4
                text-sm
                text-slate-100
                outline-none
                transition
                focus:border-amber-300/50
              "
            >
              <option value="Assigned">
                Given · the same for everyone
              </option>

              <option value="Rolled">
                Rolled · 1d10 for each Character
              </option>
            </select>
          </label>
        </div>

        {fateMethod === "Assigned" ? (
          <div className="mt-5 max-w-md">
            <Field
              label="Assigned Fate Points"
              name="assignedFatePoints"
              type="number"
            />
          </div>
        ) : (
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Choice label="How much of the roll counts" name="fatePointShare" value={fateShare} onChange={(value) => setFateShare(value as FateShare)}
              options={[["full", "Full · a 7 gives 7"], ["half", "Half"]]} />
            {fateShare === "half" && <Choice label="Half is rounded" name="fatePointRounding"
              options={[["up", "Up · a 7 gives 4"], ["down", "Down · a 7 gives 3"]]} />}
          </div>
        )}

        <div className="mt-5 max-w-md">
          <Choice label="Weapons and armor" name="gearWears" value={gearWears} onChange={setGearWears}
            options={[["on", "Wear out in fights, until they are repaired"], ["off", "Never wear out"]]} />
        </div>
      </section>

      {/* DERIVED CURRENCY */}
      {currencySystem ===
        "Derived Currency" && (
        <section
          className="
            rounded-3xl
            border
            border-white/10
            bg-black/35
            p-6
            shadow-2xl
            backdrop-blur-md
            sm:p-8
          "
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-purple-200">
                Economy
              </p>

              <h2 className="font-sans mt-2 text-3xl text-slate-100">
                Derived Currencies
              </h2>
            </div>

            <button
              type="button"
              onClick={addCurrency}
              className="
                rounded-full
                border
                border-amber-300/40
                bg-amber-300/10
                px-5
                py-2.5
                text-sm
                text-amber-100
                transition
                hover:border-amber-300/70
                hover:bg-amber-300/20
              "
            >
              + Add Currency
            </button>
          </div>

          <div className="mt-6 space-y-4">
            {currencies.map(
              (currency, index) => (
                <div
                  key={index}
                  className="
                    rounded-2xl
                    border
                    border-white/10
                    bg-black/30
                    p-5
                  "
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-sans text-xl text-slate-100">
                      Currency {index + 1}
                    </h3>

                    {currencies.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          removeCurrency(index)
                        }
                        className="text-sm text-red-300 transition hover:text-red-200"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="mt-5 grid gap-5 md:grid-cols-2">
                    <label className="block">
                      <span className="text-sm text-slate-300">
                        Currency Name
                      </span>

                      <input
                        name="derivedCurrencyName"
                        value={currency.name}
                        onChange={(event) =>
                          updateCurrency(
                            index,
                            "name",
                            event.target.value,
                          )
                        }
                        required
                        className={inputClass}
                      />
                    </label>

                    <label className="block">
                      <span className="text-sm text-slate-300">
                        Credits per Unit
                      </span>

                      <input
                        name="derivedCurrencyCreditsPerUnit"
                        type="number"
                        min="0.000001"
                        step="any"
                        value={
                          currency.creditsPerUnit
                        }
                        onChange={(event) =>
                          updateCurrency(
                            index,
                            "creditsPerUnit",
                            event.target.value,
                          )
                        }
                        required
                        className={inputClass}
                      />
                    </label>

                    <label className="block md:col-span-2">
                      <span className="text-sm text-slate-300">
                        Description
                      </span>

                      <textarea
                        name="derivedCurrencyDescription"
                        value={
                          currency.description
                        }
                        onChange={(event) =>
                          updateCurrency(
                            index,
                            "description",
                            event.target.value,
                          )
                        }
                        required
                        rows={3}
                        className={`${inputClass} h-auto py-3`}
                      />
                    </label>
                  </div>
                </div>
              ),
            )}
          </div>
        </section>
      )}

      {/* ALLOWED SYSTEMS */}
      <section
        className="
          rounded-3xl
          border
          border-white/10
          bg-black/35
          p-6
          shadow-2xl
          backdrop-blur-md
          sm:p-8
        "
      >
        <p className="text-xs uppercase tracking-[0.14em] text-purple-200">
          System Availability
        </p>

        <h2 className="font-sans mt-2 text-3xl text-slate-100">
          Allowed Systems
        </h2>

        <p className="mt-3 text-sm text-slate-400">
          Choose which Serrian Tide systems are
          available within this campaign.
        </p>
        <div className="mt-4 empty:hidden">{scopeNote("systems", "systems")}</div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CAMPAIGN_SYSTEM_OPTIONS.filter((system) => !offeredSystems || offeredSystems.includes(system)).map(
            (system) => (
              <label
                key={system}
                className="
                  flex
                  cursor-pointer
                  items-center
                  gap-3
                  rounded-2xl
                  border
                  border-white/10
                  bg-black/30
                  px-4
                  py-4
                  transition
                  hover:border-amber-300/30
                  hover:bg-black/40
                "
              >
                <input
                  type="checkbox"
                  name="allowedSystems"
                  value={system}
                  checked={allowedSystems.includes(system)}
                  onChange={event => setAllowedSystems(current => event.target.checked ? [...current, system] : current.filter(entry => entry !== system))}
                  className="h-4 w-4 accent-amber-300"
                />

                <span className="text-sm text-slate-300">
                  {system}
                </span>
              </label>
            ),
          )}
        </div>
      </section>

      <CampaignSkillSelector library={references.skillLibrary} allowedSystems={allowedSystems} exclusions={skillExclusions} onChange={setSkillExclusions} />
      <CampaignInventorySelector
        campaignId={null}
        note={listed("items") || worldLists ? scopeNote("items", "items") : null}
        onlyItemIds={offered("items", worldLists?.items, [])}
        tags={references.tags}
        selectedTagIds={selectedTagIds}
        selectedItemIds={selectedItemIds}
        onSelectedTagIdsChange={setSelectedTagIds}
        onSelectedItemIdsChange={setSelectedItemIds}
      />

      <section className="rounded-3xl border border-purple-300/15 bg-purple-950/10 p-6 text-sm leading-6 text-slate-400">
        <strong className="block text-slate-200">Players and Characters</strong>
        The Campaign must have a permanent identity before accounts and Characters can be linked.
        After creation, Campaign Control will open this Campaign directly so you can add Players,
        create Characters, and open the NPC workshop.
      </section>

      {/* SAVE */}
      {error && <p role="alert" className="rounded-xl border border-red-300/25 bg-red-950/20 p-4 text-sm text-red-200">{error}</p>}
      {!worldReady && <p role="status" className="text-sm text-slate-400">Finish the World choice at the top, or choose No World.</p>}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <a
          href={getCampaignControlHref()}
          className="
            inline-flex
            items-center
            justify-center
            rounded-full
            border
            border-white/15
            bg-black/30
            px-6
            py-3
            text-sm
            text-slate-300
            transition
            hover:border-white/25
            hover:text-slate-100
          "
        >
          Cancel
        </a>

        <button
          type="submit"
          disabled={!worldReady || saving || Boolean(waiting)}
          className="
            rounded-full
            border
            border-amber-300/50
            bg-amber-300/10
            px-7
            py-3
            font-semibold
            text-amber-100
            shadow-2xl
            transition
            hover:border-amber-300/80
            hover:bg-amber-300/20
            hover:shadow-2xl
          "
        >
          {saving ? "Creating…" : "Create Campaign"}
        </button>
      </div>
    </form>
  );
}

const inputClass = `
  mt-2
  h-11
  w-full
  rounded-xl
  border
  border-white/15
  bg-black/50
  px-4
  text-sm
  text-slate-100
  outline-none
  transition
  focus:border-amber-300/50
`;

function Choice({ label, name, options, value, onChange }: { label: string; name: string; options: ReadonlyArray<readonly [string, string]>; value?: string; onChange?: (value: string) => void }) {
  return (
    <label className="block">
      <span className="text-sm text-slate-300">{label}</span>
      <select
        name={name}
        required
        {...(onChange ? { value, onChange: (event: ChangeEvent<HTMLSelectElement>) => onChange(event.target.value) } : { defaultValue: "" })}
        className="mt-2 h-11 w-full rounded-xl border border-white/15 bg-black/50 px-4 text-sm text-slate-100 outline-none transition focus:border-amber-300/50"
      >
        <option value="" disabled>Choose</option>
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </label>
  );
}

function Field({
  label,
  name,
  type,
}: {
  label: string;
  name: string;
  type: "text" | "number";
}) {
  return (
    <GuidedField label={label} help={fieldHelp("campaign", label)} className="block">
      <input
        name={name}
        type={type}
        required
        min={
          type === "number"
            ? "0"
            : undefined
        }
        step={
          type === "number"
            ? "any"
            : undefined
        }
        className={inputClass}
      />
    </GuidedField>
  );
}

