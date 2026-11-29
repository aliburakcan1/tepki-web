interface TwitterWidgets {
  createTweet: (
    tweetId: string,
    element: HTMLElement,
    options: { theme?: "dark" | "light"; dnt: boolean },
  ) => Promise<HTMLElement | null | undefined>;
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

export async function renderTweet(
  tweetId: string,
  element: HTMLElement,
  options: { theme?: "dark" | "light" } = {},
): Promise<void> {
  const widgets = await loadTwitterWidgets();
  let timeout: number | undefined;
  try {
    const tweet = await Promise.race([
      widgets.createTweet(tweetId, element, { ...options, dnt: true }),
      new Promise<never>((_, reject) => {
        timeout = window.setTimeout(() => reject(new Error("X tweet rendering timed out")), timeoutMs);
      }),
    ]);
    if (!tweet) throw new Error("X tweet could not be rendered");
  } finally {
    window.clearTimeout(timeout);
  }
}
