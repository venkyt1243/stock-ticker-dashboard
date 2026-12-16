create table public.dim_ticker (
    ticker_id bigint generated always as identity primary key,
    symbol text not null check (symbol <> '' and symbol = upper(trim(symbol))),
    company_name text not null,
    sector text,
    industry text,
    exchange text not null check (exchange <> '' and exchange = upper(trim(exchange))),
    country text not null default 'US',
    currency text not null default 'USD',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint dim_ticker_symbol_exchange_key unique (symbol, exchange)
);

alter table public.dim_ticker enable row level security;

create table public.fact_stock_prices (
    price_id bigint generated always as identity primary key,
    ticker_id bigint not null references public.dim_ticker (ticker_id),
    trading_date date not null,
    open_price numeric(18, 6) not null,
    high_price numeric(18, 6) not null,
    low_price numeric(18, 6) not null,
    close_price numeric(18, 6) not null,
    volume bigint not null check (volume >= 0),
    previous_close numeric(18, 6) check (previous_close >= 0),
    price_change numeric(18, 6) generated always as
        (close_price - previous_close) stored,
    percentage_change numeric generated always as
        (round(100 * (close_price - previous_close) / nullif(previous_close, 0), 8)) stored,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint fact_stock_prices_listing_day_key unique (ticker_id, trading_date),
    constraint fact_stock_prices_price_range check (
        low_price > 0 and
        open_price between low_price and high_price and
        close_price between low_price and high_price
    )
);

alter table public.fact_stock_prices enable row level security;

create table public.ingestion_logs (
    run_id bigint generated always as identity primary key,
    start_time timestamptz not null default now(),
    end_time timestamptz,
    status text not null default 'running'
        check (status in ('running', 'success', 'partial', 'failed')),
    records_fetched integer not null default 0 check (records_fetched >= 0),
    records_loaded integer not null default 0 check (records_loaded >= 0),
    records_failed integer not null default 0 check (records_failed >= 0),
    error_message text,
    constraint ingestion_logs_run_time check (
        (status = 'running' and end_time is null) or
        (status <> 'running' and end_time is not null and end_time >= start_time)
    )
);

alter table public.ingestion_logs enable row level security;

-- Automatically keep updated_at current on row modifications
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists trg_dim_ticker_updated_at on public.dim_ticker;
create trigger trg_dim_ticker_updated_at
    before update on public.dim_ticker
    for each row
    execute function public.set_updated_at();

drop trigger if exists trg_fact_stock_prices_updated_at on public.fact_stock_prices;
create trigger trg_fact_stock_prices_updated_at
    before update on public.fact_stock_prices
    for each row
    execute function public.set_updated_at();

-- Query performance indexes
create index if not exists idx_dim_ticker_symbol
    on public.dim_ticker (symbol);

create index if not exists idx_dim_ticker_sector
    on public.dim_ticker (sector);

create index if not exists idx_fact_stock_prices_ticker_date_desc
    on public.fact_stock_prices (ticker_id, trading_date desc);

create index if not exists idx_fact_stock_prices_trading_date_desc
    on public.fact_stock_prices (trading_date desc);

create index if not exists idx_ingestion_logs_start_time_desc
    on public.ingestion_logs (start_time desc);

create index if not exists idx_ingestion_logs_status
    on public.ingestion_logs (status);

-- Analytical / API read views (security_invoker ensures caller RLS is respected)
create or replace view public.v_daily_stock_prices
with (security_invoker = true) as
select
    f.price_id,
    f.ticker_id,
    d.symbol,
    d.company_name,
    d.sector,
    d.industry,
    d.exchange,
    d.country,
    d.currency,
    f.trading_date,
    f.open_price,
    f.high_price,
    f.low_price,
    f.close_price,
    f.volume,
    f.previous_close,
    f.price_change,
    f.percentage_change,
    f.created_at,
    f.updated_at
from public.fact_stock_prices f
join public.dim_ticker d
    on d.ticker_id = f.ticker_id;

create or replace view public.v_latest_stock_prices
with (security_invoker = true) as
select distinct on (f.ticker_id)
    f.price_id,
    f.ticker_id,
    d.symbol,
    d.company_name,
    d.sector,
    d.industry,
    d.exchange,
    d.country,
    d.currency,
    f.trading_date,
    f.open_price,
    f.high_price,
    f.low_price,
    f.close_price,
    f.volume,
    f.previous_close,
    f.price_change,
    f.percentage_change,
    f.updated_at
from public.fact_stock_prices f
join public.dim_ticker d
    on d.ticker_id = f.ticker_id
order by f.ticker_id, f.trading_date desc;

-- Row Level Security policies
-- Public market metadata & daily prices: read-only for anon/authenticated, full access for service_role
drop policy if exists dim_ticker_read_public on public.dim_ticker;
create policy dim_ticker_read_public
    on public.dim_ticker
    for select
    to anon, authenticated
    using (true);

drop policy if exists dim_ticker_service_all on public.dim_ticker;
create policy dim_ticker_service_all
    on public.dim_ticker
    for all
    to service_role
    using (true)
    with check (true);

drop policy if exists fact_stock_prices_read_public on public.fact_stock_prices;
create policy fact_stock_prices_read_public
    on public.fact_stock_prices
    for select
    to anon, authenticated
    using (true);

drop policy if exists fact_stock_prices_service_all on public.fact_stock_prices;
create policy fact_stock_prices_service_all
    on public.fact_stock_prices
    for all
    to service_role
    using (true)
    with check (true);

-- Ingestion logs: restricted to service_role only (no anon/authenticated access)
drop policy if exists ingestion_logs_service_all on public.ingestion_logs;
create policy ingestion_logs_service_all
    on public.ingestion_logs
    for all
    to service_role
    using (true)
    with check (true);

-- Explicit schema, table, view, and sequence grants for Supabase API roles
grant usage on schema public to anon, authenticated, service_role;

grant select
    on public.dim_ticker,
       public.fact_stock_prices,
       public.v_daily_stock_prices,
       public.v_latest_stock_prices
    to anon, authenticated;

revoke all on public.ingestion_logs from anon, authenticated;

grant select, insert, update, delete
    on public.dim_ticker,
       public.fact_stock_prices,
       public.ingestion_logs
    to service_role;

grant select
    on public.v_daily_stock_prices,
       public.v_latest_stock_prices
    to service_role;

grant usage, select on all sequences in schema public to service_role;
