// Runs before "npm run dev" and "npm run build". Makes an admin password the first time.
// The database fills itself: see lib/seed.ts.
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";

/* on Vercel the values come from its Environment Variables page, not from this file */
if (!process.env.VERCEL && !existsSync(".env.local")) {
  writeFileSync(".env.local", `ADMIN_PASSWORD=shop-${randomBytes(5).toString("hex")}\nSESSION_SECRET=${randomBytes(32).toString("hex")}\n`, { mode: 0o600 });
  console.log("\n  Created .env.local. Your admin password is inside it.\n");
}
