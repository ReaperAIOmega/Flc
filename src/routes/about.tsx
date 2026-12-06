import { createFileRoute, Link } from "@tanstack/react-router";
import { pageMeta, StorePage } from "~/components/Storefront";

const title = "About";
const intro = "Meet Porscha Nicole, founder and creative director of First Lady Creations.";

export const Route = createFileRoute("/about")({
  head: () => ({ meta: pageMeta(title, intro) }),
  component: () => <StorePage title={title} intro={intro}>
    <div className="store-panel store-copy"><h2>Porscha Nicole</h2><p>Founder &amp; Creative Director</p><p>Have a piece in mind? Share your ideas with Porscha to start a custom-order conversation.</p><Link className="store-button primary" to="/custom-order">Request a Custom Piece</Link></div>
  </StorePage>,
});
