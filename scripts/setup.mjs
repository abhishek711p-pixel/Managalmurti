// Runs before "npm run dev" and "npm run build". Makes an admin password the first time.
// The database fills itself: see lib/seed.ts.
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";

if (!existsSync(".env.local")) {
  writeFileSync(".env.local", `ADMIN_PASSWORD=shop-${randomBytes(5).toString("hex")}\nSESSION_SECRET=${randomBytes(32).toString("hex")}\n`, { mode: 0o600 });
  console.log("\n  Created .env.local. Your admin password is inside it.\n");
}
