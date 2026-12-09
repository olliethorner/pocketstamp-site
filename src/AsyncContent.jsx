import { Component, Suspense } from "react";

class ChunkErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div role="alert" className="rounded-xl bg-white p-6 text-slate-700">
          <p>This content couldn’t load. Reload the page to try again.</p>
          <button type="button" className="ps-button-secondary mt-3" onClick={() => window.location.reload()}>
            Reload page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function AsyncContent({ children, label = "Loading page…" }) {
  return (
    <ChunkErrorBoundary>
      <Suspense fallback={<div role="status" className="p-6 text-sm text-slate-600">{label}</div>}>
        {children}
      </Suspense>
    </ChunkErrorBoundary>
  );
}
