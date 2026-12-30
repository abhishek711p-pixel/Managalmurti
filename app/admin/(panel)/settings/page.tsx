import { requireAdmin } from "@/lib/auth";
import { googleBack, googleReady } from "@/lib/google";
import { showsCodes, smsReady } from "@/lib/otp";
import { onlineReady, testMode, webhookReady } from "@/lib/razorpay";
import { getSettings } from "@/lib/store";
import { SettingsForm } from "./SettingsForm";

export default async function SettingsPage() {
  await requireAdmin();
  return (
    <>
      <h1>Settings</h1><p className="soft" style={{ marginTop: 8 }}>Anything left empty stays off the website.</p>
      <section className="box" style={{ maxWidth: 760, marginTop: 22 }}><h2>Customer login</h2>
        <p>Mobile OTP: {smsReady() ? <b className="state-on">On</b> : showsCodes() ? <><b className="state-off">Test mode.</b> No SMS is sent. The OTP is shown on the login page, on this computer only.</> : <><b className="red">Off.</b> Customers cannot log in by mobile.</>}</p>
        <p>Google: {googleReady() ? <b className="state-on">On</b> : <b className="state-off">Off</b>}</p>
        <details><summary>How to turn on SMS for the OTP</summary><ol className="how"><li>Register the company on a DLT portal. Indian mobile networks ask for this before they deliver business SMS.</li><li>Make an account on msg91.com. In its OTP section add a template that contains ##OTP## and link your DLT template to it.</li><li>Put the auth key and the template ID in the file .env.local as MSG91_AUTH_KEY and MSG91_TEMPLATE_ID, then restart the site.</li></ol></details>
        <details><summary>How to turn on Google login</summary><ol className="how"><li>In Google Cloud Console make a project, fill in the consent screen, and create an OAuth client of the type Web application.</li><li>Under Authorised redirect URIs add exactly this: <code>{await googleBack()}</code></li><li>Put its ID and secret in the file .env.local as GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, then restart the site.</li></ol></details>
        <p className="hint">Never send these keys to anyone in a chat.</p>
      </section>
      <section className="box" style={{ maxWidth: 760, marginTop: 22 }}><h2>Online payment (Razorpay)</h2>
        <p>{onlineReady() ? <><b className="state-on">On</b>{testMode() && ", in test mode"}. Webhook: {webhookReady() ? "ready" : <b className="red">not set up</b>}.</> : <><b className="state-off">Off.</b> Customers can only pay in cash on delivery.</>}</p>
        <details><summary>How to set it up</summary><ol className="how"><li>In the Razorpay dashboard, open Account and Settings, then API keys, and make a key.</li><li>Put both parts in the file .env.local as RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.</li><li>Under Webhooks add your site address followed by /api/razorpay, choose the event payment.captured, and make up a long secret. Put the same secret in RAZORPAY_WEBHOOK_SECRET.</li><li>Restart the site. Begin with test keys, which start with rzp_test_.</li></ol><p className="hint">Never send these keys to anyone in a chat.</p></details>
      </section>
      <SettingsForm s={await getSettings()} />
    </>
  );
}
