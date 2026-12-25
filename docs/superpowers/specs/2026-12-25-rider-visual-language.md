# LocalRider visual language

Owner request: refine icons and color based on Uber, retaining LocalRider's original dark/amber product identity.

## Research and decisions
- [Uber Base color guidance](https://baseweb.design/guides/colors/): separate palette values from functional roles, then reuse the same role in components. LocalRider's action, status, content and surface roles are named CSS tokens.
- [Uber Base icon guidance](https://baseweb.design/components/icon/): icons should aid navigation or identify controls. Existing Lucide icons are retained, not copied from Uber or replaced with a new package. Home, Orders and Profile use recognizable 22px single-stroke icons, with labels; status icons combine clear text and shape. Small status badges use 14px icons; key controls 20–22px and 44px targets.
- [Uber's Android dark mode engineering](https://www.uber.com/ch/en/blog/from-light-to-dark-the-story-behind-dark-mode/): reusable theme tokens and consistent tinting, not arbitrary hex replacements. Preserve the existing daytime map option; no claim of full light-mode support.
- [Uber Base accessibility](https://base.uber.com/6d2425e9f/v/56139/p/4462ce-a11y-first-process): never rely on color alone; aim for 4.5:1 text and 3:1 meaningful control contrast. Contrast assertions apply to defined foreground/surface pairs, not the entire legacy application.

## Role rules
Charcoal canvas #111418, distinct surfaces #1A1E23 and #22272E; high-legibility neutral text; amber #F6AF39 only for the main action and active context. Neutral profile icons; soft green for confirmed online/delivered; rose for offline/error/cancelled; pale blue for information and rider position; amber for destination and active stages. Use line icons rather than uncontrolled fills/neon accents. Map markers have clear shape, neutral border, and stable size in the isolated dark/day fixture; dashed direct line is not road navigation. Availability and order authority, map GPS rules and all delivery gates unchanged.
