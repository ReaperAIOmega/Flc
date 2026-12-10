import { createFileRoute, Link } from "@tanstack/react-router";
import { pageMeta, StorePage, instagramUrl } from "~/components/Storefront";

const title = "Contact";
const intro = "Reach First Lady Creations about a piece or custom order.";

export const Route = createFileRoute("/contact")({
  head: () => ({ meta: pageMeta(title, intro) }),
  component: () => <StorePage title={title} intro={intro}>
    <div className="store-panel store-copy"><h2>Get in touch</h2><p>Send a custom-order inquiry for a commission. For general questions, reach First Lady Creations on Instagram.</p><div className="store-actions"><Link className="store-button primary" to="/custom-order">Custom-Order Inquiry</Link><a className="store-button" href={instagramUrl}>Instagram</a></div></div>
  </StorePage>,
});
