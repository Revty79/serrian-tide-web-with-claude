/** A part the site can't carry out, in words for the table. A Spell's part comes with notes for whoever builds the site. */
export function manualPart(title: string, description = "") {
  const name = title.replace(/ — Manual G\.O\.D\. Resolution$/, "");
  const notes = description.split("\n").filter((line) => !/needs an explicitly authored|is not automated by|^Rule guidance: |^Quantity: 1\.$/.test(line))
    .map((line) => line.replace(/^(Rule definition|Authored effect description \(not mechanically interpreted\)): /, "")).filter((line) => line.trim() && line !== name);
  return { name, notes };
}
