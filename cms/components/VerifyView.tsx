import { cloneElement, type ReactElement, type ReactNode } from "react";
import { TOTPVerify } from "payload-totp/rsc";
import { BackupCodeForm } from "./BackupCodeForm";

/** The plugin's code screen, plus a way in without the phone. */
export function VerifyView(props: Parameters<typeof TOTPVerify>[0]) {
  const screen = TOTPVerify({ ...props, pluginOptions: { collection: "users", forceSetup: true } }) as ReactElement<{ children: ReactNode }>;
  const lang = props.i18n?.language === "en" ? "en" : "es";
  return cloneElement(screen, {}, screen.props.children, <BackupCodeForm key="backup" lang={lang} />);
}
