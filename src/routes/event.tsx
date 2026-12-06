import { createFileRoute, Link } from "@tanstack/react-router";
import { pageMeta, StorePage } from "~/components/Storefront";

const title = "Winter Wonderland Craft & Vendor Market";
const intro = "Find First Lady Creations at Peachtree Mall on December 19–20, 2026.";

export const Route = createFileRoute("/event")({
  head: () => ({ meta: pageMeta(title, intro) }),
  component: () => <StorePage title={title} intro={intro}>
    <section className="store-panel store-copy"><p className="store-eyebrow">December 19–20, 2026</p><h2>Peachtree Mall</h2><p>Meet Porscha Nicole and talk about a custom piece in person.</p><div className="store-actions"><Link className="store-button primary" to="/collections">Browse the Shop</Link><Link className="store-button" to="/custom-order">Request a Custom Piece</Link></div></section>
  </StorePage>,
});
