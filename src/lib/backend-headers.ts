import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';

export function backendHeaders(incoming: Headers): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const sessionId = incoming.get('x-session-id');
  if (sessionId) headers['X-Session-Id'] = sessionId;

  // The trusted ingress must append/replace this chain; the backend trusts only configured peers.
  const forwardedFor = incoming.get('x-forwarded-for');
  if (forwardedFor) headers['X-Forwarded-For'] = forwardedFor;

  const secret = process.env.BACKEND_VISITOR_SECRET;
  if (secret) {
    const hops = process.env.BACKEND_TRUSTED_PROXY_HOPS ?? '';
    if (secret.length < 32 || !/^[1-9]\d*$/.test(hops) || Number(hops) > 10) {
      throw new Error('Visitor identity requires a 32-character secret and 1-10 trusted proxy hops');
    }
    const chain = forwardedFor?.split(',').map(address => address.trim()) ?? [];
    const address = chain[chain.length - Number(hops)];
    if (!address || !isIP(address) || address.includes('%')) {
      console.warn('Visitor identity unavailable: trusted ingress address is missing or invalid');
      return headers;
    }
    const timestamp = String(Math.floor(Date.now() / 1000));
    headers['X-Tepki-Visitor-IP'] = address;
    headers['X-Tepki-Visitor-Timestamp'] = timestamp;
    headers['X-Tepki-Visitor-Signature'] = createHmac('sha256', secret)
      .update(`v1\n${address}\n${timestamp}`).digest('hex');
  }
  return headers;
}
