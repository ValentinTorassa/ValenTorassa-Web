"""Inline SVG charts for the business page (negocio.src.html). Every number comes from the PDF (version 1.13); the shares in
`reparto` are computed from Tabla 32. Monochrome: ink for the main mark, grays for the second one."""

INK, MID, LOW, GRID, AXIS, TXT = "#ededed", "#a1a1a1", "#6e6e6e", "#1f1f1f", "#333", "#a1a1a1"
W = 1000
FONT = "font-family=\"Geist Mono,ui-monospace,monospace\""


def n(v, dec=0):
    s = f"{abs(v):,.{dec}f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return ("−" if v < 0 else "") + s


def text(x, y, s, anchor="start", size=13, fill=TXT, weight=400):
    return f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="{anchor}" font-size="{size}" fill="{fill}" font-weight="{weight}" {FONT}>{s}</text>'


def vbar(x, w, y0, y1, fill, tip):
    """Vertical bar from baseline y0 to y1, 4px rounded only at the data end."""
    r = min(4, abs(y1 - y0), w / 2)
    if y1 < y0:  # grows up
        d = f"M{x},{y0} V{y1 + r} Q{x},{y1} {x + r},{y1} H{x + w - r} Q{x + w},{y1} {x + w},{y1 + r} V{y0} Z"
    else:  # grows down
        d = f"M{x},{y0} V{y1 - r} Q{x},{y1} {x + r},{y1} H{x + w - r} Q{x + w},{y1} {x + w},{y1 - r} V{y0} Z"
    return f'<path d="{d}" fill="{fill}" data-tip="{tip}"/>'


def hbar(x0, x1, y, h, fill, tip):
    """Horizontal bar from x0 (baseline) to x1, rounded only at the data end."""
    r = min(4, abs(x1 - x0), h / 2)
    if x1 > x0:
        d = f"M{x0},{y} H{x1 - r} Q{x1},{y} {x1},{y + r} V{y + h - r} Q{x1},{y + h} {x1 - r},{y + h} H{x0} Z"
    else:
        d = f"M{x0},{y} H{x1 + r} Q{x1},{y} {x1},{y + r} V{y + h - r} Q{x1},{y + h} {x1 + r},{y + h} H{x0} Z"
    return f'<path d="{d}" fill="{fill}" data-tip="{tip}"/>'


def svg(h, body, label):
    return (f'<div class="chart"><svg viewBox="0 0 {W} {h}" role="img" aria-label="{label}">' + "".join(body) + "</svg></div>")


def legend(items):
    out = []
    for kind, color, label in items:
        if kind == "bar":
            sw = f'<span class="sw" style="background:{color}"></span>'
        elif kind == "dash":
            sw = f'<span class="sw line dash" style="border-color:{color}"></span>'
        else:
            sw = f'<span class="sw line" style="border-color:{color}"></span>'
        out.append(f"<span>{sw}{label}</span>")
    return '<div class="legend">' + "".join(out) + "</div>"


def yaxis(body, ticks, sy, x0, x1):
    for t in ticks:
        y = sy(t)
        body.append(f'<line x1="{x0}" x2="{x1}" y1="{y:.1f}" y2="{y:.1f}" stroke="{AXIS if t == 0 else GRID}" stroke-width="1"/>')
        body.append(text(x0 - 10, y + 4, n(t), "end", 12, LOW))


def ventas_equilibrio():
    years, ventas, eq = ["2027", "2028", "2029"], [5130, 9610, 11870], [5219, 5008, 4961]
    h, top, bot, x0, x1 = 300, 30, 40, 70, W - 10
    sy = lambda v: top + (h - top - bot) * (1 - v / 12000)
    body = []
    yaxis(body, [0, 4000, 8000, 12000], sy, x0, x1)
    band = (x1 - x0) / 3
    for i, y in enumerate(years):
        cx = x0 + band * (i + .5)
        bw = 120
        body.append(vbar(cx - bw / 2, bw, sy(0), sy(ventas[i]), INK, f"{y}: ventas {n(ventas[i])}"))
        body.append(text(cx, sy(ventas[i]) - 10, n(ventas[i]), "middle", 14, INK))
        ty = sy(eq[i])
        body.append(f'<line x1="{cx - bw / 2 - 14:.1f}" x2="{cx + bw / 2 + 14:.1f}" y1="{ty:.1f}" y2="{ty:.1f}" stroke="#000" stroke-width="6"/>')
        body.append(f'<line x1="{cx - bw / 2 - 14:.1f}" x2="{cx + bw / 2 + 14:.1f}" y1="{ty:.1f}" y2="{ty:.1f}" stroke="{MID}" stroke-width="2" stroke-dasharray="6 4" data-tip="{y}: equilibrio {n(eq[i])}"/>')
        body.append(text(cx, h - 12, y, "middle", 13, TXT))
    return legend([("bar", INK, "ventas"), ("dash", MID, "ventas de equilibrio")]) + svg(h, body, "Ventas por año frente a las ventas de equilibrio")


def hbars(rows, domain, label, fmt=lambda v: n(v), left=230, h_row=44, fill_neg=LOW, extra=None):
    lo, hi = domain
    h = 20 + h_row * len(rows)
    x0, x1 = left, W - 90
    sx = lambda v: x0 + (x1 - x0) * (v - lo) / (hi - lo)
    body = []
    zero = sx(0) if lo < 0 else x0
    for i, (name, v, tip) in enumerate(rows):
        y = 10 + i * h_row
        body.append(text(0, y + h_row / 2 + 1, name, "start", 13, INK))
        bh = 18
        by = y + (h_row - bh) / 2
        body.append(hbar(zero, sx(v), by, bh, INK if v >= 0 else fill_neg, tip))
        lx = sx(v) + (10 if v >= 0 else -10)
        body.append(text(lx, by + 13, fmt(v), "start" if v >= 0 else "end", 13, INK))
    if lo < 0:
        body.append(f'<line x1="{zero:.1f}" x2="{zero:.1f}" y1="4" y2="{h - 4}" stroke="{AXIS}" stroke-width="1"/>')
    if extra:
        body += extra(sx, h)
    return svg(h, body, label)


def ventas_paquete():
    rows = [("Pilotos", 8000, "Pilotos: 1, 2 y 2 · 8.000"), ("Acompañamiento", 7560, "Acompañamiento: 42 meses de abono · 7.560"),
            ("Diagnósticos", 7000, "Diagnósticos: 2, 2 y 3 · 7.000"), ("Talleres", 4050, "Talleres: 3 por año · 4.050"),
            ("Taller de validación", 0, "Taller de validación: precio cero")]
    return hbars(rows, (0, 9000), "Ventas de 2027 a 2029 por paquete")


def reparto():
    total = 26610
    parts = [("Costos variables", 10473), ("Costos fijos", 7242), ("Resultado neto", 4545), ("Ganancias", 2448), ("Amortizaciones", 1902)]
    rows = [(k, v, f"{k}: {n(v)} · {n(v / total * 100, 1)} %") for k, v in parts]
    return hbars(rows, (0, 12000), "Cómo se reparten las ventas de los tres años",
                 fmt=lambda v: f"{n(v)} · {n(v / total * 100, 1)} %")


def flujo():
    xs = ["inicio 2027", "2027", "2028", "2029"]
    acc, dis = [-2952, -2855, 434, 4537], [-2952, -2870, -528, 1938]
    h, top, bot, x0, x1 = 320, 24, 40, 70, W - 230
    sy = lambda v: top + (h - top - bot) * (1 - (v + 4000) / 9000)
    sx = lambda i: x0 + 30 + (x1 - x0 - 60) * i / 3
    body = []
    yaxis(body, [-4000, -2000, 0, 2000, 4000], sy, x0, x1)
    for i, x in enumerate(xs):
        body.append(text(sx(i), h - 12, x, "middle", 13, TXT))
    for series, color, dash, name in [(dis, MID, ' stroke-dasharray="7 5"', "descontado"), (acc, INK, "", "acumulado")]:
        pts = " ".join(f"{sx(i):.1f},{sy(v):.1f}" for i, v in enumerate(series))
        body.append(f'<polyline points="{pts}" fill="none" stroke="{color}" stroke-width="2"{dash} stroke-linejoin="round"/>')
        for i, v in enumerate(series):
            body.append(f'<circle cx="{sx(i):.1f}" cy="{sy(v):.1f}" r="5" fill="{color}" stroke="#000" stroke-width="2" data-tip="{xs[i]} · {name}: {n(v)}"/>')
    body.append(text(sx(3) + 14, sy(4537) + 5, "acumulado 4.537", "start", 13, INK))
    body.append(text(sx(3) + 14, sy(1938) + 5, "descontado 1.938 = VAN", "start", 13, MID))
    return legend([("line", INK, "flujo acumulado"), ("dash", MID, "acumulado descontado al 18,5 %")]) + svg(h, body, "Flujo de fondos acumulado, sin descontar y descontado")


def trimestres():
    qs, neto, acc = ["Q1", "Q2", "Q3", "Q4"], [-688, 336, 428, 22], [-688, -353, 75, 97]
    h, top, bot, x0, x1 = 280, 24, 40, 70, W - 10
    sy = lambda v: top + (h - top - bot) * (1 - (v + 800) / 1400)
    band = (x1 - x0) / 4
    cx = lambda i: x0 + band * (i + .5)
    body = []
    yaxis(body, [-800, -400, 0, 400], sy, x0, x1)
    for i, q in enumerate(qs):
        body.append(vbar(cx(i) - 45, 90, sy(0), sy(neto[i]), LOW, f"2027 {q}: neto {n(neto[i])}"))
        body.append(text(cx(i), h - 12, f"2027 {q}", "middle", 13, TXT))
    pts = " ".join(f"{cx(i):.1f},{sy(v):.1f}" for i, v in enumerate(acc))
    body.append(f'<polyline points="{pts}" fill="none" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>')
    for i, v in enumerate(acc):
        body.append(f'<circle cx="{cx(i):.1f}" cy="{sy(v):.1f}" r="5" fill="{INK}" stroke="#000" stroke-width="2" data-tip="2027 {qs[i]}: acumulado {n(v)}"/>')
        body.append(text(cx(i) + 12, sy(v) - 10, n(v), "start", 13, INK))
    return legend([("bar", LOW, "neto del trimestre"), ("line", INK, "acumulado")]) + svg(h, body, "Flujo de caja operativo de 2027 por trimestre")


def escenarios():
    rows = [("Optimista", 3737, "Optimista: VAN 3.737 · TIR 69,6 %"), ("Base", 1938, "Base: VAN 1.938 · TIR 45,5 %"),
            ("Pesimista 1 con contingencia", -623, "Pesimista 1 con contingencia: VAN −623 · TIR 12,3 %"),
            ("Pesimista 1", -2293, "Pesimista 1: VAN −2.293"), ("Pesimista 2", -6873, "Pesimista 2: VAN −6.873")]
    return hbars(rows, (-7500, 4500), "VAN por escenario", left=250)


def sensibilidad():
    base = 1938
    rows = [("Precios −20 % / +20 %", -446, 4287), ("Hora del autor 16 / 8 USD", 59, 3766),
            ("Volumen −20 % / +20 %", 388, 3473), ("Tasa +5 / −5 puntos", 1461, 2493)]
    lo, hi, left, h_row = -1000, 5000, 250, 44
    h = 30 + h_row * len(rows)
    x0, x1 = left, W - 80
    sx = lambda v: x0 + (x1 - x0) * (v - lo) / (hi - lo)
    body = []
    for i, (name, a, b) in enumerate(rows):
        y = 24 + i * h_row
        bh, by = 18, y + (h_row - 18) / 2
        body.append(text(0, by + 13, name, "start", 13, INK))
        body.append(hbar(sx(base), sx(a), by, bh, LOW, f"{name}: VAN {n(a)}"))
        body.append(hbar(sx(base), sx(b), by, bh, INK, f"{name}: VAN {n(b)}"))
        body.append(text(sx(a) - 10, by + 13, n(a), "end", 13, MID))
        body.append(text(sx(b) + 10, by + 13, n(b), "start", 13, INK))
    body.append(f'<line x1="{sx(0):.1f}" x2="{sx(0):.1f}" y1="16" y2="{h - 4}" stroke="{AXIS}" stroke-width="1"/>')
    body.append(text(sx(0), 12, "0", "middle", 12, LOW))
    body.append(f'<line x1="{sx(base):.1f}" x2="{sx(base):.1f}" y1="16" y2="{h - 4}" stroke="{MID}" stroke-width="1" stroke-dasharray="4 4"/>')
    body.append(text(sx(base), 12, "base 1.938", "middle", 12, MID))
    return (legend([("bar", INK, "cambio que sube el VAN"), ("bar", LOW, "cambio que lo baja")])
            + svg(h, body, "Sensibilidad del VAN del escenario base"))


def horas():
    rows = [("2027", 240, 338), ("2028", 296, 416), ("2029", 342, 416)]
    lo, hi, left, h_row = 0, 450, 120, 44
    h = 20 + h_row * len(rows)
    x0, x1 = left, W - 200
    sx = lambda v: x0 + (x1 - x0) * v / hi
    body = []
    for i, (yr, used, cap) in enumerate(rows):
        y = 10 + i * h_row
        bh, by = 18, y + (h_row - 18) / 2
        body.append(text(0, by + 13, yr, "start", 13, INK))
        body.append(f'<rect x="{x0}" y="{by - 4}" width="{sx(cap) - x0:.1f}" height="{bh + 8}" rx="4" fill="none" stroke="{AXIS}" stroke-width="1" data-tip="{yr}: tope {cap} h"/>')
        body.append(hbar(x0, sx(used), by, bh, INK, f"{yr}: {used} h de {cap}"))
        body.append(text(sx(cap) + 12, by + 13, f"{used} de {cap} h · {round(used / cap * 100)} %", "start", 13, INK))
    return legend([("bar", INK, "horas usadas"), ("line", AXIS, "tope de P4")]) + svg(h, body, "Horas de P4 del autor frente al tope")


CHARTS = {"ventas": ventas_equilibrio, "paquetes": ventas_paquete, "reparto": reparto, "flujo": flujo,
          "trimestres": trimestres, "escenarios": escenarios, "sensibilidad": sensibilidad, "horas": horas}
