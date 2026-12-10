-- Review and apply only to the approved FLC database. Run after the existing
-- product/intake tables have been initialized. Existing IDs are preserved.
begin;

create table flc_catalog (
  product_id uuid primary key references products(id) on delete cascade,
  category text not null check (category in ('clocks','ornaments','dominoes','chess-games','decorative-jars','other')),
  geometry text,
  dimensions text,
  customization text,
  qc text not null default 'pending' check (qc in ('pending','passed','failed')),
  approved boolean not null default false,
  production_target integer check (production_target >= 0),
  production_notes text
);

create table flc_skus (
  sku text primary key check (sku ~ '^FLC-(TMP-)?(CLOCK|ORN|DOM|GAME|JAR|OTHER)-[0-9]{4}(-[A-Z0-9]{1,12})?$'),
  product_id uuid not null references flc_catalog(product_id) on delete cascade,
  label text,
  barcode text unique check (barcode ~ '^[A-Za-z0-9-]{3,64}$'),
  price_cents integer check (price_cents between 1 and 99999999),
  cost_cents integer check (cost_cents between 0 and 99999999),
  stock integer check (stock >= 0),
  event_stock integer check (event_stock is null or (event_stock >= 0 and stock is not null and event_stock <= stock)),
  check ((label is null) = (sku ~ '-[0-9]{4}$' and sku !~ '-[0-9]{4}-')),
  check (label is not null or (price_cents is null and cost_cents is null and stock is null and event_stock is null))
);
create unique index flc_one_base_per_geometry on flc_skus(product_id) where label is null;

create table flc_photo_reviews (
  photo_id uuid primary key references product_photos(id) on delete cascade,
  provenance text not null check (btrim(provenance) <> ''),
  kind text not null check (kind in ('original','standard-recreation','luxury-recreation')),
  alt_text text,
  approved boolean not null default false,
  check (not approved or nullif(btrim(alt_text), '') is not null)
);

create function flc_keep_priced_currency() returns trigger language plpgsql as $$
begin
  -- Match the catalog-row lock used by variant writes.
  perform 1 from flc_catalog where product_id = new.id for update;
  if exists (select 1 from flc_skus where product_id = new.id and
             (price_cents is not null or cost_cents is not null)) then
    raise exception 'Clear variant prices and costs before changing product currency';
  end if;
  return new;
end;
$$;

create trigger flc_keep_priced_currency before update of currency on products
for each row when (old.currency is distinct from new.currency)
execute function flc_keep_priced_currency();

create view flc_public_products as
select p.*, c.category, c.dimensions, c.customization
from products p join flc_catalog c on c.product_id = p.id
where p.published and c.approved and c.qc = 'passed'
  and nullif(btrim(c.geometry), '') is not null
  and nullif(btrim(c.dimensions), '') is not null
  and p.currency in ('USD','CAD','GBP','EUR')
  and exists (
    select 1 from flc_skus s where s.product_id = p.id and s.label is null
      and s.sku like 'FLC-' || (case c.category
        when 'clocks' then 'CLOCK' when 'ornaments' then 'ORN' when 'dominoes' then 'DOM'
        when 'chess-games' then 'GAME' when 'decorative-jars' then 'JAR' else 'OTHER'
      end) || '-%'
  )
  and exists (
    select 1 from product_photos ph join flc_photo_reviews r on r.photo_id = ph.id
    where ph.product_id = p.id and r.approved
  )
  and exists (
    select 1 from flc_skus base join flc_skus v on v.product_id = base.product_id
    where base.product_id = p.id and base.label is null and v.label is not null
      and v.sku like base.sku || '-%' and v.price_cents is not null
      and v.stock is not null and v.event_stock is not null
  );

create view flc_public_variants as
select v.sku, v.product_id, v.label, v.price_cents,
       v.stock - v.event_stock as available, p.currency, p.name
from flc_skus v join flc_public_products p on p.id = v.product_id
join flc_skus base on base.product_id = p.id and base.label is null
where v.label is not null and v.sku like base.sku || '-%' and v.price_cents is not null
  and v.stock is not null and v.event_stock is not null;

create table flc_custom_order_status (
  request_id uuid primary key references custom_order_requests(id) on delete cascade,
  status text not null check (status in ('new','reviewing','quoted','accepted','closed')),
  updated_at timestamptz not null default now()
);

create table flc_test_orders (
  id uuid primary key,
  lines jsonb not null,
  currency text not null,
  amount_cents integer not null check (amount_cents > 0),
  session_id text unique,
  status text not null default 'starting'
    check (status in ('starting','open','pending','paid','failed','expired')),
  created_at timestamptz not null default now()
);

commit;
