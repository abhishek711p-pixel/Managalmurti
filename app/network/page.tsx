import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { JoinForm, MoveForm, PayoutForm, ShareCode, WithdrawForm } from "@/components/shop/NetworkForms";
import { Site } from "@/components/Site";
import { currentCustomer, siteUrl } from "@/lib/customers";
import { fill, inr, shortDay } from "@/lib/format";
import { getText } from "@/lib/i18n";
import type { ShopText } from "@/lib/i18n-shop";
import { balances, directTeam, entries, member, REF_COOKIE, rules, share, split, team as teamOf, withdrawals, type Entry } from "@/lib/network";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = { title: "My network", robots: { index: false } };

function entryText(e: Entry, t: ShopText) {
  const line = {
    commission: fill(t.kCommission, { who: e.from ?? "", n: e.level ?? 1 }), reversal: fill(t.kReversal, { note: e.note }), spend: t.kSpend, refund: t.kRefund,
    withdraw: t.kWithdraw, withdraw_back: t.kWithdrawBack, move: t.kMove, adjust: e.note ? `${t.kAdjust}: ${e.note}` : t.kAdjust,
  }[e.kind] ?? e.kind;
  return e.orderNo ? `${line}. ${fill(t.nOrder, { no: e.orderNo })}` : line;
}

export default async function Network() {
  const me = await currentCustomer();
  if (!me) redirect("/account/login?next=/network");
  const { t } = await getText();
  const [m, s, b, levels, team, history, asks, site] = await Promise.all([member(me.id), getSettings(), balances(me.id), teamOf(me.id), directTeam(me.id), entries(me.id), withdrawals({ customer: me.id }), siteUrl()]);
  if (!m) redirect("/account/login?next=/network");
  const r = rules(s);
  const link = `${site}/join/${m.code}`;
  const total = levels.total;
  const bill = 100000, ex = split(bill - share(bill, r.memberOffBp), ["a", "b", "c", "d"], r);
  const cards: [string, number, string?][] = [[t.s.nCash, b.cash], [t.s.nSpend, b.spend], [t.s.nPending, b.pending, t.s.nPendingHint], [t.s.nEarned, b.earned]];

  return (
    <Site>
      <section className="acc-head">
        <div className="wrap acc-head-in net-head">
          <div className="acc-who">
            <h1>{t.s.nTitle}</h1>
            <p>{t.s.nCode}</p>
            <p className="net-code">{m.code}</p>
          </div>
          <ShareCode link={link} t={t.s} />
        </div>
      </section>
      <div className="wrap net-body">
        {!r.on && <p className="err" role="status">{t.s.nClosed}</p>}
        <p className="net-intro">{t.s.nShare}</p>

        <section className="net-sponsor">
          <h2>{t.s.nSponsor}</h2>
          {m.sponsorId ? <p><b>{m.sponsorName || t.s.account}</b> <span className="soft">{fill(t.s.nCodeLabel, { code: m.sponsorCode ?? "" })}</span></p>
            : <><p className="hint">{t.s.nNoSponsor}</p><JoinForm t={t.s} code={(await cookies()).get(REF_COOKIE)?.value ?? ""} /></>}
        </section>

        <section>
          <h2>{t.s.nWallets}</h2>
          <ul className="net-cards">{cards.map(([label, amount, hint], i) => (
            <li key={label} style={{ "--i": i } as React.CSSProperties}><span>{label}</span><b className={amount < 0 ? "red" : undefined}>{inr(amount)}</b>{hint && <small>{hint}</small>}</li>
          ))}</ul>
          <div className="net-forms">
            <details className="fold" open><summary>{t.s.nWithdraw}</summary><WithdrawForm t={t.s} min={inr(r.minWithdraw)} /></details>
            <details className="fold"><summary>{t.s.nMove}</summary><MoveForm t={t.s} /></details>
            <details className="fold"><summary>{t.s.nPayout}</summary><PayoutForm t={t.s} p={m.payout} /></details>
          </div>
        </section>

        <section className="net-how">
          <h2>{t.s.nHow}</h2>
          <p>{fill(t.s.nHowText, { sponsor: r.sponsor, pass: r.pass, off: r.memberOff })}</p>
          {ex.length >= 3 && <p className="soft">{fill(t.s.nHowExample, { bill: inr(bill), a: inr(ex[0].amount), b: inr(ex[1].amount), c: inr(ex[2].amount) })}</p>}
        </section>

        <section>
          <h2>{t.s.nTeam}</h2>
          {total === 0 ? <p className="soft">{t.s.nNoTeam}</p> : <>
            <p><b>{fill(t.s.nTeamTotal, { n: total.toLocaleString("en-IN") })}</b></p>
            <ul className="net-levels">{levels.levels.map((l) => <li key={l.level}><span>{fill(t.s.nLevel, { n: l.level })}</span><b>{l.n.toLocaleString("en-IN")}</b></li>)}</ul>
            {levels.levels.length >= levels.shown && <p className="hint">{fill(t.s.nLevelsNote, { n: levels.shown })}</p>}
            <h3>{t.s.nDirect}</h3>
            <ul className="net-team">{team.map((x) => (
              <li key={x.id}><b>{x.name || t.s.account}</b><span className="soft">{x.code}, {shortDay(new Date(x.joined).toISOString())}</span><span>{fill(t.s.nTheirTeam, { n: x.team })}</span></li>
            ))}</ul>
          </>}
        </section>

        {asks.length > 0 && <section>
          <h2>{t.s.nRequests}</h2>
          <ul className="net-history">{asks.map((w) => (
            <li key={w.id}><span>{shortDay(w.createdAt)}</span><span>{inr(w.amount)}</span><span className={w.status === "paid" ? "good-text" : w.status === "rejected" ? "red" : "soft"}>{{ requested: t.s.wRequested, paid: t.s.wPaid, rejected: t.s.wRejected }[w.status]}{w.ref && `, ${w.ref}`}{w.note && `, ${w.note}`}</span></li>
          ))}</ul>
        </section>}

        <section>
          <h2>{t.s.nHistory}</h2>
          {history.length === 0 ? <p className="soft">{t.s.nNoHistory}</p> : (
            <ul className="net-history">{history.map((e) => (
              <li key={e.id} className={e.state === "void" ? "void" : undefined}>
                <span>{shortDay(e.at)}</span>
                <span>{entryText(e, t.s)}{e.state !== "done" && <small> ({e.state === "pending" ? t.s.stPending : t.s.stVoid})</small>}</span>
                <span className="soft">{e.wallet === "cash" ? t.s.nCash : t.s.nSpend}</span>
                <b className={e.amount < 0 ? "red" : "good-text"}>{e.amount > 0 ? "+" : "−"}{inr(Math.abs(e.amount))}</b>
              </li>
            ))}</ul>
          )}
        </section>
        <p><Link className="link" href="/account">{t.s.account}</Link></p>
      </div>
    </Site>
  );
}
