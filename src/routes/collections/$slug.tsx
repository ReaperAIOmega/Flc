import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";

import { categories } from "~/catalog";
import { maxQuantity, readCart, writeCart } from "~/cart";
import { ProductImage, ShopUnavailable } from "~/components/Shop";
import { pageMeta, StorePage } from "~/components/Storefront";
import { formatPrice, getPublishedProduct, type PublicProduct } from "~/products";

export const Route = createFileRoute("/collections/$slug")({
  loader: async ({ params }) => {
    const product = await getPublishedProduct({ data: { slug: params.slug } });
    if (!product) throw notFound();
    return product;
  },
  head: ({ loaderData }) => loaderData ? {
    meta: pageMeta(loaderData.name, loaderData.description.slice(0, 155) || "Explore this First Lady Creations piece."),
  } : {},
  errorComponent: ShopUnavailable,
  component: () => {
    const product = Route.useLoaderData();
    return <ProductPage key={product.id} product={product} />;
  },
});

function ProductPage({ product }: { product: PublicProduct }) {
  const [sku, setSku] = useState(product.variants.find((v) => v.available)?.sku ?? product.variants[0].sku);
  const [message, setMessage] = useState("");
  const variant = product.variants.find((v) => v.sku === sku) ?? product.variants[0];

  function addToCart() {
    const lines = readCart();
    const existing = lines.find((line) => line.sku === variant.sku);
    const quantity = (existing?.quantity ?? 0) + 1;
    if (quantity > Math.min(variant.available, maxQuantity)) {
      setMessage("Your cart already contains the available quantity.");
      return;
    }
    if (existing) existing.quantity = quantity;
    else lines.push({ sku: variant.sku, quantity });
    setMessage(writeCart(lines) ? "Added to your cart." : "Your cart could not be saved.");
  }

  return (
    <StorePage title={product.name} intro={product.collection}>
      <div className="store-detail">
        <div className="store-gallery">
          {product.photos.map((photo, index) => <ProductImage key={photo.id} photo={photo}
            name={product.name} eager={index === 0} />)}
        </div>
        <section className="store-panel store-copy" aria-label="Piece details">
          <Link to="/category/$category" params={{ category: product.category }} search={{}}>
            {categories[product.category].label}
          </Link>
          <p>{product.description}</p>
          <dl><dt>Dimensions</dt><dd>{product.dimensions}</dd></dl>
          <label>Finish and options<select value={sku} onChange={(e) => { setSku(e.target.value); setMessage(""); }}>
            {product.variants.map((v) => <option key={v.sku} value={v.sku}>{v.label}</option>)}
          </select></label>
          <p>{formatPrice(variant.priceCents, product.currency)}</p>
          <p className="store-muted">{variant.available ? "Available for online selection" : "Unavailable online"}</p>
          <div className="store-actions">
            <button type="button" className="store-button primary" disabled={!variant.available} onClick={addToCart}>Add to Cart</button>
            <Link className="store-button" to="/cart">View Cart</Link>
          </div>
          <p role="status">{message}</p>
          {product.customization && <p>{product.customization}</p>}
          <Link to="/custom-order">Inquire about customization</Link>
        </section>
      </div>
    </StorePage>
  );
}
