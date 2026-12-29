import { Component } from "react";
import type { ReactNode } from "react";

/** Shows `fallback` when a part of the site can't be loaded or drawn, so the
 *  rest of the machine keeps working. Give it a new key to try again. */
export class PartBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() { return this.state.broken ? this.props.fallback : this.props.children; }
}
