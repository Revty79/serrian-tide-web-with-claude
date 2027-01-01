"use client";

import { useState } from "react";
import { CardPanel } from "@/components/cards";
import { artworkApi } from "@/features/worlds/artwork-client";
import { ContextArtworkUpload } from "@/features/worlds/context-artwork-upload";
import { appearanceUrl, importedSprite, layerImage, savedImage, useAppearance, type AppearanceResource } from "./appearance-client";
import { BodyMatchedUpload } from "./context-sprite-upload";
import { BothFigures } from "./look-editor";
import { Illustration, ownPictureNote, StandardPicture } from "./saved-appearance";
import { spriteRegistration, type SpriteArtwork } from "./sprite-artwork";
import { spriteReferenceKey, type SpriteReference } from "./sprite-appearance";
import { LibraryChooser, type LibraryAsset } from "./sprite-library-chooser";
import { SpritePreview } from "./sprite-preview";

/** An Item's picture, and how it looks on somebody who wears or holds it. */
export function EquipmentAppearancePanel({ actorId, itemId, name, equipment, inventoryOnly, disabled }: {
  actorId: string; itemId: number; name?: string; equipment?: Extract<SpriteArtwork, { kind: "layer" }>["equipment"]; inventoryOnly?: boolean; disabled?: boolean;
}) {
  const subject = { kind: "item" as const, id: itemId }, url = appearanceUrl(subject), read = useAppearance(actorId, subject);
  const [fresh, setFresh] = useState<AppearanceResource>(), [choosing, setChoosing] = useState(false), [saving, setSaving] = useState(false), [message, setMessage] = useState("");
  const data = fresh ?? read, document = data?.document, variants = document && "variants" in document ? document.variants : [], enabled = data?.canEdit && !disabled && !saving;
  async function save(next: SpriteReference[], illustration?: SpriteReference | null, retry = false) {
    if (!data || !enabled) {
      if (retry) throw Error("This item is no longer ready to change. Reopen it and try again.");
      return;
    }
    setSaving(true); setMessage("");
    try {
      await artworkApi(actorId, url, "POST", { revision: data.revision, document: { version: 1, variants: next, illustration } });
      setFresh(await artworkApi<AppearanceResource>(actorId, url));
      setChoosing(false); setMessage(illustration === undefined ? "Equipment artwork saved." : "Inventory image saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Equipment artwork could not be saved.");
      if (retry) {
        const current = await artworkApi<AppearanceResource>(actorId, url).catch(() => null);
        if (current) setFresh(current);
        throw error;
      }
    } finally { setSaving(false); }
  }
  function chooseEquipment(asset: LibraryAsset, retry = false) {
    const selected = asset.sprite.kind === "layer" ? asset.sprite.equipment : undefined;
    const next = variants.filter(ref => {
      const prior = data?.assets.find(candidate => spriteReferenceKey(candidate.ref) === spriteReferenceKey(ref));
      return !prior || prior.sprite.kind !== "layer" || prior.sprite.equipment?.slot !== selected?.slot || spriteRegistration(prior.sprite, prior) !== spriteRegistration(asset.sprite, asset);
    });
    return save([...next, asset.ref], undefined, retry);
  }
  return <CardPanel className="grid justify-items-start gap-3">
    <h3 className="text-lg font-semibold">Inventory image</h3>
    {data?.illustration && <Illustration art={data.illustration} src={savedImage(subject, data.revision, data.illustration.ref)} />}
    {data?.picture && <StandardPicture picture={data.picture} note={ownPictureNote} />}
    {data?.canEdit && !disabled && <ContextArtworkUpload actorId={actorId} action={data.illustration ? "Replace inventory image" : "Upload inventory image"} destination={name ?? "This item"}
      purpose={{ kind: "portrait", subject: "item" }} allowOfficial={data.canPublish} onUploaded={({ ref }) => save(variants, ref, true)} />}
    {enabled && data?.illustration && <button type="button" className="st-button is-secondary" onClick={() => void save(variants, null)}>Remove inventory image</button>}
    {message && <p role="status">{message}</p>}
    {!inventoryOnly && <>
      <h3 className="text-lg font-semibold">Equipped appearance</h3>
      {data && (data.worn.length > 0
        ? <><p>This is how it looks on somebody. It was drawn for every body shape, and shows as soon as they equip it.</p>
          <div className="flex flex-wrap gap-6">{data.worn.map(({ name: wearer, layers }) => <BothFigures key={wearer} layers={layers} label={`${name ?? "This item"} on a ${wearer.toLowerCase()}`} />)}</div></>
        : <p>{variants.length ? "Your artwork appears when a Character or NPC wears or holds the item." : "This item has no picture on a figure yet. You can add one. Choose the body it fits."}</p>)}
      {data?.canEdit && !disabled && <BodyMatchedUpload actorId={actorId} equipment={equipment ?? { slot: "main-hand", state: "wielded" }} destination={name ?? "This equipment"}
        allowOfficial={data.canPublish} onUploaded={uploaded => chooseEquipment(importedSprite(uploaded), true)} />}
      {variants.length > 0 && <ul className="grid gap-3">{variants.map(ref => {
        const key = spriteReferenceKey(ref), asset = data?.assets.find(layer => spriteReferenceKey(layer.ref) === key);
        return <li key={key} className="grid gap-2">
          <strong>{asset?.name ?? "Saved artwork unavailable"}</strong>
          {asset && <SpritePreview layers={[{ ...asset, imageUrl: layerImage(asset, subject, data) }]} label={asset.name} controls />}
          {enabled && <button type="button" className="st-button is-secondary justify-self-start" aria-label={`Remove equipped sprite ${asset?.name ?? "from this item"}`} onClick={() => void save(variants.filter(candidate => key !== spriteReferenceKey(candidate)))}>Remove equipped sprite</button>}
        </li>;
      })}</ul>}
      {enabled && <button type="button" className="st-button is-primary justify-self-start" aria-expanded={choosing} onClick={() => setChoosing(value => !value)}>Assign equipment artwork</button>}
      {enabled && choosing && <LibraryChooser actorId={actorId} kind="layer" gear filter={asset => !!asset.sprite.movementStandard} choose={asset => { void chooseEquipment(asset); }} />}
    </>}
    {enabled && <a className="underline" href="/artwork" target="_blank" rel="noreferrer">Manage my artwork</a>}
  </CardPanel>;
}
