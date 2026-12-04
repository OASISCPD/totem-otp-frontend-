import { Component, type ErrorInfo, type ReactNode } from "react";
import { ErrorModal } from "./ErrorModal";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  private handleRetry = () => {
    window.location.reload();
  };

  private handleBack = () => {
    window.location.href = "/";
  };

  public render() {
    if (this.state.hasError) {
      return (
        <ErrorModal
          isOpen={true}
          message="No pudimos completar esta acción. Intentá nuevamente."
          onRetry={this.handleRetry}
          onBackToHome={this.handleBack}
        />
      );
    }

    return this.props.children;
  }
}
