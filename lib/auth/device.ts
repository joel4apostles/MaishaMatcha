/** "Chrome en Mac": enough for a person to recognise their own device. */
export function deviceLabel(ua: string | null | undefined): string {
  const s = ua ?? "";
  const browser = /Edg(e|A|iOS)?\//.test(s) ? "Edge"
    : /OPR\/|Opera/.test(s) ? "Opera"
    : /Firefox\/|FxiOS/.test(s) ? "Firefox"
    : /SamsungBrowser/.test(s) ? "Samsung Internet"
    : /Chrome\/|CriOS/.test(s) ? "Chrome"
    : /Safari\//.test(s) ? "Safari"
    : "Navegador";
  const system = /iPhone/.test(s) ? "iPhone"
    : /iPad/.test(s) ? "iPad"
    : /Android/.test(s) ? "Android"
    : /Macintosh|Mac OS X/.test(s) ? "Mac"
    : /Windows/.test(s) ? "Windows"
    : /Linux/.test(s) ? "Linux"
    : "";
  return system ? `${browser} · ${system}` : browser;
}
