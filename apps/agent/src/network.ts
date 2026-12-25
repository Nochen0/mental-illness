import type { NetworkInterfaceInfo } from "node:os";
import { PairingPayload } from "@mental-illness/protocol";
import qrcode from "qrcode-generator";

export type Interfaces = Record<string, NetworkInterfaceInfo[] | undefined>;

// lower is better. Home networks first; Tailscale/CGNAT (100.64/10) and other ranges are still offered but last.
function rank(ip: string): number {
  const [a = 0, b = 0] = ip.split(".").map(Number);
  if (a === 192 && b === 168) return 0;
  if (a === 10) return 1;
  if (a === 172 && b >= 16 && b <= 31) return 2;
  if (a === 100 && b >= 64 && b <= 127) return 3;
  return 4;
}

// IPv4 only, no loopback or link-local; best guess first
export function lanAddresses(interfaces: Interfaces): string[] {
  const found: string[] = [];
  for (const list of Object.values(interfaces)) {
    for (const info of list ?? []) {
      if (info.family !== "IPv4" || info.internal || info.address.startsWith("169.254.")) continue;
      found.push(info.address);
    }
  }
  return [...new Set(found)].sort((x, y) => rank(x) - rank(y));
}

export type Address = { url: string; name: string };

// a hand-set publicUrl comes first, then the LAN guesses, best first
export function pairingAddresses(opts: { port: number; publicUrl?: string; interfaces: Interfaces }): Address[] {
  const nameOf = (ip: string) => Object.entries(opts.interfaces).find(([, list]) => list?.some((i) => i.address === ip))?.[0] ?? "";
  const lan = lanAddresses(opts.interfaces).map((ip) => ({ url: `ws://${ip}:${opts.port}`, name: nameOf(ip) }));
  if (!opts.publicUrl) return lan;
  return [{ url: opts.publicUrl, name: "config.json" }, ...lan.filter((a) => a.url !== opts.publicUrl)];
}

export type PairingInfo = {
  url: string;
  candidates: string[];
  addresses: Address[];
  payload: PairingPayload;
  qrSvg: string;
  qrAscii: string;
};

export function buildPairingInfo(opts: { secret: string; port: number; publicUrl?: string; pairingUrl?: string; interfaces: Interfaces }): PairingInfo {
  const addresses = pairingAddresses(opts);
  const candidates = addresses.map((a) => a.url);
  const picked = candidates.find((c) => c === opts.pairingUrl);
  const url = picked ?? candidates[0] ?? `ws://127.0.0.1:${opts.port}`;
  const payload: PairingPayload = { v: 1, url, secret: opts.secret };
  const qr = qrcode(0, "M");
  qr.addData(JSON.stringify(payload));
  qr.make();
  return { url, candidates, addresses, payload, qrSvg: qr.createSvgTag({ scalable: true }), qrAscii: qr.createASCII(1) };
}
