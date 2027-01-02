import "server-only";

// Email goes out through Resend. Both settings are on the server and nowhere else. Without them the site sends none, and no page offers it.
const settings = () => ({ key: process.env.RESEND_API_KEY?.trim(), from: process.env.SERRIAN_EMAIL_FROM?.trim() });
export const sendsEmail = () => { const { key, from } = settings(); return !!key && !!from; };

const escaped = (words: string) => words.replace(/[&<>"]/g, sign => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[sign]!);

/** A short letter: paragraphs, and at most one link. It goes out as plain text and as a simple page. */
export async function sendEmail({ to, subject, lines, link }: { to: string; subject: string; lines: string[]; link?: { label: string; url: string } }) {
  const { key, from } = settings();
  if (!key || !from) throw new Error("Email isn't set up on this server.");
  const [first, ...rest] = lines, paragraph = (words: string) => `<p style="margin:0 0 16px">${escaped(words)}</p>`;
  const text = [first, ...link ? [`${link.label}:\n${link.url}`] : [], ...rest, "Serrian Tide"].join("\n\n");
  const html = `<div style="font-family:Georgia,serif;font-size:16px;line-height:1.5;color:#1d2430;max-width:32rem;padding:24px">${paragraph(first)}${
    link ? `<p style="margin:0 0 16px"><a href="${escaped(link.url)}" style="display:inline-block;padding:12px 20px;border-radius:6px;background:#1f5c67;color:#ffffff;text-decoration:none">${escaped(link.label)}</a></p>` : ""}${
    rest.map(paragraph).join("")}<p style="margin:24px 0 0;color:#5b6472">Serrian Tide</p></div>`;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(10_000),
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ from, to: [to], subject, text, html }),
  });
  // Resend's own words say what is wrong: a mistyped key, or a sender whose domain isn't verified. They never hold the key.
  if (!response.ok) throw new Error(`Resend refused the email (${response.status}): ${String((await response.json().catch(() => null))?.message ?? "no reason given").slice(0, 300)}`);
}
