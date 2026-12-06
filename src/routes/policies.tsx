import { createFileRoute, Link } from "@tanstack/react-router";
import { pageMeta, StorePage } from "~/components/Storefront";

const title = "Store Policies";
const intro = "Current status of First Lady Creations store policies.";

export const Route = createFileRoute("/policies")({
  head: () => ({ meta: pageMeta(title, intro) }),
  component: () => <StorePage title={title} intro={intro}>
    <div className="store-panel store-copy"><p className="store-eyebrow">Pending Owner Approval</p><h2>Policy drafts are under review</h2><p>Shipping, pickup, returns, exchanges, privacy, and terms of sale will be available after approval. Please contact the studio with questions about an inquiry.</p><Link to="/contact">Contact the studio</Link></div>
  </StorePage>,
});
