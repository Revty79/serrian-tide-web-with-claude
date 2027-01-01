"use client";

import { useState } from "react";
import { CardPanel } from "@/components/cards";
import type { ArtworkPurpose } from "@/features/worlds/artwork-intake";
import { ContextArtworkUpload } from "@/features/worlds/context-artwork-upload";
import { importedSprite } from "./appearance-client";
import type { AppearanceTarget } from "./appearance-target";
import { BodyMatchedUpload } from "./context-sprite-upload";
import { IllustrationEditor } from "./illustration-editor";
import { BothFigures, LookEditor } from "./look-editor";
import { composeLook, figureOf, gearOn } from "./present-look";
import { RaceAppearancePanel } from "./race-appearance-panel";
import { allowedCategories, categoryNames, spriteCategories, type SpriteArtwork, type SpriteComponent } from "./sprite-artwork";
import { raceStartingLook, spriteAppearanceReferences, spriteReferenceKey, type AppearanceDraftCommand, type ModularAppearance, type RaceSpriteFoundation, type SpriteAppearance, type SpriteAppearanceSet } from "./sprite-appearance";
import { LibraryChooser, type LibraryAsset } from "./sprite-library-chooser";
import { useAppearanceDraft } from "./use-appearance-draft";
import styles from "./figures.module.css";

const empty: SpriteAppearanceSet = { version: 1, primary: null, forms: [] }, secondary = "st-button is-secondary";
type Panel = {
  actorId: string; subject: AppearanceTarget; disabled?: boolean; title?: string; equipmentVersion?: string;
  /** The Race and sex on a sheet that isn't saved yet. */ draftFoundation?: RaceSpriteFoundation | null; draftSex?: string;
  /** Keeps the changes with the sheet instead of saving them here. */ staged?: AppearanceDraftCommand; onStage?: (value: AppearanceDraftCommand) => void;
  creatureProfile?: { family: string; locomotion: SpriteArtwork["locomotion"] };
};

export function AppearancePanel(props: Panel) {
  return props.subject.kind === "race" ? <RaceAppearancePanel actorId={props.actorId} subject={props.subject} disabled={props.disabled} title={props.title} /> : <FigureAppearancePanel {...props} />;
}

/** How one Character, NPC or Creature looks: their usual look and the one in each form. */
function FigureAppearancePanel({ actorId, subject, disabled = false, title, equipmentVersion, draftFoundation, draftSex, staged, onStage, creatureProfile }: Panel) {
  const draft = useAppearanceDraft({ actorId, subject, version: equipmentVersion, start: resource => resource.document, also: [...draftFoundation?.looks.flatMap(({ look }) => spriteAppearanceReferences(look)) ?? [], ...staged?.document ? [...staged.document.primary ? spriteAppearanceReferences(staged.document.primary) : [], ...staged.document.forms.flatMap(({ artwork }) => spriteAppearanceReferences(artwork))] : []] });
  const { data, assets, remember } = draft, [shownForm, setShownForm] = useState("");
  const editable = data?.canEdit === true && !disabled && !draft.busy, creature = subject.kind === "creature", foundation = draftFoundation === undefined ? data?.foundation ?? null : draftFoundation;
  const current = staged ? staged.document : draft.draft, looks = current && "primary" in current ? current : empty;
  const change = (next: SpriteAppearanceSet) => data && onStage ? onStage({ revision: data.revision, document: next }) : draft.setDraft(next);

  // Until somebody chooses a look, this is how they look.
  const standard = draftFoundation === undefined ? data?.standard?.primary ?? null : raceStartingLook(draftFoundation, draftSex);
  const usual = composeLook(looks.primary, assets) ? looks.primary : standard, form = data?.forms.find(({ key }) => key === shownForm), other = looks.forms.find(({ id, formKey }) => form ? formKey === form.key : id === shownForm);
  const shown: SpriteAppearance | null = form ? other?.artwork ?? null : other?.artwork ?? usual, base = composeLook(shown, assets) ?? (form?.suggested ? [form.suggested] : null);
  const body = base && figureOf(base), layers = base && body ? form || other ? base : [...base, ...gearOn(body, data?.equipped ?? [])] : null;
  const formFamily = form && (foundation?.forms.find(({ formKey }) => formKey === form.key)?.bodyFamily ?? form.suggested?.sprite.bodyFamily);
  const forms = (artwork: SpriteAppearance | null) => {
    const rest = looks.forms.filter(entry => entry !== other);
    return change({ ...looks, forms: artwork ? [...rest, other ? { ...other, artwork } : { id: crypto.randomUUID(), name: form!.name, formKey: form!.key, artwork }] : rest });
  };
  const choose = (next: SpriteAppearance | null) => form || other ? forms(next) : change({ ...looks, primary: next });
  const wholeFigure = (asset: LibraryAsset) => { remember([asset, ...asset.pictures ?? []]); choose(asset.sprite.kind === "body" ? { kind: "modular", body: asset.ref, components: [] } : { kind: "complete", artwork: asset.ref }); };
  const name = form?.name ?? other?.name ?? (creature ? "Usual figure" : "Usual look"), gear = form || other ? [] : data?.equipped ?? [], destination = title || (creature ? "This creature" : "This character or NPC");
  const saving = editable && !onStage && <div className="flex flex-wrap gap-2">
    <button type="button" className="st-button is-primary" disabled={!draft.changed} onClick={() => void draft.save()}>Save appearance</button>
    {draft.changed && <button type="button" className={secondary} onClick={() => { draft.reset(); setShownForm(""); }}>Reset choices</button>}
  </div>;
  const upload: ArtworkPurpose = form || other ? { kind: "form", family: formFamily ?? "unusual", locomotion: formFamily === "quadruped" ? "quadruped" : "walk" }
    : creature ? { kind: "creature", family: creatureProfile?.family ?? "unusual", locomotion: creatureProfile?.locomotion ?? "quadruped" }
    : foundation ? { kind: "body", family: foundation.bodyFamily, locomotion: "walk" } : { kind: "preset", family: "unusual", locomotion: "walk" };
  return <CardPanel className="grid gap-4">
    <header><h3 className="text-lg font-semibold">{creature ? "Creature default appearance" : "Appearance"}</h3>
      <p className="text-sm">{creature ? "This is how this Creature looks, on its page and on the map. NPCs made from it look the same until somebody changes them." : "Choose how this figure looks. Armor, weapons and other gear show by themselves as soon as they are equipped."}</p></header>
    {draft.error && <p role="alert">{draft.error}</p>}{draft.notice && <p role="status">{draft.notice}</p>}
    {!data ? !draft.error && <p role="status">Loading appearance…</p> : <>
      {(data.forms.length > 0 || looks.forms.some(({ formKey }) => !formKey)) && <div className={styles.tabs} role="group" aria-label="Form">
        {[{ key: "", name: creature ? "Usual figure" : "Usual look" }, ...data.forms, ...looks.forms.filter(({ formKey }) => !data.forms.some(({ key }) => key === formKey)).map(({ id, name }) => ({ key: id, name }))]
          .map(entry => <button key={entry.key} type="button" className={secondary} aria-pressed={shownForm === entry.key} onClick={() => setShownForm(entry.key)}>{entry.name}</button>)}
      </div>}
      <div className={styles.dresser}>
        <div className={styles.stand}>
          {layers ? <BothFigures layers={layers} label={name} subject={subject} resource={data} /> : <p>{form ? "This form has no picture yet." : subject.kind === "character" && data.isPlayerCharacter && !foundation ? "Choose a Race first. Then its looks appear here." : "No figure yet."}</p>}
          {looks.primary && !form && !other && usual !== looks.primary && <p role="status">The artwork that was chosen here is no longer available, so the usual look shows.</p>}
          {gear.some(({ artwork }) => artwork.length > 0) && body && <p className="text-sm">From their equipment: {gear.filter(({ artwork }) => gearOn(body, [{ artwork }]).length > 0).map(item => item.name).join(", ") || "nothing that fits this body"}.</p>}
          {gear.some(({ artwork }) => !artwork.length) && <details><summary>Equipped items without a picture yet ({gear.filter(({ artwork }) => !artwork.length).length})</summary><ul>{gear.filter(({ artwork }) => !artwork.length).map(item => <li key={item.itemId}>{item.name}</li>)}</ul></details>}
        </div>
        {editable && <div className={styles.choices}>
          {shown?.kind === "modular" && <LookEditor key={shownForm} actorId={actorId} look={shown} change={choose} starts={form || other ? [] : foundation?.looks ?? []} rules={form || other ? null : foundation} assets={assets} remember={remember} clothes />}
          {!form && !other && looks.primary && standard && <button type="button" className={`${secondary} justify-self-start`} onClick={() => change({ ...looks, primary: null })}>{creature ? "Use the figure that comes with Serrian Tide" : data.isPlayerCharacter || data.foundation ? "Use the Race’s starting look again" : "Look like its Creature again"}</button>}
          {form && other && <button type="button" className={`${secondary} justify-self-start`} onClick={() => forms(null)}>{form.suggested ? "Use the usual picture of this form again" : "Remove the picture of this form"}</button>}
          {!form && other && <OtherLook key={other.id} name={other.name} taken={looks.forms.map(entry => entry.name)} rename={next => change({ ...looks, forms: looks.forms.map(entry => entry === other ? { ...entry, name: next } : entry) })} remove={() => { forms(null); setShownForm(""); }} />}
          <OwnArtwork key={`own ${shownForm}`} actorId={actorId} destination={destination} upload={upload} allowOfficial={data.canPublish} choose={wholeFigure}
            kind={creature || form || foundation ? "complete" : "figure"} families={form && formFamily ? [formFamily] : undefined} look={shown?.kind === "modular" ? shown : null} rules={form || other ? null : foundation}
            body={shown?.kind === "modular" ? assets.get(spriteReferenceKey(shown.body)) ?? null : null} wear={(asset, look) => {
              remember([asset, ...asset.pictures ?? []]);
              const part = asset.sprite.kind === "layer" ? asset.sprite.component : undefined;
              choose({ ...look, components: [...look.components.filter(ref => { const worn = assets.get(spriteReferenceKey(ref))?.sprite; return worn?.kind !== "layer" || worn.component !== part; }), asset.ref] });
            }} />
          {!creature && usual && looks.forms.length < 12 && !form && !other && <button type="button" className={`${secondary} justify-self-start`} onClick={() => {
            const id = crypto.randomUUID(), names = new Set(looks.forms.map(entry => entry.name));
            let count = 1; while (names.has(`Other look ${count}`)) count++;
            change({ ...looks, forms: [...looks.forms, { id, name: `Other look ${count}`, artwork: usual }] }); setShownForm(id);
          }}>Keep another look beside this one</button>}
        </div>}
      </div>
      <IllustrationEditor actorId={actorId} subject={subject} data={data} chosen={looks.illustration} choose={illustration => change({ ...looks, illustration })} image={draft.image} editable={editable} destination={destination} saving={onStage ? "Save Character" : "Save appearance"} />
      {saving}
      {editable && onStage && <p className="text-sm">Use Save Character to keep these choices.</p>}
      {editable && <a className="text-sm underline" href="/artwork" target="_blank" rel="noreferrer">Manage my artwork</a>}
    </>}
  </CardPanel>;
}

function OtherLook({ name, taken, rename, remove }: { name: string; taken: readonly string[]; rename: (name: string) => void; remove: () => void }) {
  const [value, setValue] = useState(name), next = value.trim(), free = !!next && !taken.some(other => other !== name && other.toLowerCase() === next.toLowerCase());
  return <div className="flex flex-wrap items-end gap-2">
    <label>Name of this look <input className="st-control" maxLength={100} value={value} aria-invalid={!free} onChange={event => setValue(event.target.value)} onBlur={() => { if (!free) setValue(name); else if (next !== name) rename(next); }} /></label>
    <button type="button" className={secondary} onClick={remove}>Remove this look</button>
  </div>;
}

/** Somebody's own pictures, and whole figures from the library. */
function OwnArtwork({ actorId, destination, upload, allowOfficial, kind, families, body, look, rules, choose, wear }: {
  actorId: string; destination: string; upload: ArtworkPurpose; allowOfficial: boolean; kind: "complete" | "figure"; families?: readonly string[];
  body: Parameters<typeof BodyMatchedUpload>[0]["body"] | null; look: ModularAppearance | null; rules: RaceSpriteFoundation | null; choose: (asset: LibraryAsset) => void; wear: (asset: LibraryAsset, look: ModularAppearance) => void;
}) {
  const parts = (rules ? allowedCategories(rules.optionalComponents) : spriteCategories).filter((part): part is Exclude<SpriteComponent, "equipment"> => part !== "equipment"), [browsing, setBrowsing] = useState(false), [part, setPart] = useState<SpriteComponent>("hair"), chosen = parts.find(value => value === part) ?? parts[0];
  return <details><summary>{body ? "Use your own artwork" : "Use another figure"}</summary><div className="grid gap-3 py-2">
    <div className="flex flex-wrap items-start gap-2">
      <ContextArtworkUpload actorId={actorId} action={upload.kind === "body" ? "Upload body artwork" : "Upload a figure"} destination={destination} purpose={upload} allowOfficial={allowOfficial} onUploaded={uploaded => choose(importedSprite(uploaded))} />
      <button type="button" className={secondary} aria-expanded={browsing} onClick={() => setBrowsing(value => !value)}>Choose a whole figure</button>
    </div>
    {browsing && <LibraryChooser key={families?.join()} actorId={actorId} kind={kind} families={families} choose={asset => { choose(asset); setBrowsing(false); }} />}
    {body && look && chosen && <>
      <label>Upload a part <select className="st-control" value={chosen} onChange={event => setPart(event.target.value as SpriteComponent)}>{parts.map(value => <option key={value} value={value}>{categoryNames[value]}</option>)}</select></label>
      <BodyMatchedUpload key={chosen} actorId={actorId} destination={destination} component={chosen} body={body} allowOfficial={allowOfficial} onUploaded={uploaded => wear(importedSprite(uploaded), look)} />
    </>}
  </div></details>;
}
