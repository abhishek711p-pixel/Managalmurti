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
const MAX_LEVELS = 60; // money runs out long before this: 30% then 5% of that, 5% of that ... is under a paisa by level 6
const LEVELS_SHOWN = 10; // team counts are kept per level for the first 10 levels, and as one total for the whole chain

/* Percentages are kept as basis points (30% = 3000) so all money maths is whole numbers of paise. */
const bp = (v: string, maxPct: number, nonePct: number) => { const n = Number(v); return Math.round((v !== "" && Number.isFinite(n) && n >= 0 && n <= maxPct ? n : nonePct) * 100); };
export function rules(s: Settings) {
  const r = {
    on: s.networkOn === "yes",
    sponsorBp: bp(s.sponsorPct, 90, 30), passBp: bp(s.passPct, 50, 5), memberOffBp: bp(s.memberOff, 90, 5), spendShareBp: bp(s.spendShare, 100, 0),
    minWithdraw: paiseOr(s.minWithdraw, 50000),
  };
  return { ...r, sponsor: r.sponsorBp / 100, pass: r.passBp / 100, memberOff: r.memberOffBp / 100, spendShare: r.spendShareBp / 100 };
}
export type Rules = ReturnType<typeof rules>;
/** a share of an amount in paise, rounded down: whole numbers only, never above 2^53 for any real bill */
export const share = (paise: number, basisPoints: number) => Math.floor((paise * basisPoints) / 10000);

/** Who keeps what from one bill. chain[0] is the buyer's sponsor, chain[1] their sponsor, ...
    What a person keeps is their cut minus what they pass up, so the parts always add up to exactly the sponsor share. */
export function split(base: number, chain: string[], r: Pick<Rules, "sponsorBp" | "passBp">) {
  const out: { id: string; level: number; amount: number }[] = [];
  let amount = share(base, r.sponsorBp);
  for (let i = 0; i < chain.length && amount > 0; i++) {
    const up = i === chain.length - 1 ? 0 : share(amount, r.passBp);
    out.push({ id: chain[i], level: i + 1, amount: amount - up });
    amount = up;
  }
  return out;
}

/** The sponsor, the sponsor's sponsor, and so on, nearest first. */
async function upline(q: Sql, from: string, levels = MAX_LEVELS) {
  const rows = await q<{ id: string }>(
    `with recursive up as (
       select id, sponsor_id, 1 as lvl from customers where id = $1
       union all
       select c.id, c.sponsor_id, up.lvl + 1 from customers c join up on c.id = up.sponsor_id where up.lvl < $2)
     select id from up order by lvl`, [from, levels]);
  return rows.map((r) => r.id);
}

/*
  The wallet book only ever gets new lines. Nothing is updated or deleted, so many orders can write to the
  same member at the same moment without waiting for each other, and the history always explains the balance.
  An order's commission goes through these steps, recorded on the order itself (commission_state):
    pending   when ordered:   +x in the member's 'pending' wallet
    paid      when delivered: -x pending, +x withdrawable (or shopping)
    cancelled when cancelled before delivery: -x pending
    taken_back when returned after delivery: -x withdrawable (or shopping)
  The order row is locked while its status changes, so each step happens once.
*/

/** Writes the commission of a new order as pending. Runs inside the order's own transaction. */
export async function bookCommission(q: Sql, orderId: number, buyer: string | null, base: number, s: Settings) {
  const r = rules(s);
  if (!buyer || !r.on || base <= 0) return;
  const [me] = await q<{ sponsor_id: string | null }>("select sponsor_id from customers where id = $1", [buyer]);
  if (!me?.sponsor_id) return;
  const parts = split(base, await upline(q, me.sponsor_id), r);
  const rows: [string, number, string, number][] = [];
  for (const p of parts) {
    const spend = share(p.amount, r.spendShareBp), cash = p.amount - spend;
    if (cash > 0) rows.push([p.id, cash, "cash", p.level]);
    if (spend > 0) rows.push([p.id, spend, "spend", p.level]);
  }
  if (!rows.length) return;
  await q(`insert into wallet_entries (customer_id, wallet, amount, kind, order_id, from_customer, level, goes_to)
           select u.id, 'pending', u.amount, 'commission', $1, $2, u.level, u.goes_to from unnest($3::text[], $4::int[], $5::text[], $6::int[]) as u(id, amount, goes_to, level)`,
    [orderId, buyer, rows.map((x) => x[0]), rows.map((x) => x[1]), rows.map((x) => x[2]), rows.map((x) => x[3])]);
  await q("update orders set commission_base = $2, commission_state = 'pending' where id = $1", [orderId, base]);
}

/** Called inside the order's own status change, with the order row locked, so each step runs once. */
export async function orderMoved(q: Sql, o: { id: number; customer_id: string | null; wallet_used: number; commission_state: string }, to: string) {
  const ends = to === "cancelled" || to === "returned", why = to === "returned" ? "Order returned" : "Order cancelled";
  /* one new line per booked commission line, built from it: [wallet, sign, kind] */
  const copy = (wallet: string, sign: 1 | -1, kind: string, note = "") => q(
    `insert into wallet_entries (customer_id, wallet, amount, kind, order_id, from_customer, level, goes_to, note)
     select customer_id, ${wallet === "goes_to" ? "goes_to" : `'${wallet}'`}, ${sign} * amount, '${kind}', order_id, from_customer, level, goes_to, $2
     from wallet_entries where order_id = $1 and kind = 'commission' and wallet = 'pending'`, [o.id, note]);
  const state = (s: string) => q("update orders set commission_state = $2 where id = $1", [o.id, s]);
  if (to === "delivered" && o.commission_state === "pending") {
    await copy("pending", -1, "release");
    await copy("goes_to", 1, "commission");
    await state("paid");
  }
  if (ends && o.commission_state === "pending") { await copy("pending", -1, "void", why); await state("cancelled"); }
  if (ends && o.commission_state === "paid") { await copy("goes_to", -1, "reversal", why); await state("taken_back"); }
  if (ends && o.wallet_used > 0 && o.customer_id && !(await q("select 1 from wallet_entries where order_id = $1 and kind = 'refund'", [o.id])).length)
    await q("insert into wallet_entries (customer_id, wallet, amount, kind, order_id, note) values ($1, 'spend', $2, 'refund', $3, 'Wallet money back')", [o.customer_id, o.wallet_used, o.id]);
}

/* ---------- balances ---------- */

/*
  A balance is a saved total plus the lines written after it. The saved total is moved forward now and then,
  only over lines older than ten minutes, so a line still being written by an open transaction is never skipped.
  Reading a balance therefore touches at most a few hundred lines, however long a member's history is.
*/
export type Balances = { cash: number; spend: number; pending: number; earned: number };
const SUMS = `coalesce(sum(amount) filter (where wallet = 'cash'), 0)::bigint as cash,
  coalesce(sum(amount) filter (where wallet = 'spend'), 0)::bigint as spend,
  coalesce(sum(amount) filter (where wallet = 'pending'), 0)::bigint as pending,
  coalesce(sum(amount) filter (where wallet <> 'pending' and kind in ('commission', 'reversal')), 0)::bigint as earned`;
export async function balances(id: string, q: Sql = sql): Promise<Balances> {
  const [r] = await q(
    `select coalesce(t.upto, 0)::bigint as upto, coalesce(t.cash, 0) + d.cash as cash, coalesce(t.spend, 0) + d.spend as spend,
            coalesce(t.pending, 0) + d.pending as pending, coalesce(t.earned, 0) + d.earned as earned, d.n
     from (select 1) one left join wallet_totals t on t.customer_id = $1
     cross join lateral (select ${SUMS}, count(*)::int as n from wallet_entries where customer_id = $1 and id > coalesce(t.upto, 0)) d`, [id]);
  if (r.n > 300) await saveTotals(id, Number(r.upto)).catch(() => {}); // only speeds up later reads; a failure changes nothing
  return { cash: Number(r.cash), spend: Number(r.spend), pending: Number(r.pending), earned: Number(r.earned) };
}
async function saveTotals(id: string, from: number) {
  await sql(
    `with d as (select ${SUMS}, max(id) as upto from wallet_entries where customer_id = $1 and id > $2 and at < now() - interval '10 minutes')
     insert into wallet_totals (customer_id, cash, spend, pending, earned, upto)
     select $1, cash, spend, pending, earned, upto from d where upto is not null
     on conflict (customer_id) do update set cash = wallet_totals.cash + excluded.cash, spend = wallet_totals.spend + excluded.spend,
       pending = wallet_totals.pending + excluded.pending, earned = wallet_totals.earned + excluded.earned, upto = excluded.upto
     where wallet_totals.upto = $2`, [id, from]);
}
/** Locks the member so two requests at once cannot both spend the same money. */
export const lockMember = (q: Sql, id: string) => q("select id from customers where id = $1 for no key update", [id]);

export type Entry = { id: number; wallet: "cash" | "spend"; amount: number; kind: string; state: string; orderNo: string | null; from: string | null; level: number | null; note: string; at: string };
/** The history a member sees: money in and out of both wallets, plus commission still waiting for delivery. */
export async function entries(id: string, limit = 100): Promise<Entry[]> {
  const rows = await sql(
    `select e.*, o.no as order_no, o.commission_state, f.name as from_name, f.code as from_code from wallet_entries e
     left join orders o on o.id = e.order_id left join customers f on f.id = e.from_customer
     where e.customer_id = $1 and (e.wallet <> 'pending' or (e.kind = 'commission' and o.commission_state in ('pending', 'cancelled')))
     order by e.id desc limit $2`, [id, limit]);
  return rows.map((r) => ({
    id: Number(r.id), wallet: r.wallet === "pending" ? r.goes_to : r.wallet, amount: r.amount, kind: r.kind,
    state: r.wallet !== "pending" ? "done" : r.commission_state === "pending" ? "pending" : "void",
    orderNo: r.order_no, from: r.from_code ? `${r.from_name || "Member"} (${r.from_code})` : null, level: r.level, note: r.note, at: iso(r.at)!,
  }));
}

/* ---------- sponsor ---------- */

export type Member = { id: string; code: string; name: string; sponsorId: string | null; sponsorName: string | null; sponsorCode: string | null; payout: Payout };
export type Payout = { holder?: string; upi?: string; account?: string; ifsc?: string; pan?: string };
export async function member(id: string): Promise<Member | null> {
  const [r] = await sql(`select c.id, c.code, c.name, c.sponsor_id, c.payout, s.name as s_name, s.code as s_code from customers c left join customers s on s.id = c.sponsor_id where c.id = $1`, [id]);
  return r ? { id: r.id, code: r.code, name: r.name, sponsorId: r.sponsor_id, sponsorName: r.s_name, sponsorCode: r.s_code, payout: r.payout ?? {} } : null;
}
/** Member codes are MN1001, MN1002... Links shared before the change used MM, so those still work. */
export const cleanCode = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16).replace(/^MM(?=\d)/, "MN");

export type SponsorProblem = "unknown" | "self" | "has" | "loop" | "team";

/** Ancestors with their distance: the sponsor is 1, the sponsor's sponsor 2, and so on to the top. */
async function ancestors(q: Sql, from: string) {
  return q<{ id: string; lvl: number }>(
    `with recursive up as (
       select id, sponsor_id, 1 as lvl from customers where id = $1
       union all
       select c.id, c.sponsor_id, up.lvl + 1 from customers c join up on c.id = up.sponsor_id where up.lvl < 1000000)
     select id, lvl from up`, [from]);
}
/* Team counts are kept as running totals so a page never has to walk a tree of a million people.
   Adding or removing a member (with their own team) changes the totals of everyone above them. */
async function shiftCounts(q: Sql, member: string, above: { id: string; lvl: number }[], sign: 1 | -1) {
  if (!above.length) return;
  const [t] = await q<{ total: string | number }>("select total from team_stats where customer_id = $1", [member]);
  const moved = Number(t?.total ?? 0) + 1;
  const own = await q<{ level: number; n: number }>("select level, n from team_levels where customer_id = $1 and n <> 0", [member]);
  const ids = above.map((a) => a.id).sort();
  await q(`insert into team_stats (customer_id, total) select id, $2::bigint from unnest($1::text[]) as id order by id
           on conflict (customer_id) do update set total = team_stats.total + excluded.total`, [ids, sign * moved]);
  const cells = new Map<string, number>();
  for (const a of above) {
    if (a.lvl <= LEVELS_SHOWN) cells.set(`${a.id}|${a.lvl}`, (cells.get(`${a.id}|${a.lvl}`) ?? 0) + sign);
    for (const l of own) if (a.lvl + l.level <= LEVELS_SHOWN) cells.set(`${a.id}|${a.lvl + l.level}`, (cells.get(`${a.id}|${a.lvl + l.level}`) ?? 0) + sign * l.n);
  }
  const keys = [...cells.keys()].sort();
  if (keys.length) await q(`insert into team_levels (customer_id, level, n) select id, lvl, n from unnest($1::text[], $2::int[], $3::int[]) as u(id, lvl, n) order by id, lvl
           on conflict (customer_id, level) do update set n = team_levels.n + excluded.n`,
    [keys.map((k) => k.split("|")[0]), keys.map((k) => Number(k.split("|")[1])), keys.map((k) => cells.get(k)!)]);
}

/** Puts a member under a sponsor. A member can choose a sponsor once, and only before they have a team of their own;
    the shop can move anyone. Both people are locked first, in a fixed order, so two requests can never form a circle. */
export async function setSponsor(id: string, code: string, admin = false): Promise<SponsorProblem | null> {
  return tx(async (q) => {
    const [sp] = await q<{ id: string }>("select id from customers where code = $1", [cleanCode(code)]);
    if (!sp) return "unknown";
    if (sp.id === id) return "self";
    if (admin) await q("select pg_advisory_xact_lock(771500)"); // moves of whole teams happen one at a time
    const locked = await q<{ id: string; sponsor_id: string | null }>("select id, sponsor_id from customers where id = any($1) order by id for no key update", [[id, sp.id]]);
    const me = locked.find((r) => r.id === id);
    if (!me || locked.length < 2) return "unknown";
    if (me.sponsor_id === sp.id) return null;
    if (me.sponsor_id && !admin) return "has";
    if (!admin && (await q("select 1 from customers where sponsor_id = $1 limit 1", [id])).length) return "team";
    const above = await ancestors(q, sp.id);
    if (above.some((a) => a.id === id)) return "loop";
    if (me.sponsor_id) await shiftCounts(q, id, await ancestors(q, me.sponsor_id), -1);
    await q("update customers set sponsor_id = $2, sponsor_at = now() where id = $1", [id, sp.id]);
    await shiftCounts(q, id, above, 1);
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

/** Team size down the whole chain, and how many at each of the first ten levels. */
export async function team(id: string) {
  const [[t], levels] = await Promise.all([
    sql<{ total: string | number }>("select total from team_stats where customer_id = $1", [id]),
    sql<{ level: number; n: number }>("select level, n from team_levels where customer_id = $1 and n > 0 order by level", [id]),
  ]);
  return { total: Number(t?.total ?? 0), levels, shown: LEVELS_SHOWN };
}
export async function directTeam(id: string) {
  return sql<{ id: string; name: string; code: string; joined: string; team: number; bought: number }>(
    `select c.id, c.name, c.code, coalesce(c.sponsor_at, c.created_at)::text as joined, coalesce(t.total, 0)::int as team,
            coalesce((select sum(o.commission_base)::bigint from orders o where o.customer_id = c.id and o.status = 'delivered'), 0)::float8 as bought
     from customers c left join team_stats t on t.customer_id = c.id
     where c.sponsor_id = $1 order by c.sponsor_at desc nulls last limit 500`, [id]);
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

/** Shop-wide sums read every row of the wallet book, so they are worked out at most every few minutes and kept. */
async function cached<T>(key: string, seconds: number, work: () => Promise<T>): Promise<T> {
  const [hit] = await sql<{ value: T }>("select value from cache where key = $1 and at > now() - make_interval(secs => $2)", [key, seconds]);
  if (hit) return hit.value;
  const value = await work();
  await sql("insert into cache (key, value, at) values ($1, $2, now()) on conflict (key) do update set value = excluded.value, at = excluded.at", [key, JSON.stringify(value)]);
  return value;
}
export const forgetTotals = () => sql("delete from cache where key like 'network:%'");
export async function networkTotals() {
  return cached("network:totals", 120, async () => {
    const [t] = await sql(
      `select (select count(*) from customers)::float8 as members,
              (select count(*) from customers where sponsor_id is not null)::float8 as sponsored,
              coalesce(sum(amount) filter (where wallet = 'pending'), 0)::float8 as pending,
              coalesce(sum(amount) filter (where wallet <> 'pending' and kind in ('commission', 'reversal')), 0)::float8 as earned,
              coalesce(sum(amount) filter (where wallet = 'cash'), 0)::float8 as cash,
              coalesce(sum(amount) filter (where wallet = 'spend'), 0)::float8 as spend,
              (select coalesce(sum(amount), 0) from withdrawals where status = 'requested')::float8 as waiting,
              (select count(*) from withdrawals where status = 'requested')::float8 as "waitingN",
              (select coalesce(sum(amount), 0) from withdrawals where status = 'paid')::float8 as paid
       from wallet_entries`);
    return t as { members: number; sponsored: number; pending: number; earned: number; cash: number; spend: number; waiting: number; waitingN: number; paid: number };
  });
}
export async function topEarners(limit = 20) {
  return cached(`network:top${limit}`, 300, () => sql<{ id: string; name: string; code: string; earned: number; team: number }>(
    `select c.id, c.name, c.code, e.earned, coalesce(t.total, 0)::float8 as team
     from (select customer_id, sum(amount)::float8 as earned from wallet_entries where wallet <> 'pending' and kind in ('commission', 'reversal') group by customer_id order by 2 desc limit $1) e
     join customers c on c.id = e.customer_id left join team_stats t on t.customer_id = c.id order by e.earned desc`, [limit]));
}
export async function orderCommission(orderId: number) {
  return sql<{ name: string; code: string; customer_id: string; level: number; amount: number; wallet: string; state: string; kind: string }>(
    `select c.name, c.code, e.customer_id, e.level, e.amount, coalesce(e.goes_to, e.wallet) as wallet, e.kind,
            case when e.wallet <> 'pending' then 'done' when o.commission_state = 'pending' then 'pending' else 'void' end as state
     from wallet_entries e join customers c on c.id = e.customer_id join orders o on o.id = e.order_id
     where e.order_id = $1 and e.kind in ('commission', 'reversal') and (e.wallet <> 'pending' or o.commission_state in ('pending', 'cancelled'))
     order by e.kind, e.level, e.id`, [orderId]);
}
