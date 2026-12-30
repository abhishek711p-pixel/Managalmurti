import { redirect } from "next/navigation";
import { adminIsConfigured, isAdmin } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function Login() {
  if (await isAdmin()) redirect("/admin");
  return (
    <main className="login">
      <h1>Shop admin</h1>
      {adminIsConfigured() ? <LoginForm /> : (
        <p style={{ marginTop: 16 }}>
          Set ADMIN_PASSWORD (10 characters or more) and SESSION_SECRET (24 characters or more) in the file .env.local, then restart the site.
        </p>
      )}
    </main>
  );
}
