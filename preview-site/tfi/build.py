#!/usr/bin/env python3
"""Builds the unlisted page for the professors: blackice, final engineering project at UAI.

python3 build.py <delivery-dir>

<delivery-dir> is the local «Entrega Final 2C» folder. It holds what stays out of this public repo:
  web-privada/fuente/slug.txt  the slug, the only thing that keeps the page unlisted
  web-privada/assets/          videos and posters
  videos-promo/*.srt           subtitles of the ad
  web-privada/deploy/          the output: a static Vercel project linked to valentorassa-preview (.vercel)

The page lives at /<slug>/ in that project and valentorassa.com proxies /p/:path* to it (../../vercel.json),
so the link is https://valentorassa.com/p/<slug>, without a trailing slash. Every response carries
X-Robots-Tag: noindex. Deploy with `vercel deploy --prod --yes` from web-privada/deploy/.

The deck inside the page is the one of the defense. It comes from this repo, public/charlas/<DECK>/slides.html:
the public copy, already without speaker notes. When that copy changes, build and deploy this page again.
"""
import json
import re
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import charts  # noqa: E402
ROBOTS = '<meta name="robots" content="noindex,nofollow,noarchive">'
DECK = 'uai-defensa-trabajo-final-2026'
BACK = re.compile(r'<a class="vt-back-to-talk"[^>]*>[^<]*</a>')
FILES = ['pitch.mp4', 'pitch.jpg', 'video.mp4', 'portada.jpg', 'publicidad.mp4', 'publicidad.jpg', 'aviso.mp4', 'aviso.jpg']


def vtt(srt: Path) -> str:
    body = re.sub(r'(\d\d:\d\d:\d\d),(\d\d\d)', r'\1.\2', srt.read_text().strip())
    return 'WEBVTT\n\n' + body + '\n'


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    delivery = Path(sys.argv[1]).expanduser().resolve()
    assets = delivery / 'web-privada' / 'assets'
    out = delivery / 'web-privada' / 'deploy'
    slug = (delivery / 'web-privada' / 'fuente' / 'slug.txt').read_text().strip()

    # Rebuild only the page folder: out/.vercel keeps the link to the Vercel project.
    site = out / slug
    if site.exists():
        shutil.rmtree(site)
    # Only what the page uses: no slides, scene images or PDF (it presents the project, it is not the talk).
    site.mkdir(parents=True)
    for name in FILES:
        shutil.copy2(assets / name, site / name)

    page = (HERE / 'pagina.src.html').read_text()
    page = page.replace('/*__PIXEL__*/', (HERE / 'pixel.css').read_text())
    page = page.replace('__SLUG__', slug)
    assert '__' + 'SLUG' not in page and '/*__' not in page
    (site / 'index.html').write_text(page)

    # The business plan in detail, at /p/<slug>/negocio: the figures of points 1 to 9 of the document, with charts
    # drawn from the same tables (charts.py). The page links to it from its business section.
    biz = (HERE / 'negocio.src.html').read_text()
    for key, draw in charts.CHARTS.items():
        mark = f'<!--C:{key}-->'
        assert biz.count(mark) == 1, key
        biz = biz.replace(mark, draw())
    biz = biz.replace('/*__PIXEL__*/', (HERE / 'pixel.css').read_text()).replace('__SLUG__', slug)
    assert '<!--C:' not in biz and '__' + 'SLUG' not in biz and '/*__' not in biz
    (site / 'negocio.html').write_text(biz)

    # The deck of the defense, from its public copy: the speaker notes are already out of it (they are the talk's
    # script, not something to hand out) and the site's tests read that copy. Here it loses the link back to the
    # talk's page, which has no place inside this one, and gains the robots tag.
    html = (HERE.parents[1] / 'public' / 'charlas' / DECK / 'slides.html').read_text()
    notes = re.findall(r'"notes":\s*"((?:[^"\\]|\\.)*)"', html)
    assert notes and not any(notes), 'the public copy of the deck has speaker notes'
    html, n = BACK.subn('', html)
    assert n == 1, n
    charset = '<meta charset="utf-8">'
    assert 0 < html.find(charset) < 200, 'the deck does not open with its charset tag'
    (site / 'presentacion.html').write_text(html.replace(charset, charset + '\n' + ROBOTS, 1))

    (site / 'publicidad.vtt').write_text(vtt(delivery / 'videos-promo' / 'blackice-publicidad-sustentable-16x9.srt'))

    (out / 'vercel.json').write_text(json.dumps({
        '$schema': 'https://openapi.vercel.sh/vercel.json',
        'framework': None,
        'cleanUrls': True,
        'headers': [
            {'source': '/(.*)', 'headers': [{'key': 'X-Robots-Tag', 'value': 'noindex, nofollow, noarchive'},
                                            {'key': 'Referrer-Policy', 'value': 'same-origin'}]},
        ],
    }, indent=2) + '\n')
    (out / '.vercelignore').write_text('.vercel\n.env*\n.gitignore\n')
    total = sum(f.stat().st_size for f in out.rglob('*') if f.is_file())
    print(f'{out} · /{slug}/ · {total / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
