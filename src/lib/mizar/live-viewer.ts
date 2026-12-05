import {
  initialLiveViewerState,
  receivePublicLive,
  type LiveViewerState,
} from "./live-viewer-state";

export interface ViewerEnvironment {
  fetch: typeof fetch;
  now: () => number;
  visible: () => boolean;
  onResume: (callback: () => void) => () => void;
  share?: (matchId: string, signal: AbortSignal, poll: () => Promise<void>) => Promise<void>;
  relay?: (
    matchId: string,
    receive: (frame: unknown) => void,
  ) => {
    send: (frame: unknown) => void;
    close: () => void;
  };
}

const POLL_MS = 750;

export function connectLiveViewer(
  matchId: string,
  onState: (state: LiveViewerState) => void,
  environment: ViewerEnvironment,
): () => void {
  let state = initialLiveViewerState();
  let controller: AbortController | undefined;
  let wake: (() => void) | undefined;
  function receive(frame: unknown) {
    if (!environment.visible()) return;
    if (frame === null || frame === false) {
      const connection = frame === null ? "subscribed" : "unavailable";
      if (state.snapshot || state.connection !== connection) {
        state = { ...state, connection, snapshot: null, receivedAt: null };
        onState(state);
      }
      return;
    }
    if (
      typeof frame !== "object" ||
      !frame ||
      !("snapshot" in frame) ||
      !("ageMs" in frame) ||
      typeof frame.ageMs !== "number" ||
      !Number.isFinite(frame.ageMs) ||
      frame.ageMs < 0 ||
      frame.ageMs >= 10_000
    )
      return;
    const next = receivePublicLive(state, frame.snapshot, matchId, environment.now() - frame.ageMs);
    if (next !== state) {
      state = next;
      onState(state);
    }
  }
  const relay = environment.relay?.(matchId, receive);
  async function poll(signal: AbortSignal) {
    while (!signal.aborted) {
      const started = environment.now();
      let frame: unknown;
      try {
        const response = await environment.fetch(
          `/api/matches/${encodeURIComponent(matchId)}/live-viewer`,
          { cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(3000)]) },
        );
        if (response.status === 204) frame = null;
        else if (response.ok) {
          const data = await response.json();
          frame = { snapshot: data.snapshot, ageMs: data.ageMs + environment.now() - started };
        } else frame = false;
      } catch {
        frame = false;
      }
      if (signal.aborted) return;
      receive(frame);
      relay?.send(frame);
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, Math.max(0, POLL_MS - (environment.now() - started)));
        wake = () => {
          clearTimeout(timer);
          resolve();
        };
      });
    }
  }
  function updateVisibility() {
    if (!environment.visible()) {
      controller?.abort();
      controller = undefined;
      wake?.();
      return;
    }
    if (controller) return;
    const { signal } = (controller = new AbortController());
    if (environment.share && relay)
      void environment
        .share(matchId, signal, () => poll(signal))
        .catch(() => {
          if (!signal.aborted) return poll(signal);
        });
    else void poll(signal);
  }
  const unsubscribe = environment.onResume(updateVisibility);
  updateVisibility();
  return () => {
    controller?.abort();
    wake?.();
    relay?.close();
    unsubscribe();
  };
}

export function browserViewerEnvironment(): ViewerEnvironment {
  return {
    fetch: window.fetch.bind(window),
    now: () => performance.now(),
    visible: () => document.visibilityState === "visible" && navigator.onLine,
    ...(navigator.locks &&
      typeof BroadcastChannel !== "undefined" && {
        share: (matchId, signal, poll) =>
          navigator.locks.request(`rivalhub.live:${matchId}`, { signal }, poll),
        relay(matchId, receive) {
          const channel = new BroadcastChannel(`rivalhub.live:${matchId}`);
          channel.onmessage = (event: MessageEvent<{ frame: unknown; sentAt: number }>) => {
            const { frame, sentAt } = event.data;
            receive(
              frame &&
                typeof frame === "object" &&
                "ageMs" in frame &&
                typeof frame.ageMs === "number"
                ? { ...frame, ageMs: frame.ageMs + Math.max(0, Date.now() - sentAt) }
                : frame,
            );
          };
          return {
            send: (frame) => channel.postMessage({ frame, sentAt: Date.now() }),
            close: () => channel.close(),
          };
        },
      }),
    onResume(callback) {
      document.addEventListener("visibilitychange", callback);
      window.addEventListener("online", callback);
      window.addEventListener("offline", callback);
      window.addEventListener("pageshow", callback);
      return () => {
        document.removeEventListener("visibilitychange", callback);
        window.removeEventListener("online", callback);
        window.removeEventListener("offline", callback);
        window.removeEventListener("pageshow", callback);
      };
    },
  };
}
