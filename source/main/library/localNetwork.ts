import net from "net";

/**
 * Whether a host name is on the local network or this machine: plain http
 * is only accepted for those (re-check 2026-12-08, smaller notes). Names are
 * not resolved: a public name that points at a private address still needs
 * https, which errs on the safe side.
 */
export function isLocalNetworkHost(hostname: string): boolean {
    const host = hostname
        .toLowerCase()
        .replace(/^\[|\]$/g, "")
        .replace(/\.$/, "");
    if (host === "localhost" || host.endsWith(".localhost")) return true;
    if (/\.(local|lan|home\.arpa|internal)$/.test(host)) return true;
    if (net.isIPv4(host)) {
        const [a, b] = host.split(".").map(Number);
        return (
            a === 10 ||
            a === 127 ||
            (a === 172 && b >= 16 && b <= 31) ||
            (a === 192 && b === 168) ||
            (a === 169 && b === 254) ||
            (a === 100 && b >= 64 && b <= 127) // CGNAT, used by Tailscale
        );
    }
    if (net.isIPv6(host)) {
        if (host === "::1") return true;
        const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(host);
        if (mapped) return isLocalNetworkHost(mapped[1]);
        const first = parseInt(host.split(":")[0] || "0", 16);
        return (first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80;
    }
    return false;
}
