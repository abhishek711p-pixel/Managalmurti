"use client";
import { startTransition, useActionState } from "react";
import { POLICIES, STATES, type Settings } from "@/lib/types";
import { submitSettings } from "../../actions";

type Row = [key: keyof Settings, label: string, area?: boolean, hint?: string];
const GROUPS: [string, Row[]][] = [
  ["Company", [["registeredName", "Registered company name"], ["address", "Office address", true], ["state", "State the shop sells from", false, "Decides CGST and SGST, or IGST, on invoices."], ["fssai", "FSSAI licence number", false, "14 digits. Needed to sell food. Shown in the footer and on food products."], ["gst", "GSTIN", false, "With this and a GST rate on every product, customers get a tax invoice. Otherwise an order receipt."], ["gstScheme", "GST type"], ["phone", "Phone"], ["whatsapp", "WhatsApp number", false, "Adds a WhatsApp button to every product."], ["email", "Email"], ["hours", "Working hours"]]],
  ["Delivery and returns", [["deliveryCharge", "Delivery charge (₹)", false, "Empty means free delivery."], ["freeAbove", "Free delivery from (₹)"], ["deliveryDays", "How long delivery takes", false, "For example: 3 to 7 days"], ["pins", "PIN codes you deliver to", true, "Empty means all of India. Or list PIN codes or their first digits: 82, 560, 800001"], ["returnDays", "Days to ask for a return", false, "Counted from delivery. Empty means customers cannot ask on the website."]]],
  ["Network", [["sponsorPct", "Sponsor commission (%)", false, "Share of the bill, after discounts and without delivery, that goes to the buyer's sponsor."], ["passPct", "Passed up each level (%)", false, "Each person passes this share of what they get to their own sponsor. 5 means 5% of 5% of 5% and so on, so the total never goes above the sponsor commission."], ["memberOff", "Member price (% off)", false, "Discount for members who joined with someone's code."], ["spendShare", "Part of commission for shopping only (%)", false, "This share goes to the shopping wallet, the rest to the withdrawable wallet. 0 means all of it can be withdrawn."], ["minWithdraw", "Smallest withdrawal (₹)"]]],
  ["Cash on delivery", [["codFee", "Extra charge for cash (₹)", false, "Shown to the customer before they order."], ["codLimit", "Largest order for cash (₹)"]]],
  ["Grievance officer", [["complaintName", "Person who handles complaints"], ["complaintPhone", "Their phone"], ["complaintEmail", "Their email"]]],
  ["Homepage", [["offerEn", "Offer line at the top", false, "One short line. Leave empty when there is no offer."], ["offerHi", "Offer line in Hindi"], ["promisesEn", "What customers get", true, "One per line. Write only what you really provide."], ["promisesHi", "What customers get, in Hindi", true]]],
  ["About us", [["aboutEn", "Introduction", true], ["aboutHi", "Introduction in Hindi", true], ["missionEn", "Mission", true], ["missionHi", "Mission in Hindi", true], ["visionEn", "Vision", true], ["visionHi", "Vision in Hindi", true]]],
  ["Policies", POLICIES.map((p): Row => [p.key, p.en, true])],
];

export function SettingsForm({ s }: { s: Settings }) {
  const [state, action, busy] = useActionState(submitSettings, {});
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }}>
      <fieldset className="radio"><legend>Selling</legend>
        <label><input type="checkbox" name="ordersOpen" value="yes" defaultChecked={s.ordersOpen === "yes"} /> Take orders on the website</label>
        <label><input type="checkbox" name="codOn" value="yes" defaultChecked={s.codOn === "yes"} /> Accept cash on delivery</label>
        <label><input type="checkbox" name="networkOn" value="yes" defaultChecked={s.networkOn === "yes"} /> Run the network: member prices and commission</label>
      </fieldset>
      {GROUPS.map(([title, rows]) => (
        <fieldset key={title}>
          <legend>{title}</legend>
          {rows.map(([key, label, area, hint]) => (
            <label className="field" key={key}><span>{label}</span>
              {key === "gstScheme" ? <select name="gstScheme" defaultValue={s.gstScheme}><option value="regular">Regular</option><option value="composition">Composition</option></select>
                : key === "state" ? <select name="state" defaultValue={s.state}><option value="">Choose one</option>{STATES.map((x) => <option key={x}>{x}</option>)}</select>
                : area ? <textarea name={key} defaultValue={s[key]} aria-invalid={Boolean(state.errors?.[key])} /> : <input name={key} defaultValue={s[key]} maxLength={2000} aria-invalid={Boolean(state.errors?.[key])} />}
              {key === "gstScheme" ? <small>Composition: no GST is added, customers get a bill of supply, and orders are taken only for addresses in the state above. The GST portal shows which one you are under Taxpayer Type.</small> : hint && <small>{hint}</small>}
              {state.errors?.[key] && <span className="err" role="alert">{state.errors[key]}</span>}
            </label>
          ))}
        </fieldset>
      ))}
      <div className="bar"><button className="btn" disabled={busy}>{busy ? "Saving" : "Save settings"}</button>{state.errors && !busy && <span className="err" role="alert">Not saved. Fix the fields marked in red.</span>}{state.saved && !busy && <span role="status" className="state-on">Saved</span>}</div>
    </form>
  );
}
