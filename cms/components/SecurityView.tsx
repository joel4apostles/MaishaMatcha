import type { AdminViewServerProps } from "payload";
import { DefaultTemplate } from "@payloadcms/next/templates";
import { Gutter } from "@payloadcms/ui";
import { verifiedBackOffice } from "@/lib/auth/roles";
import { openAlerts } from "@/lib/auth/alerts";
import { MAX_PASSKEYS, passkeysOf } from "@/lib/auth/passkeys";
import { BACKUP_CODES, FRESH_MINUTES, MAX_SESSION_HOURS, backupCodesLeft, hasFreshCode, openSessions, type SessionUser } from "@/lib/auth/sessions";
import { SecurityPanel } from "./SecurityPanel";

/**
 * "Seguridad": your own open sessions and backup codes. Only ever about the
 * person looking at it. `?volver=` brings an export back after asking for the
 * code; only our own report addresses are followed.
 */
const WORDS = {
  es: {
    title: "Seguridad", intro: "Quién ha entrado con tu cuenta, desde dónde, y cómo cerrarlo todo.",
    sessions: "Sesiones abiertas", unknown: "Dispositivo sin identificar", you: "Eres tú", isNew: "nuevo", since: "Desde el", close: "Cerrar", closeAll: "Cerrar todas las demás", closed: "Hecho.",
    alerts: "Avisos", guessing: "Alguien ha fallado varias veces tu contraseña.", known: "Alguien ha acertado tu contraseña y ha fallado el segundo paso. Si no has sido tú, cámbiala ahora y mira abajo las sesiones abiertas.", changePassword: "Cambiar la contraseña", seen: "Entendido",
    keys: "Llaves de acceso", keysText: "Confirma tu entrada con Face ID, la huella o una llave de seguridad en lugar del código. El código sigue valiendo.", keysNone: "Aún no tienes ninguna.", keyAdd: "Añadir este aparato", keyRemove: "Quitar", keySure: "Seguro: quitar", keyUsed: "Última vez el", keyHave: "Este aparato ya tiene una.", keyFailed: "No se ha añadido. Prueba otra vez.", keyAdded: "Añadida.",
    codes: "Códigos de repuesto", codesText: "Para entrar si no tienes el teléfono. Cada uno vale una vez.", left: "Quedan {n} de {t}.", none: "Aún no tienes ninguno.",
    make: "Crear códigos nuevos", replace: "Los anteriores dejan de valer.", once: "Guárdalos ahora, en papel o en tu gestor de contraseñas. No se vuelven a mostrar.", copy: "Copiar", copied: "Copiado",
    phone: "Cambiar de teléfono", phoneText: "Olvida la app de este teléfono y activa la de otro. Se cierran las demás sesiones y se quitan las llaves de acceso.", phoneGo: "Empezar", phoneSure: "Seguro: olvidar este teléfono",
    always: "Siempre activo", rules: [
      ["Aviso de cada entrada nueva", "Un correo cuando alguien entra con tu cuenta desde otro aparato. Aquí y en Hoy también se ve."],
      ["Aviso si alguien lo intenta", "Cuando fallan varias veces tu contraseña o tu segundo paso."],
      ["El código, otra vez, en lo delicado", `Al exportar datos, cambiar permisos o borrar a un socio, si han pasado más de ${FRESH_MINUTES} minutos.`],
      ["Se cierra solo", `Tras dos horas sin usarlo, y siempre a las ${MAX_SESSION_HOURS} horas.`],
    ],
    failed: "No se ha podido. Prueba otra vez.", forbidden: "Solo propietario o encargado.",
  },
  en: {
    title: "Security", intro: "Who has signed in with your account, from where, and how to close it all.",
    sessions: "Open sessions", unknown: "Unrecognised device", you: "This is you", isNew: "new", since: "Since", close: "Close", closeAll: "Close all the others", closed: "Done.",
    alerts: "Alerts", guessing: "Someone has failed your password several times.", known: "Someone got your password right and failed the second step. If it was not you, change it now and check the open sessions below.", changePassword: "Change the password", seen: "Got it",
    keys: "Passkeys", keysText: "Confirm your sign-in with Face ID, a fingerprint or a security key instead of the code. The code still works.", keysNone: "You have none yet.", keyAdd: "Add this device", keyRemove: "Remove", keySure: "Yes, remove", keyUsed: "Last used", keyHave: "This device already has one.", keyFailed: "It was not added. Try again.", keyAdded: "Added.",
    codes: "Backup codes", codesText: "To sign in without your phone. Each works once.", left: "{n} of {t} left.", none: "You have none yet.",
    make: "Make new codes", replace: "The earlier ones stop working.", once: "Keep them now, on paper or in your password manager. They are not shown again.", copy: "Copy", copied: "Copied",
    phone: "Change phone", phoneText: "Forgets the app on this phone and sets up another. Your other sessions close and your passkeys are removed.", phoneGo: "Start", phoneSure: "Yes, forget this phone",
    always: "Always on", rules: [
      ["A notice for every new sign-in", "An email when someone signs in with your account from another device. It shows here and in Today too."],
      ["A notice if someone tries", "When your password or your second step is failed several times."],
      ["The code again for sensitive things", `When exporting data, changing permissions or deleting a member, if more than ${FRESH_MINUTES} minutes have passed.`],
      ["It closes itself", `After two hours without use, and always after ${MAX_SESSION_HOURS} hours.`],
    ],
    failed: "That did not work. Try again.", forbidden: "Owner or manager only.",
  },
};
export type SecurityWords = (typeof WORDS)["es"];

export async function SecurityView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult;
  const lang = req.i18n.language === "en" ? "en" : "es";
  const w = WORDS[lang];
  const user = req.user as unknown as SessionUser;
  const allowed = verifiedBackOffice(req.user, "owner", "manager");
  const [sessions, left, keys, alerts] = allowed
    ? await Promise.all([openSessions(req.payload, user), backupCodesLeft(req.payload, user.id), passkeysOf(req.payload, user.id), openAlerts(req.payload, user.id)])
    : [[], 0, [], []];
  const asked = typeof searchParams?.volver === "string" ? searchParams.volver : "";
  const back = /^\/api\/reports\/(invoices|iva)\?from=\d{4}-\d{2}-\d{2}&to=\d{4}-\d{2}-\d{2}$|^\/pos\/registrar$/.test(asked) ? asked : null;
  const askNow = Boolean(allowed && back && !(await hasFreshCode(req.payload, user)));
  const date = (iso: string) => new Date(iso).toLocaleString(lang === "en" ? "en-GB" : "es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  return (
    <DefaultTemplate i18n={req.i18n} locale={locale} params={params} payload={req.payload} permissions={permissions} searchParams={searchParams} user={req.user ?? undefined} visibleEntities={visibleEntities}>
      <Gutter className="maisha-dash">
        <header className="md-head"><div><h1>{w.title}</h1><p className="md-sub md-measure">{allowed ? w.intro : w.forbidden}</p></div></header>
        {allowed ? (
          <SecurityPanel w={w} left={left} total={BACKUP_CODES} back={back} askNow={askNow}
            keys={keys.map((k) => ({ id: k.id, label: k.label, note: k.lastUsed ? `${w.keyUsed} ${date(k.lastUsed)}` : `${w.since} ${date(k.since)}` }))} moreKeys={keys.length < MAX_PASSKEYS}
            alerts={alerts.map((a) => ({ id: a.id, known: a.kind === "code", note: [date(a.at), a.place].filter(Boolean).join(" · ") }))}
            sessions={sessions.map((s) => ({ ...s, since: date(s.since) }))} />
        ) : null}
      </Gutter>
    </DefaultTemplate>
  );
}
