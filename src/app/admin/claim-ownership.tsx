import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Notice, styles } from "@/platform/ui/parts";
import { claimWebsite } from "./actions";

export function ClaimOwnership({ only }: { only: boolean }) {
  return <div className={styles.page} style={{ padding: "0 0 1.25rem", maxWidth: "none" }}><Notice tone="warn">
    <p><strong>This site doesn’t have a Website Owner yet.</strong> The Owner chooses administrators and staff, sets Shop rules and runs transfers.</p>
    {only ? <ActionForm action={claimWebsite} className={styles.row}><Submit tone="primary" small confirm="You will be the only person with these rights.">Become the Website Owner</Submit></ActionForm>
      : <p>Several accounts are administrators, so ownership is set on the server: <code>./serrian owner username</code>, or <code>npm run owner -- username</code> without Docker.</p>}
  </Notice></div>;
}
