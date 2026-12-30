// Lets the buttons under the live player (Watch / Listen, Cast to TV, Full screen) talk to the player on
// the page. The player publishes what it is playing; the bar asks it to go full screen through an event.
import { useSyncExternalStore } from "react";

export interface PlayerBridgeState {
  /** The live feed (not the standby loop) when it is playing, else "". */
  source: string;
  title: string;
  ready: boolean;
  streamId?: string;
}

export const PLAYER_FULLSCREEN_EVENT = "mxf:player-fullscreen";

let state: PlayerBridgeState = { source: "", title: "", ready: false };
const subs = new Set<() => void>();

export function setPlayerState(next: PlayerBridgeState) {
  if (next.source === state.source && next.title === state.title && next.ready === state.ready && next.streamId === state.streamId) return;
  state = next;
  subs.forEach((f) => f());
}

export function clearPlayerState() {
  setPlayerState({ source: "", title: "", ready: false });
}

export function requestPlayerFullscreen() {
  window.dispatchEvent(new Event(PLAYER_FULLSCREEN_EVENT));
}

export function usePlayerBridge(): PlayerBridgeState {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
    () => state
  );
}
