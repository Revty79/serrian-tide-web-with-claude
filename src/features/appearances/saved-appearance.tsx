"use client";

import { useMemo, useState, type ReactNode } from "react";
import Image from "next/image";
import type { AppearanceTarget } from "./appearance-target";
import { appearanceUrl, layerImage, savedImage, useAppearance, type AppearanceResource } from "./appearance-client";
import { FigureView, Portrait } from "./figure-view";
import { figureOf, lookInForm, presentLook } from "./present-look";
import { sheetFigure } from "./sheet-figure";
import { SpritePicture, SpritePreview } from "./sprite-preview";
import type { SitePicture } from "./site-art";
import styles from "./figures.module.css";

/** How a Character or Creature looks right now: in their form, or with what they wear and hold. */
export function SavedAppearance({ actorId, subject, fallback = null, thumbnail, controls, characterSheet, hitNumbers, equipmentVersion }: { actorId: string; subject: AppearanceTarget; fallback?: ReactNode; thumbnail?: boolean; controls?: boolean; characterSheet?: boolean; /** Shows where each result of a hit lands. Only a person has these places. */ hitNumbers?: boolean; equipmentVersion?: string }) {
  const resource = useAppearance(actorId, subject, equipmentVersion), [numbers, setNumbers] = useState(true);
  const { kind, id } = subject;
  const look = useMemo(() => {
    const layers = resource && presentLook(resource);
    return layers ? { layers: layers.map(layer => ({ ...layer, imageUrl: layerImage(layer, { kind, id }, resource) })), figure: sheetFigure(layers) } : null;
  }, [resource, kind, id]);
  if (!resource || !look) return fallback;
  const { layers, figure } = look, form = resource.forms.find(({ key }) => key === resource.activeForm), label = form ? `Saved look, in ${form.name}` : "Saved look";
  if (thumbnail) return figure ? <span className={styles.portrait}><Portrait figure={figure} label={label} /></span>
    : <SpritePicture thumbnail src={`${appearanceUrl(subject)}&figure=small&revision=${resource.revision}`} framePixels={figureOf(layers)!.slicing.framePixels} label={label} />;
  const unseen = controls ? resource.equipped.filter(item => item.artwork.length === 0) : [];
  const onMap = <SpritePreview layers={layers} label={figure ? "On the map" : label} controls={controls} characterSheet={characterSheet && !figure} />;
  return <div className={styles.saved} data-sheet={characterSheet || undefined}>
    {figure ? <>
      <FigureView figure={figure} label={label} numbers={hitNumbers && numbers} className={styles.whole} />
      {hitNumbers && figure.hits && <label className={styles.toggle}><input type="checkbox" checked={numbers} onChange={event => setNumbers(event.target.checked)} /> Show hit numbers</label>}
      {characterSheet ? <details><summary>On the map</summary>{onMap}</details> : onMap}
    </> : onMap}
    {form && <p className="text-sm">This is how {form.name} looks. Worn and held gear shows again in the usual body.</p>}
    {unseen.length > 0 && <details><summary>Equipped items without a picture yet ({unseen.length})</summary><ul>{unseen.map(item => <li key={item.itemId}>{item.name}</li>)}</ul></details>}
    {hitNumbers && !figure?.hits && <details><summary>Show numbered hit-location diagram</summary>{fallback}</details>}
  </div>;
}

/** How somebody looks in one of their forms, for the pages that only tell about it. */
export function FormPicture({ actorId, subject, formKey, name }: { actorId: string; subject: AppearanceTarget; formKey: string; name: string }) {
  const resource = useAppearance(actorId, subject), layers = resource && lookInForm(resource, formKey), figure = layers && sheetFigure(layers);
  if (!layers) return null;
  return figure ? <FigureView figure={figure} label={name} className={styles.form} /> : <SpritePreview layers={layers.map(layer => ({ ...layer, imageUrl: layerImage(layer, subject, resource) }))} label={name} />;
}

export function Illustration({ art, src }: { art: NonNullable<AppearanceResource["illustration"]>; src: string }) {
  return <Image unoptimized className="h-auto max-h-56 w-auto max-w-full rounded-md object-contain" src={src} alt={art.name} width={art.width} height={art.height} />;
}

/** The picture that comes with the site, until somebody uploads one. */
export function StandardPicture({ picture, note }: { picture: SitePicture; note?: string }) {
  return <><Image className="h-auto max-h-56 w-auto max-w-full self-start justify-self-start object-contain" src={picture.src} alt={picture.name} width={picture.width} height={picture.height} />{note && <p className="text-sm">{note}</p>}</>;
}
export const ownPictureNote = "This picture comes with Serrian Tide. Upload one to use your own instead.";

export function SavedIllustration({ actorId, subject }: { actorId: string; subject: AppearanceTarget }) {
  const saved = useAppearance(actorId, subject);
  return saved?.illustration ? <Illustration art={saved.illustration} src={savedImage(subject, saved.revision, saved.illustration.ref)} /> : saved?.picture ? <StandardPicture picture={saved.picture} /> : null;
}
