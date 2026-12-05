# Design tokens (MSJ-310)

Keep the brand: cedar, gold, cream, Playfair Display + Open Sans. Values live in `tailwind.config.js`;
component classes in `index.css` (`@layer components`). Use these instead of ad-hoc colours.

## Colour
| Token | Value | Use |
|-------|-------|-----|
| `cedar` | `#0F4C3A` | Deep accent, selected chips, trip bar, logo top line |
| `gold` | `#8C6A1C` | Primary action background (white text passes AA, 5:1) |
| `gold-deep` / `link` | `#7D5E17` | **The one link colour**, gold text on white or pale gold (6:1) |
| `gold-soft` | `#C8A25A` | Decoration and text on dark backgrounds only |
| `ivoire` | `#F6F3ED` | Page background, chips |
| `marrakech` | `#C65B39` | Accent for illustration and favourites; never a link or a primary button |
| slate-900 / 700 / 600 | Tailwind | Text: headings / body / secondary (600 is the lightest text on white) |
| rose-700 | Tailwind | Errors only (`role="alert"`) |

## Buttons and links
| Class | Look | Use |
|-------|------|-----|
| `.btn-primary` | gold, white bold text, full radius, 48 px min, shadow; hover cedar | One main action per view |
| `.btn-secondary` | white, slate-300 border, full radius, 48 px; hover gold-deep | Second action next to a primary |
| `.link` | `link` colour, bold, underline on hover, 44 px tap height | Text links and "See …" actions |

Sentence case on every button. No all-caps tracked text on buttons (small eyebrow labels may stay uppercase).
Focus: 2 px `gold-deep` outline, offset 2.

## Logo
`components/atoms/Logo.tsx`: "MOROCCO" (10–12 px, bold, 0.2em tracking, cedar, uppercase) over "AI Tour"
(Playfair Display black, gold). Header: `<Logo />` (grows at md, emblem beside it from sm). Footer: `<Logo size="sm" />`.
The script font (Great Vibes) is not part of the logo.

## Type scale
| Role | Classes |
|------|---------|
| Display (hero) | `font-serif font-bold text-4xl sm:text-6xl` |
| Page title (h1) | `font-serif font-bold text-3xl md:text-5xl` |
| Section (h2) | `font-serif font-bold text-2xl md:text-3xl` |
| Card title (h3) | `font-serif font-bold text-lg md:text-2xl` |
| Body | `text-base` (16 px), line-height 1.5–1.6, slate-700 |
| Secondary | `text-sm` slate-600 |
| Eyebrow | `text-xs font-bold uppercase tracking-widest` |

## Spacing
Tailwind 4 px scale; sections `py-12 md:py-16`, cards `p-5 md:p-8`, gaps `gap-3 md:gap-8`. Tap targets ≥ 44 px.

Checked by `test/designTokens.test.tsx`.
