import { lookup } from "node:dns/promises";
import net from "node:net";
import tls from "node:tls";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 10;

type CheckBody = {
  host?: unknown;
  port?: unknown;
  protocol?: unknown;
};

function isPrivateAddress(address: string) {
  if (net.isIPv4(address)) {
    const [a, b] = address.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    );
  }
  const value = address.toLowerCase();
  return value === "::" || value === "::1" || value.startsWith("fc") || value.startsWith("fd") || value.startsWith("fe8") || value.startsWith("fe9") || value.startsWith("fea") || value.startsWith("feb");
}

function connectToGateway(host: string, port: number, useTls: boolean) {
  return new Promise<number>((resolve, reject) => {
    const startedAt = performance.now();
    const socket = useTls
      ? tls.connect({ host, port, servername: net.isIP(host) ? undefined : host, rejectUnauthorized: true })
      : net.connect({ host, port });

    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error("Gateway did not respond within 5 seconds"));
    }, 5_000);

    const event = useTls ? "secureConnect" : "connect";
    socket.once(event, () => {
      clearTimeout(timer);
      const latency = Math.max(1, Math.round(performance.now() - startedAt));
      socket.destroy();
      resolve(latency);
    });
    socket.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

export async function POST(request: Request) {
  let body: CheckBody;
  try {
    body = (await request.json()) as CheckBody;
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const host = typeof body.host === "string" ? body.host.trim().toLowerCase() : "";
  const port = Number(body.port);
  const protocol = typeof body.protocol === "string" ? body.protocol.toLowerCase() : "";

  if (!host || host.length > 253 || host.includes("://") || /[\s/@]/.test(host)) {
    return NextResponse.json({ error: "Enter a valid gateway hostname." }, { status: 400 });
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return NextResponse.json({ error: "Port must be between 1 and 65535." }, { status: 400 });
  }
  if (!["http", "https", "socks5"].includes(protocol)) {
    return NextResponse.json({ error: "Unsupported proxy protocol." }, { status: 400 });
  }

  const allowlist = (process.env.PROXY_CHECK_ALLOWLIST ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  if (!allowlist.length) {
    return NextResponse.json({
      valid: true,
      reachable: null,
      mode: "validation",
      message: "Configuration is valid. Gateway checks are disabled until PROXY_CHECK_ALLOWLIST is configured.",
    });
  }

  if (!allowlist.includes(host)) {
    return NextResponse.json(
      { error: "This gateway is not in the deployment allowlist." },
      { status: 403 },
    );
  }

  try {
    const addresses = await lookup(host, { all: true, verbatim: true });
    if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) {
      return NextResponse.json({ error: "Private or reserved gateway addresses are not allowed." }, { status: 403 });
    }
    const latency = await connectToGateway(host, port, protocol === "https");
    return NextResponse.json({
      valid: true,
      reachable: true,
      mode: "gateway",
      latency,
      message: "The proxy gateway accepted a connection. No proxied request was made.",
    });
  } catch (error) {
    return NextResponse.json({
      valid: true,
      reachable: false,
      mode: "gateway",
      message: error instanceof Error ? error.message : "Gateway check failed.",
    });
  }
}
