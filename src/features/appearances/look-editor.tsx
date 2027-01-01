"use client";

import { useEffect, useMemo, useState } from "react";
import { artworkApi } from "@/features/worlds/artwork-client";
import { FigureView } from "./figure-view";
import { layerImage, type AppearanceResource } from "./appearance-client";
import type { AppearanceTarget } from "./appearance-target";
import { composeLook, figureOf, knownArtwork } from "./present-look";
import { sheetFigure, type SheetFigure } from "./sheet-figure";
import { allowedCategories, categoryNames, spriteRegistration, type SpriteComponent } from "./sprite-artwork";
import { chosenDye, fitsRace, matchingDyes, spriteReferenceKey, type AppearanceRules, type ModularAppearance, type ResolvedSpriteArtwork } from "./sprite-appearance";
import { dyesFor, dyeSwatch, type SpriteDye, type SpriteDyeGroup } from "./sprite-dyes";
import { libraryImage, type LibraryAsset } from "./sprite-library-chooser";
import { SpritePicture, SpritePreview } from "./sprite-preview";
import styles from "./figures.module.css";

/** Both pictures of a figure: the realistic one, and the one that walks on the map. */
export function BothFigures({ layers, label, subject, resource }: { layers: readonly ResolvedSpriteArtwork[]; label: string; subject?: AppearanceTarget; resource?: AppearanceResource }) {
  const figure = useMemo(() => sheetFigure(layers), [layers]), body = figureOf(layers);
  return <div className={styles.both}>
    {figure && <figure><FigureView figure={figure} label={label} className={styles.whole} /><figcaption>{body?.sprite.kind === "complete" ? "Up close" : "On the character sheet"}</figcaption></figure>}
    <figure><SpritePreview key={body && spriteReferenceKey(body.ref)} layers={layers.map(layer => ({ ...layer, imageUrl: layerImage(layer, subject, resource) }))} label={`${label}, on the map`} controls /><figcaption>On the map</figcaption></figure>
  </div>;
}

const groups: readonly { name: string; parts: readonly SpriteComponent[] }[] = [
  { name: "Hair", parts: ["hair", "eyebrows"] },
  { name: "Beard", parts: ["facial-hair"] },
  { name: "Clothes", parts: ["clothing", "legwear", "footwear", "gloves", "belt", "outerwear", "headwear", "armor", "accessory"] },
  { name: "Features", parts: ["coloration", "markings", "eyes", "ears", "horns", "crest", "tail", "wings", "behind"] },
];
export const clothing = groups[2].parts;

const readPieces = (actorId: string, body: ResolvedSpriteArtwork, rules: AppearanceRules | null, offset = 0, found: LibraryAsset[] = []): Promise<LibraryAsset[]> => {
  const query = new URLSearchParams({ kind: "layer", gear: "no", family: body.sprite.bodyFamily, alignment: body.sprite.alignment, search: "", offset: String(offset) }), fits = spriteRegistration(body.sprite, body);
  return artworkApi<{ assets: LibraryAsset[]; hasMore: boolean }>(actorId, `/api/appearances/library?${query}`).then(({ assets, hasMore }) => {
    const pieces = [...found, ...assets.filter(({ sprite, canUse, ...sheet }) => canUse && sprite.kind === "layer" && spriteRegistration(sprite, sheet) === fits && (!rules || fitsRace(sprite, rules) && allowedCategories(rules.optionalComponents).includes(sprite.component)))];
    return hasMore && offset < 240 ? readPieces(actorId, body, rules, offset + 24, pieces) : pieces;
  });
};
const withPictures = (pieces: readonly LibraryAsset[]) => pieces.flatMap(piece => [piece, ...piece.pictures ?? []]);
const partOf = (asset: ResolvedSpriteArtwork | undefined) => asset?.sprite.kind === "layer" ? asset.sprite.component : undefined;

/** The place on the figure where a piece of this kind can be seen best. */
function viewOf(part: SpriteComponent, { hits, face, box }: SheetFigure) {
  if (!hits) return box;
  const [, chestY] = hits[9], [, groinY] = hits[7], [, shinY] = hits[3], unit = groinY - chestY, square = (y: number, size: number) => ({ x: 230 - size / 2, y: y - size / 2, width: size, height: size });
  switch (part) {
    case "clothing": case "armor": case "accessory": return square((chestY + groinY) / 2, unit * 2.3);
    case "legwear": return square((groinY + shinY) / 2, unit * 1.9);
    case "footwear": return square(Math.min(850 - unit * .5, shinY + unit * .35), unit);
    case "gloves": return square(groinY, unit * 1.9);
    case "belt": return square((hits[8][1] + groinY) / 2, unit * 1.2);
    case "outerwear": return square((chestY + shinY) / 2 - unit * .3, unit * 3.4);
    case "tail": case "wings": case "behind": case "coloration": case "markings": return box;
    default: return { x: face.x - 25, y: face.y - 15, width: face.width + 50, height: face.height + 50 };
  }
}

/** Choosing the body, hair, beard, clothes and colors of somebody. What is chosen shows at once. */
export function LookEditor({ actorId, look, change, starts, rules, assets, remember, clothes }: {
  actorId: string; look: ModularAppearance; change: (look: ModularAppearance) => void;
  /** Ready looks to begin from, such as a man and a woman. */ starts: readonly { name: string; look: ModularAppearance }[];
  rules: AppearanceRules | null; assets: ReadonlyMap<string, ResolvedSpriteArtwork>; remember: (pieces: readonly ResolvedSpriteArtwork[]) => void;
  /** Whether clothes can be chosen here too. */ clothes: boolean;
}) {
  const bodyKey = spriteReferenceKey(look.body), body = assets.get(bodyKey), [loaded, setLoaded] = useState<{ bodyKey: string; pieces: LibraryAsset[] }>(), [error, setError] = useState(""), [open, setOpen] = useState("");
  const categories = rules?.optionalComponents.join(" ");
  useEffect(() => {
    let active = true;
    if (body) void readPieces(actorId, body, rules).then(pieces => { if (active) { setLoaded({ bodyKey, pieces }); setError(""); } }, failure => { if (active) setError(failure.message); });
    return () => { active = false; };
    // The body and the allowed kinds decide what fits, and both have a stable name.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actorId, bodyKey, !body, rules?.bodyFamily, categories]);
  const pieces = loaded?.bodyKey === bodyKey ? loaded.pieces : undefined, known = new Map([...assets, ...knownArtwork(withPictures(pieces ?? []))]);
  const wornOf = (part: SpriteComponent) => look.components.find(ref => partOf(known.get(spriteReferenceKey(ref))) === part);
  const choose = (next: ModularAppearance) => change(matchingDyes(next, known) as ModularAppearance);

  function wear(part: SpriteComponent, piece: LibraryAsset | null) {
    if (piece) remember(withPictures([piece]));
    const others = look.components.filter(ref => partOf(known.get(spriteReferenceKey(ref))) !== part);
    choose({ ...look, components: piece ? [...others, piece.ref] : others });
  }
  /** Another body keeps the same hair and clothes, as far as they were drawn for it. An untouched look changes as a whole. */
  async function become(start: { look: ModularAppearance }) {
    const same = (a: ModularAppearance, b: ModularAppearance) => JSON.stringify([a.body, a.components, a.dyes ?? {}]) === JSON.stringify([b.body, b.components, b.dyes ?? {}]), next = assets.get(spriteReferenceKey(start.look.body));
    if (!next || starts.some(entry => same(entry.look, look))) return change(start.look);
    try {
      const fitting = await readPieces(actorId, next, rules), kept = look.components.flatMap(ref => {
        const piece = known.get(spriteReferenceKey(ref)), match = fitting.find(other => partOf(other) === partOf(piece) && other.name === piece?.name);
        return match ? [match] : [];
      });
      remember(withPictures(kept));
      change(matchingDyes({ ...look, body: start.look.body, components: kept.map(({ ref }) => ref) }, new Map([...known, ...knownArtwork(kept)])) as ModularAppearance);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "That body couldn't be loaded. Try again."); }
  }
  const offered = [
    ...(starts.length > 1 || body?.sprite.kind === "body" && body.sprite.dyeGroup ? [{ name: "Body", parts: [] as readonly SpriteComponent[] }] : []),
    ...groups.filter(({ parts }) => (clothes || parts !== clothing) && parts.some(part => pieces?.some(piece => partOf(piece) === part) || wornOf(part))),
  ];
  const shown = offered.find(({ name }) => name === open) ?? offered[0];
  if (!body) return <p role="status">Loading this look…</p>;
  const color = (place: "body" | SpriteComponent, asset: ResolvedSpriteArtwork | undefined, label: string) => {
    const group = asset && asset.sprite.kind !== "complete" ? asset.sprite.dyeGroup : undefined;
    return group && <Colors key={place} group={group} label={label} value={chosenDye(asset!.sprite, look.dyes)!} choose={dye => choose({ ...look, dyes: { ...look.dyes, [place]: dye } })} />;
  };
  return <div className={styles.editor}>
    {error && <p role="alert">{error}</p>}
    <div className={styles.tabs} role="group" aria-label="What to change">{offered.map(({ name }) => <button key={name} type="button" className="st-button is-secondary" aria-pressed={shown?.name === name} onClick={() => setOpen(name)}>{name}</button>)}</div>
    {!pieces && !error && <p role="status">Loading the choices…</p>}
    {shown?.name === "Body" && <section aria-label="Body">
      {starts.length > 1 && <div className={styles.cards}>{starts.map(start => {
        const layers = composeLook(start.look, known), figure = layers && sheetFigure(layers), current = spriteReferenceKey(start.look.body) === bodyKey;
        return <button key={start.name} type="button" className={styles.card} data-tall aria-pressed={current} onClick={() => void (current || become(start))}>
          {figure ? <FigureView figure={figure} label="" view={{ x: 0, y: 0, width: 460, height: 880 }} /> : <SpritePicture src={libraryImage(start.look.body, undefined, true)} framePixels={body.slicing.framePixels} />}<span>{start.name}</span></button>;
      })}</div>}
      {color("body", body, "Skin")}
    </section>}
    {shown?.parts.map(part => {
      const options = pieces?.filter(piece => partOf(piece) === part) ?? [], worn = wornOf(part), chosen = worn && known.get(spriteReferenceKey(worn)), dye = look.dyes?.[part] ?? (part === "facial-hair" || part === "eyebrows" ? look.dyes?.hair : undefined);
      if (!options.length && !worn) return null;
      return <section key={part} aria-label={categoryNames[part]}>
        {shown.parts.length > 1 && <h5>{categoryNames[part]}</h5>}
        <div className={styles.cards}>
          <button type="button" className={styles.card} aria-pressed={!worn} onClick={() => wear(part, null)}><span className={styles.none} aria-hidden="true">–</span><span>None</span></button>
          {options.map(piece => {
            const layers = composeLook(matchingDyes({ kind: "modular", body: look.body, components: [piece.ref], ...(dye ? { dyes: { [part]: dye } } : {}) }, known), known), figure = piece.site?.sheet && layers && sheetFigure(layers);
            return <button key={spriteReferenceKey(piece.ref)} type="button" className={styles.card} aria-pressed={!!worn && spriteReferenceKey(worn) === spriteReferenceKey(piece.ref)} onClick={() => wear(part, piece)}>
              {figure ? <FigureView figure={figure} label="" view={viewOf(part, figure)} /> : <SpritePicture src={libraryImage(piece.ref, chosenDye(piece.sprite, look.dyes), true)} framePixels={piece.slicing.framePixels} />}<span>{piece.name}</span></button>;
          })}
        </div>
        {color(part, chosen, chosen?.name ?? categoryNames[part])}
      </section>;
    })}
  </div>;
}

/** The ready colors of a piece, and any other. */
function Colors({ group, label, value, choose }: { group: SpriteDyeGroup; label: string; value: SpriteDye; choose: (dye: SpriteDye) => void }) {
  const [own, setOwn] = useState<string>();
  // The color window reports every move of the mouse. Only the color somebody stops at is drawn.
  useEffect(() => {
    if (!own) return;
    const timer = window.setTimeout(() => { choose(own); setOwn(undefined); }, 300);
    return () => window.clearTimeout(timer);
  });
  return <div className={styles.colors} role="group" aria-label={`${label}, color`}>
    {dyesFor(group).map(({ key, name, tones }) => <button key={key} type="button" title={name} aria-label={name} aria-pressed={value === key} style={{ background: tones[1] }} onClick={() => choose(key)} />)}
    <label>Any color <input type="color" value={own ?? dyeSwatch(group, value)} onChange={event => setOwn(event.target.value.toLowerCase())} /></label>
  </div>;
}
