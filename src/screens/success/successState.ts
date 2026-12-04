import type { PrintPhase } from "./SuccessScreenParts";

const AUTO_CLOSE_SECONDS = 5;

export type SuccessState = {
  isQrReady: boolean;
  timeLeft: number;
  printPhase: PrintPhase;
};

export type SuccessAction =
  | { type: "retryPrint" }
  | { type: "tick" }
  | { type: "qrReady" }
  | { type: "printRequested" }
  | { type: "print1Completed" }
  | { type: "print2Started" }
  | { type: "printCompleted" };

export const initialSuccessState: SuccessState = {
  isQrReady: false,
  timeLeft: AUTO_CLOSE_SECONDS,
  printPhase: "preparing",
};

export function successReducer(state: SuccessState, action: SuccessAction): SuccessState {
  switch (action.type) {
    case "retryPrint":
      return { ...state, printPhase: "preparing", isQrReady: false };
    case "tick":
      return { ...state, timeLeft: Math.max(0, state.timeLeft - 1) };
    case "qrReady":
      if (state.isQrReady) return state;
      return { ...state, isQrReady: true };
    case "printRequested":
      if (state.printPhase !== "preparing") return state;
      return { ...state, printPhase: "printing1" };
    case "print1Completed":
      if (state.printPhase !== "printing1") return state;
      return { ...state, printPhase: "between" };
    case "print2Started":
      if (state.printPhase !== "between") return state;
      return { ...state, printPhase: "printing2" };
    case "printCompleted":
      if (state.printPhase === "revealed") return state;
      return { ...state, printPhase: "revealed" };
    default:
      return state;
  }
}

