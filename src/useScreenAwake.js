import { useEffect } from "react";

// Stops the phone from locking while active is true, because a locked phone pauses
// uploads. Browsers without this feature, or in battery saver, simply carry on.
export function useScreenAwake(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return;
    let stopped = false;
    let lock = null;

    async function keepAwake() {
      if (document.visibilityState !== "visible") return;
      try {
        const newLock = await navigator.wakeLock.request("screen");
        if (stopped) newLock.release();
        else lock = newLock;
      } catch {
        // The phone refused, for example because the battery is low.
      }
    }

    keepAwake();
    // The browser drops the lock when someone switches apps, so ask again on return.
    document.addEventListener("visibilitychange", keepAwake);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", keepAwake);
      lock?.release();
    };
  }, [active]);
}
