---
name: Apex Vitality
colors:
  surface: '#101415'
  surface-dim: '#101415'
  surface-bright: '#363a3b'
  surface-container-lowest: '#0b0f10'
  surface-container-low: '#191c1e'
  surface-container: '#1d2022'
  surface-container-high: '#272a2c'
  surface-container-highest: '#323537'
  on-surface: '#e0e3e5'
  on-surface-variant: '#c4c9ac'
  inverse-surface: '#e0e3e5'
  inverse-on-surface: '#2d3133'
  outline: '#8e9379'
  outline-variant: '#444933'
  surface-tint: '#abd600'
  primary: '#ffffff'
  on-primary: '#283500'
  primary-container: '#c3f400'
  on-primary-container: '#556d00'
  inverse-primary: '#506600'
  secondary: '#bec9c4'
  on-secondary: '#28332f'
  secondary-container: '#3e4945'
  on-secondary-container: '#acb8b3'
  tertiary: '#ffffff'
  on-tertiary: '#2a3230'
  tertiary-container: '#dce4e1'
  on-tertiary-container: '#5e6663'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#c3f400'
  primary-fixed-dim: '#abd600'
  on-primary-fixed: '#161e00'
  on-primary-fixed-variant: '#3c4d00'
  secondary-fixed: '#dae5e0'
  secondary-fixed-dim: '#bec9c4'
  on-secondary-fixed: '#141e1b'
  on-secondary-fixed-variant: '#3e4945'
  tertiary-fixed: '#dce4e1'
  tertiary-fixed-dim: '#c0c8c5'
  on-tertiary-fixed: '#151d1b'
  on-tertiary-fixed-variant: '#404946'
  background: '#101415'
  on-background: '#e0e3e5'
  surface-variant: '#323537'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '800'
    lineHeight: 56px
    letterSpacing: -0.04em
  display-lg-mobile:
    fontFamily: Inter
    fontSize: 36px
    fontWeight: '800'
    lineHeight: 42px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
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
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '700'
    lineHeight: 16px
    letterSpacing: 0.05em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  container-padding-desktop: 32px
  container-padding-mobile: 16px
  gutter: 24px
  stack-sm: 8px
  stack-md: 16px
  stack-lg: 32px
---

## Brand & Style
The brand personality for this design system is high-energy, premium, and technologically advanced. Targeted at elite fitness facilities and performance athletes, the UI evokes a sense of "digital grit"—combining the raw intensity of a gym with the precision of high-end data tracking.

The design style utilizes **Glassmorphism** as its core visual driver. By layering semi-transparent, frosted surfaces over a deep, saturated dark background, the interface achieves a sense of physical depth and modern sophistication. This tactile, "glassy" aesthetic creates a premium software experience that feels both airy and powerful.

## Colors
The palette is built on a "Neon-on-Obsidian" foundation. The primary color is a high-visibility **Volt Green** (#CCFF00), a more aggressive and modern interpretation of light green that ensures maximum contrast against dark backgrounds.

The background uses a deep **Obsidian Teal** (#0F1715), providing more chromatic depth than pure black. This allows the backdrop-blur effects to pick up subtle cool tones. Surface containers use a secondary **Deep Slate** (#1A2421) with varying levels of opacity (from 40% to 70%) to create the glass effect. Status colors for success, warning, and error should remain vibrant to match the high-energy primary accent.

## Typography
The system relies exclusively on **Inter** to maintain a systematic, utilitarian feel. To differentiate the premium nature of the product, we use extreme weight contrasts.

Headlines and Display styles utilize "Extra Bold" (800) and "Bold" (700) weights with tight letter spacing to create an impactful, editorial look suitable for fitness motivation and performance metrics. Body copy remains "Regular" (400) for maximum legibility against dark, blurred backgrounds. All labels and functional micro-copy use "Semi-Bold" (600) or "Bold" (700) to ensure they stand out through the glass textures.

## Layout & Spacing
This design system employs a **12-column fluid grid** for desktop and a **4-column fluid grid** for mobile. A strict 8px spatial rhythm governs all margins and paddings. 

Because glass surfaces require breathing room to be effective, white space is intentionally generous. Layouts should favor "floating" card structures rather than edge-to-edge containers. On mobile, cards should maintain a minimum 16px margin from the screen edge to preserve the "object-like" quality of the glass components.

## Elevation & Depth
Depth is achieved through the intersection of transparency and light. 

1.  **Backdrop Blur:** All elevated surfaces must use a `backdrop-filter: blur(12px)`.
2.  **Surface Color:** Layers use a semi-transparent white or primary-tinted fill (e.g., `rgba(255, 255, 255, 0.05)`).
3.  **The "Glass" Stroke:** Every container must have a 1px solid border. Use a top-down gradient for the stroke (White at 15% opacity at the top, fading to 5% at the bottom) to simulate a light-catching edge.
4.  **Shadows:** Shadows are large and ultra-soft. Use a deep teal-tinted shadow (`rgba(0, 0, 0, 0.4)`) with a 30px-50px blur to make glass panels feel like they are floating significantly above the base layer.

## Shapes
Following the "Round Eight" philosophy, the design system uses a consistent **16px (1rem)** radius for all standard components like cards, buttons, and input fields. 

Larger layout containers and dashboard widgets may scale up to **24px (1.5rem)** to emphasize the soft, organic nature of the glass panels. Small elements like tags or badges should remain fully pill-shaped to contrast against the structured grid.

## Components
-   **Buttons:** Primary buttons are solid Volt Green with black text. Secondary buttons use the glass style (blur + border) with Volt Green text.
-   **Cards:** The flagship component. Must feature the 1px light-catching border and 12px backdrop blur. Background should be `rgba(26, 36, 33, 0.6)`.
-   **Inputs:** Fields are dark and semi-transparent. On focus, the 1px border transitions from soft white to solid Volt Green with a subtle outer glow.
-   **Lists:** List items are separated by low-opacity horizontal rules (10% white). Interactive list items should have a hover state that slightly increases the background opacity.
-   **Chips/Badges:** High-contrast elements. Use Volt Green backgrounds for active states and "Glass" backgrounds for neutral/inactive states.
-   **Progress Indicators:** Use the primary Volt Green for all progress bars and rings, often accompanied by a "neon glow" effect (drop-shadow with the primary color) to signify active vitality.