/*
  npm run db
  Connects the shop to an online Postgres database such as Neon.
  Copy the connection string in your browser first. It is read from the clipboard on a Mac, or you paste it here.
  It is tested, then written to .env.local. Nothing is sent anywhere else.
*/
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import pg from "pg";

const FILE = ".env.local";
const stop = (text) => { console.error(`\n  ${text}\n`); process.exit(1); };

/* accepts the bare address, and also what Neon copies in its other formats: psql '...' or DATABASE_URL="..." */
const find = (text) => text.replace(/\s+/g, "").match(/postgres(?:ql)?:\/\/[^'"`]+/)?.[0] ?? null;
function clipboard() {
  if (process.platform !== "darwin") return null;
  try { return find(execFileSync("pbpaste", { encoding: "utf8" })); } catch { return null; }
}
const ask = (text) => new Promise((ok) => {
  const line = createInterface({ input: process.stdin, output: process.stdout });
  line.question(text, (a) => { line.close(); ok(a); });
});

if (!existsSync(FILE)) stop("Run npm run dev once first. It makes the file .env.local.");
const given = find(process.argv.slice(2).join(" ")) ?? clipboard() ?? find(await ask("\n  Paste the connection string and press Enter:\n  "));
if (!given) stop("That is not a connection string. It starts with postgresql://");
if (given.includes("****")) stop("The password is hidden in what you copied. Press Show password in Neon, then copy again.");

let url;
try { url = new URL(given); } catch { stop("That connection string is not complete. Copy it again with the Copy button."); }
/* always check that we are really talking to this server */
if (url.searchParams.get("sslmode") === "require") url.searchParams.set("sslmode", "verify-full");
url.searchParams.delete("channel_binding");

console.log(`\n  Connecting to ${url.host}`);
const db = new pg.Client({ connectionString: url.href, connectionTimeoutMillis: 20_000 });
let tables = 0;
try {
  await db.connect();
  tables = (await db.query("select count(*)::int as n from information_schema.tables where table_schema = 'public' and table_name = 'products'")).rows[0].n;
  await db.end();
} catch (e) {
  stop(e.code === "28P01" ? "The password in it is not correct. If you reset the password, copy the new connection string." : `Could not connect: ${e.message || e.code}`);
}

const line = `DATABASE_URL="${url.href.replaceAll("$", "%24")}"`; // a bare $ would be read as a variable
const now = readFileSync(FILE, "utf8");
const kept = now.split(/\r?\n/).filter((l) => !/^\s*DATABASE_URL\s*=/.test(l)).join("\n").trimEnd();
writeFileSync(FILE, `${kept}\n${line}\n`, { mode: 0o600 });
console.log(`  Connected, and saved in ${FILE}.`);
console.log(tables ? "  This database already has a shop in it. The website will show that one.\n" : "  It is empty. The first page you open fills it with the tables and the sample products, which can take up to a minute.\n");
console.log("  Now start the website again: npm run dev\n");
