---
name: Apex Vitality
colors:
  surface: '#001717'
  surface-dim: '#001717'
  surface-bright: '#223e3e'
  surface-container-lowest: '#001111'
  surface-container-low: '#022020'
  surface-container: '#062424'
  surface-container-high: '#122e2f'
  surface-container-highest: '#1e3939'
  on-surface: '#cae8e8'
  on-surface-variant: '#bfc8c9'
  inverse-surface: '#cae8e8'
  inverse-on-surface: '#193535'
  outline: '#899293'
  outline-variant: '#3f4849'
  surface-tint: '#90d1d7'
  primary: '#adeef4'
  on-primary: '#00363a'
  primary-container: '#91d2d7'
  on-primary-container: '#0f5c61'
  inverse-primary: '#21686d'
  secondary: '#b3cbce'
  on-secondary: '#1e3437'
  secondary-container: '#374d50'
  on-secondary-container: '#a5bdc0'
  tertiary: '#ffdccb'
  on-tertiary: '#4f2509'
  tertiary-container: '#feb791'
  on-tertiary-container: '#794628'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#aceef3'
  primary-fixed-dim: '#90d1d7'
  on-primary-fixed: '#002022'
  on-primary-fixed-variant: '#004f54'
  secondary-fixed: '#cee7ea'
  secondary-fixed-dim: '#b3cbce'
  on-secondary-fixed: '#071f21'
  on-secondary-fixed-variant: '#344a4d'
  tertiary-fixed: '#ffdbca'
  tertiary-fixed-dim: '#fdb791'
  on-tertiary-fixed: '#331200'
  on-tertiary-fixed-variant: '#6b3a1d'
  background: '#001717'
  on-background: '#cae8e8'
  surface-variant: '#1e3939'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '800'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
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
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  container-margin: 20px
  gutter: 16px
---

## Brand & Style
The design system is engineered for a premium gym management experience that balances high-energy performance with professional administrative clarity. The brand personality is organized, elite, and motivating, targeting high-end fitness facilities and boutique studios.

The visual style leans into **Modern Minimalism** with a focus on high-performance utility. It utilizes a "White Space First" philosophy to ensure that dense data—such as member rosters, class schedules, and financial reports—remains legible and stress-free. In this dark mode interface, the aesthetic becomes more immersive and focused, using deep tones and surgical color hits to guide the user's eye toward action-oriented data.

## Colors
This design system utilizes a sophisticated, deep palette anchored by a refined **Muted Teal (#3F8186)**. Optimized for a dark color mode, this primary accent provides a professional composure while reducing eye strain.

- **Primary:** Muted Teal is the pulse of the UI. Use it for "Create" buttons, active navigation items, and primary progress indicators.
- **Secondary:** A balanced Teal-Gray (#647B7E) provides structure and supports secondary actions.
- **Tertiary:** Soft Peach (#FEB791) is used for high-visibility highlights, specialized notifications, or active alerts.
- **Neutral:** A deep, desaturated Forest Teal (#557171) replaces standard grays to ensure the dark interface feels cohesive and premium rather than sterile.

## Typography
**Inter** is the sole typeface, chosen for its exceptional legibility in data-heavy environments and its neutral, modern tone. 

The hierarchy is built on extreme weight contrast. Headlines utilize Bold (700) and ExtraBold (800) weights to anchor pages, while body text remains in Regular (400) for maximum breathability. Labels use a SemiBold (600) style to differentiate metadata from content. For mobile views, display sizes scale down significantly to ensure key metrics remain "above the fold" without excessive scrolling.

## Layout & Spacing
The layout follows a **Fluid Grid** model with a mobile-first priority. On handheld devices, a single-column stack is used with 20px side margins. On desktop, a 12-column grid system is employed with a max-width of 1440px.

A 4px base unit (the "Atomic Unit") governs all spatial relationships. 
- **Cards:** Use 16px (md) or 24px (lg) internal padding depending on content density.
- **Vertical Rhythm:** Sections are separated by 32px (xl) to maintain the "premium" feel of uncrowded space.
- **Component Alignment:** All icons and text within components are vertically centered to the 4px grid to maintain a disciplined, professional look.

## Elevation & Depth
In the dark mode environment, depth is conveyed through **Tonal Layers** and subtle luminosity. Instead of heavy shadows, we use slightly lighter surface colors to lift cards from the base background, creating a physical sense of organization.

- **Level 0 (Background):** The darkest surface (#111414), used for the main application backdrop.
- **Level 1 (Sub-surface):** Slightly lighter tones (#1D2020) for container backgrounds to make interactive elements stand out.
- **Level 2 (Cards/Buttons):** Elevated surfaces (#272B2B) that use tone to stand out against the background.
- **Level 3 (Modals/Popovers):** The most luminous surfaces (#363A3A) to denote immediate foreground priority.

Avoid heavy borders; use 1px strokes in subtle neutral-variant tones only when distinct separation is required between adjacent elements.

## Shapes
The shape language is consistently **Rounded**, reflecting a modern and approachable "high-end" feel. 

- **Primary Cards:** 16px (rounded-lg) to 24px (rounded-xl) corner radius.
- **Buttons & Inputs:** 8px (rounded-md) to provide a sturdy, professional click target.
- **Member Avatars:** Always circular (full rounding) to contrast against the geometric card structures.
- **Status Pills:** Fully rounded "pill" shapes for easy recognition of "Paid" or "Overdue" tags.

## Components
- **Buttons:** Primary buttons use a solid Muted Teal background with high-contrast text. Secondary buttons use a neutral-variant background with lighter text. Hover states should subtly lighten the background color.
- **Cards:** The core of the UI. Cards must have a 16px or 24px radius, using tonal elevation rather than heavy shadows. Header sections within cards should use `label-md` for subtitles.
- **Inputs:** Fields are 48px height with an 8px radius. Use a 1px border that transitions to Muted Teal (#3F8186) on focus.
- **Chips/Status:** Small, pill-shaped indicators. For positive states, use a dark teal background. For alerts or warnings, use Soft Peach (#FEB791).
- **Lists:** Member and class lists should use "Quiet Rows"—no horizontal borders between items. Use 12px of vertical padding per row and use a subtle highlight on hover to indicate interactivity.
- **Icons:** Use Material Symbols (Rounded) with a 2px stroke weight to match the Inter typeface's visual weight.