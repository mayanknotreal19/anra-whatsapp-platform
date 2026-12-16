import Link from "next/link";
import { Icon } from "../components/ui-icon";
export default function FeaturePlaceholder() {
  return (
    <section className="panel placeholder-wrap">
      <Icon name="sparkles" size={36} />
      <h1>Workspace</h1>
      <strong>Coming in the next build step</strong>
      <p>Your next workspace module will appear here.</p>
      <Link className="btn" href="/dashboard">
        Back to dashboard
      </Link>
    </section>
  );
}
