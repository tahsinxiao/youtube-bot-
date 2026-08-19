import type { ProxyNode, ProxyProtocol, RotationSettings } from "./types";

export interface ParsedProxy {
  host: string;
  port: number;
  protocol: ProxyProtocol;
  username?: string;
  password?: string;
}

const protocols: ProxyProtocol[] = ["http", "https", "socks5"];

function validPort(value: number) {
  return Number.isInteger(value) && value > 0 && value <= 65535;
}

export function parseProxyLine(input: string, fallbackProtocol: ProxyProtocol = "https"): ParsedProxy {
  const line = input.trim();
  if (!line || line.startsWith("#")) throw new Error("Empty or commented line");

  if (line.includes("://")) {
    let url: URL;
    try {
      url = new URL(line);
    } catch {
      throw new Error("Invalid proxy URL");
    }
    const protocol = url.protocol.replace(":", "") as ProxyProtocol;
    if (!protocols.includes(protocol)) throw new Error("Protocol must be http, https, or socks5");
    const port = Number(url.port || (protocol === "https" ? 443 : protocol === "http" ? 80 : 1080));
    if (!url.hostname || !validPort(port)) throw new Error("Host or port is invalid");
    return {
      host: url.hostname,
      port,
      protocol,
      username: url.username ? decodeURIComponent(url.username) : undefined,
      password: url.password ? decodeURIComponent(url.password) : undefined,
    };
  }

  const ipv6Match = line.match(/^\[([^\]]+)]:(\d+)(?::([^:]*):(.+))?$/);
  if (ipv6Match) {
    const port = Number(ipv6Match[2]);
    if (!validPort(port)) throw new Error("Port is invalid");
    return {
      host: ipv6Match[1],
      port,
      protocol: fallbackProtocol,
      username: ipv6Match[3] || undefined,
      password: ipv6Match[4] || undefined,
    };
  }

  const parts = line.split(":");
  if (parts.length !== 2 && parts.length !== 4) {
    throw new Error("Use host:port, host:port:user:pass, or a proxy URL");
  }
  const [host, portText, username, password] = parts;
  const port = Number(portText);
  if (!host || !validPort(port)) throw new Error("Host or port is invalid");
  return {
    host,
    port,
    protocol: fallbackProtocol,
    username: username || undefined,
    password: password || undefined,
  };
}

export function parseProxyList(input: string, fallbackProtocol: ProxyProtocol = "https") {
  const proxies: ParsedProxy[] = [];
  const errors: { line: number; message: string }[] = [];

  input.split(/\r?\n/).forEach((raw, index) => {
    if (!raw.trim() || raw.trim().startsWith("#")) return;
    try {
      proxies.push(parseProxyLine(raw, fallbackProtocol));
    } catch (error) {
      errors.push({ line: index + 1, message: error instanceof Error ? error.message : "Invalid entry" });
    }
  });

  return { proxies, errors };
}

export function serializeProxy(proxy: ProxyNode, includeCredentials = false) {
  const auth = includeCredentials && proxy.username
    ? `${encodeURIComponent(proxy.username)}${proxy.password ? `:${encodeURIComponent(proxy.password)}` : ""}@`
    : "";
  const host = proxy.host.includes(":") ? `[${proxy.host}]` : proxy.host;
  return `${proxy.protocol}://${auth}${host}:${proxy.port}`;
}

export function pickNextProxy(proxies: ProxyNode[], settings: RotationSettings, cursor = 0): ProxyNode | null {
  let pool = proxies.filter((proxy) => proxy.status !== "offline" && proxy.status !== "checking");
  if (settings.healthyOnly) pool = pool.filter((proxy) => proxy.status === "healthy");
  if (settings.preferredRegion !== "Any region") {
    const regional = pool.filter((proxy) => proxy.countryCode === settings.preferredRegion);
    if (regional.length) pool = regional;
  }
  pool = pool.filter((proxy) => proxy.activeSessions < Math.min(proxy.maxConcurrent, settings.maxConcurrency));
  if (!pool.length) return null;

  if (settings.strategy === "least-latency") {
    return [...pool].sort((a, b) => (a.latency ?? Number.MAX_SAFE_INTEGER) - (b.latency ?? Number.MAX_SAFE_INTEGER))[0];
  }
  if (settings.strategy === "weighted") {
    return [...pool].sort((a, b) => b.weight - a.weight)[cursor % pool.length];
  }
  if (settings.strategy === "geo-priority") {
    return [...pool].sort((a, b) => a.country.localeCompare(b.country) || b.weight - a.weight)[cursor % pool.length];
  }
  return pool[cursor % pool.length];
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US", {
    notation: value >= 10_000 ? "compact" : "standard",
    maximumFractionDigits: value >= 1_000_000 ? 1 : 0,
  }).format(value);
}

export function relativeTime(value: string | null) {
  if (!value) return "Never";
  const diff = new Date(value).getTime() - Date.now();
  const abs = Math.abs(diff);
  const formatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (abs < 60_000) return formatter.format(Math.round(diff / 1_000), "second");
  if (abs < 3_600_000) return formatter.format(Math.round(diff / 60_000), "minute");
  if (abs < 86_400_000) return formatter.format(Math.round(diff / 3_600_000), "hour");
  return formatter.format(Math.round(diff / 86_400_000), "day");
}
