import { Suspense } from "react";
import { MailApp } from "@/components/mail/mail-app";
import { MailSkeleton } from "@/components/mail/mail-skeleton";

// The mail UI reads search params and renders only in the browser, so the
// prerendered shell is the skeleton and everything else is client-fetched.
export default function MailPage() {
  return (
    <Suspense fallback={<MailSkeleton />}>
      <MailApp />
    </Suspense>
  );
}
