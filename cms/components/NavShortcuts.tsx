import type { I18nClient } from "@payloadcms/translations";
import { hasRole } from "@/lib/auth/roles";
import { NavMenu } from "./NavMenu";

/**
 * The sidebar (2026-12-25, approved mock): the till, the six screens of the
 * day, then the company, security and everything else. Payload's own long
 * list of collections is hidden by custom.scss and lives, with counts and
 * notes, in "Todo lo demás" (EverythingView). The pages check access again;
 * this only decides what to show.
 */
export function NavShortcuts({ i18n, user }: { i18n?: I18nClient; user?: Parameters<typeof hasRole>[0] }) {
  if (!hasRole(user, "owner", "manager")) return null;
  const L = (es: string, en: string) => (i18n?.language === "en" ? en : es);
  return (
    <NavMenu
      home={L("maisha matcha, inicio", "maisha matcha, home")}
      till={L("Abrir la caja", "Open the till")}
      day={[
        { href: "/admin", ico: "home", label: L("Hoy", "Today") },
        { href: "/admin/collections/orders", ico: "orders", label: L("Pedidos", "Orders") },
        { href: "/admin/collections/menu-items", ico: "menu-items", label: L("Carta", "Menu") },
        { href: "/admin/collections/members", ico: "members", label: L("Socios", "Members") },
        { href: "/admin/collections/events", ico: "events", label: L("Eventos", "Events") },
        { href: "/admin/collections/inventory-items", ico: "inventory-items", label: L("Inventario", "Inventory") },
      ]}
      rest={[
        { href: "/admin/globals/business", ico: "business", label: L("Empresa", "Company") },
        { href: "/admin/seguridad", ico: "security", label: L("Seguridad", "Security") },
        { href: "/admin/todo", ico: "more", label: L("Todo lo demás", "Everything else") },
      ]}
    />
  );
}
