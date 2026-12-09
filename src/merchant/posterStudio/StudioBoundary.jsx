import { Component } from "react";
export default class StudioBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <section className="md-panel" role="alert"><h2>Poster Studio couldn’t open</h2><p>Your programme and existing posters are still available.</p><a href="/merchant">Return to your dashboard</a></section>;
    return this.props.children;
  }
}
