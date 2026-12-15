const ipv4Pattern = /^\d{1,3}(?:\.\d{1,3}){3}$/;

export function isSafeExternalUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || url.username || url.password) return false;
    if (url.port && url.port !== "443") return false;
    if (!hostname.includes(".") || hostname === "localhost") return false;
    if (hostname.endsWith(".local") || hostname.endsWith(".internal")) return false;
    if (ipv4Pattern.test(hostname) || hostname.includes(":")) return false;
    return true;
  } catch {
    return false;
  }
}
