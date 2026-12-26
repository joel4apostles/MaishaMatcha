"use client";

import { BackupCodeForm } from "./BackupCodeForm";
import { PasskeyButton } from "./PasskeyButton";

/** Under the plugin's six-digit field: the passkey, then the way in without the phone. */
export function VerifyExtras({ lang, back }: { lang: "es" | "en"; back: string }) {
  return (
    <>
      {/* A full load: the session has just proved itself. */}
      <PasskeyButton lang={lang} onDone={() => location.replace(back)} />
      <BackupCodeForm lang={lang} />
    </>
  );
}
