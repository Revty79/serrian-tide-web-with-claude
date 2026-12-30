// npm run backup                          Back up the database and every uploaded file
// npm run backup -- list                  Show finished backups
// npm run backup -- check <name>          Check a backup, reading every file
// npm run backup -- rehearse <name>       Restore into a scratch copy, compare, then remove it
// npm run backup -- restore <name> --confirm "RESTORE BACKUP"
import { createBackup, listBackups, readManifest, restoreBackup, verifyBackup } from "./lib/backup.mjs";
import { loadEnvironment } from "./lib/database.mjs";
import { startOwnPostgres } from "./lib/own-postgres.mjs";
import { TransferRefused } from "./lib/transfer.mjs";

const [command = "create", name] = process.argv.slice(2).filter(value => !value.startsWith("--"));
const confirm = process.argv.includes("--confirm") ? process.argv[process.argv.indexOf("--confirm") + 1] : "";
const log = message => console.log(`  ${message}`), size = bytes => `${(bytes / 1_000_000).toFixed(1)} MB`;
try {
  await startOwnPostgres(loadEnvironment());
  if (command === "create") {
    const made = await createBackup({ log });
    console.log(`Backup ${made.name} is complete: ${size(made.bytes)}, ${made.files} files (${made.added} new).\n${made.folder}`);
  } else if (command === "list") {
    const names = listBackups();
    for (const entry of names) { const { createdAt, database, files } = readManifest(entry); console.log(`${entry}  ${new Date(createdAt).toLocaleString()}  ${size(database.bytes)}  ${Object.values(files).flat().length} files`); }
    if (!names.length) console.log("No backups yet. Run npm run backup.");
  } else if (command === "check") {
    const { problems } = await verifyBackup(name ?? listBackups()[0] ?? "", { full: true });
    if (problems.length) throw new TransferRefused(problems.join("\n"));
    console.log("The backup is complete and undamaged.");
  } else if (command === "rehearse" || command === "restore") {
    if (command === "restore" && confirm !== "RESTORE BACKUP") throw new TransferRefused('Restoring replaces the current site. Stop the site, then add --confirm "RESTORE BACKUP". The current database is kept.');
    const result = await restoreBackup(name ?? (command === "rehearse" ? listBackups()[0] : "") ?? "", { replace: command === "restore", log });
    console.log(result.replaced ? `Restored ${result.name}. ${result.restored} files were put back.\nThe previous database is kept as ${result.previous}.` : `${result.name} restores correctly: ${result.records} records and ${result.files} files. Nothing was changed.`);
  } else throw new TransferRefused("Use create, list, check, rehearse or restore.");
} catch (error) {
  console.error(error instanceof TransferRefused ? error.message : error);
  process.exitCode = 1;
}
