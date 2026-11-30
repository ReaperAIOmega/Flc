import { COLLECTIONS, CURRENCIES, type AdminProductDetail } from "~/products";

/**
 * The one set of fields both the new-piece form and the edit form show, so the
 * two cannot drift apart. Plain inputs inside a plain form: the page works
 * without JavaScript.
 */

const labelClass = "block text-[0.6rem] uppercase tracking-[0.28em] text-gold/85";
const fieldClass =
  "mt-2 w-full rounded-sm border border-ink-line bg-ink-soft px-3.5 py-3 text-base text-crystal placeholder:text-crystal-soft/50 focus:border-gold focus:outline-2 focus:outline-offset-1 focus:outline-gold/60";
const hintClass = "mt-2 text-xs leading-relaxed text-crystal-soft/80";
const boxClass =
  "mt-1 h-5 w-5 rounded-sm border border-gold/60 bg-ink-soft accent-gold focus:outline-2 focus:outline-offset-2 focus:outline-gold";

const priceValue = (product?: AdminProductDetail): string =>
  product ? (product.priceCents / 100).toFixed(2) : "";

export function ProductFields({ product }: { product?: AdminProductDetail }) {
  const editing = product !== undefined;

  return (
    <div className="space-y-6">
      <input type="hidden" name="id" value={product?.id ?? ""} />
      <input type="hidden" name="intent" value={editing ? "save" : "create"} />

      <div>
        <label htmlFor="name" className={labelClass}>
          Name of the piece
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          maxLength={120}
          defaultValue={product?.name ?? ""}
          placeholder="For example: Gold Heritage Collar"
          className={fieldClass}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-[1fr_auto]">
        <div>
          <label htmlFor="price" className={labelClass}>
            Price
          </label>
          <input
            id="price"
            name="price"
            type="text"
            required
            inputMode="decimal"
            defaultValue={priceValue(product)}
            placeholder="185.00"
            className={fieldClass}
          />
          <p className={hintClass}>Shown to customers exactly as you type it.</p>
        </div>
        <div>
          <label htmlFor="currency" className={labelClass}>
            Currency
          </label>
          <select
            id="currency"
            name="currency"
            defaultValue={product?.currency ?? "USD"}
            className={fieldClass}
          >
            {CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="collection" className={labelClass}>
          Collection
        </label>
        <select
          id="collection"
          name="collection"
          required
          defaultValue={product?.collection ?? ""}
          className={fieldClass}
        >
          <option value="" disabled>
            Choose a collection
          </option>
          {COLLECTIONS.map((collection) => (
            <option key={collection} value={collection}>
              {collection}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="description" className={labelClass}>
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={5}
          maxLength={2000}
          defaultValue={product?.description ?? ""}
          placeholder="What the piece is made of, how it is worn, anything a customer should know."
          className={fieldClass}
        />
      </div>

      <fieldset className="space-y-4 border-t border-ink-line pt-6">
        <legend className="text-[0.6rem] uppercase tracking-[0.28em] text-gold/85">
          Availability
        </legend>

        <div className="flex items-start gap-3">
          <input
            id="published"
            name="published"
            type="checkbox"
            defaultChecked={product?.published ?? false}
            className={boxClass}
          />
          <label htmlFor="published" className="text-sm leading-relaxed text-crystal">
            Published — show this piece on the public collections pages
          </label>
        </div>

        <div className="flex items-start gap-3">
          <input
            id="eventStock"
            name="eventStock"
            type="checkbox"
            defaultChecked={product?.eventStock ?? false}
            className={boxClass}
          />
          <label htmlFor="eventStock" className="text-sm leading-relaxed text-crystal">
            Available at the Columbus Winter Wonderland event (Dec 19&ndash;20)
          </label>
        </div>

        <div>
          <label htmlFor="stockCount" className={labelClass}>
            Stock count (optional)
          </label>
          <input
            id="stockCount"
            name="stockCount"
            type="number"
            min={0}
            max={99999}
            step={1}
            defaultValue={product?.stockCount ?? ""}
            className={fieldClass}
          />
        </div>
      </fieldset>

      <div>
        <label htmlFor="photos" className={labelClass}>
          {editing ? "Add more photos" : "Photos"}
        </label>
        <input
          id="photos"
          name="photos"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          required={!editing}
          className="mt-2 w-full rounded-sm border border-dashed border-gold/40 bg-ink-soft px-3.5 py-3 text-sm text-crystal-soft file:mr-3 file:rounded-full file:border file:border-gold/60 file:bg-gold/10 file:px-4 file:py-2 file:text-[0.65rem] file:uppercase file:tracking-[0.2em] file:text-gold"
        />
        <p className={hintClass}>
          JPEG, PNG or WebP, up to 8 MB each. {editing ? "Up to six photos per piece in total." : "Choose one to six photos."} Your
          photos are stored exactly as you send them.
        </p>
      </div>

      <button
        type="submit"
        className="w-full rounded-full bg-gold px-6 py-3.5 text-[0.72rem] font-medium uppercase tracking-[0.22em] text-ink transition-colors hover:bg-gold-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-light"
      >
        {editing ? "Save changes" : "Add the piece"}
      </button>
    </div>
  );
}
