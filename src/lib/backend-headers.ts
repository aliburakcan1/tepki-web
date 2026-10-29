export function backendHeaders(incoming: Headers): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const sessionId = incoming.get('x-session-id');
  if (sessionId) headers['X-Session-Id'] = sessionId;

  // The trusted ingress must append/replace this chain; the backend trusts only configured peers.
  const forwardedFor = incoming.get('x-forwarded-for');
  if (forwardedFor) headers['X-Forwarded-For'] = forwardedFor;
  return headers;
}
