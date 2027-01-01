import { fitsBody, resolveSpriteComposition, spriteReferenceKey, type ResolvedSpriteArtwork, type SpriteAppearance, type SpriteAppearanceSet } from "./sprite-appearance";

type Gear = readonly { artwork: readonly ResolvedSpriteArtwork[] }[];
/** What is known about how somebody looks: what they chose, how they look without a choice, their forms and their gear. */
export type LookRecord = {
  document: object | null;
  standard: { primary: SpriteAppearance; assets: readonly ResolvedSpriteArtwork[] } | null;
  assets: readonly ResolvedSpriteArtwork[];
  forms: readonly { key: string; suggested: ResolvedSpriteArtwork | null }[];
  activeForm: string | null;
  equipped: Gear;
};

export const figureOf = (layers: readonly ResolvedSpriteArtwork[]) => layers.find(({ sprite }) => sprite.kind !== "layer");
/** The worn and held gear that was drawn for this body. */
export const gearOn = (body: ResolvedSpriteArtwork, equipped: Gear) => equipped.flatMap(entry => entry.artwork).filter(layer => fitsBody(layer, body));
export const knownArtwork = (assets: readonly ResolvedSpriteArtwork[]) => new Map(assets.map(asset => [spriteReferenceKey(asset.ref), asset]));

/** The layers of a look, or nothing if it has none or a part of it is gone. */
export function composeLook(look: SpriteAppearance | null | undefined, assets: ReadonlyMap<string, ResolvedSpriteArtwork>) {
  try { return look ? resolveSpriteComposition(look, assets) : null; } catch { return null; }
}

const known = ({ standard, assets, document }: LookRecord) => ({ assets: knownArtwork([...standard?.assets ?? [], ...assets]), document: document && "primary" in document ? document as SpriteAppearanceSet : null });

/** Somebody in one of their forms. */
export function lookInForm(record: LookRecord, key: string | null) {
  const { assets, document } = known(record), form = record.forms.find(entry => entry.key === key);
  return form ? composeLook(document?.forms.find(({ formKey }) => formKey === form.key)?.artwork, assets) ?? (form.suggested ? [form.suggested] : null) : null;
}

/** Somebody as they are right now: in their form, or dressed with their gear. */
export function presentLook(record: LookRecord) {
  const inForm = lookInForm(record, record.activeForm);
  if (inForm) return inForm;
  const { assets, document } = known(record);
  const layers = composeLook(document?.primary, assets) ?? composeLook(record.standard?.primary, assets), body = layers && figureOf(layers);
  return layers && body ? [...layers, ...gearOn(body, record.equipped)] : null;
}
