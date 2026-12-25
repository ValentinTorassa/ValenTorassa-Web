# /libro by country

What `/libro` (and `/en/libro`) offers depends on where the visitor is, with
the same rule as Pluma's `vtsecurity.com.ar/libro`, where the payment happens:

| Visitor | What the page shows | Built file |
| --- | --- | --- |
| From Argentina | The print for Rosario: the ARS 30,000 pre-order until it closed on 15 December 2026, with availability at `vtsecurity.com.ar/libro#preventa`, then the print at ARS 35,000 at `#impreso`, and from 19 December 2026 the notice that the first run is sold out, with a button to the second run's waitlist at `#segunda-tirada`. Also the e-book waitlist at `#book-wait-h` | `dist/geo/ar/libro.html` |
| From anywhere else | The book as out, a buy button and the purchase: USD 5,61 with PayPal on `vtsecurity.com.ar/libro#comprar`. Under it, at `#impreso`, the paperback at USD 24,99 on Amazon.com | `dist/geo/intl/libro.html` |

The English page follows the same rule (`dist/geo/<market>/en/libro.html`).
Every other page is the same in every country: the strip above the header
names no price and asks for no purchase, it leads to `/libro`.

This page only shows the version for the visitor's country; Pluma decides again
with its own copy of the rule before anyone can pay.

## How it works

- The build renders `/libro` once per market (`pageMarkets` in
  `src/entry-server.tsx`) into `dist/geo/<market>/`, with `<html data-market>`.
  The client hydrates with that market (`src/libro.tsx`), so the browser keeps
  the HTML it got.
- There is no `dist/libro.html`: Vercel serves a file before any rewrite, so it
  would go to every country. The build removes the unrendered template.
- The `vercel.json` rewrites send `/libro` and `/en/libro` to a market:
  1. `CF-IPCountry: AR` → `geo/ar`;
  2. no `CF-IPCountry` and `x-vercel-ip-country: AR` → `geo/ar`;
  3. anything else → `geo/intl`.

  Nothing runs on the request (no middleware or function), so it costs no
  compute and adds no latency.
- `CF-IPCountry` comes first because `valentorassa.com` goes through Cloudflare:
  Vercel sees a Cloudflare address, so its own `x-vercel-ip-country` is where
  that Cloudflare machine is, not where the visitor is. Cloudflare sends the
  visitor's country in `CF-IPCountry`. A request that reaches Vercel directly
  (a deployment URL) has no `CF-IPCountry`, and there `x-vercel-ip-country` is
  the visitor's own.
- `vite preview` applies the same rewrites (`vercelRewriteRules` in
  `vite.config.ts`), and `tests/e2e/libro.spec.ts` checks each country by
  sending the header.
- Both versions have `https://valentorassa.com/libro` as canonical, and
  `robots.txt` keeps crawlers out of `/geo/`.

## The print after the pre-order

The Rosario pre-order closed on 15 December 2026, in the afternoon, a few
hours before its planned end at midnight: Pluma stopped offering it that day
(its `BOOK_PRINT_PRESALE_*` variables left production). `presaleEndsOn` in
`src/libroContent.ts` is the first day it is over. `LibroPage` picks the offer
with `useToday`: the build renders the one for its own date, and once the page
is live the visitor's date in Argentina decides. From that day on, the
Argentine version shows the print at the cover price (`printSale`), and its
button goes to `vtsecurity.com.ar/libro#impreso`. Under it, from 16 December
(`bookstoresFrom`, the day the copies reach them), `#librerias` lists
the bookstores in Rosario that carry it (`bookstores`), each with its logo
from `src/assets/librerias/` and a link to the map. A bookstore added without
a logo shows its name in the tile until there is one.

- **Mercado Libre:** `printMercadoLibreUrl` holds the listing, live since 15
  December 2026. The sale ships across Argentina (`printSaleNationwide`)
  and Mercado Libre is its only button: the Rosario sale through VT Security
  closed on 19 December 2026, when the print run sold out. Emptied, the sale goes back to Rosario only (`printSale`); change
  the "after the pre-order closes" tests in `tests/e2e/libro.spec.ts` in the
  same change.

- **Sold out:** the first run (200 copies) sold out on 19 December 2026, when
  the Mercado Libre listing sold its last copy (`firstRunSoldOutOn`). From
  that day on, `#impreso` is a notice with no price (`printSoldOut`:
  "Primera tirada agotada", the second run arrives before February) and one
  button, "Anotarme en la lista de espera", to the second run's waitlist at
  `vtsecurity.com.ar/libro#segunda-tirada` (Pluma's list `impreso`, apart
  from the e-book's). The hero eyebrow says so, and the hero has no print
  button. The
  bookstores and the e-book waitlist stay as they were. When the second run
  is on sale, replace the notice with its offer and change the "once the
  first run sold out" tests in `tests/e2e/libro.spec.ts` in the same change.

- A build from before the 16th still has the pre-order in its HTML. Until the
  next deploy, a visitor sees it until the page's script runs and replaces it.
  Any deploy from the 16th on renders the sale into the HTML.
- `#impreso` exists on the blog only while `BOOK_PRINT_PAYMENT_URL` and
  `BOOK_PRINT_PRICE` are in Pluma's Production env. Without them, the link
  lands on the top of the blog's `/libro`, which then offers no print.
- Pluma also closes the pre-order early if it sells out. This page cannot know
  that, so until the 16th its button still says to check availability.

## The print outside Argentina

Since 25 December 2026 the `intl` version links to the KDP paperback on
Amazon.com (`printAmazonUrl` and its price in `src/libroContent.ts`,
`printAmazon` for the copy). It comes after the e-book, which keeps the only
primary button in the hero.

- The link goes straight to Amazon, not through Pluma. It is a public page, like
  the Mercado Libre listing.
- The price is written here by hand. If it changes in KDP, change it here and in
  Pluma's `BOOK_PRINT_AMAZON_PRICE_USD`.
- Visitors from Argentina do not get it: the shipping costs more than the book.
- Spain gets Amazon.com too, like every other country in `intl`. Pluma sends
  Spain to Amazon.es once its price in euros is set
  (`BOOK_PRINT_AMAZON_PRICE_EUR`); doing the same here takes a third market or
  a line about Amazon.es in `printAmazon`.

## Selling in Argentina

Set `ebookOnSale.ar` in `src/libroContent.ts` to `true` when Pluma sells the
e-book in Argentina again (`BOOK_EBOOK_PRICE` and `BOOK_EBOOK_PAYMENT_URL` back
in its Production env). The Argentine version then shows the purchase with the
price in pesos and Mercado Pago (`purchase.options.ar`) instead of the
waitlist. In the same change, update the e-book price assertion in
`tests/e2e/libro.spec.ts`. The print links lead to Pluma, which checks the
pre-order's stock before showing its payment button.

## Limits

- It goes by IP address: with a VPN, a visitor gets the page for the VPN's
  country. Pluma's purchase goes by IP too.
- `/libro/` used to be served from `libro.html` as well. Now that there is no
  such file, `vercel.json` redirects it (and `/en/libro/`) to the path without
  the slash. `/libro.html` still redirects to `/libro`.

## Checks after a change

```sh
# From Argentina: ar. From a machine abroad: intl.
curl -s https://valentorassa.com/libro | grep -o 'data-market="[a-z]*"'
curl -s https://valentorassa.com/en/libro | grep -o 'data-market="[a-z]*"'
curl -sI https://valentorassa.com/libro | head -1          # 200
curl -sI https://valentorassa.com/libro/ | grep -i -E '^HTTP|^location'   # 308 to /libro
```
