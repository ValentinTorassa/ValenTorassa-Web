# /libro by country

What `/libro` (and `/en/libro`) offers depends on where the visitor is, with
the same rule as Pluma's `vtsecurity.com.ar/libro`, where the payment happens:

| Visitor | What the page shows | Built file |
| --- | --- | --- |
| From Argentina | The book as in progress (`Libro · en preparación`), the waitlist on `vtsecurity.com.ar/libro#book-wait-h`, no price and no buy button | `dist/geo/ar/libro.html` |
| From anywhere else | The book as out, a buy button and the purchase: USD 5,61 with PayPal on `vtsecurity.com.ar/libro#comprar` | `dist/geo/intl/libro.html` |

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

## Selling in Argentina

Set `ebookOnSale.ar` in `src/libroContent.ts` to `true` when Pluma sells the
e-book in Argentina again (`BOOK_EBOOK_PRICE` and `BOOK_EBOOK_PAYMENT_URL` back
in its Production env). The Argentine version then shows the purchase with the
price in pesos and Mercado Pago (`purchase.options.ar`) instead of the
waitlist. In the same change, update the test in `tests/e2e/libro.spec.ts`
that checks no page names Mercado Pago or the price in pesos. The strip could
then ask for the purchase again, as long as it names no price.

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
