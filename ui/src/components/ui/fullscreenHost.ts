import { useEffect, useState } from "react";

/**
 * Where an overlay must be mounted to be seen: a fullscreen element hides
 * everything outside it. A media element or iframe cannot show children.
 */
export function fullscreenHost(): HTMLElement {
  const fullscreen = document.fullscreenElement;
  return fullscreen instanceof HTMLElement && !(fullscreen instanceof HTMLMediaElement) && !(fullscreen instanceof HTMLIFrameElement) ? fullscreen : document.body;
}

/** The current overlay host, following the page in and out of fullscreen. */
export function useFullscreenHost(): HTMLElement {
  const [host, setHost] = useState(fullscreenHost);
  useEffect(() => {
    const update = () => setHost(fullscreenHost());
    update();
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  return host;
}
