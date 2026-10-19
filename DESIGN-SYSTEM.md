# TNPSC Master — UI Design System

The visual language of the Android app (`app/`), written down from the code
that implements it. Every value here is taken from a source file, which is
named in each section. If this document and the code disagree, the code wins;
update this file.

**Sources of truth**

| What | File |
| --- | --- |
| Colour tokens, light and dark | `app/src/theme.ts` |
| CSS variables, Tailwind theme, global styles | `app/src/index.css` |
| Shared components | `app/src/components/ui.tsx` |
| Quiz components (Tailwind) | `app/src/quiz/components.tsx` |
| Admin panel styling | `app/src/admin/AdminApp.tsx` |
| Fonts per language, line height | `app/src/i18n.ts` (`fontFor`, `lineHeightFor`) |
| Original visual reference | `TNPSC Quiz v2.dc.html` (prototype, not a build input) |

---

## 1. Principles

- **Navy is structure, orange is action.** Deep navy carries headings,
  primary buttons and the avatar. Flame orange is the single accent, kept for
  progress, the active language pill, links and the selected quiz answer.
- **White cards on a cool grey ground.** Content sits in rounded white cards
  over a pale blue-grey page.
- **Bilingual by default.** Every screen renders in English or Tamil. Tamil
  gets its own typeface and more line height. Nothing is laid out at a fixed
  width that only fits English.
- **Phone first.** Designed at 375px wide, with 44px minimum touch targets
  and safe-area padding for the Android status bar and gesture pill.
- **Light and dark.** Every surface colour is a token that swaps wholesale
  between two palettes.

---

## 2. Colour

### 2.1 Brand constants

These do not change between light and dark. Source: `theme.ts`.

| Name | Hex | Tailwind | Used for |
| --- | --- | --- | --- |
| `NAVY` | `#1B3A72` | `navy` | Structural colour, light-mode headings and primary button |
| `NAVY_2` | `#2B4E8F` | `navy-2` | Secondary navy, quiz option letters |
| `ORANGE` | `#F0912D` | `orange` | The accent: links, active pill, progress, selected answer, switch on |
| `GREEN` | `#1E9E62` | `correct` | Correct answer, "Live" status, reinstate |
| `RED` | `#D64545` | `wrong` | Wrong answer, errors, retire/suspend, urgent timer |

### 2.2 Theme tokens

Applied as CSS custom properties on `<html>` by `applyPalette()` and exposed
to Tailwind through `@theme` in `index.css`.

| Token (`theme.ts`) | CSS variable | Tailwind | Light | Dark | Role |
| --- | --- | --- | --- | --- | --- |
| `pageBg` | `--tm-page-bg` | `page` | `#F4F6FB` | `#0F1626` | Page background |
| `cardBg` | `--tm-card-bg` | `card` | `#FFFFFF` | `#1B2436` | Cards, tab bar, outline button fill |
| `cardBorder` | `--tm-card-border` | `edge` | `#E4EAF5` | `#2C3A54` | Card and field borders, dividers |
| `hairline` | `--tm-hairline` | `hairline` | `#F0F3F9` | `#26324A` | Row separators inside a card |
| `chipBg` | `--tm-chip-bg` | `chip` | `#EEF2FA` | `#232F46` | Toggle tracks, icon squares, inactive chips |
| `fieldBg` | `--tm-field-bg` | `field` | `#F7F9FC` | `#1B2436` | Input backgrounds |
| `trackBg` | `--tm-track-bg` | `track` | `#F4F6FB` | `#26324A` | Progress track, switch off |
| `text` | `--tm-text` | `ink` | `#101828` | `#EEF2FA` | Body text |
| `muted1` | `--tm-muted1` | `muted-1` | `#667085` | `#AEB9CE` | Subtitles, secondary body |
| `muted2` | `--tm-muted2` | `muted-2` | `#7C8AA6` | `#8E9BB5` | Labels, metadata, inactive pill text |
| `muted3` | `--tm-muted3` | `muted-3` | `#93A3C2` | `#7C8AA0` | Placeholders, icons in fields, kickers, inactive tabs |
| `navyInk` | `--tm-navy-ink` | `ink-navy` | `#1B3A72` | `#8FB3EE` | Headings, primary button, avatar |
| `navy2Ink` | `--tm-navy2-ink` | — | `#2B4E8F` | `#9DBBEE` | Secondary navy text |
| `errorBg` | `--tm-error-bg` | — | `#FEF1F1` | `rgba(214,69,69,0.14)` | Error note background |

> **Naming rule.** `applyPalette()` turns each token name into a variable by
> hyphenating capitals only: `navy2Ink` becomes `--tm-navy2-ink` and
> `muted1` stays `--tm-muted1`. Digits are never hyphenated. A new token's
> variable must match this, and needs a light-mode seed in `index.css` so
> the first paint isn't unstyled.

### 2.3 Tints and overlays

| Use | Value |
| --- | --- |
| Selected quiz answer fill | `orange` at 8% (`bg-orange/8`) |
| Correct / wrong answer fill | `correct` / `wrong` at 10% |
| Urgent timer fill | `wrong` at 12% |
| Flagged metric tile (admin), when non-zero | `rgba(240,145,45,0.14)` |
| Bottom-sheet scrim | `rgba(15,23,42,0.42)` |
| Focus ring | `rgba(240,145,45,0.55)` |

### 2.4 Shadows

| Use | Value |
| --- | --- |
| Card | `0 4px 18px rgba(16,36,82,0.06)` |
| Floating action button | `0 8px 20px rgba(16,36,82,0.26)` |
| Switch thumb | `0 1px 3px rgba(16,36,82,0.3)` |

---

## 3. Typography

### 3.1 Typefaces

| Language | Stack | Tailwind |
| --- | --- | --- |
| English | `Poppins, system-ui, sans-serif` | `font-sans` |
| Tamil | `"Noto Sans Tamil", Poppins, system-ui, sans-serif` | `font-tamil` |

Weights loaded: 400, 500, 600, 700. Both load from Google Fonts at runtime
(`index.css`). They are not bundled in the APK yet, so offline first launch
falls back to Android's own Tamil face.

Pick the face per string with `fontFor(lang)` (inline styles) or
`langFont(lang)` (Tailwind). Numbers, ids and the avatar always use Poppins.

### 3.2 Line height

| Language | Line height |
| --- | --- |
| English | 1.35 |
| Tamil | 1.55 (`leading-relaxed` in Tailwind screens) |

Tamil script needs the extra leading for its stacked vowel signs. Use
`txt(lang, size, weight, colour)`, which applies the right font and line
height together.

### 3.3 Type scale

Sizes in px, as used across the screens.

| Size | Weight | Use |
| --- | --- | --- |
| 24 (22 in Tamil) | 700 | Screen title on auth cards ("Login") |
| 26 | 700 | Score inside the result ring |
| 20 | 700 | Stat tile value |
| 18 | 700 | Signed-in name on home |
| 15.5 | 700 | Admin editor title |
| 15 | 700 / 600 | Primary / outline button label |
| 14.5 | 400 | Input text, quiz option text |
| 13.5 | 500–700 | Row labels, quick-action titles, detail values |
| 13 | 400 / 700 | Card subtitles; timer digits |
| 12.5 | 500–700 | Error note, link button, detail labels |
| 12 | 700 | Language pill |
| 11.5 | 500–600 | Footer links, hints, chips, page buttons |
| 11 | 700 | Field label (uppercase, 0.08em tracking) |
| 10.5 | 700 | Admin section label (uppercase, 0.12em) |
| 10 | 500 / 700 | Tab bar label (inactive / active); kicker (uppercase, 0.14em) |

**Rules**
- Uppercase is only for small labels (≤ 11px), and always with tracking
  0.08–0.14em.
- Body text never goes below 11.5px.
- Inputs stay at 14.5px. The viewport meta pins scale, which stops Android
  zooming on focus despite the size being under 16px.

---

## 4. Spacing and layout

| Token | Value | Where |
| --- | --- | --- |
| Screen padding | `18px 20px 26px` | Auth screens, home |
| Admin screen padding | `16px`, with `28–32px` bottom | Admin screens (bottom clears the tab bar) |
| Card padding | `22px 20px` | `cardStyle` |
| Admin card padding | `14px` | Admin `card` |
| Stack gap, screen level | 14–16 | Between cards and sections |
| Stack gap, inside a form | 14 | Between fields |
| Field label → box | 7 | `fieldBox.marginTop` |
| Row padding | `11px 0` | `DetailRow`, `SettingRow` |
| Metric grid | 2 columns, gap 11 | Admin dashboard |

- **Safe areas:** `body` is padded with `env(safe-area-inset-*)` on all four
  sides.
- **No horizontal scroll:** `overflow-x: hidden` on `body`. Rows that can
  outgrow the screen (admin filter chips) scroll on their own instead.
- **Full-height admin shell:** `height: 100dvh` with a fixed tab bar. Use
  `100dvh`, not `min-height`, or the tab bar falls below the fold.

---

## 5. Shape

| Radius | Use |
| --- | --- |
| 20 | Main cards (`cardStyle`, quiz `Card`) |
| 16 | Quiz stat tiles (`rounded-2xl`) |
| 14 | Admin cards |
| 12 | Inputs, primary and outline buttons, quiz options (`rounded-xl`) |
| 10 | Error note, back button |
| 9 | Icon squares and icon buttons |
| 8 | Chips, page buttons, quiz option letter (`rounded-lg`) |
| 999 | Pills: language toggle, theme toggle, avatar, switch, timer, FAB, progress |

Borders are 1px on cards, 1.5px on fields and outline buttons, and 2px on
quiz options.

---

## 6. Iconography

- **Style:** stroked line icons on a 24×24 viewBox, no fill, round caps and
  joins.
- **Component:** `<Icon path size stroke width />` in `ui.tsx`. Pass an SVG
  `d` string; there's no icon font or library.
- **Stroke width:** 1.8–2.0 at normal sizes; 2.2–2.5 for small emphatic marks
  (FAB plus, tick, cross).
- **Sizes:** 18 in fields, 20 in the tab bar and back buttons, 16 on icon
  buttons, 12–14 inside badges and the timer.
- **Shared set** (`ICONS`): `user`, `email`, `mobile`, `lock`, `eye`, `exam`,
  `back`. Subject icons are stored per subject in the database (`iconPath`).
- **Icon squares** (admin): 32×32, radius 9, `chipBg` fill with `navyInk`
  icon. The flagged tile switches to an orange tint when its count is
  non-zero.

---

## 7. Components

### Buttons

| Component | Size | Fill | Text | Notes |
| --- | --- | --- | --- | --- |
| `PrimaryButton` | full width, min-height 48, radius 12 | `navyInk` | white, 15/700 | Disabled: opacity 0.6. Pressed: `scale(0.99)` |
| `OutlineButton` | full width, min-height 48, radius 12 | `cardBg`, 1.5px `navyInk` border | `navyInk`, 15/600 | Pressed: `scale(0.995)` |
| `LinkButton` | min-height 44, inline | none | `ORANGE`, 12.5/700 | Always `type="button"`, so it never submits a form |
| Icon button (admin) | 44×44, radius 9 | none | `muted1`; `RED` when destructive | Edit / retire |
| Floating action button | min-height 48, radius 999 | `navyInk` | white, 13.5/700 | Fixed, 18px from right, 74px from bottom |
| Page button | min-height 44, radius 8 | `cardBg`, 1px border | `navyInk`, 11.5/600 | Prev / Next |

### Inputs

- **`Field` / `SelectField`:** uppercase `Label` above a box that's 52px
  minimum height, radius 12, `fieldBg` fill, 1.5px `cardBorder`. An 18px icon
  in `muted3` sits on the left, and an optional `trailing` slot sits on the
  right (the password eye).
- **Placeholder:** `muted3` at full opacity.
- **Password reveal:** a 40×40 button in the trailing slot.

### Toggles

- **`LangToggle`:** a `chipBg` pill track with 3px padding and two 40px-tall
  pills. The active pill is `ORANGE` with white text; the inactive one is
  transparent with `muted2` text. The Tamil pill renders in the Tamil face.
- **`ThemeToggle`:** 40×40 round button on `chipBg`. Shows a moon in light
  mode and a sun in dark mode.
- **`Switch`:** 44×26 track; `ORANGE` when on, `trackBg` when off. 19px white
  thumb; 160ms transition.

### Containers

- **`cardStyle`:** `cardBg`, 1px `cardBorder`, radius 20, card shadow,
  padding `22px 20px`.
- **Admin `card`:** the same without the shadow; radius 14, padding 14.
- **`DetailRow` / `SettingRow`:** label left, value or control right,
  hairline divider, padding `11px 0`.
- **`ConfirmSheet`** (admin): a bottom sheet over the scrim, with a 38×4
  grab handle. Used before retiring a question or suspending an account.

### Feedback

- **`ErrorNote`:** `errorBg` fill, `RED` text 12.5/500, radius 10, padding
  `9px 11px`, `role="alert"`.
- **Loading:** a 128×6 track with a 33% `ORANGE` bar.
- **Status dot:** a green dot plus "Live · N options" on admin question cards.

### Identity

- **`Avatar`:** a navy disc with up to two initials in Poppins 700 at 40% of
  the size. Drawn at 34px; when tappable, a 44×44 hit area wraps it without
  moving it.
- **Admin badge:** a small navy pill reading "Admin" next to the app name.

### Navigation

- **Admin tab bar:** four equal tabs on `cardBg` with a top border; each is
  48px minimum height with a 20px icon over a 10px label. Active: `navyInk`,
  700. Inactive: `muted3`, 500. Sets `aria-current="page"`.
- **Back button:** 44×44 with a 20px back arrow, pulled left with negative
  margin so the arrow lines up with the content edge.
- **Footer links:** centred, wrapping, 11.5/500. They're plain text, not
  links yet.

### Quiz (Tailwind)

| Component | Spec |
| --- | --- |
| `OptionRow` | min-height 48, radius 12, 2px border, 28px letter square (radius 8), 14.5px text |
| `Timer` | pill, 13px bold tabular digits; turns red-tinted in the last 60 seconds |
| `ProgressBar` | `trackBg` track, `ORANGE` fill |
| `ScoreRing` | 124px ring, 26px score, 10px uppercase caption |
| `StatTile` | radius 16, bordered, 20px value over 11px label |
| `Kicker` | 10px, 700, 0.14em tracking, uppercase, `muted3` |

**Option states**

| State | Border / fill | Letter square | Mark |
| --- | --- | --- | --- |
| `idle` | `edge` / `card` | `chip`, `navy-2` text | — |
| `selected` | `orange` / orange 8% | `orange`, white | — |
| `correct` | `correct` / green 10% | `correct`, white | tick |
| `wrong` | `wrong` / red 10% | `wrong`, white | cross |
| `muted` | `edge` / `card`, opacity 0.6 | `chip`, `muted-3` | — |

A mock test never shows `correct` or `wrong` until it's submitted. The
server withholds the answer key, so these states can't appear early.

---

## 8. Motion

| Interaction | Animation |
| --- | --- |
| Primary button press | `scale(0.99)`; background and shadow 140ms ease |
| Outline button press | `scale(0.995)`; 140ms ease |
| Quiz option press | `scale(0.995)`; colour transition |
| Switch | background 160ms ease; thumb `left` 160ms `cubic-bezier(.3,.8,.3,1)` |
| Score ring | stroke 700ms ease-out |

Keep motion short and functional. Nothing loops and nothing slides in.

---

## 9. Accessibility

- **Touch targets:** 44×44 minimum. All admin controls, the back buttons,
  link buttons and the tappable avatar meet it. The language and theme
  toggles are 40px; see §11.
- **Focus:** a 3px orange outline at 55%, offset 2px, on `:focus-visible`
  for buttons, inputs and selects.
- **Tap highlight:** disabled globally (`-webkit-tap-highlight-color:
  transparent`); the press scale gives the feedback instead.
- **Roles:** `role="alert"` on errors, `role="switch"` with `aria-checked`,
  `role="timer"`, `aria-current` on tabs, `aria-label` on every icon-only
  button.
- **Overscroll:** `overscroll-behavior: none`, so the WebView doesn't
  bounce like a web page.

---

## 10. Bilingual rules

1. Every user-facing string lives in `i18n.ts` under both `en` and `ta`.
   Don't hard-code copy in a screen.
2. Set the font per string with `fontFor(lang)`, never once at screen level.
   A Tamil screen still shows Poppins for numbers and ids.
3. Allow Tamil to be longer. Titles drop from 24px to 22px in Tamil, and
   rows wrap rather than truncate.
4. The language pill renders "தமிழ்" in the Tamil face even when English is
   active.
5. API error messages are English only and shown verbatim, which is a known
   gap.

---

## 11. Known gaps

| Issue | Where | Fix |
| --- | --- | --- |
| Footer link colour is hard-coded `#93A3C2` | `ui.tsx` `FooterLinks` | Use `var(--tm-muted3)` |
| Language pills and theme toggle are 40px, under the 44px target | `ui.tsx` | Raise to 44, or extend the hit area as `Avatar` does |
| Fonts load from Google at runtime | `index.css` | Bundle the font files into the APK |
| Two styling systems: inline styles and Tailwind | auth/admin vs quiz | Both read the same `--tm-*` variables, so they stay in sync. New screens can use either |
