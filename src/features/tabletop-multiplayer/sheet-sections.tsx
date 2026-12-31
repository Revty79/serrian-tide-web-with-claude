export type SheetSection = { title: string; lines: { name: string; detail: string }[] };

/** A Character's live numbers, read only. Used by the pop-out sheet and by sheets other Players share. */
export function SheetSections({ sections }: { sections: SheetSection[] }) {
  return <div className="ct-sheet">{sections.map(({ title, lines }) => <section key={title}><h3>{title}</h3>
    {lines.length ? <ul className="ct-list">{lines.map((line, i) => <li key={i}><span>{line.name}</span>{line.detail && <b>{line.detail}</b>}</li>)}</ul> : <p>None recorded.</p>}
  </section>)}</div>;
}
