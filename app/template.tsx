/**
 * Re-mounts on every navigation, giving each screen a quick fade-in.
 * Opacity only: a transform here would break `position: fixed` children.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
