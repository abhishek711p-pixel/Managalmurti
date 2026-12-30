"use client";
import Form from "next/form";

/* One dropdown that filters a list as soon as something is chosen. */
export function PickFilter({ action, name, label, value, options }: { action: string; name: string; label: string; value: string; options: [string, string][] }) {
  return (
    <Form action={action} className="pick" scroll={false}>
      <label className="field"><span>{label}</span>
        <select key={value} name={name} defaultValue={value} onChange={(e) => e.currentTarget.form!.requestSubmit()}>{options.map(([k, text]) => <option key={k} value={k}>{text}</option>)}</select>
      </label>
      <noscript><button className="btn">Show</button></noscript>
    </Form>
  );
}
