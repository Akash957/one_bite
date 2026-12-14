// Development-only guard against browser security suites (for example
// Kaspersky Anti-Banner) that inject a `bis_skin_checked` attribute into the
// DOM before React hydrates. React compares the real DOM with the server HTML
// and reports a false hydration mismatch for every touched element.
//
// Next.js runs this file after the document is loaded but before hydration
// starts, so we can strip the attribute first and then keep watching for any
// late injection. Production builds do not run this code.
if (process.env.NODE_ENV === "development") {
  const ATTRIBUTE = "bis_skin_checked";

  const strip = (element: Element) => element.removeAttribute(ATTRIBUTE);
  const stripTree = (element: Element) => {
    strip(element);
    element.querySelectorAll(`[${ATTRIBUTE}]`).forEach(strip);
  };

  try {
    document.querySelectorAll(`[${ATTRIBUTE}]`).forEach(strip);

    new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "attributes") {
          strip(mutation.target as Element);
          continue;
        }
        for (const node of mutation.addedNodes)
          if (node instanceof Element) stripTree(node);
      }
    }).observe(document.documentElement, {
      attributes: true,
      attributeFilter: [ATTRIBUTE],
      childList: true,
      subtree: true,
    });
  } catch {
    // Never let a development-only cleanup break the application.
  }
}
