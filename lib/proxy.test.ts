import { describe, expect, it } from "vitest";
import { defaultProxies, defaultRotationSettings } from "./data";
import { parseProxyLine, parseProxyList, pickNextProxy, serializeProxy } from "./proxy";

describe("parseProxyLine", () => {
  it("parses a complete authenticated URL", () => {
    expect(parseProxyLine("socks5://demo%40user:p%40ss@gateway.example.com:1080")).toEqual({
      host: "gateway.example.com",
      port: 1080,
      protocol: "socks5",
      username: "demo@user",
      password: "p@ss",
    });
  });

  it("applies the selected fallback protocol", () => {
    expect(parseProxyLine("gateway.example.com:8080", "http")).toEqual({
      host: "gateway.example.com",
      port: 8080,
      protocol: "http",
      username: undefined,
      password: undefined,
    });
  });

  it("supports IPv6 gateway notation", () => {
    expect(parseProxyLine("[2001:db8::10]:8443", "https")).toMatchObject({
      host: "2001:db8::10",
      port: 8443,
      protocol: "https",
    });
  });

  it("rejects malformed ports", () => {
    expect(() => parseProxyLine("gateway.example.com:70000")).toThrow("Host or port is invalid");
  });
});

describe("parseProxyList", () => {
  it("ignores comments and reports line-level failures", () => {
    const result = parseProxyList("# provider A\nproxy.example.com:443\ninvalid\n", "https");
    expect(result.proxies).toHaveLength(1);
    expect(result.errors).toEqual([{ line: 3, message: "Use host:port, host:port:user:pass, or a proxy URL" }]);
  });
});

describe("proxy routing helpers", () => {
  it("chooses the lowest-latency eligible gateway", () => {
    expect(pickNextProxy(defaultProxies, defaultRotationSettings)?.id).toBe("px-us-east");
  });

  it("returns null when policy excludes every route", () => {
    const offline = defaultProxies.map((proxy) => ({ ...proxy, status: "offline" as const }));
    expect(pickNextProxy(offline, defaultRotationSettings)).toBeNull();
  });

  it("excludes credentials by default when exporting", () => {
    const value = serializeProxy({ ...defaultProxies[0], password: "secret" });
    expect(value).toBe("https://gateway-east.example.net:8443");
    expect(value).not.toContain("secret");
  });
});
