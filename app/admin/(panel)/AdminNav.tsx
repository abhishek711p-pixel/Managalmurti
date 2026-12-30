"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminNav({ orders, enquiries, payouts = 0 }: { orders: number; enquiries: number; payouts?: number }) {
  const path = usePathname();
  const items: [string, string, number?][] = [["/admin", "Today"], ["/admin/orders", "Orders", orders], ["/admin/products", "Products"], ["/admin/stock", "Stock"], ["/admin/customers", "Customers"], ["/admin/network", "Network", payouts], ["/admin/coupons", "Coupons"], ["/admin/enquiries", "Enquiries", enquiries], ["/admin/settings", "Settings"]];
  return (
    <nav aria-label="Admin">
      {items.map(([href, name, n]) => (
        <Link key={href} href={href} aria-current={(href === "/admin" ? path === href : path.startsWith(href)) ? "page" : undefined}>{name}{n ? <b>{n}</b> : null}</Link>
      ))}
    </nav>
  );
}
