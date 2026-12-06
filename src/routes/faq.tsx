import { createFileRoute, Link } from "@tanstack/react-router";
import { pageMeta, StorePage } from "~/components/Storefront";

const title = "Frequently Asked Questions";
const intro = "Answers about finding a piece, requesting a commission, and visiting the market.";

export const Route = createFileRoute("/faq")({
  head: () => ({ meta: pageMeta(title, intro) }),
  component: () => <StorePage title={title} intro={intro}>
    <div className="store-panel store-copy store-faq"><details open><summary>How do I request a custom piece?</summary><p>Use the <Link to="/custom-order">custom-order form</Link> to share the piece you have in mind and the date you need it.</p></details><details><summary>Can I order online?</summary><p>Online checkout is in testing. Browse the <Link to="/collections">shop</Link> or contact the studio about a piece.</p></details><details><summary>Where can I visit in person?</summary><p>See the <Link to="/event">market page</Link> for the December event dates and venue.</p></details></div>
  </StorePage>,
});
