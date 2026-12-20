# SHISA

SHISA is a premium South African flame-grill restaurant ordering product built with Expo, React Native, Expo Router and Supabase.

## Features implemented

- Guest menu browsing and search
- Menu availability labels, category/search/availability filters and sorting
- Quantity-aware food detail with rules-based customisation and a modal for complex dishes
- Seven-category starter catalog with 18 dishes and server-seeded customisation choices
- Home collections for editorial features, favourites, prior orders and items most ordered by the signed-in customer
- Persisted cart with quantity merging and removal
- Guest favourites with account sync and profile editing
- Fulfilment selection in checkout
- Cart revalidation against current menu availability and customisation rules
- Persisted checkout progress, promotion entry and saved test payment methods
- Server-priced order review with retry-safe test payment processing
- Registration with validated account details and email-confirmation messaging
- Customer profile, email update, saved addresses, saved payment method list and theme preference
- Server-side order creation with database pricing
- Test payment success and failure flow
- Active orders and history, order detail snapshots and status timeline
- Reorder from history using current availability, customization rules and prices
- Order updates through Supabase Realtime with a polling fallback
- Protected admin overview, transition-aware order management, and live kitchen display
- Menu editing with categories, ingredients, featured status, customisation groups, option prices and dependencies
- Configurable fulfilment settings, promotions and paid-order analytics
- Light and dark themes

## Run locally

```bash
npx expo start
npx expo start --clear --web
npx expo start --tunnel
```

Copy `.env.example` to `.env` and set the public Supabase project URL and publishable key before starting Expo. The app displays a configuration message when either value is missing. The starter menu fallback has been removed.

## Build and deployment

The web export is a static single-page app. Configure your host to serve `index.html` for routes such as `/admin/orders`.

```bash
npx expo export -p web
```

Deploy `dist/` to your static host. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` in the host’s build environment before exporting.

The EAS preview profile produces an installable Android APK. Configure the same public variables in the EAS preview environment before building.

```bash
eas env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value YOUR_PROJECT_URL --visibility plaintext
eas env:create --environment preview --name EXPO_PUBLIC_SUPABASE_KEY --value YOUR_PUBLISHABLE_KEY --visibility plaintext
eas build -p android --profile preview
```

The local web export is in `artifacts/web/` and its archive is `artifacts/shisa-web-unconfigured.zip`. It was built without public Supabase environment values and displays the configuration screen until rebuilt with those values. It is unsuitable for deployment in its current form. An Android preview requires an authenticated Expo account.

## Supabase setup

1. Copy `.env.example` to `.env`.
2. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY`.
3. Run the SQL migrations in this order in the Supabase SQL editor:
   - `supabase/migrations/001_schema.sql`
   - `supabase/migrations/002_rls.sql`
   - `supabase/migrations/003_seed.sql`
   - `supabase/migrations/004_place_order.sql`
   - `supabase/migrations/005_validate_order_customizations.sql`
   - `supabase/migrations/006_menu_image_storage.sql`
   - `supabase/migrations/007_profile_registration_metadata.sql`
   - `supabase/migrations/008_api_privileges.sql`
   - `supabase/migrations/009_test_payment_realtime.sql`
   - `supabase/migrations/010_order_status_transitions.sql`
   - `supabase/migrations/011_hardening.sql`
   - `supabase/migrations/012_payments_orders_analytics.sql`
   - `supabase/migrations/013_validate_payment_expiry.sql`
   - `supabase/migrations/014_full_seed.sql`
   - `supabase/migrations/015_admin_home_content.sql`
5. Checkout requires migrations `011` through `013`. The payment simulator uses `4242 4242 4242 4242` for success and `4000 0000 0000 0002` for a decline. Use a future expiry date; no CVV is collected. The database stores only the brand, last four digits, expiry and a `tok_test_` token. A last four of `0002` declines; other Luhn-valid test numbers succeed. This is not a real payment provider.
6. Bootstrap the one owner account with a controlled SQL insert into `public.user_roles` after the account exists.

Checkout validates the live cart before order creation, retrieves the authoritative total from the created order, and then invokes the payment simulator. An unpaid or ambiguous attempt keeps its order and cart available for retry. Successful payment clears the cart and checkout draft.

Migration `014_full_seed.sql` adds an 18-dish starter catalog and rules-driven customisation choices. The design brief attached to this workspace did not include final menu copy or prices, so those values should be reconciled against the approved menu before launch. Four licensed menu photographs are currently in `assets/images/menu/`; the other seeded dishes intentionally have no image until approved assets are added to the public `menu-images` bucket.

Copy `.env.assets.example` to `.env.assets.local` and fill its values locally. `OPENAI_API_KEY` is optional for future original image generation; the current menu photos use free-to-use stock images and do not need it. `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are only for the image seeding script. Place the four licensed photos in `assets/images/menu/` using the filenames from `scripts/seed-menu-images.mjs`, then run `npm run seed:menu-images`. The script creates the public bucket if it is missing; apply migration `006_menu_image_storage.sql` to install the storage policies needed for admin image management. Image credits and license details are in `assets/images/menu/ATTRIBUTIONS.md`. `.env.assets.local` is git-ignored. Never put the service-role key in Expo's `.env`, an `EXPO_PUBLIC_` variable, app config or version control.

Never add a service-role key or secret provider key to the app environment.

## Database architecture

Core tables include profiles, user roles, categories, menu items, customisation groups and options, option dependencies, favourites, orders, order snapshots, status history, payments, promotions and restaurant settings. Customer data is protected with row-level security. Menu creation and order management require `public.is_admin()`.

## Navigation

- Customer: Home, Menu, Favourites, Orders and Profile
- Admin: Overview, Orders, Kitchen, Menu, Promotions, Analytics and Settings
- Admin web route: `/admin`

Admin analytics offers today, 7-day, 30-day and custom date ranges. The kitchen shows incoming, preparing and ready tickets. Menu editing includes categories, image uploads, availability and archiving. Promotions also manages scheduled home banners and specials. Restaurant settings include opening hours, logo and dining tables.

Opening hours are stored for display and administration. The ordering switch controls whether orders are accepted. Automatic closure based on the schedule is not implemented.

## Design plan

- [Repository](https://github.com/thegrindneverstops21/shisa)
- Hosted admin link — pending
- Android APK/demo link — https://drive.google.com/drive/folders/1NgbTlrcJEgk_t-WSmcMhaJCOTjZzDNQQ
- Google Drive submission link — https://drive.google.com/drive/folders/1NgbTlrcJEgk_t-WSmcMhaJCOTjZzDNQQ

SHISA uses Archivo for display/headings and DM Sans for body copy. The visual system combines warm cream surfaces, ember red actions, saffron accents and an editorial kitchen composition. Shared tokens live in `src/theme/tokens.ts`; customer and admin presentation remains separate.

## Submission verification backlog

### Submission status

- `npx tsc --noEmit` passed.
- The static web export completed locally without Supabase configuration.
- Final ESLint check reported 1 error and 11 warnings. The remaining error is `react-hooks/set-state-in-effect` in `src/app/admin/_layout.tsx`.
- The EAS preview build could not start because no Expo account was signed in.
- Device testing, live checkout, deployed admin verification and end-to-end testing remain pending.
- Opening hours are saved for administration. Automatic closure based on the schedule is not implemented.

- Registration/login and profile updates
- Email confirmation and email change confirmation
- Saved address selection/removal and saved payment method display
- Guest favourites merge
- Customisation limits and option dependencies
- Menu category/search/availability filters, sorting, quantity selection and modal customisation
- 18-dish seed contents, image paths and image-bucket policies
- Home personalized popularity rule, favourites collection and quick reorder
- Guest checkout restore
- Fulfilment availability and configured delivery fee
- Test payment success, failure and idempotent retry
- SQL order validation cases in `supabase/tests/place_order.sql` (run after migrations and seed)
- Repricing and discount validation
- Order persistence and realtime status
- Active/history grouping, detail snapshots, timeline, and reorder price/availability changes
- Admin role enforcement
- Menu CRUD and image uploads
- Kitchen workflow
- Responsive admin
