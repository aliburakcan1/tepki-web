type WidgetRenderer = (
  tweetId: string,
  element: HTMLElement,
  options: { theme?: "dark" | "light"; dnt: boolean },
) => Promise<HTMLElement | null | undefined>;

interface TwitterWidgets {
  createTweet: WidgetRenderer;
  load: (element?: HTMLElement) => void;
}

declare global {
  interface Window {
    twttr?: { widgets?: TwitterWidgets };
  }
}

const scriptUrl = "https://platform.twitter.com/widgets.js";
const timeoutMs = 8000;
let widgetsPromise: Promise<TwitterWidgets> | undefined;

function loadTwitterWidgets(): Promise<TwitterWidgets> {
  const widgets = window.twttr?.widgets;
  if (widgets?.createTweet) return Promise.resolve(widgets);
  if (widgetsPromise) return widgetsPromise;

  widgetsPromise = new Promise<TwitterWidgets>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = scriptUrl;
    script.async = true;

    const cleanup = () => {
      window.clearTimeout(timeout);
      script.removeEventListener("load", onLoad);
      script.removeEventListener("error", onError);
    };
    const fail = (message: string) => {
      cleanup();
      script.remove();
      reject(new Error(message));
    };
    const onLoad = () => {
      const loadedWidgets = window.twttr?.widgets;
      if (!loadedWidgets?.createTweet) {
        fail("X widgets loaded without the tweet rendering API");
        return;
      }
      cleanup();
      resolve(loadedWidgets);
    };
    const onError = () => fail("X widgets script could not be loaded");
    const timeout = window.setTimeout(() => fail("X widgets script timed out"), timeoutMs);

    script.addEventListener("load", onLoad);
    script.addEventListener("error", onError);
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    widgetsPromise = undefined;
    throw error;
  });

  return widgetsPromise;
}

async function renderWidget(
  method: "createTweet",
  tweetId: string,
  element: HTMLElement,
  options: { theme?: "dark" | "light" } = {},
): Promise<void> {
  const widgets = await loadTwitterWidgets();
  if (!widgets[method]) throw new Error(`X widgets loaded without ${method}`);
  let timeout: number | undefined;
  try {
    const tweet = await Promise.race([
      widgets[method](tweetId, element, { ...options, dnt: true }),
      new Promise<never>((_, reject) => {
        timeout = window.setTimeout(() => reject(new Error("X widget rendering timed out")), timeoutMs);
      }),
    ]);
    if (!tweet) throw new Error("X widget could not be rendered");
  } finally {
    window.clearTimeout(timeout);
  }

}

export function renderTweet(tweetId: string, element: HTMLElement, options: { theme?: "dark" | "light" } = {}) {
  return renderWidget("createTweet", tweetId, element, options);
}

// A blockquote without tweet text or author makes X render only the media;
// createTweet/createVideo fetch the tweet and always draw the full card.
export async function renderVideo(tweetId: string, element: HTMLElement): Promise<void> {
  const widgets = await loadTwitterWidgets();
  const quote = document.createElement("blockquote");
  quote.className = "twitter-tweet";
  quote.dataset.dnt = "true";
  quote.dataset.mediaMaxWidth = "560";
  const link = document.createElement("a");
  link.href = `https://twitter.com/x/status/${encodeURIComponent(tweetId)}`;
  quote.appendChild(link);
  element.appendChild(quote);

  await new Promise<void>((resolve, reject) => {
    const observer = new MutationObserver(() => {
      if (!element.querySelector("iframe")) return;
      window.clearTimeout(timeout);
      observer.disconnect();
      resolve();
    });
    const timeout = window.setTimeout(() => {
      observer.disconnect();
      reject(new Error("X widget rendering timed out"));
    }, timeoutMs);
    observer.observe(element, { childList: true, subtree: true });
    widgets.load(element);
  });
}
