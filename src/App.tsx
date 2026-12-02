import { Component, type ErrorInfo, type ReactNode } from "react";
import Game from "./components/Game";

interface BoundaryState {
  error: string | null;
}

class ErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(err: unknown): BoundaryState {
    return { error: err instanceof Error ? err.message : String(err) };
  }

  componentDidCatch(err: unknown, info: ErrorInfo): void {
    console.error("Moonlight Braves crashed:", err, info);
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="app-bg" style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 24, textAlign: "center", padding: 24 }}>
          <h1 className="px-outline" style={{ fontSize: 20, color: "#FF8A8A" }}>
            THE ARCADE HIT A SNAG
          </h1>
          <p style={{ fontSize: 12, lineHeight: 2, color: "#C5CCE6", maxWidth: 520 }}>{this.state.error}</p>
          <button type="button" className="arcade-btn arcade-btn-primary" style={{ fontSize: 14, padding: "12px 18px" }} onClick={() => window.location.reload()}>
            RESTART
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <Game />
    </ErrorBoundary>
  );
}
