import { createFileRoute, Link } from "@tanstack/react-router";
import { pageMeta, StorePage } from "~/components/Storefront";

const title = "Care Instructions";
const intro = "General handling guidance for First Lady Creations pieces.";

export const Route = createFileRoute("/care")({
  head: () => ({ meta: pageMeta(title, intro) }),
  component: () => <StorePage title={title} intro={intro}>
    <div className="store-panel store-copy"><h2>Everyday care</h2><ul className="list-disc pl-5"><li>Dust with a soft, dry cloth.</li><li>Keep pieces away from direct heat and abrasive cleaners.</li><li>Ask about material-specific care, cleaning, and intended use before using a piece with water, food, or heat.</li></ul><Link to="/contact">Ask about your piece</Link></div>
  </StorePage>,
});
