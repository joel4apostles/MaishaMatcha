import type { I18nClient } from "@payloadcms/translations";
import { BrandMark } from "../../components/BrandMark";
import { BrandWordmark } from "../../components/BrandWordmark";

/** The login screen's lockup, in kit green. */
export function AdminLogo() {
  return (
    <div className="maisha-admin-logo">
      <BrandMark />
      <BrandWordmark />
    </div>
  );
}

/** Under the lockup: where you are, and what will be asked. */
export function LoginTitle({ i18n }: { i18n?: I18nClient }) {
  const en = i18n?.language === "en";
  return (
    <div className="maisha-login-title">
      <h1>{en ? "Back office" : "Administración"}</h1>
      <p>{en ? "Your password, then your fingerprint or the code." : "Tu contraseña y, después, la huella o el código."}</p>
    </div>
  );
}
