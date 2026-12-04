import { browserViewerEnvironment, connectLiveViewer, type ViewerEnvironment } from "./live-viewer";
import { initialLiveViewerState, type LiveViewerState } from "./live-viewer-state";

export function createLiveViewerSubscriptions(environment: ViewerEnvironment) {
  const entries = new Map<
    string,
    {
      state: LiveViewerState;
      listeners: Set<(state: LiveViewerState) => void>;
      stop: () => void;
    }
  >();
  return (matchId: string, onState: (state: LiveViewerState) => void): (() => void) => {
    let entry = entries.get(matchId);
    if (!entry) {
      entry = { state: initialLiveViewerState(), listeners: new Set(), stop: () => {} };
      entries.set(matchId, entry);
      const receiver = entry;
      receiver.stop = connectLiveViewer(
        matchId,
        (state) => {
          receiver.state = state;
          for (const listener of receiver.listeners) listener(state);
        },
        environment,
      );
    }
    const receiver = entry;
    const listener = (state: LiveViewerState) => onState(state);
    receiver.listeners.add(listener);
    // Retain the original monotonic receipt time. Re-entry cannot refresh age.
    onState(receiver.state);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      receiver.listeners.delete(listener);
      if (receiver.listeners.size === 0) {
        entries.delete(matchId);
        receiver.stop();
      }
    };
  };
}

let browserSubscribe: ReturnType<typeof createLiveViewerSubscriptions> | undefined;
export function subscribeBrowserLiveViewer(
  matchId: string,
  onState: (state: LiveViewerState) => void,
) {
  browserSubscribe ??= createLiveViewerSubscriptions(browserViewerEnvironment());
  return browserSubscribe(matchId, onState);
}
