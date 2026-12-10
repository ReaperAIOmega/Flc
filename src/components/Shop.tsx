import { Link } from "@tanstack/react-router";

import { categories, categoryKeys, filterProducts, isCategory } from "~/catalog";
import { StorePage } from "~/components/Storefront";
import { COLLECTIONS, formatPrice, type PublicPhoto, type PublicProduct } from "~/products";

export function ProductImage({ photo, name, eager = false }: {
  photo: PublicPhoto; name: string; eager?: boolean;
}) {
  return (
    <figure className="store-photo">
      <img src={`/api/product-photo/${photo.id}`} alt={photo.alt || name}
        loading={eager ? "eager" : "lazy"} decoding="async" />
      {photo.kind && photo.kind !== "original" &&
        <figcaption>Digital recreation · {photo.kind === "luxury-recreation" ? "Luxury" : "Standard"}</figcaption>}
    </figure>
  );
}

export type ShopSearch = { q?: string; category?: string; collection?: string };

export function shopSearch(raw: Record<string, unknown>): ShopSearch {
  const q = typeof raw.q === "string" ? raw.q.trim().slice(0, 100) : "";
  const category = typeof raw.category === "string" && isCategory(raw.category) ? raw.category : "";
  const collection = COLLECTIONS.find((name) => name === raw.collection);
  return { ...(q && { q }), ...(category && { category }), ...(collection && { collection }) };
}

export function Shop({ products, search, fixedCategory }: {
  products: PublicProduct[]; search: ShopSearch; fixedCategory?: keyof typeof categories;
}) {
  const category = fixedCategory ?? search.category ?? "";
  const visible = filterProducts(products, search.q ?? "", category, search.collection ?? "");
  return (
    <StorePage title={fixedCategory ? categories[fixedCategory].label : "The Shop"}
      intro="Explore the collections by piece or find something made just for you.">
      <nav className="store-filters" aria-label="Product categories">
        <Link to="/collections" search={{}} activeOptions={{ exact: true, includeSearch: false }}>All Pieces</Link>
        {categoryKeys.map((key) => (
          <Link key={key} to="/category/$category" params={{ category: key }}
            search={{}}>{categories[key].label}</Link>
        ))}
      </nav>
      <form className="store-search store-panel" method="get"
        action={fixedCategory ? `/category/${fixedCategory}` : "/collections"}
        key={JSON.stringify(search)}>
        <label>Search pieces<input name="q" type="search" defaultValue={search.q} maxLength={100} /></label>
        {!fixedCategory && <label>Category<select name="category" defaultValue={search.category}>
          <option value="">All categories</option>
          {categoryKeys.map((key) => <option key={key} value={key}>{categories[key].label}</option>)}
        </select></label>}
        <label>Collection<select name="collection" defaultValue={search.collection}>
          <option value="">All collections</option>
          {COLLECTIONS.map((name) => <option key={name}>{name}</option>)}
        </select></label>
        <button className="store-button primary">Apply Filters</button>
      </form>
      {visible.length > 0 ? (
        <>
          <p className="store-result">{visible.length} {visible.length === 1 ? "piece" : "pieces"}</p>
          <ul className="store-products">
            {visible.map((p) => (
              <li key={p.id} className="store-panel">
                <Link to="/collections/$slug" params={{ slug: p.slug }}>
                  <ProductImage photo={p.photos[0]} name={p.name} />
                  <div className="store-card-body">
                    <p className="store-eyebrow">{p.collection}</p>
                    <h2>{p.name}</h2>
                    <p>{p.variants.some((v) => v.priceCents !== p.priceCents) ? "From " : ""}{formatPrice(p.priceCents, p.currency)}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <section className="store-panel store-empty">
          <h2>{products.length ? "No pieces match these filters" : "New pieces are on their way"}</h2>
          <p>{products.length ? "Try another search or commission a custom piece." :
            "The online catalog is in preparation. You can inquire about a custom piece in the meantime."}</p>
          <div className="store-actions">
            {(search.q || search.collection || search.category) && <a className="store-button"
              href={fixedCategory ? `/category/${fixedCategory}` : "/collections"}>Clear Filters</a>}
            <Link className="store-button primary" to="/custom-order">Request a Custom Piece</Link>
          </div>
        </section>
      )}
    </StorePage>
  );
}

export function ShopUnavailable() {
  return <StorePage title="The Shop"><p role="alert">The catalog could not be loaded. Please try again shortly.</p></StorePage>;
}
