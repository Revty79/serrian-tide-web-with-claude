"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { allSpriteDirections, exactSpriteClip, spriteAnimationLabel, spriteClip, spriteLayersForDirection, type SpriteArtwork, type SpriteDirection, type SpriteMotion, type SpriteSheetLayout } from "./sprite-artwork";
import { heldPlace, spriteRoom, type ResolvedSpriteArtwork } from "./sprite-appearance";
import { fitSpriteBounds, visibleSpriteBounds } from "./sprite-visible-bounds";
import styles from "./sprite-preview.module.css";

export type SpritePreviewLayer = Pick<SpriteSheetLayout, "slicing"> & Pick<ResolvedSpriteArtwork, "held"> & { name: string; sprite: SpriteArtwork; imageUrl: string };
const directionNames: Record<SpriteDirection, string> = {
  south: "Front", west: "Left", east: "Right", north: "Back",
  southwest: "Southwest", southeast: "Southeast", northwest: "Northwest", northeast: "Northeast",
};

// Hard pixels suit the small art. Larger art is always shown smaller than it is.
const smoothing = (framePixels: number) => framePixels > 128 ? { imageRendering: "auto" as const } : undefined;

/** One standing pose, for lists. It doesn't load a whole sheet. */
export function SpritePicture({ src, framePixels, label = "", thumbnail }: { src: string; framePixels: number; label?: string; thumbnail?: boolean }) {
  const [failed, setFailed] = useState("");
  return <span className={styles.preview} data-thumbnail={thumbnail || undefined}><span className={styles.frame} data-thumbnail={thumbnail || undefined}>
    {failed === src ? <span>Sprite image unavailable</span>
      : <Image unoptimized alt={label} className={styles.picture} src={src} width={Math.min(framePixels, 128)} height={Math.min(framePixels, 128)} style={smoothing(framePixels)} onError={() => setFailed(src)} />}
  </span></span>;
}

async function measureSpriteLayer(layer: SpritePreviewLayer) {
  const {columns,rows,framePixels}=layer.slicing;
  const image=document.createElement("img");
  image.src=layer.imageUrl;
  await image.decode();
  const canvas=document.createElement("canvas");
  canvas.width=columns*framePixels; canvas.height=rows*framePixels;
  const context=canvas.getContext("2d");
  if (!context || image.naturalWidth!==canvas.width || image.naturalHeight!==canvas.height) throw Error("The sprite sheet could not be measured.");
  context.drawImage(image,0,0);
  const visible=layer.sprite.clips.filter(clip=>layer.sprite.kind!=="layer" || !layer.sprite.hiddenFacings?.includes(clip.direction));
  const frames=new Set(visible.flatMap(clip=>clip.frames));
  return {framePixels,bounds:visibleSpriteBounds(context.getImageData(0,0,canvas.width,canvas.height).data,framePixels,columns,frames)};
}

export function SpritePreview({ layers, label, controls = false, characterSheet = false, inspection = false }: { layers: readonly SpritePreviewLayer[]; label: string; controls?: boolean; characterSheet?: boolean; inspection?:boolean }) {
  const [direction, setDirection] = useState<SpriteDirection>("south");
  const [motion, setMotion] = useState<SpriteMotion>();
  const [tick, setTick] = useState(0);
  const [paused, setPaused] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [failed, setFailed] = useState<string[]>([]);
  const [measured,setMeasured]=useState<{layers:readonly SpritePreviewLayer[]; fit:ReturnType<typeof fitSpriteBounds>}>();
  const base = layers.find(part => part.sprite.kind !== "layer") ?? layers[0];
  const directions = base ? allSpriteDirections.filter(value => exactSpriteClip(base.sprite, value, "idle")) : [];
  const facing = directions.includes(direction) ? direction : "south";
  const active = base ? spriteClip(base.sprite, facing, motion ?? "idle") : undefined;
  const interval = active?.milliseconds;
  const playing = (inspection ? !paused : !!motion) && (active?.frames.length ?? 0) > 1;
  useEffect(() => {
    if (!playing || !interval) return;
    const timer = window.setInterval(() => setTick(value => value + 1), interval / speed);
    return () => window.clearInterval(timer);
  }, [playing, interval, speed]);
  useEffect(()=>{
    if (!characterSheet || !layers.length || layers.some(layer => layer.held)) return;
    let current=true;
    // Use one crop for all poses so turning or moving never shifts the viewport.
    void Promise.all(layers.map(measureSpriteLayer)).then(bounds=>{
      if(current)setMeasured({layers,fit:fitSpriteBounds(bounds)});
    },()=>{});
    return()=>{current=false;};
  },[characterSheet,layers]);

  if (!base) return <div className={styles.frame}>No sprite assigned</div>;
  const canMove = (exactSpriteClip(base.sprite, facing, "move")?.frames.length ?? 0) > 1;
  const canIdle = (exactSpriteClip(base.sprite, facing, "idle")?.frames.length ?? 0) > 1;
  const unavailable = failed.includes(base.imageUrl);
  const fit=characterSheet&&measured?.layers===layers ? measured.fit : null;
  const room = spriteRoom(layers), border = (1 - 1 / room) / 2;
  const pose = (sprite: SpriteArtwork) => { const { frames } = spriteClip(sprite, facing, motion ?? "idle"); return frames[(inspection || playing ? tick : 0) % frames.length]; };
  return <div className={styles.preview} data-character-sheet={characterSheet || undefined} data-inspection={inspection||undefined}>
    <div className={styles.frame} role={label && !unavailable ? "img" : undefined} aria-label={unavailable ? undefined : label || undefined}>
      {unavailable ? <p>Sprite image unavailable</p> : spriteLayersForDirection(layers.filter(layer => !failed.includes(layer.imageUrl)), facing).map((part, index) => {
        const frame = pose(part.sprite), { columns, rows, framePixels } = part.slicing;
        // Only the tile of this pose shows. Something held is at the place of the hand, and may be larger than the figure.
        const place = part.held ? heldPlace(part, base, pose(base.sprite), facing) : { x: 0, y: 0, size: 1, flip: false };
        const scale = (fit?.scale ?? 1) / room, percent = (value: number) => `${100 * value}%`;
        return <span key={`${index}:${part.imageUrl}`} aria-hidden="true" className={styles.tile} style={{
          width: percent(place.size * scale), height: percent(place.size * scale), left: percent((fit?.left ?? border) + place.x * scale), top: percent((fit?.top ?? border) + place.y * scale),
          transform: place.flip ? "scaleX(-1)" : undefined,
        }}><Image unoptimized alt="" className={styles.layer} src={part.imageUrl} onError={() => setFailed(values => [...values, part.imageUrl])}
          width={columns * framePixels} height={rows * framePixels}
          style={{ ...smoothing(framePixels), width: percent(columns), height: percent(rows), left: percent(-(frame % columns)), top: percent(-Math.floor(frame / columns)) }} /></span>;
      })}
    </div>
    {controls && !unavailable && <div className={styles.controls}>
      {directions.length > 1 && <label>Facing <select className="st-control" aria-label="Facing" value={facing} onChange={event => {
        setDirection(event.target.value as SpriteDirection); setTick(0);
      }}>{directions.map(value => <option key={value} value={value}>{directionNames[value]}</option>)}</select></label>}
      {inspection && <>
        <label>Animation <select aria-label="Animation" className="st-control" value={motion??"idle"} onChange={event=>{setMotion(event.target.value as SpriteMotion);setTick(0);setPaused(true);}}>
          <option value="idle">Idle</option><option value="move" disabled={!canMove}>Movement</option>
        </select></label>
        <button type="button" className="st-button is-secondary" disabled={(active?.frames.length??0)<2} onClick={()=>setPaused(value=>!value)}>{paused?"Play animation":"Pause animation"}</button>
        <label>Speed <select aria-label="Speed" className="st-control" value={speed} onChange={event=>setSpeed(Number(event.target.value))}>
          <option value="0.5">Half speed</option><option value="1">Normal</option><option value="2">Double speed</option>
        </select></label>
        <label>Pose <select aria-label="Pose" className="st-control" value={tick%(active?.frames.length??1)} onChange={event=>{setTick(Number(event.target.value));setPaused(true);}}>
          {active?.frames.map((frame,index)=><option key={`${frame}:${index}`} value={index}>{index+1}</option>)}
        </select></label>
      </>}
      {!inspection && canIdle && <button type="button" className="st-button is-secondary" aria-pressed={motion === "idle"} onClick={() => {
        setMotion(value => value === "idle" ? undefined : "idle"); setTick(0);
      }}>{motion === "idle" ? "Pause idle" : "Play idle"}</button>}
      {!inspection && canMove && <button type="button" className="st-button is-secondary" aria-pressed={motion === "move"} onClick={() => {
        setMotion(value => value === "move" ? undefined : "move"); setTick(0);
      }}>{motion === "move" ? "Pause movement" : "Play movement"}</button>}
      <small>{spriteAnimationLabel(base.sprite)}</small>
      {layers.some(layer => failed.includes(layer.imageUrl)) && <small role="status">Some appearance parts are unavailable.</small>}
    </div>}
  </div>;
}
