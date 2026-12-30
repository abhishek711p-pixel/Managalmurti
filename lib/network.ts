import "server-only";
import { cookies } from "next/headers";
import { sql, tx, type Sql } from "./db";
import { paiseOr } from "./format";
import { getSettings, iso } from "./store";
import type { Settings } from "./types";

/*
  How the network pays.
  Every customer is a member with a code (MM1001, MM1002, ...). A member who joined with
  someone's code has that person as sponsor, for good.
  When a member with a sponsor buys, the sponsor earns sponsorPct of the bill (after discounts,
  without delivery). From that, passPct goes up to the sponsor's own sponsor, who passes passPct
  of what they got up again, and so on until the amount is less than one paisa or the chain ends.
  So the shop never pays more than sponsorPct in total, however long the chain is.
*/

export const REF_COOKIE = "mm_ref";
const MAX_LEVELS = 60; // payments become zero long before this: 30% × 5% × 5% ... is under a paisa by level 6

const pct = (v: string, max: number, none: number) => { const n = Number(v); return v !== "" && Number.isFinite(n) && n >= 0 && n <= max ? n : none; };
export function rules(s: Settings) {
  return {
    on: s.networkOn === "yes",
    sponsor: pct(s.sponsorPct, 90, 30),
    pass: pct(s.passPct, 50, 5),
    memberOff: pct(s.memberOff, 90, 5),
    spendShare: pct(s.spendShare, 100, 0),
    minWithdraw: paiseOr(s.minWithdraw, 50000),
  };
}
export type Rules = ReturnType<typeof rules>;

/** Who keeps what from one bill. chain[0] is the buyer's sponsor, chain[1] their sponsor, ... */
export function split(base: number, chain: string[], r: Pick<Rules, "sponsor" | "pass">) {
  const out: { id: string; level: number; amount: number }[] = [];
  let amount = Math.floor((base * r.sponsor) / 100);
  for (let i = 0; i < chain.length && amount > 0; i++) {
    const up = i === chain.length - 1 ? 0 : Math.floor((amount * r.pass) / 100);
    out.push({ id: chain[i], level: i + 1, amount: amount - up });
    amount = up;
  }
  return out;
}

/** The sponsor, the sponsor's sponsor, and so on, nearest first. */
async function upline(q: Sql, from: string) {
  const rows = await q<{ id: string }>(
    `with recursive up as (
       select id, sponsor_id, 1 as lvl from customers where id = $1
       union all
       select c.id, c.sponsor_id, up.lvl + 1 from customers c join up on c.id = up.sponsor_id where up.lvl < $2)
     select id from up order by lvl`, [from, MAX_LEVELS]);
  return rows.map((r) => r.id);
}

/** Writes the commission of a new order as pending. It becomes spendable when the order is delivered. */
export async function bookCommission(q: Sql, orderId: number, buyer: string | null, base: number, s: Settings) {
  const r = rules(s);
  if (!buyer || !r.on || base <= 0) return;
  const [me] = await q<{ sponsor_id: string | null }>("select sponsor_id from customers where id = $1", [buyer]);
  if (!me?.sponsor_id) return;
  await q("update orders set commission_base = $2 where id = $1", [orderId, base]);
  for (const p of split(base, await upline(q, me.sponsor_id), r)) {
    const spend = Math.floor((p.amount * r.spendShare) / 100), cash = p.amount - spend;
    for (const [wallet, amount] of [["cash", cash], ["spend", spend]] as const)
      if (amount > 0) await q("insert into wallet_entries (customer_id, wallet, amount, kind, state, order_id, from_customer, level) values ($1,$2,$3,'commission','pending',$4,$5,$6)",
        [p.id, wallet, amount, orderId, buyer, p.level]);
  }
}

/** Called inside the order's own move, so money and status always change together. */
export async function orderMoved(q: Sql, o: { id: number; customer_id: string | null; wallet_used: number }, to: string) {
  if (to === "delivered") {
    await q("update wallet_entries set state = 'done' where order_id = $1 and kind = 'commission' and state = 'pending'", [o.id]);
  }
  if (to === "cancelled" || to === "returned") {
    await q("update wallet_entries set state = 'void' where order_id = $1 and kind = 'commission' and state = 'pending'", [o.id]);
    /* commission already paid out is taken back; the member's balance can go below zero until they earn again */
    await q(`insert into wallet_entries (customer_id, wallet, amount, kind, order_id, from_customer, level, note)
             select customer_id, wallet, -amount, 'reversal', order_id, from_customer, level, $2 from wallet_entries
             where order_id = $1 and kind = 'commission' and state = 'done'
               and not exists (select 1 from wallet_entries r where r.order_id = $1 and r.kind = 'reversal')`, [o.id, to === "returned" ? "Order returned" : "Order cancelled"]);
    if (o.wallet_used > 0 && o.customer_id && !(await q("select 1 from wallet_entries where order_id = $1 and kind = 'refund'", [o.id])).length)
      await q("insert into wallet_entries (customer_id, wallet, amount, kind, order_id, note) values ($1, 'spend', $2, 'refund', $3, 'Wallet money back')", [o.customer_id, o.wallet_used, o.id]);
  }
}

/* ---------- balances ---------- */

export type Balances = { cash: number; spend: number; pending: number; earned: number };
export async function balances(id: string, q: Sql = sql): Promise<Balances> {
  const [b] = await q<Balances>(
    `select coalesce(sum(amount) filter (where wallet = 'cash' and state = 'done'), 0)::int as cash,
            coalesce(sum(amount) filter (where wallet = 'spend' and state = 'done'), 0)::int as spend,
            coalesce(sum(amount) filter (where kind = 'commission' and state = 'pending'), 0)::int as pending,
            coalesce(sum(amount) filter (where kind in ('commission', 'reversal') and state = 'done'), 0)::int as earned
     from wallet_entries where customer_id = $1`, [id]);
  return b;
}
/** Locks the member so two requests at once cannot both spend the same money. */
export const lockMember = (q: Sql, id: string) => q("select id from customers where id = $1 for update", [id]);

export type Entry = { id: number; wallet: "cash" | "spend"; amount: number; kind: string; state: string; orderNo: string | null; from: string | null; level: number | null; note: string; at: string };
export async function entries(id: string, limit = 100): Promise<Entry[]> {
  const rows = await sql(
    `select e.*, o.no as order_no, f.name as from_name, f.code as from_code from wallet_entries e
     left join orders o on o.id = e.order_id left join customers f on f.id = e.from_customer
     where e.customer_id = $1 order by e.at desc, e.id desc limit $2`, [id, limit]);
  return rows.map((r) => ({ id: Number(r.id), wallet: r.wallet, amount: r.amount, kind: r.kind, state: r.state, orderNo: r.order_no, from: r.from_code ? `${r.from_name || "Member"} (${r.from_code})` : null, level: r.level, note: r.note, at: iso(r.at)! }));
}

/* ---------- sponsor ---------- */

export type Member = { id: string; code: string; name: string; sponsorId: string | null; sponsorName: string | null; sponsorCode: string | null; payout: Payout };
export type Payout = { holder?: string; upi?: string; account?: string; ifsc?: string; pan?: string };
export async function member(id: string): Promise<Member | null> {
  const [r] = await sql(`select c.id, c.code, c.name, c.sponsor_id, c.payout, s.name as s_name, s.code as s_code from customers c left join customers s on s.id = c.sponsor_id where c.id = $1`, [id]);
  return r ? { id: r.id, code: r.code, name: r.name, sponsorId: r.sponsor_id, sponsorName: r.s_name, sponsorCode: r.s_code, payout: r.payout ?? {} } : null;
}
export const cleanCode = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);

export type SponsorProblem = "unknown" | "self" | "has" | "loop";
/** Puts a member under a sponsor. Refused if it would make a circle, like A under B under A. */
export async function setSponsor(id: string, code: string, admin = false): Promise<SponsorProblem | null> {
  return tx(async (q) => {
    const [me] = await q("select id, sponsor_id from customers where id = $1 for update", [id]);
    if (!me) return "unknown";
    if (me.sponsor_id && !admin) return "has";
    const [sp] = await q<{ id: string }>("select id from customers where code = $1", [cleanCode(code)]);
    if (!sp) return "unknown";
    if (sp.id === id) return "self";
    if ((await upline(q, sp.id)).includes(id)) return "loop";
    await q("update customers set sponsor_id = $2, sponsor_at = now() where id = $1", [id, sp.id]);
    return null;
  });
}
/** A code from a join link. Used once, on the first login of a new account. */
export async function sponsorFromLink(id: string) {
  const jar = await cookies();
  const code = jar.get(REF_COOKIE)?.value;
  if (!code) return;
  jar.delete(REF_COOKIE);
  const [fresh] = await sql("select 1 from customers c where id = $1 and sponsor_id is null and not exists (select 1 from orders o where o.customer_id = c.id)", [id]);
  if (fresh) await setSponsor(id, code);
}
export async function sponsorByCode(code: string) {
  const [r] = await sql<{ name: string; code: string }>("select name, code from customers where code = $1", [cleanCode(code)]);
  return r ?? null;
}

/* ---------- team ---------- */

/** How many members at each level under this member, down the whole chain. */
export async function teamLevels(id: string) {
  return sql<{ level: number; n: number }>(
    `with recursive down as (
       select id, 1 as lvl from customers where sponsor_id = $1
       union all
       select c.id, down.lvl + 1 from customers c join down on c.sponsor_id = down.id where down.lvl < 10000)
     select lvl as level, count(*)::int as n from down group by lvl order by lvl`, [id]);
}
export async function directTeam(id: string) {
  return sql<{ id: string; name: string; code: string; joined: string; team: number; bought: number }>(
    `select c.id, c.name, c.code, coalesce(c.sponsor_at, c.created_at)::text as joined,
            (select count(*)::int from customers d where d.sponsor_id = c.id) as team,
            coalesce((select sum(o.commission_base)::int from orders o where o.customer_id = c.id and o.status = 'delivered'), 0) as bought
     from customers c where c.sponsor_id = $1 order by coalesce(c.sponsor_at, c.created_at) desc limit 500`, [id]);
}

/* ---------- wallet actions ---------- */

export async function savePayout(id: string, p: Payout) {
  await sql("update customers set payout = $2 where id = $1", [id, JSON.stringify(p)]);
}
export type MoneyProblem = "min" | "balance" | "payout" | "amount";
export async function requestWithdrawal(id: string, amount: number): Promise<MoneyProblem | null> {
  const r = rules(await getSettings());
  if (!Number.isInteger(amount) || amount <= 0) return "amount";
  if (amount < r.minWithdraw) return "min";
  return tx(async (q) => {
    await lockMember(q, id);
    const [c] = await q("select payout from customers where id = $1", [id]);
    const p: Payout = c?.payout ?? {};
    if (!p.holder || !(p.upi || (p.account && p.ifsc))) return "payout";
    if ((await balances(id, q)).cash < amount) return "balance";
    const [w] = await q<{ id: number }>("insert into withdrawals (customer_id, amount, payout) values ($1, $2, $3) returning id", [id, amount, JSON.stringify(p)]);
    await q("insert into wallet_entries (customer_id, wallet, amount, kind, note) values ($1, 'cash', $2, 'withdraw', $3)", [id, -amount, `Withdrawal request #${w.id}`]);
    return null;
  });
}
/** One way only: withdrawable money can be spent, spending money cannot be withdrawn. */
export async function moveToSpend(id: string, amount: number): Promise<MoneyProblem | null> {
  if (!Number.isInteger(amount) || amount <= 0) return "amount";
  return tx(async (q) => {
    await lockMember(q, id);
    if ((await balances(id, q)).cash < amount) return "balance";
    await q("insert into wallet_entries (customer_id, wallet, amount, kind, note) values ($1, 'cash', $2, 'move', 'Moved to spending wallet'), ($1, 'spend', $3, 'move', 'Moved from withdrawable wallet')", [id, -amount, amount]);
    return null;
  });
}
export type Withdrawal = { id: number; amount: number; status: string; ref: string; note: string; createdAt: string; doneAt: string | null; payout: Payout; customerId: string; name: string; code: string; phone: string | null };
const withdrawal = (r: Record<string, any>): Withdrawal => ({ id: r.id, amount: r.amount, status: r.status, ref: r.ref, note: r.note, createdAt: iso(r.created_at)!, doneAt: iso(r.done_at), payout: r.payout, customerId: r.customer_id, name: r.name, code: r.code, phone: r.phone });
export async function withdrawals(o: { customer?: string; status?: string }) {
  const rows = await sql(`select w.*, c.name, c.code, c.phone from withdrawals w join customers c on c.id = w.customer_id
    where ($1::text is null or w.customer_id = $1) and ($2::text is null or w.status = $2) order by w.created_at desc limit 300`, [o.customer ?? null, o.status ?? null]);
  return rows.map(withdrawal);
}
/** The shop pays by bank or UPI outside the website, then records it here. */
export async function closeWithdrawal(id: number, paid: boolean, text: string) {
  return tx(async (q) => {
    const [w] = await q("update withdrawals set status = $2, ref = case when $3 then $4 else ref end, note = case when $3 then note else $4 end, done_at = now() where id = $1 and status = 'requested' returning *", [id, paid ? "paid" : "rejected", paid, text]);
    if (!w) return false;
    if (!paid) await q("insert into wallet_entries (customer_id, wallet, amount, kind, note) values ($1, 'cash', $2, 'withdraw_back', $3)", [w.customer_id, w.amount, `Withdrawal #${id} not paid${text ? `: ${text}` : ""}`]);
    return true;
  });
}
export async function adjustWallet(id: string, wallet: "cash" | "spend", amount: number, note: string) {
  await sql("insert into wallet_entries (customer_id, wallet, amount, kind, note) values ($1, $2, $3, 'adjust', $4)", [id, wallet, amount, note]);
}

/* ---------- admin overview ---------- */

export async function networkTotals() {
  const [t] = await sql<{ members: number; sponsored: number; pending: number; earned: number; cash: number; spend: number; waiting: number; waitingN: number; paid: number }>(
    `select (select count(*)::int from customers) as members,
            (select count(*)::int from customers where sponsor_id is not null) as sponsored,
            coalesce((select sum(amount) from wallet_entries where kind = 'commission' and state = 'pending'), 0)::int as pending,
            coalesce((select sum(amount) from wallet_entries where kind in ('commission', 'reversal') and state = 'done'), 0)::int as earned,
            coalesce((select sum(amount) from wallet_entries where wallet = 'cash' and state = 'done'), 0)::int as cash,
            coalesce((select sum(amount) from wallet_entries where wallet = 'spend' and state = 'done'), 0)::int as spend,
            coalesce((select sum(amount) from withdrawals where status = 'requested'), 0)::int as waiting,
            (select count(*)::int from withdrawals where status = 'requested') as "waitingN",
            coalesce((select sum(amount) from withdrawals where status = 'paid'), 0)::int as paid`);
  return t;
}
export async function topEarners(limit = 20) {
  return sql<{ id: string; name: string; code: string; earned: number; team: number }>(
    `select c.id, c.name, c.code, sum(e.amount)::int as earned, (select count(*)::int from customers d where d.sponsor_id = c.id) as team
     from wallet_entries e join customers c on c.id = e.customer_id
     where e.kind in ('commission', 'reversal') and e.state = 'done' group by c.id order by earned desc limit $1`, [limit]);
}
export async function orderCommission(orderId: number) {
  return sql<{ name: string; code: string; customer_id: string; level: number; amount: number; wallet: string; state: string; kind: string }>(
    `select c.name, c.code, e.customer_id, e.level, e.amount, e.wallet, e.state, e.kind from wallet_entries e join customers c on c.id = e.customer_id
     where e.order_id = $1 and e.kind in ('commission', 'reversal') order by e.kind, e.level, e.wallet`, [orderId]);
}
