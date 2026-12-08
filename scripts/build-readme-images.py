# Generates the animated README graphics as standalone SVGs (CSS animations; respect prefers-reduced-motion).
import os, random
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "images")
INK = "#2b2366"
FONT = "'Segoe UI',system-ui,-apple-system,'Helvetica Neue',Arial,sans-serif"

REDUCED = "@media (prefers-reduced-motion: reduce){*{animation:none!important}}"

def girl(extra_cls=""):
    """Chibi girl, feet at (0,0), about 120 units tall. Parts carry classes so each SVG can animate them."""
    return f'''
<g class="chibi {extra_cls}">
  <ellipse cx="0" cy="3" rx="30" ry="5" fill="#000" opacity=".28"/>
  <g class="bobber">
    <g class="legs">
      <g class="legL"><rect x="-14" y="-30" width="9" height="26" rx="4.5" fill="#f6f2ff" stroke="{INK}" stroke-width="2"/><ellipse cx="-9" cy="-2" rx="10" ry="5.5" fill="#3a3166" stroke="{INK}" stroke-width="2"/></g>
      <g class="legR"><rect x="5" y="-30" width="9" height="26" rx="4.5" fill="#f6f2ff" stroke="{INK}" stroke-width="2"/><ellipse cx="9" cy="-2" rx="10" ry="5.5" fill="#3a3166" stroke="{INK}" stroke-width="2"/></g>
    </g>
    <path d="M-17 -46 L17 -46 L24 -27 L-24 -27 Z" fill="#5d50ae" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>
    <rect x="-15" y="-66" width="30" height="26" rx="11" fill="#a99aff" stroke="{INK}" stroke-width="2"/>
    <g class="armsDown">
      <g class="armL"><rect x="-21" y="-62" width="8" height="22" rx="4" fill="#a99aff" stroke="{INK}" stroke-width="2"/><circle cx="-17" cy="-38" r="5" fill="#ffe1d3" stroke="{INK}" stroke-width="2"/></g>
      <g class="armR"><rect x="13" y="-62" width="8" height="22" rx="4" fill="#a99aff" stroke="{INK}" stroke-width="2"/><circle cx="17" cy="-38" r="5" fill="#ffe1d3" stroke="{INK}" stroke-width="2"/></g>
    </g>
    <g class="armsUp" opacity="0">
      <line x1="-16" y1="-60" x2="-48" y2="-106" stroke="{INK}" stroke-width="13" stroke-linecap="round"/><line x1="-16" y1="-60" x2="-48" y2="-106" stroke="#a99aff" stroke-width="8.5" stroke-linecap="round"/><circle cx="-50" cy="-110" r="6" fill="#ffe1d3" stroke="{INK}" stroke-width="2"/>
      <line x1="16" y1="-60" x2="48" y2="-106" stroke="{INK}" stroke-width="13" stroke-linecap="round"/><line x1="16" y1="-60" x2="48" y2="-106" stroke="#a99aff" stroke-width="8.5" stroke-linecap="round"/><circle cx="50" cy="-110" r="6" fill="#ffe1d3" stroke="{INK}" stroke-width="2"/>
    </g>
    <path d="M-9 -64 L0 -60 L-9 -56 Z M9 -64 L0 -60 L9 -56 Z" fill="#ff9fc0" stroke="{INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <g class="head">
      <ellipse cx="0" cy="-88" rx="37" ry="33" fill="#4b3f80" stroke="{INK}" stroke-width="2.4"/>
      <path class="ahoge" d="M3 -118 Q14 -138 24 -131 Q12 -126 9 -116 Z" fill="#4b3f80" stroke="{INK}" stroke-width="2"/>
      <ellipse cx="0" cy="-85" rx="31" ry="28" fill="#ffe1d3" stroke="{INK}" stroke-width="2.4"/>
      <path d="M-33 -88 Q-33 -118 0 -118 Q33 -118 33 -88 Q22 -102 14 -100 Q8 -92 0 -102 Q-8 -92 -14 -100 Q-22 -102 -33 -88 Z" fill="#4b3f80" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="-40" y="-92" width="11" height="34" rx="5.5" fill="#4b3f80" stroke="{INK}" stroke-width="2"/>
      <rect x="29" y="-92" width="11" height="34" rx="5.5" fill="#4b3f80" stroke="{INK}" stroke-width="2"/>
      <g class="blink"><ellipse cx="-12" cy="-81" rx="7" ry="9" fill="#7f6fe0" stroke="{INK}" stroke-width="1.6"/><ellipse cx="-12" cy="-80" rx="3.6" ry="5" fill="#241d3d"/><circle cx="-10" cy="-84" r="2.2" fill="#fff"/></g>
      <g class="blink"><ellipse cx="12" cy="-81" rx="7" ry="9" fill="#7f6fe0" stroke="{INK}" stroke-width="1.6"/><ellipse cx="12" cy="-80" rx="3.6" ry="5" fill="#241d3d"/><circle cx="14" cy="-84" r="2.2" fill="#fff"/></g>
      <ellipse cx="-22" cy="-70" rx="5.5" ry="3" fill="#ff9fb2" opacity=".6"/><ellipse cx="22" cy="-70" rx="5.5" ry="3" fill="#ff9fb2" opacity=".6"/>
      <path class="smile" d="M-5 -67 Q0 -62 5 -67" fill="none" stroke="#b0576e" stroke-width="2.2" stroke-linecap="round"/>
      <ellipse class="mouthO" cx="0" cy="-65" rx="4" ry="5" fill="#7a2f46" opacity="0"/>
    </g>
  </g>
</g>'''

def cursor(cls="cursor"):
    return f'<g class="{cls}"><path d="M0 0 L0 24 L6 18 L10 27 L14 25 L10 16 L18 16 Z" fill="#fff" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/></g>'

def stars(n, w, h, seed, ymax=None):
    rnd = random.Random(seed)
    out = []
    for i in range(n):
        x, y = rnd.uniform(10, w - 10), rnd.uniform(10, (ymax or h) - 10)
        r = rnd.choice([1, 1.4, 1.8, 2.2])
        out.append(f'<circle class="star" cx="{x:.0f}" cy="{y:.0f}" r="{r}" fill="#d9d2ff" style="animation-delay:{rnd.uniform(0, 3):.1f}s"/>')
    return "\n".join(out)

BASE_STYLE = f'''
text{{font-family:{FONT}}}
.star{{animation:twinkle 3.4s ease-in-out infinite}}
@keyframes twinkle{{0%,100%{{opacity:.9}}50%{{opacity:.2}}}}
.bobber{{animation:bob .5s ease-in-out infinite}}
@keyframes bob{{0%,100%{{transform:translateY(0)}}50%{{transform:translateY(-3px)}}}}
.legL,.legR,.armL,.armR{{transform-box:fill-box;transform-origin:50% 8%}}
.legL{{animation:swingA .5s ease-in-out infinite alternate}}
.legR{{animation:swingB .5s ease-in-out infinite alternate}}
.armL{{animation:swingB .5s ease-in-out infinite alternate}}
.armR{{animation:swingA .5s ease-in-out infinite alternate}}
@keyframes swingA{{from{{transform:rotate(-20deg)}}to{{transform:rotate(20deg)}}}}
@keyframes swingB{{from{{transform:rotate(20deg)}}to{{transform:rotate(-20deg)}}}}
.blink{{transform-box:fill-box;transform-origin:50% 50%;animation:blink 4.2s infinite}}
@keyframes blink{{0%,92%,100%{{transform:scaleY(1)}}95%{{transform:scaleY(.1)}}}}
.ahoge{{transform-box:fill-box;transform-origin:20% 100%;animation:sway 2.4s ease-in-out infinite}}
@keyframes sway{{0%,100%{{transform:rotate(-6deg)}}50%{{transform:rotate(8deg)}}}}
{REDUCED}
'''

# ------------------------------------------------------------------ hero
def hero():
    W, H = 860, 340
    taskbar_icons = "".join(
        f'<rect x="{44+i*34}" y="297" width="22" height="22" rx="7" fill="{c}" opacity=".85"/>'
        for i, c in enumerate(["#a99aff", "#7f6fe0", "#ff9fc0", "#5fa8d3", "#8373e2"])
    )
    pills = [("3D", 58, 44), ("2D pixel art", 108, 98), ("Import VRM", 212, 92), ("Private", 310, 66)]
    pill_svg = "".join(
        f'<g><rect x="{x}" y="244" width="{w}" height="28" rx="14" fill="#ffffff14" stroke="#ffffff30"/><text x="{x+w/2}" y="263" font-size="13" text-anchor="middle" fill="#e5e0ff">{t}</text></g>'
        for t, x, w in pills
    )
    sparkles = "".join(
        f'<path class="spark" d="M0 -9 L2.2 -2.2 L9 0 L2.2 2.2 L0 9 L-2.2 2.2 L-9 0 L-2.2 -2.2 Z" fill="#ffd9f3" style="transform:translate({x}px,{y}px);animation-delay:{d}s"/>'
        for x, y, d in [(520, 120, 0), (700, 90, 1.1), (790, 170, 2.0), (600, 190, 0.6)]
    )
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-labelledby="t d">
<title id="t">DeskMate: a little life on your desktop</title>
<desc id="d">Animated illustration. A chibi companion walks along a taskbar, following a mouse cursor.</desc>
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b1020"/><stop offset=".55" stop-color="#1d1a4d"/><stop offset="1" stop-color="#4b3f9a"/></linearGradient>
  <radialGradient id="glow" cx=".82" cy=".25" r=".65"><stop offset="0" stop-color="#a99aff" stop-opacity=".5"/><stop offset="1" stop-color="#a99aff" stop-opacity="0"/></radialGradient>
  <linearGradient id="ttl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c3b8ff"/></linearGradient>
  <clipPath id="clip"><rect width="{W}" height="{H}" rx="22"/></clipPath>
</defs>
<style>{BASE_STYLE}
.spark{{animation:float 5s ease-in-out infinite}}
@keyframes float{{0%,100%{{opacity:.15}}50%{{opacity:.95}}}}
.walker{{animation:walk 14s linear infinite}}
@keyframes walk{{0%,2%{{transform:translateX(0)}}45%,52%{{transform:translateX(220px)}}95%,100%{{transform:translateX(0)}}}}
.facing{{animation:facing 14s step-end infinite}}
@keyframes facing{{0%{{transform:scaleX(1)}}50%{{transform:scaleX(-1)}}98%{{transform:scaleX(1)}}}}
.cursor{{animation:lead 14s ease-in-out infinite}}
@keyframes lead{{0%{{transform:translateX(80px)}}42%{{transform:translateX(300px)}}48%{{transform:translateX(140px)}}52%{{transform:translateX(140px)}}95%{{transform:translateX(-80px)}}100%{{transform:translateX(80px)}}}}
.title{{animation:rise 1.2s ease-out both}}
@keyframes rise{{from{{opacity:0;transform:translateY(10px)}}to{{opacity:1;transform:none}}}}
</style>
<g clip-path="url(#clip)">
  <rect width="{W}" height="{H}" fill="url(#bg)"/>
  <rect width="{W}" height="{H}" fill="url(#glow)"/>
  {stars(34, W, H, 7, 270)}
  {sparkles}
  <g class="title">
    <text x="56" y="128" font-size="70" font-weight="800" fill="url(#ttl)">DeskMate</text>
    <text x="58" y="170" font-size="24" fill="#d9d2ff">A little life on your desktop.</text>
    <text x="58" y="204" font-size="15" fill="#a9a6c9">Customizable 3D and pixel-art companions that walk, nap,</text>
    <text x="58" y="224" font-size="15" fill="#a9a6c9">wave and follow your cursor. Private, local, open source.</text>
  </g>
  {pill_svg}
  <rect x="24" y="290" width="812" height="38" rx="13" fill="#0c1030" stroke="#ffffff22"/>
  {taskbar_icons}
  <text x="836" y="314" font-size="12" text-anchor="end" fill="#8f8cb0">DeskMate</text>
  <g transform="translate(540 290)"><g class="walker"><g class="facing">{girl()}</g></g></g>
  <g transform="translate(540 214)">{cursor()}</g>
</g>
</svg>'''

# ------------------------------------------------------------------ characters
def bust_girl():
    return f'''<g class="bust"><ellipse cx="0" cy="-8" rx="46" ry="36" fill="#a99aff" stroke="{INK}" stroke-width="2.4"/>
<path d="M-9 -44 L0 -39 L-9 -34 Z M9 -44 L0 -39 L9 -34 Z" fill="#ff9fc0" stroke="{INK}" stroke-width="1.6"/>
<ellipse cx="0" cy="-92" rx="44" ry="40" fill="#4b3f80" stroke="{INK}" stroke-width="2.4"/>
<ellipse cx="0" cy="-88" rx="37" ry="34" fill="#ffe1d3" stroke="{INK}" stroke-width="2.4"/>
<path d="M-40 -92 Q-40 -130 0 -130 Q40 -130 40 -92 Q28 -108 18 -105 Q10 -96 0 -107 Q-10 -96 -18 -105 Q-28 -108 -40 -92 Z" fill="#4b3f80" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round"/>
<rect x="-48" y="-98" width="13" height="40" rx="6" fill="#4b3f80" stroke="{INK}" stroke-width="2"/><rect x="35" y="-98" width="13" height="40" rx="6" fill="#4b3f80" stroke="{INK}" stroke-width="2"/>
<g class="blink"><ellipse cx="-14" cy="-84" rx="8" ry="10.5" fill="#7f6fe0" stroke="{INK}" stroke-width="1.6"/><ellipse cx="-14" cy="-83" rx="4.2" ry="6" fill="#241d3d"/><circle cx="-12" cy="-87" r="2.6" fill="#fff"/></g>
<g class="blink"><ellipse cx="14" cy="-84" rx="8" ry="10.5" fill="#7f6fe0" stroke="{INK}" stroke-width="1.6"/><ellipse cx="14" cy="-83" rx="4.2" ry="6" fill="#241d3d"/><circle cx="16" cy="-87" r="2.6" fill="#fff"/></g>
<ellipse cx="-26" cy="-72" rx="6" ry="3.4" fill="#ff9fb2" opacity=".6"/><ellipse cx="26" cy="-72" rx="6" ry="3.4" fill="#ff9fb2" opacity=".6"/>
<path d="M-6 -69 Q0 -63 6 -69" fill="none" stroke="#b0576e" stroke-width="2.4" stroke-linecap="round"/></g>'''

def bust_boy():
    return f'''<g class="bust"><ellipse cx="0" cy="-8" rx="48" ry="36" fill="#6fa8ff" stroke="{INK}" stroke-width="2.4"/>
<path d="M-6 -44 L6 -44 L3 -22 L-3 -22 Z" fill="#ffd166" stroke="{INK}" stroke-width="1.8" stroke-linejoin="round"/>
<ellipse cx="0" cy="-90" rx="41" ry="38" fill="#ffe1d3" stroke="{INK}" stroke-width="2.4"/>
<path d="M-42 -92 L-34 -128 L-20 -108 L-10 -136 L2 -110 L14 -138 L22 -108 L36 -128 L42 -92 Q30 -106 20 -102 Q10 -94 0 -104 Q-10 -94 -20 -102 Q-30 -106 -42 -92 Z" fill="#2b3a5c" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round"/>
<g class="blink"><ellipse cx="-14" cy="-82" rx="7.5" ry="9" fill="#4f9ae0" stroke="{INK}" stroke-width="1.6"/><ellipse cx="-14" cy="-81" rx="4" ry="5.2" fill="#241d3d"/><circle cx="-12" cy="-85" r="2.4" fill="#fff"/></g>
<g class="blink"><ellipse cx="14" cy="-82" rx="7.5" ry="9" fill="#4f9ae0" stroke="{INK}" stroke-width="1.6"/><ellipse cx="14" cy="-81" rx="4" ry="5.2" fill="#241d3d"/><circle cx="16" cy="-85" r="2.4" fill="#fff"/></g>
<ellipse cx="-26" cy="-70" rx="5.5" ry="3" fill="#ff9fb2" opacity=".5"/><ellipse cx="26" cy="-70" rx="5.5" ry="3" fill="#ff9fb2" opacity=".5"/>
<path d="M-6 -66 Q0 -61 6 -66" fill="none" stroke="#b0576e" stroke-width="2.4" stroke-linecap="round"/></g>'''

def bust_cat():
    return f'''<g class="bust"><ellipse cx="0" cy="-8" rx="48" ry="36" fill="#a99aff" stroke="{INK}" stroke-width="2.4"/>
<path d="M-26 -44 Q0 -34 26 -44" fill="none" stroke="#ff9fc0" stroke-width="8" stroke-linecap="round"/><circle cx="0" cy="-34" r="4.5" fill="#ff9fc0" stroke="{INK}" stroke-width="1.6"/>
<g class="ears"><path d="M-40 -98 L-36 -140 L-12 -112 Z" fill="#b9651f" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M-34 -104 L-33 -128 L-20 -112 Z" fill="#ff9fc0"/>
<path d="M40 -98 L36 -140 L12 -112 Z" fill="#b9651f" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M34 -104 L33 -128 L20 -112 Z" fill="#ff9fc0"/></g>
<ellipse cx="0" cy="-86" rx="44" ry="38" fill="#f4a259" stroke="{INK}" stroke-width="2.4"/>
<path d="M-8 -118 L-8 -104 M0 -120 L0 -102 M8 -118 L8 -104" stroke="#b9651f" stroke-width="3.4" stroke-linecap="round"/>
<ellipse cx="0" cy="-70" rx="17" ry="12" fill="#ffe9d2"/>
<g class="blink"><ellipse cx="-16" cy="-84" rx="8" ry="10" fill="#4fb286" stroke="{INK}" stroke-width="1.6"/><ellipse cx="-16" cy="-84" rx="2.6" ry="7.5" fill="#241d3d"/><circle cx="-13.5" cy="-88" r="2.2" fill="#fff"/></g>
<g class="blink"><ellipse cx="16" cy="-84" rx="8" ry="10" fill="#4fb286" stroke="{INK}" stroke-width="1.6"/><ellipse cx="16" cy="-84" rx="2.6" ry="7.5" fill="#241d3d"/><circle cx="18.5" cy="-88" r="2.2" fill="#fff"/></g>
<ellipse cx="0" cy="-75" rx="3.6" ry="2.6" fill="#ff8fa3"/>
<path d="M-6 -66 Q-3 -62 0 -66 Q3 -62 6 -66" fill="none" stroke="#7a2f46" stroke-width="2" stroke-linecap="round"/>
<path d="M-30 -74 L-52 -80 M-30 -68 L-52 -66 M30 -74 L52 -80 M30 -68 L52 -66" stroke="#3a3166" stroke-width="1.6" stroke-linecap="round"/></g>'''

def bust_dog():
    return f'''<g class="bust"><ellipse cx="0" cy="-8" rx="48" ry="36" fill="#e0603a" stroke="{INK}" stroke-width="2.4"/>
<path d="M-26 -44 Q0 -34 26 -44" fill="none" stroke="#ffe27a" stroke-width="8" stroke-linecap="round"/><circle cx="0" cy="-34" r="4.5" fill="#ffe27a" stroke="{INK}" stroke-width="1.6"/>
<ellipse cx="0" cy="-86" rx="44" ry="38" fill="#e6c18f" stroke="{INK}" stroke-width="2.4"/>
<g class="ears"><ellipse cx="-47" cy="-82" rx="13" ry="28" fill="#8a5a2b" stroke="{INK}" stroke-width="2.2" transform="rotate(10 -47 -82)"/><ellipse cx="47" cy="-82" rx="13" ry="28" fill="#8a5a2b" stroke="{INK}" stroke-width="2.2" transform="rotate(-10 47 -82)"/></g>
<ellipse cx="14" cy="-84" rx="13" ry="14" fill="#8a5a2b" opacity=".9"/>
<ellipse cx="0" cy="-68" rx="23" ry="16" fill="#fff0e0" stroke="{INK}" stroke-width="2"/>
<g class="blink"><ellipse cx="-15" cy="-86" rx="7" ry="8.5" fill="#3a2a1a" stroke="{INK}" stroke-width="1.6"/><circle cx="-13" cy="-89" r="2.3" fill="#fff"/></g>
<g class="blink"><ellipse cx="15" cy="-86" rx="7" ry="8.5" fill="#3a2a1a" stroke="{INK}" stroke-width="1.6"/><circle cx="17" cy="-89" r="2.3" fill="#fff"/></g>
<ellipse cx="0" cy="-74" rx="6.5" ry="4.6" fill="#2b2342"/>
<path d="M-7 -64 Q0 -58 7 -64" fill="none" stroke="#7a2f46" stroke-width="2.2" stroke-linecap="round"/>
<ellipse class="tongue" cx="0" cy="-58" rx="4.5" ry="6" fill="#ff7f9a" stroke="#7a2f46" stroke-width="1.4"/></g>'''

PIXEL_CAT = [
"..oo..........oo..",
".oOOo........oOOo.",
".oOOOoooooooooOOo.",
".oOOOOOOOOOOOOOOo.",
".oOOOOOOOOOOOOOOo.",
".oOOOgggOOgggOOOo.",
".oOOOgkgOOgkgOOOo.",
".oOOOgggOOgggOOOo.",
".oOOOOOOOOOOOOOOo.",
".oOOOOOOnnOOOOOOo.",
".oOOOOOwwwwOOOOOo.",
"..oOOOOOwmmwOOOo..",
"...ooOOOOOOOOoo...",
".....oooooooo.....",
]
PIX_COLORS = {"o": "#8a4a14", "O": "#f4a259", "g": "#7fe0a8", "k": "#1b1330", "n": "#ff8fa3", "w": "#fff0e0", "m": "#c0566e"}

def pixel_sprite(px=7):
    rects = []
    for y, row in enumerate(PIXEL_CAT):
        for x, ch in enumerate(row):
            if ch != ".":
                cls = ' class="eye"' if ch in "gk" else ""
                rects.append(f'<rect{cls} x="{x*px}" y="{y*px}" width="{px}" height="{px}" fill="{PIX_COLORS[ch]}"/>')
    return "".join(rects), len(PIXEL_CAT[0]) * px, len(PIXEL_CAT) * px

def characters():
    W, H = 860, 392
    cards = [("Girl", "5 hair styles, 6 accessories", bust_girl()), ("Boy", "spiky or short hair, tie", bust_boy()),
             ("Cat", "tabby stripes, twitchy ears", bust_cat()), ("Dog", "floppy ears, wagging joy", bust_dog())]
    out = []
    for i, (name, cap, bust) in enumerate(cards):
        x = 23 + i * 208
        out.append(f'''<g transform="translate({x} 20)"><rect width="190" height="262" rx="20" fill="#141a3a" stroke="#ffffff1f"/>
<rect x="1" y="1" width="188" height="150" rx="19" fill="url(#cardglow)" opacity=".7"/>
<g transform="translate(95 180)"><g class="idle" style="animation-delay:-{i*0.7:.1f}s">{bust}</g></g>
<text x="95" y="236" font-size="17" font-weight="700" text-anchor="middle" fill="#fff">{name}</text>
<text x="95" y="254" font-size="11.5" text-anchor="middle" fill="#a9a6c9">{cap}</text></g>''')
    sprite, sw, sh = pixel_sprite(4)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-labelledby="t d">
<title id="t">Four built-in companions plus pixel-art mode</title>
<desc id="d">Animated illustration of the girl, boy, cat and dog companions blinking and bobbing, and a pixel-art cat.</desc>
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b1020"/><stop offset="1" stop-color="#241f5c"/></linearGradient>
  <radialGradient id="cardglow" cx=".5" cy=".7" r=".7"><stop offset="0" stop-color="#7a69e8" stop-opacity=".55"/><stop offset="1" stop-color="#7a69e8" stop-opacity="0"/></radialGradient>
  <clipPath id="clip"><rect width="{W}" height="{H}" rx="22"/></clipPath>
</defs>
<style>{BASE_STYLE}
.idle{{animation:idle 3.2s ease-in-out infinite}}
@keyframes idle{{0%,100%{{transform:translateY(0)}}50%{{transform:translateY(-4px)}}}}
.ears{{transform-box:fill-box;transform-origin:50% 90%;animation:ears 5s ease-in-out infinite}}
@keyframes ears{{0%,86%,100%{{transform:rotate(0)}}90%{{transform:rotate(-5deg)}}94%{{transform:rotate(4deg)}}}}
.tongue{{animation:tongue 4s ease-in-out infinite}}
@keyframes tongue{{0%,60%,100%{{opacity:0}}70%,90%{{opacity:1}}}}
.pbob{{animation:pbob 1s steps(1,end) infinite}}
@keyframes pbob{{0%{{transform:translateY(0)}}50%{{transform:translateY(-5px)}}}}
.eye{{animation:pblink 3s steps(1,end) infinite}}
@keyframes pblink{{0%,90%{{opacity:1}}93%,100%{{opacity:0}}}}
.chip{{animation:none}}
</style>
<g clip-path="url(#clip)">
<rect width="{W}" height="{H}" fill="url(#bg)"/>
{stars(26, W, H, 11, 380)}
{''.join(out)}
<g transform="translate(23 300)">
  <rect width="814" height="72" rx="18" fill="#141a3a" stroke="#ffffff1f"/>
  <g font-size="13" fill="#e5e0ff" text-anchor="middle">
    <rect x="20" y="22" width="92" height="28" rx="14" fill="#ffffff14" stroke="#ffffff30"/><text x="66" y="41">3D shaded</text>
    <rect x="124" y="22" width="118" height="28" rx="14" fill="#a99aff33" stroke="#a99aff88"/><text x="183" y="41">2D pixel art</text>
    <rect x="254" y="22" width="112" height="28" rx="14" fill="#ffffff14" stroke="#ffffff30"/><text x="310" y="41">Your VRM model</text>
  </g>
  <text x="392" y="41" font-size="13" fill="#a9a6c9">Fine, Medium or Chunky pixels  →</text>
  <g transform="translate({814-sw-34} {36-sh/2})" shape-rendering="crispEdges"><g class="pbob">{sprite}</g></g>
</g>
</g>
</svg>'''

# ------------------------------------------------------------------ gravity
def gravity():
    W, H = 860, 320
    floor = 282
    g = girl()
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-labelledby="t d">
<title id="t">Drop it. It falls. It lands.</title>
<desc id="d">Animated illustration. A cursor lets go of the companion, which falls to the bottom of the screen, lands with a whoa, then walks away.</desc>
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14183f"/><stop offset="1" stop-color="#2d2570"/></linearGradient>
  <clipPath id="clip"><rect width="{W}" height="{H}" rx="22"/></clipPath>
</defs>
<style>{BASE_STYLE}
.pos{{animation:drop 10s linear infinite}}
@keyframes drop{{
  0%{{transform:translate(0,-135px);opacity:0}}
  3%{{transform:translate(0,-135px);opacity:1}}
  22%{{transform:translate(0,-135px);animation-timing-function:cubic-bezier(.55,0,1,.45)}}
  40%{{transform:translate(0,0)}}
  58%{{transform:translate(0,0)}}
  92%{{transform:translate(260px,0);opacity:1}}
  96%{{transform:translate(260px,0);opacity:0}}
  100%{{transform:translate(0,-135px);opacity:0}}
}}
.squash{{transform-box:fill-box;transform-origin:50% 100%;animation:squash 10s linear infinite}}
@keyframes squash{{
  0%,22%{{transform:scale(1,1)}}
  39%{{transform:scale(.94,1.07)}}
  40.5%{{transform:scale(1.22,.78)}}
  44%{{transform:scale(.95,1.06)}}
  48%,100%{{transform:scale(1,1)}}
}}
.facingR{{transform-box:fill-box}}
.armsDown{{animation:down 10s step-end infinite}}
.armsUp{{animation:up 10s step-end infinite;opacity:0}}
@keyframes down{{0%{{opacity:0}}40%{{opacity:1}}}}
@keyframes up{{0%{{opacity:1}}40%{{opacity:0}}}}
.smile{{animation:smile 10s step-end infinite}}
.mouthO{{animation:mo 10s step-end infinite}}
@keyframes smile{{0%{{opacity:0}}40%{{opacity:1}}}}
@keyframes mo{{0%{{opacity:1}}40%{{opacity:0}}}}
.bubble{{transform-box:fill-box;transform-origin:20% 100%;animation:say 10s linear infinite}}
@keyframes say{{0%,39.5%{{opacity:0;transform:scale(.4)}}42%{{opacity:1;transform:scale(1.12)}}44%,56%{{opacity:1;transform:scale(1)}}60%,100%{{opacity:0;transform:scale(.9)}}}}
.grab{{animation:grab 10s ease-in-out infinite}}
@keyframes grab{{0%{{opacity:0;transform:translate(26px,-6px)}}4%,21%{{opacity:1;transform:translate(0,0)}}27%{{opacity:0;transform:translate(60px,-40px)}}100%{{opacity:0}}}}
.dust{{animation:dust 10s linear infinite;opacity:0}}
@keyframes dust{{0%,40%{{opacity:0;transform:scale(.3)}}42%{{opacity:.8;transform:scale(1)}}52%,100%{{opacity:0;transform:scale(1.6)}}}}
.legL,.legR{{animation-duration:.4s}}
</style>
<g clip-path="url(#clip)">
  <rect width="{W}" height="{H}" fill="url(#bg)"/>
  {stars(22, W, H, 5, 200)}
  <text x="40" y="62" font-size="30" font-weight="800" fill="#fff">Drop it. It falls. It lands.</text>
  <text x="42" y="92" font-size="14.5" fill="#b9b4e8">Gravity is on by default. After a long drop it lands</text>
  <text x="42" y="113" font-size="14.5" fill="#b9b4e8">with a "whoa!", then strolls along the bottom of your screen.</text>
  <rect x="0" y="{floor}" width="{W}" height="{H-floor}" fill="#0c1030"/>
  <rect x="0" y="{floor}" width="{W}" height="2" fill="#ffffff2a"/>
  <g transform="translate(520 {floor})">
    <g class="pos">
      <g class="squash">{g}</g>
      <g transform="translate(34 -132)"><g class="bubble"><path d="M0 0 h58 a10 10 0 0 1 10 10 v14 a10 10 0 0 1 -10 10 h-34 l-12 12 l2 -12 h-14 a10 10 0 0 1 -10 -10 v-14 a10 10 0 0 1 10 -10 z" transform="translate(-10 -6)" fill="#fff" stroke="{INK}" stroke-width="2"/><text x="24" y="19" font-size="15" font-weight="700" text-anchor="middle" fill="{INK}">whoa!</text></g></g>
    </g>
    <g class="dust"><ellipse cx="-34" cy="-4" rx="14" ry="5" fill="#d9d2ff"/><ellipse cx="34" cy="-4" rx="14" ry="5" fill="#d9d2ff"/></g>
  </g>
  <g transform="translate(556 {floor-186})"><g class="grab">{cursor('c2')}</g></g>
</g>
</svg>'''

# ------------------------------------------------------------------ placeholders
def placeholder(label, filename, wide=False):
    W, H = (760, 440)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="Placeholder: {label}">
<rect width="{W}" height="{H}" rx="18" fill="#12163a"/>
<rect x="10" y="10" width="{W-20}" height="{H-20}" rx="12" fill="none" stroke="#7f6fe0" stroke-width="2" stroke-dasharray="10 8"/>
<text x="{W/2}" y="{H/2-26}" font-family="{FONT}" font-size="15" letter-spacing="3" text-anchor="middle" fill="#a99aff">PLACEHOLDER</text>
<text x="{W/2}" y="{H/2+12}" font-family="{FONT}" font-size="30" font-weight="700" text-anchor="middle" fill="#fff">{label}</text>
<text x="{W/2}" y="{H/2+46}" font-family="{FONT}" font-size="14" text-anchor="middle" fill="#a9a6c9">Replace with a real {'GIF or video still' if wide else 'screenshot'}: images/{filename}</text>
</svg>'''

files = {
    "readme-hero.svg": hero(),
    "characters.svg": characters(),
    "gravity.svg": gravity(),
    "placeholder-overview.svg": placeholder("Overview", "overview.png"),
    "placeholder-customize.svg": placeholder("Customize", "customize.png"),
    "placeholder-personality.svg": placeholder("Personality studio", "personality.png"),
    "placeholder-animations.svg": placeholder("Animations", "animations.png"),
    "placeholder-demo.svg": placeholder("Demo GIF", "demo.gif", wide=True),
}
for name, svg in files.items():
    with open(os.path.join(OUT, name), "w", encoding="utf8") as f:
        f.write(svg)
    print(name, len(svg))
