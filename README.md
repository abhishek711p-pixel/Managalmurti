# Mangalmurti Network

Company website, shop and admin panel. Built with Next.js.

## Run it

```bash
npm install
npm run dev
```

- Website: http://localhost:3000
- Admin: http://localhost:3000/admin

The first run creates `.env.local` with an admin password inside. Change `ADMIN_PASSWORD` there and restart to set your own.

## The two sides

**Customers:** bag, coupons, login by mobile OTP or Google, saved products, checkout, cash on delivery or Razorpay, order page with progress, cancel, return, invoice, order tracking, saved addresses, complaints with a number. English and Hindi.

**Admin** (`/admin`): Today, Orders (confirm, pack, ship, deliver, return, refund), Products, Stock, Customers, Coupons, Enquiries and complaints, Settings.

## Where things are

| Path | What it holds |
|---|---|
| `lib/schema.ts` | The database tables. Add new changes at the end, never edit old ones |
| `lib/db.ts` | Opens the database: `data/db` on your computer, `DATABASE_URL` online |
| `lib/bag.ts` | Bag, coupons and every price calculation |
| `lib/orders.ts` | Placing orders, order steps, stock, payments, refunds, reports |
| `lib/razorpay.ts` | The payment gateway |
| `lib/customers.ts` | Customer accounts, saved products, addresses |
| `lib/otp.ts`, `lib/google.ts` | Login by SMS code (MSG91) and by Google |
| `lib/store.ts` | Products, stock counts, photos, enquiries, settings |
| `lib/i18n.ts`, `lib/i18n-shop.ts` | All English and Hindi text |
| `app/shop-actions.ts`, `app/admin/actions.ts` | Everything a button can do, for customers and for admin |
| `app/globals.css`, `app/admin/admin.css` | Styles. Colours are at the top of the first one, under `:root` |
| `components/home/`, `components/three/` | Homepage motion and 3D |
| `samples/` | 35 made up products, used only to fill an empty shop |

All money in the code is in paise. Prices are always worked out on the server.

## Putting it online

1. Make a Postgres database (Neon works) and set `DATABASE_URL`. To use it on your computer too: copy the connection string, run `npm run db`, then `npm run dev`. Tables and samples are made on the first visit. Photos are kept in the database too.
2. Set `ADMIN_PASSWORD` and `SESSION_SECRET` on the host. Use new values, not the ones from your computer.
3. Add the MSG91 and Google keys. Without at least one of them nobody can log in, so nobody can order. Admin, Settings has the steps.
4. Add the Razorpay keys. Point its webhook to `https://your-site/api/razorpay` with the event `payment.captured`.
5. Finish the list on the admin Today page.

Your local shop does not move by itself: a new database starts with the samples.

## Not built

- Automatic SMS, email or WhatsApp messages. The order page in admin has a ready WhatsApp message to send by hand.
- Automatic courier booking.
- Filter by country of origin, which the Legal Metrology rules ask for from 1 July 2027.
- Credit notes for returned orders. Ask your accountant about invoices before you rely on them.
