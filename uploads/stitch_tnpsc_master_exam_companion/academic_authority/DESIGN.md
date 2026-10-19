---
name: Academic Authority
colors:
  surface: '#f9f9fb'
  surface-dim: '#d9dadc'
  surface-bright: '#f9f9fb'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f3f5'
  surface-container: '#eeeef0'
  surface-container-high: '#e8e8ea'
  surface-container-highest: '#e2e2e4'
  on-surface: '#1a1c1d'
  on-surface-variant: '#454652'
  inverse-surface: '#2f3132'
  inverse-on-surface: '#f0f0f2'
  outline: '#767683'
  outline-variant: '#c6c5d4'
  surface-tint: '#4c56af'
  primary: '#000666'
  on-primary: '#ffffff'
  primary-container: '#1a237e'
  on-primary-container: '#8690ee'
  inverse-primary: '#bdc2ff'
  secondary: '#7e5700'
  on-secondary: '#ffffff'
  secondary-container: '#feb300'
  on-secondary-container: '#6a4800'
  tertiary: '#00201b'
  on-tertiary: '#ffffff'
  tertiary-container: '#003730'
  on-tertiary-container: '#49a797'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e0e0ff'
  primary-fixed-dim: '#bdc2ff'
  on-primary-fixed: '#000767'
  on-primary-fixed-variant: '#343d96'
  secondary-fixed: '#ffdeac'
  secondary-fixed-dim: '#ffba38'
  on-secondary-fixed: '#281900'
  on-secondary-fixed-variant: '#604100'
  tertiary-fixed: '#97f3e2'
  tertiary-fixed-dim: '#7ad7c6'
  on-tertiary-fixed: '#00201b'
  on-tertiary-fixed-variant: '#005047'
  background: '#f9f9fb'
  on-background: '#1a1c1d'
  surface-variant: '#e2e2e4'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-sm:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
  headline-md-mobile:
    fontFamily: Inter
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 28px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 4px
  xs: 8px
  sm: 16px
  md: 24px
  lg: 32px
  xl: 48px
  edge-margin: 20px
  gutter: 12px
---

## Brand & Style

The design system is anchored in the principles of **Modern Corporate Professionalism** tailored for an educational context. It prioritizes clarity, focus, and trust, ensuring that aspirants feel they are using a tool built for serious academic achievement. 

The aesthetic is **clean and utilitarian**, utilizing generous whitespace to reduce cognitive load during long study sessions. It avoids unnecessary decorative flourishes, favoring functional elements that guide the user toward their learning goals. The style is "Low-Data" by design, relying on precise typography and SVG iconography rather than bandwidth-heavy imagery, making it accessible for students in diverse connectivity environments.

## Colors

The color strategy uses a **High-Contrast Professional** palette. 

- **Primary (Navy Blue):** Used for headers, primary actions, and branding to establish authority and focus.
- **Secondary (Saffron Gold):** Reserved for motivational elements—progress bars, achievements, and call-to-action highlights—referencing cultural excellence and growth.
- **Surface Colors:** The background uses a very soft off-white (`#F5F5F7`) to reduce eye strain compared to pure white, while interactive cards remain pure white for maximum separation.
- **Feedback Palette:** High-saturation Green and Red are used exclusively for MCQ states (Correct/Incorrect) to ensure there is no ambiguity during practice tests.

## Typography

The typography system utilizes **Inter** for its exceptional legibility on mobile screens and its neutral, systematic feel. 

For the bilingual requirement (English and Tamil), this design system mandates a **matching-height strategy**. When displaying Tamil text, ensure line-height is increased by 20% compared to English-only blocks to accommodate the vertical script characteristics of Tamil fonts. 

- **Hierarchy:** Use `display-lg` for dashboard welcomes and `headline-md` for subject titles. 
- **Readability:** Body text for study materials must never go below `16px` (`body-md`) to ensure accessibility during extended reading.
- **Labels:** Use uppercase for `label-md` when indicating metadata like "TIME REMAINING" or "QUESTION 1 OF 100".

## Layout & Spacing

This design system uses a **Fluid Mobile Grid** based on an 8pt rhythm. 

- **Margins:** A standard `20px` safe area is maintained on the left and right edges of the screen.
- **Vertical Spacing:** Use `md` (24px) to separate distinct content sections (e.g., between a progress gauge and a list of lessons) and `xs` (8px) for internal component spacing.
- **Density:** The layout is "Comfortable" rather than "Compact" to allow for easy tapping of MCQ options and navigation icons, crucial for users who may be new to digital learning platforms.

## Elevation & Depth

To maintain a clean, "low-data" aesthetic, depth is communicated through **Tonal Layers and Subtle Outlines** rather than heavy shadows.

- **Level 0 (Background):** Soft gray (`#F5F5F7`).
- **Level 1 (Cards/Content):** Pure white surface with a `1px` stroke in a light neutral gray. No shadow.
- **Level 2 (Active/Floating):** Use for active MCQ selections or bottom sheets. Apply a very soft, diffused shadow: `0px 4px 12px rgba(26, 35, 126, 0.08)`. The shadow is tinted with the Primary Navy color to keep the palette cohesive.

## Shapes

The design system uses **Rounded (8px)** corners for most UI elements. This strikes a balance between the "Seriousness" of a sharp-edged corporate system and the "Approachability" of a consumer app.

- **Standard Elements:** Buttons, Input fields, and MCQ Cards use `rounded-md` (8px).
- **Secondary Elements:** Progress track containers and small tags use `rounded-lg` (16px) for a softer appearance.
- **Interactive States:** Highlighting an MCQ choice should use a rounded rectangle that matches the card's inner padding.

## Components

### Interactive MCQ Cards
Cards are the primary interface for learning.
- **Default:** White background, thin gray border.
- **Selected:** Navy border (2px) with a very light blue tint background.
- **Correct:** Green border and light green background with a checkmark icon.
- **Incorrect:** Red border and light red background with an 'X' icon.

### Bilingual Toggle
A persistent, low-profile switch located at the top-right of study screens. It uses a segmented control style (English | தமிழ்) with the active state highlighted in the Secondary Gold color.

### Progress & Gauges
- **Radial Gauges:** Used on the dashboard for "Overall Mastery." Use a thick stroke with the Secondary Gold for the progress arc.
- **Linear Bars:** Used within lesson lists. Use a height of 8px with rounded ends.

### Buttons
- **Primary:** Solid Navy Blue with white text. High emphasis.
- **Secondary:** Outline Navy Blue with 1px stroke. Medium emphasis.
- **Ghost:** No background or border, used for "Skip" or "Back" actions.

### List Items
Lesson lists should use a horizontal layout: Icon (Subject) | Title & Progress Text | Chevron. Use a standard `sm` (16px) padding for all list items.