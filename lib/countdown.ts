export const CANCEL_WINDOW_MS = 15_000;
export const CHECK_IN_WINDOW_MS = 60_000;
export type WindowState =
  | { phase: "idle" }
  | { phase: "counting" | "expired" | "canceled"; startedAt: number; deadline: number };

export function countdown(
  state: WindowState,
  action: { type: "begin"; now: number; duration?: number } | { type: "tick" | "cancel"; now: number },
): WindowState {
  if (action.type === "begin") {
    return state.phase === "counting" ? state :
      { phase: "counting", startedAt: action.now, deadline: action.now + (action.duration ?? CANCEL_WINDOW_MS) };
  }
  if (state.phase !== "counting") return state;
  if (action.now >= state.deadline) return { ...state, phase: "expired" };
  if (action.type === "cancel") return { ...state, phase: "canceled" };
  return state;
}

export function secondsLeft(state: WindowState, now: number) {
  return state.phase === "counting" ? Math.max(0, Math.ceil((state.deadline - now) / 1000)) : 0;
}
