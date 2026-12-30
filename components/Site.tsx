import Link from "next/link";
import { setLang } from "@/app/actions";
import { Menu } from "@/components/Menu";
import { bagCount } from "@/lib/bag";
import { currentCustomer } from "@/lib/customers";
import { getText } from "@/lib/i18n";
import { getSettings } from "@/lib/store";
import { POLICIES } from "@/lib/types";

export async function Site({ children, query = "", overlay = false }: { children: React.ReactNode; query?: string; overlay?: boolean }) {
  const { lang, t, pick } = await getText();
  const [s, inBag, me] = await Promise.all([getSettings(), bagCount(), currentCustomer()]);
  const offer = pick(s.offerEn, s.offerHi);
  const name = lang === "hi" ? ["मंगलमूर्ति", "नेटवर्क"] : ["Mangalmurti", "Network"];

  const find = (
    <form className="find" action="/shop" role="search">
      <input type="search" name="q" defaultValue={query} aria-label={t.search} placeholder={t.search} />
      <button aria-label={t.searchBtn}><svg viewBox="0 0 24 24" aria-hidden><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg></button>
    </form>
  );
  const links = (
    <>
      <Link href="/shop">{t.shop}</Link>
      <Link href="/about">{t.about}</Link>
      <Link href="/distributor">{t.distributor}</Link>
      <Link href="/contact">{t.contact}</Link>
      <Link href="/account">{me ? t.s.account : t.s.signIn}</Link>
      <form className="lang" action={setLang.bind(null, lang === "hi" ? "en" : "hi")}>
        <button lang={lang === "hi" ? "en" : "hi"}>{t.other}</button>
      </form>
    </>
  );

  return (
    <>
      <a className="skip" href="#main">{lang === "hi" ? "मुख्य सामग्री पर जाएँ" : "Skip to content"}</a>
      {offer && <p className="offer">{offer}</p>}
      <header className={overlay ? "head head-over" : "head"}>
        <div className="wrap head-in">
          <Link className="brand" href="/">{name[0]}<span>{name[1]}</span></Link>
          <div className="wide">{find}<nav className="nav">{links}</nav></div>
          <Link className="bag-link saved-link" href="/saved" aria-label={t.s.savedTitle}><svg viewBox="0 0 24 24" aria-hidden><path d="M6 4h12v16.5l-6-4.5-6 4.5z" /></svg></Link>
          <Link className="bag-link" href="/bag" aria-label={`${t.s.bag}, ${inBag}`}>
            <svg viewBox="0 0 24 24" aria-hidden><path d="M5 8h14l1 13H4zM8.5 8V6.5a3.5 3.5 0 0 1 7 0V8" /></svg>{inBag > 0 && <b>{inBag}</b>}
          </Link>
          <Menu label={t.menu}>{find}<nav className="nav"><Link className="menu-only" href="/saved">{t.s.savedLink}</Link>{links}</nav></Menu>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="foot">
        <div className="wrap">
          <div className="foot-grid">
            <div>
              <Link className="brand" href="/">{name[0]}<span>{name[1]}</span></Link>
              {s.registeredName && <p style={{ marginTop: 18 }}>{s.registeredName}</p>}
              {s.address && <p>{s.address}</p>}
              {s.gst && <p>GSTIN {s.gst}</p>}
              {s.fssai && <p>FSSAI {s.fssai}</p>}
            </div>
            <div>
              <h2>{t.company}</h2>
              <ul>
                <li><Link href="/shop">{t.shop}</Link></li>
                <li><Link href="/track">{t.s.track}</Link></li>
                <li><Link href="/account">{t.s.account}</Link></li>
                <li><Link href="/about">{t.about}</Link></li>
                <li><Link href="/distributor">{t.distributor}</Link></li>
              </ul>
            </div>
            <div>
              <h2>{t.policies}</h2>
              <ul>{POLICIES.map((p) => <li key={p.slug}><Link href={`/policies/${p.slug}`}>{lang === "hi" ? p.hi : p.en}</Link></li>)}</ul>
            </div>
            <div>
              <h2>{t.contact}</h2>
              <ul>
                {s.phone && <li><a href={`tel:${s.phone.replace(/[^\d+]/g, "")}`}>{s.phone}</a></li>}
                {s.email && <li><a href={`mailto:${s.email}`}>{s.email}</a></li>}
                <li><Link href="/contact">{t.contactTitle}</Link></li>
                <li><Link href="/complaint">{t.s.complaint}</Link></li>
                {s.complaintName && <li>{t.complaintTitle}: {[s.complaintName, s.complaintPhone, s.complaintEmail].filter(Boolean).join(", ")}</li>}
              </ul>
            </div>
          </div>
          <p className="foot-word" aria-hidden>{name[0]}</p>
          <div className="foot-end">
            <span>© {new Date().getFullYear()} Mangalmurti Network</span>
            <a href="https://anuchaaya-org.vercel.app/" target="_blank" rel="noopener">Built by Anuchaaya</a>
          </div>
        </div>
      </footer>
    </>
  );
}
