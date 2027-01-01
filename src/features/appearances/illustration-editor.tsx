"use client";

import { useState } from "react";
import { illustrationDimensions } from "@/features/map-rendering/artwork-package";
import { ContextArtworkUpload } from "@/features/worlds/context-artwork-upload";
import type { AppearanceResource } from "./appearance-client";
import type { AppearanceTarget } from "./appearance-target";
import { Illustration, ownPictureNote, StandardPicture } from "./saved-appearance";
import { spriteReferenceKey, type SpriteReference } from "./sprite-appearance";
import { libraryImage } from "./sprite-library-chooser";

/** The picture of a Race, Creature or Character that isn't a figure: somebody's own, or the one that comes with the site. */
export function IllustrationEditor({ actorId, subject, data, chosen, choose, image, editable, destination, saving }: {
  actorId: string; subject: AppearanceTarget; data: AppearanceResource; chosen: SpriteReference | null | undefined; choose: (ref: SpriteReference | null) => void;
  image: (ref: SpriteReference) => string; editable: boolean; destination: string; /** The button that keeps it. */ saving: string;
}) {
  const [uploaded, setUploaded] = useState<NonNullable<AppearanceResource["illustration"]>>(), [notice, setNotice] = useState("");
  const key = chosen && spriteReferenceKey(chosen), art = key ? [uploaded, data.illustration].find(option => option && spriteReferenceKey(option.ref) === key) : undefined;
  const label = subject.kind === "character" ? "Portrait" : "Illustration";
  return <section className="grid justify-items-start gap-2" aria-label={label}>
    <h4 className="font-semibold">{label}</h4>
    {art ? <Illustration art={art} src={art === uploaded ? libraryImage(art.ref) : image(art.ref)} /> : data.picture && <StandardPicture picture={data.picture} note={editable ? ownPictureNote : undefined} />}
    {editable && <ContextArtworkUpload actorId={actorId} destination={destination} action={`${art ? "Replace" : "Upload"} ${label.toLowerCase()}`} purpose={{ kind: "portrait", subject: subject.kind }} allowOfficial={data.canPublish}
      onUploaded={({ ref, asset }) => { setUploaded({ ref, name: asset.name, ...illustrationDimensions(asset.width, asset.height) }); choose(ref); setNotice(`Image added to your draft. Use ${saving} to keep it.`); }} />}
    {art && editable && <button type="button" className="st-button is-secondary justify-self-start" onClick={() => choose(null)}>Remove {label.toLowerCase()}</button>}
    {notice && <p role="status">{notice}</p>}
  </section>;
}
