// The steps of the Migration Center that more than one test walks through.
/** On the Migration Center: select a backup by its name and check it. */
export async function checkCopy(page, name) {
  await page.getByRole("radio", { name: new RegExp(name) }).check();
  await page.getByRole("button", { name: "Check this copy" }).click();
  await page.getByRole("heading", { name: "Check finished" }).waitFor({ timeout: 240000 });
}
/** After a check: make this site an exact copy. */
export async function copyEverything(page) {
  await page.getByRole("radio", { name: /Copy everything/ }).check();
  await page.getByRole("checkbox", { name: /Leave accounts made only on this site/ }).check();
  await page.getByLabel("Type COPY EVERYTHING").fill("COPY EVERYTHING");
  await page.getByRole("button", { name: "Copy everything" }).click();
  await page.getByText("Your site now runs on the copied data").waitFor({ timeout: 240000 });
}
