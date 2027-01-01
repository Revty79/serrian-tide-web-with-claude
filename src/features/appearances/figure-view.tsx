"use client";

import { sitePictureUrl, type SheetFigure } from "./sheet-figure";
import styles from "./figure-view.module.css";

type View = { x: number; y: number; width: number; height: number };

/** The realistic figure. Its pictures all have one size and place, so they only lie on top of each other. */
export function FigureView({ figure, label, view = figure.box, numbers, className = "" }: { figure: SheetFigure; label: string; /** The part to show. */ view?: View; /** Shows where a hit lands. */ numbers?: boolean; className?: string }) {
  return <svg className={`${styles.figure} ${className}`} viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
    {figure.pictures.map(({ src, dye, flip, x, y, width, height }, index) => <image key={`${index}:${src}`} href={sitePictureUrl(src, dye)} x={x} y={y} width={width} height={height} transform={flip ? `translate(${2 * x + width} 0) scale(-1 1)` : undefined} />)}
    {numbers && figure.hits?.map(([x, y], result) => <g key={result} className={styles.number} transform={`translate(${x} ${y})`}><circle r="24" /><text textAnchor="middle" y="10">{result}</text></g>)}
  </svg>;
}

/** Head and shoulders, for lists and small places. */
export const Portrait = ({ figure, label, className }: { figure: SheetFigure; label: string; className?: string }) => <FigureView figure={figure} label={label} view={figure.face} className={className} />;
