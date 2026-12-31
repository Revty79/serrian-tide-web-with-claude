import type { Metadata } from "next";
import Link from "next/link";
import { AuthenticatedNavigation } from "@/app/authenticated-navigation";
import { pageMember } from "@/platform/authority/access";
import { profileOf } from "@/platform/community/profile";
import { membershipOf } from "@/platform/membership/service";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { FileUpload } from "@/platform/ui/file-upload";
import { Motion } from "@/platform/ui/motion";
import { Facts, Page, Panel, Portrait, styles } from "@/platform/ui/parts";
import { chooseMotion, clearPortrait, endOthers, saveDetails } from "./actions";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Account Settings | Serrian Tide" };
const MOTION = [
  ["device", "Follow my device", "Scenes move unless your device asks for less motion."],
  ["still", "Still scenes", "Pictures stay still. Small effects remain."],
  ["less", "Less motion everywhere", "Nothing moves by itself."],
] as const;

export default async function AccountSettingsPage() {
  const member = await pageMember(), [profile, { plan }] = await Promise.all([profileOf(member.id), membershipOf(member.id)]);
  return <><Motion choice={profile.motion} /><AuthenticatedNavigation context={null} roles={member.roles} username={member.username} />
    <Page title="Account Settings" eyebrow={member.username} scene="office-users" intro="How others see you, your password and how much the site moves.">
      <div className={styles.columns}>
        <Panel title="Your profile" note="Your friends see this, and members who can find you in a search.">
          <div className={styles.stack}>
            <ActionForm action={saveDetails}>
              <label className={styles.field}>Display Name<input name="name" defaultValue={member.name} required maxLength={60} autoComplete="name" /><small>On your card in The Commons. Messages show your username.</small></label>
              <label className={styles.field}>Bio<textarea name="bio" defaultValue={profile.bio} maxLength={500} rows={4} /><small>Up to 500 characters.</small></label>
              {plan.id !== "player" && <label className={styles.check}><input type="checkbox" name="badge" defaultChecked={profile.showBadge} /><span>Show my {plan.name} badge</span></label>}
              {plan.id === "player" && profile.showBadge && <input type="hidden" name="badge" value="on" />}
              <div><Submit tone="primary">Save profile</Submit></div>
            </ActionForm>
            <Facts items={[["Username", member.username], ["Email", member.email]]} />
          </div>
        </Panel>
        <div className={styles.stack}>
          <Panel title="Portrait">
            <div className={styles.portraitRow}><Portrait id={member.id} name={member.name} version={profile.portrait} large />
              <div className={styles.stack}><FileUpload to="/api/members/portrait" accept=".png,.jpg,.jpeg,.webp" label="Choose a picture" note="PNG, JPEG or WebP, up to 8 MB. It’s cropped to a circle." />
                {profile.portrait && <ActionForm action={clearPortrait}><div><Submit small confirm="Remove it?">Remove portrait</Submit></div></ActionForm>}</div></div>
          </Panel>
          <Panel title="Motion">
            <ActionForm action={chooseMotion}>
              <fieldset><legend className={styles.quiet}>Moving pictures and effects</legend>{MOTION.map(([value, label, note]) => <label key={value} className={styles.check}><input type="radio" name="motion" value={value} defaultChecked={profile.motion === value} /><span>{label}<small>{note}</small></span></label>)}</fieldset>
              <div><Submit>Save motion</Submit></div>
            </ActionForm>
          </Panel>
        </div>
        <div className={styles.stack}>
          <Panel title="Password" note={<>Save <Link href="/profile#profile-recovery">recovery codes</Link> in case you forget it.</>}><PasswordForm /></Panel>
          <Panel title="Devices">
            <p className={styles.quiet} style={{ marginBottom: ".7rem" }}>{profile.devices > 1 ? `You’re signed in on ${profile.devices} devices or browsers.` : "You’re only signed in here."}</p>
            <ActionForm action={endOthers}><div><Submit disabled={profile.devices < 2} confirm="Sign them out?">Sign out other devices</Submit></div></ActionForm>
          </Panel>
        </div>
      </div>
    </Page>
  </>;
}
