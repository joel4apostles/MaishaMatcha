import { cloneElement, type ReactElement, type ReactNode } from "react";
import { TOTPVerify } from "payload-totp/rsc";
import { VerifyExtras } from "./VerifyExtras";

/** The plugin's code screen, plus the passkey and the backup codes. */
export function VerifyView(props: Parameters<typeof TOTPVerify>[0]) {
  const screen = TOTPVerify({ ...props, pluginOptions: { collection: "users", forceSetup: true } }) as ReactElement<{ children: ReactNode }>;
  const lang = props.i18n?.language === "en" ? "en" : "es";
  // Only our own admin addresses are followed.
  const asked = props.searchParams?.back;
  const back = typeof asked === "string" && /^\/admin(\/[\w-]+)*\/?$/.test(asked) ? asked : "/admin";
  return cloneElement(screen, {}, screen.props.children, <VerifyExtras key="extras" lang={lang} back={back} />);
}
