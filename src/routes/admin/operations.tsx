import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import ledger from "../../../catalog/reconciliation.json";
import { categories, categoryKeys, photoKinds, qcStatuses, requestStatuses, uuidPattern } from "~/catalog";
import { NotConfiguredCard, PassphraseForm, UnavailableCard } from "~/components/OwnerGate";
import { pageMeta, StorePage } from "~/components/Storefront";
import { getOperations } from "~/operations";
import { formatPrice } from "~/products";

export const Route = createFileRoute("/admin/operations")({
  validateSearch: (search: Record<string, unknown>): { product?: string; saved?: string; error?: string; offset?: number } => ({
    product: typeof search.product === "string" && uuidPattern.test(search.product) ? search.product : undefined,
    offset: typeof search.offset === "number" && Number.isSafeInteger(search.offset) && search.offset >= 0 && search.offset <= 1_000_000 ? search.offset : undefined,
    saved: search.saved === 1 || search.saved === "1" ? "1" : undefined,
    error: typeof search.error === "string" || search.error === 1 ? String(search.error) : undefined,
  }),
  loaderDeps: ({ search }) => ({ id: search.product, offset: search.offset }),
  loader: ({ deps }) => getOperations({ data: deps }),
  head: () => ({ meta: pageMeta("Store Operations", "Owner access to First Lady Creations store operations.") }),
  component: Operations,
});

const endpoint = "/api/admin/operations";
type OperationsView = Extract<Awaited<ReturnType<typeof getOperations>>, { state: "ready" }>;

function Operations() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  return <StorePage title="Store Operations">
    <nav className="store-filters" aria-label="Owner navigation">
      <Link to="/admin/products">Product Manager</Link>
      <Link to="/admin/requests" search={{}}>Custom-Order Inbox</Link>
      <Link to="/admin/leads" search={{}}>Mailing List</Link>
      <Link to="/cart" search={{}}>Cart</Link>
    </nav>
    {data.state === "not-configured" && <NotConfiguredCard what="store operations" />}
    {data.state === "signed-out" && <PassphraseForm next="/admin/operations" error={search.error} />}
    {data.state === "unavailable" && <UnavailableCard what="Store operations" />}
    {data.state === "ready" && <Dashboard data={data} saved={search.saved} error={search.error} />}
  </StorePage>;
}

function Dashboard({ data, saved, error }: { data: OperationsView; saved?: string; error?: string }) {
  return <div className="grid gap-5">
    <form method="post" action="/api/admin/logout">
      <button className="store-button">Sign Out</button>
    </form>
    {saved && <p role="status">Saved.</p>}
    {error && <p role="alert">The change was not saved. Review the fields, SKU or barcode uniqueness, and catalog configuration.</p>}
    <section className="store-panel store-copy">
      <h2>Catalog and production</h2>
      <form action="/admin/operations" method="get" className="store-fields">
        <label>Piece<select name="product" required defaultValue={data.product?.id ?? ""} key={data.product?.id}>
          <option value="">Choose a piece</option>
          {data.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select></label>
        <button className="store-button self-end">Open Piece</button>
      </form>
      {data.missingProduct && <p>That piece could not be opened.</p>}
      {!data.products.length && <Link to="/admin/products/new">Add a piece in the Product Manager</Link>}
      <a href={`${endpoint}?export=catalog`}>Export Catalog and Event Stock CSV</a>
      <details>
        <summary className="cursor-pointer">Catalog reconciliation</summary>
        <p>{Object.values(ledger.references).filter((entry) => entry.state === "missing").length} of {Object.keys(ledger.references).length} original files missing.</p>
        <p>{ledger.standardAssets.length} standard assets, {ledger.luxuryRecreations.length} luxury recreations, {ledger.packagingAssets.length} packaging assets available for import.</p>
        <p>Gift packaging is tracked separately from product images and stock.</p>
        <ul>{Object.entries(ledger.references).map(([filename, entry]) => <li key={filename}>{filename} · {entry.state}</li>)}</ul>
      </details>
    </section>
    {data.product && <CatalogEditor key={data.product.id} data={data} id={data.product.id} />}
    <section className="store-panel store-copy">
      <h2>Custom-order status</h2>
      {data.requests.requests.length ? <p>Showing {data.requests.offset + 1}–{data.requests.offset + data.requests.requests.length} of {data.requests.total} requests</p>
        : <p>No custom-order requests on this page.</p>}
      {data.requests.requests.map((request) => (
        <Operation key={request.id} intent="request" id={request.id} className="store-fields">
          <input type="hidden" name="offset" value={data.requests.offset} />
          <p>{request.name} · {request.occasion}<br /><a href={`mailto:${encodeURIComponent(request.email)}`}>{request.email}</a></p>
          <label>Status for {request.name}<select name="status"
            defaultValue={data.statuses.find((row) => row.request_id === request.id)?.status ?? "new"}>
            {requestStatuses.map((status) => <option key={status}>{status}</option>)}
          </select></label>
          <button className="store-button self-end">Update Status</button>
        </Operation>
      ))}
      <nav className="store-actions" aria-label="Request pages">
        {data.requests.offset > 0 && <Link className="store-button" to="/admin/operations"
          search={{ product: data.product?.id, offset: Math.max(0, data.requests.offset - data.requests.limit) }}>Newer Requests</Link>}
        {data.requests.offset + data.requests.limit < data.requests.total && <Link className="store-button" to="/admin/operations"
          search={{ product: data.product?.id, offset: data.requests.offset + data.requests.limit }}>Older Requests</Link>}
      </nav>
      <a href={`${endpoint}?export=requests`}>Export Custom Orders CSV</a>
    </section>
    <section className="store-panel store-copy">
      <h2>Test checkout orders</h2>
      <p>Payment status is updated by signed Stripe sandbox events. Test orders never change inventory.</p>
      {data.orders.length ? <div className="store-scroll" tabIndex={0} role="region" aria-label="Recent test orders">
        <table className="store-table">
          <thead><tr><th scope="col">Reference</th><th scope="col">Status</th><th scope="col">Amount</th></tr></thead>
          <tbody>{data.orders.map((order) => <tr key={order.id}>
            <td>{order.id}<br />{order.created_at}</td><td>{order.status}</td>
            <td>{formatPrice(order.amount_cents, order.currency.toUpperCase())}</td>
          </tr>)}</tbody>
        </table>
      </div> : <p>No sandbox orders yet.</p>}
      <a href={`${endpoint}?export=test-orders`}>Export Test Orders CSV</a>
    </section>
  </div>;
}

function Operation({ id, intent, className, children }: {
  id: string; intent: string; className: string; children: ReactNode;
}) {
  return <form action={endpoint} method="post" className={className}>
    <input type="hidden" name="intent" value={intent} />
    <input type="hidden" name="id" value={id} />
    {children}
  </form>;
}

function CatalogEditor({ data, id }: { data: OperationsView; id: string }) {
  const { product, catalog, skus } = data;
  if (!product) return null;
  const base = skus.find((sku) => sku.label === null);
  return <>
    <section className="store-panel store-copy">
      <h2>{product.name}</h2>
      <p>Product Manager state · {product.published ? "Marked published" : "Draft"}</p>
      <Link to="/admin/products/$id/edit" params={{ id }}>Edit product and upload images</Link>
      <Operation intent="catalog" id={id} className="grid gap-4">
        <div className="store-fields">
          <label>Category<select name="category" defaultValue={catalog?.category ?? ""} required>
            <option value="">Choose a category</option>
            {categoryKeys.map((category) => <option value={category} key={category}>{categories[category].label}</option>)}
          </select></label>
          <label>Mold geometry<input name="geometry" maxLength={160} defaultValue={catalog?.geometry ?? ""} /></label>
          <label>Dimensions (include units)<input name="dimensions" maxLength={160} defaultValue={catalog?.dimensions ?? ""} /></label>
          <label>Quality control<select name="qc" defaultValue={catalog?.qc ?? "pending"}>
            {qcStatuses.map((status) => <option key={status}>{status}</option>)}
          </select></label>
          <label>Production target<input name="productionTarget" type="number" min="0" max="999999" defaultValue={catalog?.production_target ?? ""} /></label>
          <label>Customization options<input name="customization" maxLength={500} defaultValue={catalog?.customization ?? ""} /></label>
        </div>
        <label>Production notes<textarea name="productionNotes" maxLength={1000} defaultValue={catalog?.production_notes ?? ""} /></label>
        <label className="store-check"><input type="checkbox" name="approved" defaultChecked={catalog?.approved === true} /> Approve verified catalog details for publication</label>
        <div><button className="store-button primary">Save Catalog Details</button></div>
      </Operation>
    </section>
    <section className="store-panel store-copy">
      <h2>Base SKU and variants</h2>
      <p>Assign one base SKU to each mold geometry. Use a temporary SKU while reconciliation is in progress. A base SKU change also updates its variant SKU prefixes.</p>
      {catalog ? <Operation intent="base" id={id} className="store-fields">
        <input name="prior" type="hidden" value={base?.sku ?? ""} />
        <label>Base SKU<input name="sku" required maxLength={24} defaultValue={base?.sku}
          placeholder={`FLC-TMP-${categories[catalog.category as keyof typeof categories]?.code}-0001`} /></label>
        <button className="store-button self-end">Save Base SKU</button>
      </Operation> : <p>Save catalog details to assign a base SKU.</p>}
      {base && <>
        {skus.filter((sku) => sku.label !== null).map((sku) => (
          <VariantForm key={sku.sku} sku={sku} id={id} base={base.sku} currency={product.currency} />
        ))}
        <VariantForm id={id} base={base.sku} currency={product.currency} />
      </>}
    </section>
    <section className="store-panel store-copy">
      <h2>Image review</h2>
      {!product.photos.length && <p>Upload images through the Product Manager to review them here.</p>}
      {product.photos.map((photo) => {
        const review = data.images.find((image) => image.photo_id === photo.id);
        return <Operation key={photo.id} id={id} intent="photo" className="store-panel store-copy">
          <input type="hidden" name="photoId" value={photo.id} />
          <img src={`/api/product-photo/${photo.id}`} alt={photo.alt || product.name} loading="lazy" className="max-h-40 w-auto object-contain" />
          <label>Source provenance<input required maxLength={500} name="provenance" defaultValue={review?.provenance ?? ""} /></label>
          <label>Image type<select name="kind" defaultValue={review?.kind ?? "original"}>
            {photoKinds.map((kind) => <option key={kind}>{kind}</option>)}
          </select></label>
          <label>Alternative text<input name="alt" maxLength={250} defaultValue={review?.alt_text ?? photo.alt} /></label>
          <label className="store-check"><input type="checkbox" name="approved" defaultChecked={review?.approved === true} /> Approve image for publication</label>
          <div><button className="store-button">Save Image Review</button></div>
        </Operation>;
      })}
    </section>
  </>;
}

function VariantForm({ id, base, currency, sku }: {
  id: string; base: string; currency: string; sku?: OperationsView["skus"][number];
}) {
  const margin = sku?.price_cents != null && sku?.cost_cents != null
    ? formatPrice(sku.price_cents - sku.cost_cents, currency) : null;
  const suffix = sku?.sku.slice(base.length + 1) ?? "";
  return <Operation id={id} intent="variant" className="store-panel store-copy">
    <h3>{sku ? `${sku.label} · ${sku.sku}` : "Add a variant"}</h3>
    <div className="store-fields">
      <label>SKU suffix<input name="suffix" maxLength={12} pattern="[A-Za-z0-9]{1,12}" required readOnly={Boolean(sku)} defaultValue={suffix} /></label>
      <label>Color or finish<input name="label" maxLength={120} required defaultValue={sku?.label ?? ""} /></label>
      <label>Price in minor units ({currency})<input name="price" type="number" min="1" max="99999999" defaultValue={sku?.price_cents ?? ""} /></label>
      <label>Cost in minor units ({currency})<input name="cost" type="number" min="0" max="99999999" defaultValue={sku?.cost_cents ?? ""} /></label>
      <label>Total stock<input name="stock" type="number" min="0" max="999999" defaultValue={sku?.stock ?? ""} /></label>
      <label>Event allocation<input name="eventStock" type="number" min="0" max="999999" defaultValue={sku?.event_stock ?? ""} /></label>
      <label>Barcode or POS identifier<input name="barcode" maxLength={64} defaultValue={sku?.barcode ?? ""} /></label>
    </div>
    {sku && <p>Unit margin {margin ?? "unverified"} · Online stock {sku.stock == null || sku.event_stock == null ? "unverified" : sku.stock - sku.event_stock}</p>}
    <div><button className="store-button">Save Variant</button></div>
  </Operation>;
}
