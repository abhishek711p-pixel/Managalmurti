import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { orderCounts } from "@/lib/orders";
import { listEnquiries } from "@/lib/store";
import { logout } from "../actions";
import { AdminNav } from "./AdminNav";

export default async function Panel({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const [counts, enquiries, [w]] = await Promise.all([orderCounts(), listEnquiries(), sql<{ n: number }>("select count(*)::int as n from withdrawals where status = 'requested'")]);
  return (
    <div className="adm-shell">
      <aside className="adm-side">
        <Link href="/admin" className="adm-brand">Mangalmurti<span>Shop admin</span></Link>
        <AdminNav orders={counts.todo} enquiries={enquiries.filter((e) => !e.done).length} payouts={w.n} />
        <div className="adm-end"><a href="/" target="_blank">Open website</a><form action={logout}><button>Log out</button></form></div>
      </aside>
      <main className="adm-main">{children}</main>
    </div>
  );
}
