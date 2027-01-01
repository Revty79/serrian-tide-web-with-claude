"use client";
import { useState, type ReactNode } from "react";
import type { Fact } from "./model";

/** Where the G.O.D. prepares a Session. */
export const prepareHref = (campaign: number, session?: number, more = "") => `/convergence/god/prepare?campaign=${campaign}${session ? `&session=${session}` : ""}${more}`;
export const matches = (text: string, search: string) => text.toLowerCase().includes(search.trim().toLowerCase());

export function Field({ label, value, onChange, help, long = false, max = long ? 12000 : 150 }: { label: string; value: string; onChange: (value: string) => void; help?: string; long?: boolean; max?: number }) {
  const props = { className: "st-control", value, maxLength: max, onChange: (event: { target: { value: string } }) => onChange(event.target.value) };
  return <label className="st-field">{label}{long ? <textarea {...props} rows={3}/> : <input {...props}/>}{help && <small>{help}</small>}</label>;
}
export function Button({ children, onClick, disabled, label, primary }: { children: ReactNode; onClick: () => void; disabled?: boolean; label?: string; primary?: boolean }) {
  return <button type="button" className={"st-button " + (primary ? "is-primary" : "is-secondary")} title={label} aria-label={label} disabled={disabled} onClick={onClick}>{children}</button>;
}
export function Select({ label, value = "", options, onChange, none, help }: { label: string; value?: string | number; options: { id: string | number; title: string }[]; onChange: (value: string) => void; none?: string; help?: string }) {
  return <label className="st-field">{label}<select className="st-control" value={value} onChange={event => onChange(event.target.value)}>
    {none !== undefined && <option value="">{none}</option>}
    {options.map(option => <option key={option.id} value={option.id}>{option.title}</option>)}
  </select>{help && <small>{help}</small>}</label>;
}
export function Check({ children, checked, onChange }: { children: ReactNode; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className="stt-check"><input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)}/><span>{children}</span></label>;
}
export function Amount({ label, value, min = 0, max = 2147483647, onChange }: { label: string; value: number; min?: number; max?: number; onChange: (value: number) => void }) {
  return <label className="st-field">{label}<input className="st-control" type="number" min={min} max={max} value={value} onChange={event => onChange(Number(event.target.value))}/></label>;
}
/** A name and a button that adds it. */
export function Adder({ label, help, max, taken = [], children }: { label: string; help?: string; max?: number; taken?: string[]; children: (name: string, blocked: boolean, done: () => void) => ReactNode }) {
  const [name, setName] = useState(""), ready = name.trim();
  return <><Field label={label} help={help} max={max} value={name} onChange={setName}/>{children(ready, !ready || taken.includes(ready.toLowerCase()), () => setName(""))}</>;
}
/** A fact is yes or no, a number or a text, and stays that. */
export function FactValue({ fact, onChange }: { fact: Fact; onChange: (value: Fact["value"]) => void }) {
  const { name, value } = fact;
  if (typeof value === "boolean") return <Check checked={value} onChange={onChange}>{name}: {value ? "Yes" : "No"}</Check>;
  if (typeof value === "number") return <Amount label={name} value={value} min={-1000000000} max={1000000000} onChange={onChange}/>;
  return <Field label={name} max={500} value={value} onChange={onChange}/>;
}
