const ATTRIBUTION_SENT_KEY = "tepki_page_view_attribution_sent";
const UTM_PARAMETERS = ["utm_source", "utm_medium", "utm_campaign"] as const;

export function claimFirstPageViewAttribution(): boolean {
  try {
    if (sessionStorage.getItem(ATTRIBUTION_SENT_KEY)) return false;
    sessionStorage.setItem(ATTRIBUTION_SENT_KEY, "1");
  } catch (error) {
    console.warn('Unable to persist the page-view attribution marker; skipping attribution.', error);
    return false;
  }
  return true;
}

export function getTrafficAttribution(referrer: string, search: string): Record<string, string> {
  const metadata: Record<string, string> = {};
  if (referrer) {
    try {
      const hostname = new URL(referrer).hostname;
      if (hostname) metadata.referrer = hostname;
    } catch {
      // Ignore malformed referrer values rather than logging the full URL.
    }
  }

  const params = new URLSearchParams(search);
  for (const key of UTM_PARAMETERS) {
    const value = params.get(key)?.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 200);
    if (value) metadata[key] = value;
  }
  return metadata;
}
