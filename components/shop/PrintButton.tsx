"use client";
export const PrintButton = ({ label }: { label: string }) => <button type="button" className="btn no-print" onClick={() => print()}>{label}</button>;
