"use client";

import { useState } from "react";
import { CardPanel } from "@/components/cards";
import { GuidedField } from "@/components/field-guidance";
import { ContextArtworkUpload, type ContextArtworkResult } from "@/features/worlds/context-artwork-upload";
import { importedSprite, type AppearanceResource } from "./appearance-client";
import type { AppearanceTarget } from "./appearance-target";
import { BodyMatchedUpload } from "./context-sprite-upload";
import { IllustrationEditor } from "./illustration-editor";
import { BothFigures, clothing, LookEditor } from "./look-editor";
import { composeLook } from "./present-look";
import { StandardPicture } from "./saved-appearance";
import { spriteBodyFamilies } from "./sprite-artwork-editor";
import { allowedCategories, categoryNames, chooseCategory, raceCategories, spriteCategories, spriteRegistration, type SpriteComponent } from "./sprite-artwork";
import { spriteReferenceKey, type RaceSpriteFoundation, type ResolvedSpriteArtwork } from "./sprite-appearance";
import { LibraryChooser } from "./sprite-library-chooser";
import { useAppearanceDraft, type AppearanceDraft } from "./use-appearance-draft";
import styles from "./figures.module.css";

type Form = AppearanceResource["forms"][number];
type FormArt = { form: Form; foundation: RaceSpriteFoundation; draft: AppearanceDraft; actorId: string; editable: boolean };
/** The Race as it is saved, or as it comes with the site. */
const begin = ({ foundation, document, revision }: AppearanceResource) => foundation && (!revision || document && !("bodyFamily" in document)) ? { ...foundation, illustration: document?.illustration } : document;
const secondary = "st-button is-secondary";
const sexes = { m: "Men", f: "Women" } as const;

/** What a Race offers: its bodies, its forms, and whatever else fits it. Clothes, armor and weapons belong to a Character. */
export function RaceAppearancePanel({ actorId, subject, disabled = false, title }: { actorId: string; subject: AppearanceTarget; disabled?: boolean; title?: string }) {
  const draft = useAppearanceDraft({ actorId, subject, start: begin }), { data, setDraft, assets, busy, remember, image } = draft;
  const [shape, setShape] = useState(""), [adding, setAdding] = useState(false), [part, setPart] = useState<SpriteComponent>("hair"), [uploadForm, setUploadForm] = useState("");
  const race = draft.draft && "bodyFamily" in draft.draft ? draft.draft : null, editable = data?.canEdit === true && !disabled && !busy, destination = title || "This race";
  const change = (patch: Partial<RaceSpriteFoundation>) => race && setDraft({ ...race, ...patch });

  function changeBodyFamily(value: string) {
    const next = value.trim(), illustration = draft.draft?.illustration;
    if (next === race?.bodyFamily) return;
    setShape("");
    setDraft(next ? { version: 1, bodyFamily: next, looks: [], optionalComponents: race?.optionalComponents ?? [...spriteCategories], forms: race?.forms ?? [], illustration } : illustration ? { version: 1, illustration } : null);
  }
  function addRaceArt(uploaded: ContextArtworkResult) {
    if (!race) throw Error("Choose the race's body shape first.");
    remember([importedSprite(uploaded)]);
    change({ library: [...(race.library ?? []).filter(ref => spriteReferenceKey(ref) !== spriteReferenceKey(uploaded.ref)), uploaded.ref] });
  }
  function addLook(body: ResolvedSpriteArtwork) {
    if (!race) return;
    const names = new Set(race.looks.map(({ name }) => name.toLowerCase())), sex = /-f$/.test(body.sprite.alignment) ? "f" : /-m$/.test(body.sprite.alignment) ? "m" : undefined;
    let name = body.name.slice(0, 90);
    for (let i = 2; names.has(name.toLowerCase()); i++) name = `${body.name.slice(0, 90)} ${i}`;
    remember([body]); setAdding(false); setShape(name);
    change({ looks: [...race.looks, { name, ...(sex && !race.looks.some(entry => entry.sex === sex) ? { sex } : {}), look: { kind: "modular", body: body.ref, components: [] } }] });
  }
  const saving = editable && <div className="flex flex-wrap gap-2">
    <button type="button" className="st-button is-primary" disabled={!draft.changed} onClick={() => void draft.save()}>Save appearance</button>
    {draft.changed && <button type="button" className={secondary} onClick={draft.reset}>Reset choices</button>}
  </div>;
  const look = race?.looks.find(({ name }) => name === shape) ?? (data?.forms.some(({ key }) => key === shape) ? undefined : race?.looks[0]), form = look ? undefined : data?.forms.find(({ key }) => key === shape);
  const edit = (next: Partial<RaceSpriteFoundation["looks"][number]>) => { change({ looks: race!.looks.map(entry => entry === look ? { ...entry, ...next } : entry) }); if (next.name !== undefined) setShape(next.name); };
  const parts = race ? allowedCategories(race.optionalComponents).filter(value => !clothing.includes(value) && !["behind", "equipment"].includes(value)) : [], upload = parts.includes(part) ? part : parts[0];
  const formUpload = race?.forms.find(({ formKey }) => formKey === uploadForm);
  return <CardPanel className="grid gap-4">
    <header><h3 className="text-lg font-semibold">Race appearance</h3><p className="text-sm">Choose how people of this Race look, in each of their shapes. Clothes, armor and weapons are chosen for each Character.</p></header>
    {saving}
    {draft.error && <p role="alert">{draft.error}</p>}{draft.notice && <p role="status">{draft.notice}</p>}
    {!data ? !draft.error && <p role="status">Loading appearance…</p> : <>
      {race && <section className="grid gap-3 rounded-lg border border-[var(--st-border)] p-3" aria-label="Default starting look">
        <h4 className="font-semibold">Default starting look</h4>
        <p className="text-sm">A new Character starts with the look that fits them. Choose a shape to see it.</p>
        <div className={styles.tabs} role="group" aria-label="Shape">
          {race.looks.map(({ name }) => <button key={name} type="button" className={secondary} aria-pressed={look?.name === name} onClick={() => setShape(name)}>{name}</button>)}
          {data.forms.map(({ key, name }) => <button key={key} type="button" className={secondary} aria-pressed={form?.key === key} onClick={() => setShape(key)}>{name}</button>)}
        </div>
        {look ? <div className={styles.dresser}>
          <div className={styles.stand}><LookFigures draft={draft} subject={subject} layers={composeLook(look.look, assets)} label={look.name} /></div>
          {editable && <div className={styles.choices}>
            <LookEditor key={look.name} actorId={actorId} look={look.look} change={next => edit({ look: next })} starts={[]} rules={race} assets={assets} remember={remember} clothes={false} />
            <details><summary>Name and use of this look</summary><div className="flex flex-wrap items-end gap-3 py-2">
              <LookName key={look.name} name={look.name} taken={race.looks.map(({ name }) => name)} rename={name => edit({ name })} />
              <label>Used for <select className="st-control" value={look.sex ?? ""} onChange={event => edit({ sex: event.target.value === "m" || event.target.value === "f" ? event.target.value : undefined })}><option value="">Anyone</option>{Object.entries(sexes).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
              <button type="button" className={secondary} onClick={() => { change({ looks: race.looks.filter(entry => entry !== look) }); setShape(""); }}>Remove this look</button>
            </div></details>
          </div>}
        </div> : form ? <FormDefault form={form} foundation={race} draft={draft} actorId={actorId} editable={editable} /> : <p>No starting look yet.{editable && " Add one from the bodies that fit this shape."}</p>}
        {editable && race.looks.length < 12 && <button type="button" className={`${secondary} justify-self-start`} aria-expanded={adding} onClick={() => setAdding(value => !value)}>Add another body</button>}
        {editable && adding && <LibraryChooser key={race.bodyFamily} actorId={actorId} kind="body" families={[race.bodyFamily]} choose={addLook} />}
      </section>}
      <details open={!race}><summary>{race ? `Body shape · ${spriteBodyFamilies[race.bodyFamily as keyof typeof spriteBodyFamilies] ?? race.bodyFamily}` : "Choose a body shape"}</summary>
        <GuidedField label="Body shape" help="Choose the closest shape. It decides which bodies, hair and clothes fit this Race. Another shape removes the looks above.">
          <select aria-label="Body shape" className="st-control" disabled={!editable} value={race?.bodyFamily ?? ""} onChange={event => changeBodyFamily(event.target.value)}>
            <option value="">Choose a body shape</option>
            {Object.entries(spriteBodyFamilies).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            {race && !Object.hasOwn(spriteBodyFamilies, race.bodyFamily) && <option value={race.bodyFamily}>{race.bodyFamily}</option>}
          </select>
        </GuidedField>
        <details><summary>Advanced body naming</summary><label>Custom body name <input className="st-control" disabled={!editable} value={race?.bodyFamily ?? ""} onChange={event => changeBodyFamily(event.target.value)} /></label></details>
      </details>
      <datalist id="race-body-shapes">{Object.entries(spriteBodyFamilies).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</datalist>
      {race && data.forms.length > 0 && <details><summary>Default form sprites</summary><div className="grid gap-3 py-2">
        {data.forms.map(entry => <section key={entry.key} className="grid gap-2 rounded-lg border border-[var(--st-border)] p-3" aria-label={entry.name}>
          <h5 className="font-semibold">{entry.name}</h5><FormDefault form={entry} foundation={race} draft={draft} actorId={actorId} editable={editable} />
        </section>)}
      </div></details>}
      <IllustrationEditor actorId={actorId} subject={subject} data={data} chosen={draft.draft?.illustration} image={image} editable={editable} destination={destination} saving="Save appearance"
        choose={illustration => race ? change({ illustration }) : setDraft({ version: 1, illustration })} />
      {race && editable && <>
        <details><summary>Race artwork library</summary><div className="grid gap-2 py-2">
          <p className="text-sm">Add your own bodies and parts for this Race. Players can then choose them for their Character.</p>
          {(["Masculine", "Feminine", undefined] as const).map(presentation => <ContextArtworkUpload key={presentation ?? "variation"} actorId={actorId} destination={destination}
            action={presentation === "Masculine" ? "Add male body artwork" : presentation === "Feminine" ? "Add female body artwork" : "Add another body type"}
            purpose={{ kind: "body", family: race.bodyFamily, presentation, locomotion: "walk" }} allowOfficial={data.canPublish} onUploaded={addRaceArt} />)}
          {upload && <>
            <label>Artwork category <select className="st-control" aria-label="Race artwork category" value={upload} onChange={event => setPart(event.target.value as SpriteComponent)}>{parts.map(value => <option key={value} value={value}>{categoryNames[value]}</option>)}</select></label>
            <BodyMatchedUpload key={upload} actorId={actorId} family={race.bodyFamily} component={upload} destination={destination} allowOfficial={data.canPublish} onUploaded={addRaceArt} />
          </>}
          {race.forms.length > 0 && <label>Add artwork for a form <select className="st-control" value={uploadForm} onChange={event => setUploadForm(event.target.value)}>
            <option value="">Choose a form</option>{race.forms.map(({ formKey }) => <option key={formKey} value={formKey}>{data.forms.find(option => option.key === formKey)?.name ?? "Other form"}</option>)}
          </select></label>}
          {formUpload && <ContextArtworkUpload key={formUpload.formKey} actorId={actorId} destination={destination} action="Add form artwork"
            purpose={{ kind: "form", family: formUpload.bodyFamily, locomotion: formUpload.bodyFamily === "quadruped" ? "quadruped" : "walk" }} allowOfficial={data.canPublish} onUploaded={addRaceArt} />}
          {!!race.library?.length && <ul className="grid gap-2">{race.library.map(ref => {
            const art = assets.get(spriteReferenceKey(ref)), used = race.looks.some(entry => spriteReferenceKey(entry.look.body) === spriteReferenceKey(ref));
            return <li key={spriteReferenceKey(ref)} className="flex flex-wrap items-center gap-2">{art?.name ?? "Saved artwork"}
              {art?.sprite.kind === "body" && !used && race.looks.length < 12 && <button type="button" className={secondary} onClick={() => addLook(art)}>Make it a starting look</button>}
              <button type="button" className={secondary} onClick={() => change({ library: race.library!.filter(item => item !== ref) })}>Remove from race library</button></li>;
          })}</ul>}
        </div></details>
        <details><summary>Compatible appearance parts</summary><div className="grid gap-2 py-2">
          <p className="text-sm">What a Character of this Race may choose.</p>
          {raceCategories.map(value => <label key={value}><input type="checkbox" checked={race.optionalComponents.includes(value)} onChange={event => change({ optionalComponents: chooseCategory(race.optionalComponents, value, event.target.checked) })} /> {[...allowedCategories([value])].sort((a, b) => Number(b === value) - Number(a === value)).map(category => categoryNames[category]).join(" · ")}</label>)}
        </div></details>
        <a className="text-sm underline" href="/artwork" target="_blank" rel="noreferrer">Manage my artwork</a>
      </>}
      {saving}
    </>}
  </CardPanel>;
}

function LookFigures({ layers, label, draft, subject }: { layers: readonly ResolvedSpriteArtwork[] | null; label: string; draft: AppearanceDraft; subject: AppearanceTarget }) {
  return layers ? <BothFigures layers={layers} label={label} subject={subject} resource={draft.data} /> : <p role="status">This look needs artwork that isn’t available. Choose another.</p>;
}

/** A name counts when somebody is done typing, because every look needs a different one. */
function LookName({ name, taken, rename }: { name: string; taken: readonly string[]; rename: (name: string) => void }) {
  const [value, setValue] = useState(name), next = value.trim(), free = !!next && !taken.some(other => other !== name && other.toLowerCase() === next.toLowerCase());
  return <label>Name <input className="st-control" maxLength={100} value={value} aria-invalid={!free} onChange={event => setValue(event.target.value)} onBlur={() => { if (!free) setValue(name); else if (next !== name) rename(next); }} /></label>;
}

/** How everyone of this Race looks in one of its forms. */
function FormDefault({ form, foundation, draft, actorId, editable }: FormArt) {
  const [choosing, setChoosing] = useState(false), { assets } = draft, selected = foundation.forms.find(({ formKey }) => formKey === form.key), others = foundation.forms.filter(({ formKey }) => formKey !== form.key);
  const change = (next: RaceSpriteFoundation["forms"][number] | null) => draft.setDraft({ ...foundation, forms: next ? [...others, next] : others });
  const usual = selected?.defaultArtwork === undefined, art = usual ? form.suggested : selected?.defaultArtwork ? assets.get(spriteReferenceKey(selected.defaultArtwork)) : null;
  return <div className="grid gap-2">
    {art ? <BothFigures key={spriteRegistration(art.sprite, art)} layers={[art]} label={form.name} resource={draft.data} /> : form.picture && <StandardPicture picture={form.picture} />}
    <p>{art?.name ?? (selected?.defaultArtwork ? "Default artwork unavailable" : "No default sprite")}{usual && form.suggested ? " · comes with Serrian Tide" : ""}</p>
    {editable && <>
      <label>Body shape <input aria-label={`${form.name} body shape`} list="race-body-shapes" className="st-control" value={selected?.bodyFamily ?? ""} onChange={event => { const bodyFamily = event.target.value.trim(); change(bodyFamily ? { formKey: form.key, bodyFamily, defaultArtwork: null } : null); }} /></label>
      <div className="flex flex-wrap gap-2">
        {selected && <button type="button" className={secondary} aria-expanded={choosing} onClick={() => setChoosing(value => !value)}>Choose form default</button>}
        {form.suggested && !usual && <button type="button" className={secondary} onClick={() => { change({ formKey: form.key, bodyFamily: form.suggested!.sprite.bodyFamily }); setChoosing(false); }}>Use the picture that comes with Serrian Tide</button>}
        {selected && art && <button type="button" className={secondary} onClick={() => { change({ ...selected, defaultArtwork: null }); setChoosing(false); }}>Clear form default</button>}
      </div>
      {selected && choosing && <LibraryChooser key={selected.bodyFamily} actorId={actorId} kind="complete" families={[selected.bodyFamily]} choose={asset => { draft.remember([asset]); change({ ...selected, defaultArtwork: asset.ref }); setChoosing(false); }} />}
    </>}
  </div>;
}
