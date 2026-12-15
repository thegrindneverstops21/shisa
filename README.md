# SHISA

SHISA is a premium South African flame-grill restaurant ordering product built with Expo, React Native, Expo Router and Supabase.

## Features implemented

- Guest menu browsing and search
- Food detail and cart lines
- Persisted cart with quantity merging and removal
- Fulfilment selection in checkout
- Supabase authentication and customer profile
- Server-side order creation with database pricing
- Customer order history
- Protected responsive admin overview, order management, kitchen display, menu CRUD, promotions and settings
- Real order analytics
- Light and dark themes

## Run locally

```bash
npx expo start
npx expo start --clear --web
npx expo start --tunnel
```

## Supabase setup

1. Copy `.env.example` to `.env`.
2. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY`.
3. Run the SQL migrations in this order in the Supabase SQL editor:
   - `supabase/migrations/001_schema.sql`
   - `supabase/migrations/002_rls.sql`
   - `supabase/migrations/003_seed.sql`
   - `supabase/migrations/004_place_order.sql`
4. Bootstrap the one owner account with a controlled SQL insert into `public.user_roles` after the account exists.

Never add a service-role key or secret provider key to the app environment.

## Database architecture

Core tables include profiles, user roles, categories, menu items, customisation groups and options, option dependencies, favourites, orders, order snapshots, status history, payments, promotions and restaurant settings. Customer data is protected with row-level security. Menu creation and order management require `public.is_admin()`.

## Navigation

- Customer: Home, Menu, Orders and Profile
- Admin: Overview, Orders, Kitchen, Menu, Promotions, Analytics and Settings
- Admin web route: `/admin`

## Design plan

SHISA uses Archivo for display/headings and DM Sans for body copy. The visual system combines warm cream surfaces, ember red actions, saffron accents and an editorial kitchen composition. Shared tokens live in `src/theme/tokens.ts`; customer and admin presentation remains separate.

## Submission verification backlog

- Registration/login and profile updates
- Guest favourites merge
- Customisation limits and option dependencies
- Guest checkout restore
- Test payment states
- Repricing and discount validation
- Order persistence and realtime status
- Admin role enforcement
- Menu CRUD and image uploads
- Kitchen workflow
- Responsive admin
