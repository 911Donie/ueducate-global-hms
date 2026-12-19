import { ViewTransition, type ReactNode } from "react";

/**
 * Slides a page in and out when a <Link> navigation is tagged with the
 * "nav-forward" or "nav-back" transition type (landing page <-> login).
 * Other navigations (form redirects, refreshes) don't animate.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const types = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" };
  return (
    <ViewTransition enter={types} exit={types} default="none">
      {children}
    </ViewTransition>
  );
}
