"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { ENCOUNTER_TYPES } from "@/features/tabletop-operations/encounter-foundation";
import { Adder, Amount, Button, Check, FactValue, Field, Select, matches } from "./fields";
import { CARD_KINDS, bringsCreatures, newCard, newKey, newScene, type Card, type Draft, type Fact, type Scene } from "./model";
import type { Library } from "./service";

type Choices = Library["choices"];
type Write = (change: (draft: Draft) => void) => void;
type Edit = (change: (scene: Scene) => void) => void;
const CARD_NAMES: Record<Card["kind"], string> = { handout: "Handout", check: "Check", shop: "Shop", group: "Creature group", reward: "Loot or reward", reinforcement: "Reinforcements", note: "Private note" };
const FACT_KINDS: Record<string, Fact["value"]> = { "Yes or no": false, Number: 0, Text: "" };
const named = (list: string[], none: string) => list.join(", ") || none;
const without = (list: string[], id: string) => list.filter(entry => entry !== id);
const switched = (list: string[], id: string, on: boolean) => on ? [...list, id] : without(list, id);

/** The story as a whole: what players may read, the cast and the facts. */
function Story({ draft, write }: { draft: Draft; write: Write }) {
  const [kind, setKind] = useState("Yes or no");
  return <>
    <Field label="Adventure title" value={draft.title} onChange={value => write(d => { d.title = value; })}/>
    <Field label="Player introduction" long help="Players only ever see this and your recommendations." value={draft.description} onChange={value => write(d => { d.description = value; })}/>
    <Field label="Player recommendations" long value={draft.players} onChange={value => write(d => { d.players = value; })}/>
    <details><summary>G.O.D. only: story and outcomes</summary>
      {([["introduction", "Opening narration"], ["objectives", "Objectives"], ["endings", "Possible endings"], ["notes", "Private notes"]] as const).map(([key, label]) =>
        <Field key={key} label={label} long value={draft[key]} onChange={value => write(d => { d[key] = value; })}/>)}
    </details>
    <details><summary>Recurring cast ({draft.cast.length})</summary>
      <p>One role can appear in several Scenes. When you use the adventure, choose which NPC plays it.</p>
      {draft.cast.map((role, i) => <article key={role.id} className="stt-entry">
        <Field label="Role" value={role.name} onChange={value => write(d => { d.cast[i].name = value; })}/>
        <Field label="Private portrayal" long value={role.role} onChange={value => write(d => { d.cast[i].role = value; })}/>
        <Button onClick={() => {
          const scenes = draft.scenes.filter(s => s.people.includes(role.id)).map(s => s.title);
          if (confirm(`Remove ${role.name} from the cast? They appear in: ${named(scenes, "no Scene")}.`)) write(d => { d.cast.splice(i, 1); for (const s of d.scenes) s.people = without(s.people, role.id); });
        }}>Remove role</Button>
      </article>)}
      <Adder label="New role">{(name, blocked, done) => <Button disabled={blocked} onClick={() => { write(d => { d.cast.push({ id: newKey(), name, role: "" }); }); done(); }}>Add to cast</Button>}</Adder>
    </details>
    <details><summary>Adventure facts ({draft.facts.length})</summary>
      <p>G.O.D. only. Every playthrough starts with these values, and you change them by hand as the story unfolds.</p>
      {draft.facts.map((fact, i) => <div className="ad-row" key={fact.id}>
        <FactValue fact={fact} onChange={value => write(d => { d.facts[i].value = value; })}/>
        <Button onClick={() => { if (confirm(`Remove ${fact.name}? Sessions you already prepared keep it.`)) write(d => { d.facts.splice(i, 1); }); }}>Remove fact</Button>
      </div>)}
      <Adder label="New fact" help="For example: Merchant rescued" max={80} taken={draft.facts.map(fact => fact.name.toLowerCase())}>{(name, blocked, done) => <>
        <Select label="What it holds" value={kind} options={Object.keys(FACT_KINDS).map(title => ({ id: title, title }))} onChange={setKind}/>
        <Button disabled={blocked} onClick={() => { write(d => { d.facts.push({ id: newKey(), name, value: FACT_KINDS[kind] }); }); done(); }}>Add fact</Button>
      </>}</Adder>
    </details>
  </>;
}

const CARD_TEXT: Partial<Record<Card["kind"], [label: string, help?: string]>> = {
  handout: ["Handout text"],
  check: ["Skill or attribute, and difficulty", "A reminder for you. Call the check at the table."],
  shop: ["Shop setup", "A reminder for you. No stock or purchases are copied. Choose the shop when you use the adventure."],
};
function CardForm({ entry, index, scene, choices, edit }: { entry: Card; index: number; scene: Scene; choices: Choices; edit: Edit }) {
  const [search, setSearch] = useState("");
  const put = (change: Partial<Card>) => edit(s => { Object.assign(s.cards[index], change); });
  const creatures = bringsCreatures(entry), reward = entry.kind === "reward", kind = CARD_NAMES[entry.kind];
  const list = creatures ? choices.creatures : choices.items, chosen = creatures ? entry.creature : entry.item, [text, help] = CARD_TEXT[entry.kind] ?? ["Description"];
  return <details>
    <summary>{kind}: {entry.title || "Untitled"}</summary>
    <Field label="Title" value={entry.title} onChange={title => put({ title })}/>
    {entry.image && <small>It has a picture.</small>}
    <Field label={text} help={help} long value={entry.body} onChange={body => put({ body })}/>
    <Field label="Private instructions" long max={4000} value={entry.instructions} onChange={instructions => put({ instructions })}/>
    {!!scene.encounters.length && <Select label="Encounter" none="No Encounter" value={entry.encounter} options={scene.encounters} onChange={value => put({ encounter: value || undefined })}/>}
    {(creatures || reward) && <>
      <Field label={creatures ? "Find a Creature" : "Find an Item"} value={search} onChange={setSearch}/>
      <Select label={creatures ? "Creature" : "Item"} none={creatures ? "Choose a Creature" : "No Item"} value={chosen}
        options={list.filter(option => option.id === chosen || matches(option.name, search)).map(option => ({ id: option.id, title: option.name }))}
        onChange={value => put({ [creatures ? "creature" : "item"]: Number(value) || undefined })}/>
      {chosen && !list.some(option => option.id === chosen) && <p role="alert">This Campaign doesn’t allow the one you chose. Choose another, or use the adventure in a Campaign that does.</p>}
      <div className="stt-grid">
        <Amount label="Quantity" min={1} max={100} value={entry.quantity} onChange={quantity => put({ quantity })}/>
        {reward && ([["credits", "Credits"], ["experience", "Experience"], ["fame", "Fame"], ["quintessence", "Quintessence"]] as const).map(([key, label]) =>
          <Amount key={key} label={label} value={entry[key]} onChange={value => put({ [key]: value })}/>)}
      </div>
    </>}
    <Button onClick={() => { if (confirm(`Remove ${entry.title || "this entry"} from this Scene?`)) edit(s => { s.cards.splice(index, 1); }); }}>Remove</Button>
  </details>;
}

function ScenePlan({ draft, scene, choices, edit }: { draft: Draft; scene: Scene; choices: Choices; edit: Edit }) {
  const [kind, setKind] = useState("handout"), others = draft.scenes.filter(s => s.id !== scene.id), { map } = scene;
  return <>
    <Field label="Scene title" value={scene.title} onChange={value => edit(s => { s.title = value; })}/>
    <div className="ad-pair">
      <Field label="Chapter (optional)" max={120} value={scene.chapter} onChange={value => edit(s => { s.chapter = value; })}/>
      <Field label="Location" max={500} value={scene.location} onChange={value => edit(s => { s.location = value; })}/>
    </div>
    <Check checked={scene.optional} onChange={optional => edit(s => { s.optional = optional; })}>Optional side Scene</Check>
    <Field label="Scene description" long value={scene.description} onChange={value => edit(s => { s.description = value; })}/>
    <Field label="G.O.D. only: Scene notes" long value={scene.notes} onChange={value => edit(s => { s.notes = value; })}/>
    <Select label="Published map" none="Play without a map" value={map?.map} options={choices.maps.map(m => ({ id: m.map, title: `${m.label}, version ${m.revision}` }))}
      onChange={value => edit(s => { s.map = choices.maps.find(m => m.map === value); })}/>
    {map && !choices.maps.some(m => m.map === map.map && m.revision === map.revision) && <div className="ad-row">
      <p role="alert">{map.label}, version {map.revision}, isn’t published to this Campaign.</p><Button onClick={() => edit(s => { s.map = undefined; })}>Remove this map</Button></div>}
    <details><summary>Routes ({scene.routes.length}) and cast ({scene.people.length})</summary>
      <p>Where the story may go from here. Choose as many as you like, and lead back to earlier Scenes if you want.</p>
      {others.map(s => <Check key={s.id} checked={scene.routes.includes(s.id)} onChange={on => edit(x => { x.routes = switched(x.routes, s.id, on); })}>Route to {s.title}</Check>)}
      {!others.length && <small>Add another Scene first.</small>}
      <b>Who appears here</b>
      {draft.cast.map(role => <Check key={role.id} checked={scene.people.includes(role.id)} onChange={on => edit(s => { s.people = switched(s.people, role.id, on); })}>{role.name}</Check>)}
      {!draft.cast.length && <small>Add roles under Story and facts first.</small>}
    </details>
    {scene.encounters.map((encounter, i) => <details key={encounter.id}><summary>Encounter: {encounter.title || "Untitled"}</summary>
      <Field label="Encounter title" value={encounter.title} onChange={value => edit(s => { s.encounters[i].title = value; })}/>
      <Select label="Encounter type" value={encounter.type} options={ENCOUNTER_TYPES.map(type => ({ id: type, title: type.slice(0, 1).toUpperCase() + type.slice(1) }))} onChange={value => edit(s => { s.encounters[i].type = value as typeof encounter.type; })}/>
      <Field label="Encounter description" long value={encounter.description} onChange={value => edit(s => { s.encounters[i].description = value; })}/>
      <Field label="Private Encounter notes" long value={encounter.notes} onChange={value => edit(s => { s.encounters[i].notes = value; })}/>
      <Button onClick={() => {
        const linked = scene.cards.filter(entry => entry.encounter === encounter.id).map(entry => entry.title);
        if (confirm(`Remove ${encounter.title || "this Encounter"}? These lose their Encounter: ${named(linked, "none")}.`)) edit(s => {
          s.encounters.splice(i, 1); for (const entry of s.cards) if (entry.encounter === encounter.id) delete entry.encounter;
        });
      }}>Remove Encounter</Button>
    </details>)}
    {scene.cards.map((entry, index) => <CardForm key={entry.id} {...{ entry, index, scene, choices, edit }}/>)}
    <div className="stt-entry"><Adder label="Add to this Scene">{(name, blocked, done) => <>
      <Select label="What it is" value={kind} options={[...CARD_KINDS.map(id => ({ id, title: CARD_NAMES[id] })), { id: "encounter", title: "Encounter" }]} onChange={setKind}/>
      <Button disabled={blocked} onClick={() => {
        edit(s => { if (kind === "encounter") s.encounters.push({ id: newKey(), title: name, type: "combat", description: "", notes: "" }); else s.cards.push(newCard(kind as Card["kind"], name)); });
        done();
      }}><Plus size={15}/> Add</Button>
    </>}</Adder></div>
  </>;
}

/** The whole draft: its Scenes beside the one being written. */
export function Outline({ draft, choices, write }: { draft: Draft; choices: Choices; write: Write }) {
  const [current, focus] = useState(""), index = draft.scenes.findIndex(s => s.id === current), scene = draft.scenes[index];
  const move = (by: number) => write(d => { const [moved] = d.scenes.splice(index, 1); d.scenes.splice(index + by, 0, moved); });
  return <div className="ad-outline">
    <aside>
      <button type="button" className="st-button" aria-pressed={!scene} onClick={() => focus("")}>Story and facts</button>
      <Select label="Starting Scene" none="Choose later" value={draft.start} options={draft.scenes} onChange={value => write(d => { d.start = value || undefined; })}/>
      {draft.scenes.map((s, i) => <button key={s.id} type="button" className="st-button ad-scene" aria-pressed={s.id === current} onClick={() => focus(s.id)}>
        {s.chapter && <small>{s.chapter}</small>}{i + 1}. {s.title || "Untitled"}{(s.optional || draft.start === s.id) && <small>{[draft.start === s.id && "Start", s.optional && "Optional"].filter(Boolean).join(", ")}</small>}
      </button>)}
      <Adder label="New Scene">{(name, blocked, done) => <Button disabled={blocked} onClick={() => {
        const created = newScene(name); write(d => { d.scenes.push(created); d.start ??= created.id; }); focus(created.id); done();
      }}><Plus size={15}/> Add Scene</Button>}</Adder>
    </aside>
    <section className="ad-flow">{scene ? <>
      <div className="ad-row"><h4>Scene {index + 1}</h4>
        <Button label="Move this Scene up" disabled={!index} onClick={() => move(-1)}><ArrowUp size={15}/></Button>
        <Button label="Move this Scene down" disabled={index === draft.scenes.length - 1} onClick={() => move(1)}><ArrowDown size={15}/></Button>
        <Button onClick={() => {
          const from = draft.scenes.filter(s => s.routes.includes(current)).map(s => s.title);
          if (confirm(`Remove ${scene.title} with everything in it? Routes lead here from: ${named(from, "no other Scene")}.${draft.start === current ? " It is the starting Scene." : ""}`)) {
            write(d => { d.scenes.splice(index, 1); if (d.start === current) delete d.start; for (const s of d.scenes) s.routes = without(s.routes, current); }); focus("");
          }
        }}>Remove Scene</Button></div>
      <ScenePlan key={current} draft={draft} scene={scene} choices={choices} edit={change => write(d => change(d.scenes[index]))}/>
    </> : <Story draft={draft} write={write}/>}</section>
  </div>;
}
