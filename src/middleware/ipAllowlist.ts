import { RequestHandler } from 'express';
import ipaddr from 'ipaddr.js';
import { config } from '../config.js';
import { log } from '../logger.js';

type ParsedCidr = {
  range: [ipaddr.IPv4 | ipaddr.IPv6, number];
  kind: 'ipv4' | 'ipv6';
};

function parseCidrs(cidrs: string[]): ParsedCidr[] {
  const parsed: ParsedCidr[] = [];
  for (const cidr of cidrs) {
    try {
      const [addr, prefix] = ipaddr.parseCIDR(cidr);
      parsed.push({ range: [addr, prefix], kind: addr.kind() });
    } catch (e) {
      log.warn('ipAllowlist:invalid_cidr', { cidr, err: (e as Error).message });
    }
  }
  return parsed;
}

function extractClientIp(req: Parameters<RequestHandler>[0]): string | null {
  // Express trust proxy must be enabled for req.ip to reflect X-Forwarded-For.
  const raw = req.ip ?? req.socket.remoteAddress ?? null;
  if (!raw) return null;
  // Strip IPv6-mapped IPv4 prefix (::ffff:)
  return raw.replace(/^::ffff:/, '');
}

export function ipAllowlist(): RequestHandler {
  if (config.allowedCidrs.length === 0) {
    log.warn('ipAllowlist:disabled — no ALLOWED_CIDRS set');
    return (_req, _res, next) => next();
  }
  const ranges = parseCidrs(config.allowedCidrs);

  return (req, res, next) => {
    const ip = extractClientIp(req);
    if (!ip) {
      res.status(403).json({ error: 'forbidden', reason: 'no_client_ip' });
      return;
    }
    let addr: ipaddr.IPv4 | ipaddr.IPv6;
    try {
      addr = ipaddr.parse(ip);
    } catch {
      res.status(403).json({ error: 'forbidden', reason: 'unparseable_ip', ip });
      return;
    }

    const permitted = ranges.some(({ range, kind }) => {
      if (kind !== addr.kind()) return false;
      try {
        return addr.match(range);
      } catch {
        return false;
      }
    });

    if (!permitted) {
      log.warn('ipAllowlist:reject', { ip });
      res.status(403).json({ error: 'forbidden', reason: 'ip_not_allowed', ip });
      return;
    }
    next();
  };
}

export function sharedSecret(): RequestHandler {
  if (!config.sharedSecret) {
    return (_req, _res, next) => next();
  }
  return (req, res, next) => {
    const header = req.get('X-MCP-Secret');
    if (header !== config.sharedSecret) {
      res.status(401).json({ error: 'unauthorized', reason: 'bad_shared_secret' });
      return;
    }
    next();
  };
}
