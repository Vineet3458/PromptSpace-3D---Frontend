import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "../../components/ui/Button";
import { ErrorState } from "../../components/ui/StatePanel";

interface ViewportErrorBoundaryProps {
  children: ReactNode;
  onReset?: () => void;
}

interface ViewportErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Catches runtime Three.js / WebGL initialization failures inside the 3D Canvas
 * so the rest of the editor shell remains responsive and recoverable.
 */
export class ViewportErrorBoundary extends Component<
  ViewportErrorBoundaryProps,
  ViewportErrorBoundaryState
> {
  override state: ViewportErrorBoundaryState = {
    hasError: false,
    message: ""
  };

  static getDerivedStateFromError(error: Error): ViewportErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "Unexpected WebGL rendering error."
    };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ViewportErrorBoundary]", error, info.componentStack);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, message: "" });
    this.props.onReset?.();
  };

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center p-6">
          <div className="w-full max-w-md">
            <ErrorState
              title="3D Viewport Unavailable"
              description={this.state.message}
              action={
                <Button size="sm" variant="secondary" onClick={this.handleRetry}>
                  Retry Viewport
                </Button>
              }
            />
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
