const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** True when the browser origin matches the host that received the request. */
export function contactSameOrigin(origin: string | null, host: string | null) {
  if (!origin || !host) return false;
  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    return false;
  }
  const target = host.split(",")[0]?.trim();
  if (!target || originUrl.host === target) return !!target;
  try {
    const targetUrl = new URL(`http://${target}`);
    return loopbackHosts.has(originUrl.hostname) && loopbackHosts.has(targetUrl.hostname) && originUrl.port === targetUrl.port;
  } catch {
    return false;
  }
}
