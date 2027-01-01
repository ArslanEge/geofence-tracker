---
version: alpha
name: GeoFence Field
description: Light, field-green design system for GeoFence, a live tracker that shows where every farm machine is, which field it is working in, and raises an alert when one enters, leaves or breaks a field rule.
colors:
  primary: "#15803D"
  primary-hover: "#166534"
  primary-pressed: "#14532D"
  on-primary: "#FFFFFF"
  primary-soft: "#DCFCE7"
  on-primary-soft: "#166534"
  brand:
    mark: "#15803D"
    area: "#DCEFE3"
    dot: "#EE9A22"
    mark-on-dark: "#CFE8D8"
    area-on-dark: "#17493A"
    dot-on-dark: "#F5B340"
    icon-background: "#0F3D2E"
  neutral: "#F4F6F1"
  surface: "#FFFFFF"
  surface-sunken: "#F7F9F5"
  on-surface: "#14231A"
  on-surface-soft: "#3E4C42"
  on-surface-muted: "#56675B"
  line: "#E0E6DC"
  line-soft: "#EEF2EB"
  sidebar:
    background: "#0F2A1B"
    item-active: "#1F4D33"
    text: "#D2E4D7"
    text-active: "#FFFFFF"
    group-label: "#7FA38A"
    meta: "#93B59E"
    divider: "#1C3B29"
    active-dot: "#4ADE80"
  status:
    working: "#16A34A"
    paused: "#D97706"
    stopped: "#A3ADA1"
    no-signal: "#DC2626"
  alert:
    entered: "#16A34A"
    left: "#D97706"
    rule-broken: "#DC2626"
    unreviewed-background: "#FEE2E2"
    unreviewed-text: "#B91C1C"
  map:
    land: "#E4ECDD"
    parcel: "#D9E5CD"
    parcel-line: "#CAD7BD"
    road: "#FFFFFF"
    water: "#BFD9E6"
    field-fill: "#DCEFD3"
    field-line: "#15803D"
    worked: "#9CCB86"
    orchard-tree: "#B9D5A8"
    route: "#D97706"
  chart:
    field-a: "#BBE5C6"
    field-b: "#CFE8B4"
    bar: "#86C79A"
    track: "#EEF2EB"
typography:
  page-title:
    fontFamily: Figtree
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.01em
  card-title:
    fontFamily: Figtree
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.3
  figure-lg:
    fontFamily: Figtree
    fontSize: 30px
    fontWeight: 700
    lineHeight: 1
    letterSpacing: -0.02em
    fontFeature: '"tnum" 1'
  figure-unit:
    fontFamily: Figtree
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1
  body-md:
    fontFamily: Figtree
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: Figtree
    fontSize: 13.5px
    fontWeight: 400
    lineHeight: 1.5
  label-md:
    fontFamily: Figtree
    fontSize: 13.5px
    fontWeight: 500
    lineHeight: 1.3
  label-sm:
    fontFamily: Figtree
    fontSize: 12.5px
    fontWeight: 400
    lineHeight: 1.4
  button:
    fontFamily: Figtree
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1
  badge:
    fontFamily: Figtree
    fontSize: 11.5px
    fontWeight: 700
    lineHeight: 1.2
  wordmark:
    fontFamily: Figtree
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.02em
rounded:
  sm: 4px
  md: 8px
  lg: 12px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  xxl: 28px
  card-padding: 20px
  page-padding: 28px
  sidebar-width: 248px
  header-height: 72px
  control-height: 40px
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
  marker-move:
    duration: 900ms
    delay: 0ms
    timingFunction: linear
  sign-in-trace:
    duration: 2400ms
    delay: 200ms
    timingFunction: ease-in-out
components:
  sidebar:
    backgroundColor: "{colors.sidebar.background}"
    textColor: "{colors.sidebar.text}"
    width: "{spacing.sidebar-width}"
    padding: 20px 14px
  sidebar-item:
    textColor: "{colors.sidebar.text}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: 8px 12px
  sidebar-item-active:
    backgroundColor: "{colors.sidebar.item-active}"
    textColor: "{colors.sidebar.text-active}"
  page-header:
    backgroundColor: "{colors.surface}"
    padding: 16px 28px
    height: "{spacing.header-height}"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: 18px 20px
  stat-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: 18px 20px
    typography: "{typography.figure-lg}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    height: "{spacing.control-height}"
    padding: 0 16px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    height: "{spacing.control-height}"
    padding: 0 16px
  segmented-control-selected:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.on-primary-soft}"
    typography: "{typography.label-sm}"
    padding: 5px 10px
  input-field:
    backgroundColor: "{colors.surface-sunken}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    height: "{spacing.control-height}"
    padding: 0 12px
  status-pill:
    rounded: "{rounded.full}"
    typography: "{typography.label-sm}"
    padding: 3px 10px
  live-pill:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.on-primary-soft}"
    rounded: "{rounded.full}"
    height: 32px
    padding: 0 12px
  count-badge:
    backgroundColor: "{colors.alert.unreviewed-background}"
    textColor: "{colors.alert.unreviewed-text}"
    typography: "{typography.badge}"
    rounded: "{rounded.full}"
    padding: 1px 7px
  map-panel:
    backgroundColor: "{colors.map.land}"
    rounded: "{rounded.lg}"
    height: 380px
  map-label:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: 6px
    padding: 4px 9px
---

# GeoFence Field

## Overview

GeoFence is a live tracking and geofencing tool. A person draws fields on a map, machines report their position over MQTT, and the app shows where every machine is, which field it is in and when it entered, left or broke a rule there. The demo scenario is a farm, but the product is general location tracking: nothing in the design should only make sense for tractors.

The look is a calm, light workspace with one dark anchor: a deep green sidebar on the left, a pale green-grey page, and white cards that hold one job each. It should feel like a tool someone keeps open all day on a farm office screen: readable at a glance, quiet until something needs attention, and honest about what it knows.

Three ideas carry the system:

- **The map is the hero.** The live map is the largest card on the dashboard and has its own page. Everything else either summarizes what is on the map or explains an alert that came from it.
- **Colour means state.** Green, amber, grey and red are reserved for machine status and alert kind. Decoration never borrows them.
- **Only real numbers.** Every figure on screen is computed by the backend from stored positions, fields and alarms. If a value is not computed yet, the card or row that needs it is not shipped. There are no placeholder statistics, no made-up trends and no sample data in the production build.

## Logo

The mark is a location pin standing inside a field that is fenced by a dashed line. The pin says "where", the filled area says "field", and the dashed edge is the invisible fence that geofencing draws on a map. The amber dot in the pin head is the one warm accent in the brand.

- Source files: `@frontend/public/logo.svg` (mark for light backgrounds), `@frontend/public/logo-dark.svg` (mark for dark backgrounds) and `@frontend/public/favicon.svg` (simplified for 16 px, with fewer and heavier dashes).
- On light backgrounds: pin and dashed edge in Brand Green `#15803D`, area in `#DCEFE3`, dot in `#EE9A22`.
- On dark backgrounds (sidebar, dark tiles): pin and edge in `#CFE8D8`, area in `#17493A`, dot in `#F5B340`.
- App icon: the light-on-dark mark centred on a `#0F3D2E` rounded square at 72% scale.
- Lockup: mark to the left of the word "GeoFence" in Figtree 700, mark height equal to about 1.3× the cap height, gap of 10 px at sidebar size.
- The mark has no shadow, outline, gradient or glow. Do not rotate it, recolour the dot, or put the pin outside the area.

## Colors

The palette is built from field greens and neutral greys with a green tint, so white cards sit on something that reads as "outdoors" without looking like a nature theme.

- **Brand Green (#15803D):** the logo colour and the single colour for primary actions ("Add machine", "Save field"), links and field outlines on the map.
- **Sidebar Forest (#0F2A1B):** the only dark surface. It frames the app and makes the light content area feel open.
- **Meadow Grey (#F4F6F1):** the page background. Cards are pure white on top of it.
- **Ink (#14231A):** all primary text. Secondary text is `#3E4C42`, muted text `#56675B`.
- **Hairline (#E0E6DC):** card borders, table dividers and control outlines.

Status colours are semantic and appear as dots, thin bars and pills, never as large fills:

- **Working (#16A34A), Paused (#D97706), Stopped (#A3ADA1), No signal (#DC2626)** for machines.
- **Entered (#16A34A), Left (#D97706), Rule broken (#DC2626)** for alerts. Unreviewed alerts use a red badge on `#FEE2E2`.

Map colours are muted so that machines and routes stand out: land `#E4ECDD`, parcels `#D9E5CD`, roads white, water `#BFD9E6`, fields `#DCEFD3` with a Brand Green outline, worked rows `#9CCB86`, the active route in amber `#D97706`.

All body text meets WCAG AA on its background. Status is never shown by colour alone: every dot is paired with a word ("Working", "Entered").

## Typography

One family, **Figtree**, used at a small number of sizes. Its rounded, open shapes keep dense operational screens friendly, and its tabular figures keep columns of speeds, distances and times aligned.

- **Page titles** 22 px bold with slightly tight tracking.
- **Card titles** 16 px bold.
- **Figures** 30 px bold with tabular numerals; the unit follows in 16 px medium muted text ("86.4 km", "6 of 8").
- **Body** 14 px; supporting lines and table cells 13.5 px; legends and captions 12.5 px.
- Weights are 400, 500, 600 and 700 only. Bold is for titles, figures, buttons and badges, never for emphasis inside a sentence.
- Sentence case everywhere. No all-caps labels and no tracked-out eyebrows above headings.
- Enable `font-variant-numeric: tabular-nums` on the app root.

## Layout

A fixed left sidebar (248 px) and a fluid main column. The main column has a white page header (title, one-line summary of the current state, search, live indicator and the page's primary action) and a content area with 28 px side padding.

```text
+-----------+------------------------------------------------------+
| logo      | Dashboard                  [search] (Live) [+ Add]   |
|           | Friday, 1 January. Six of eight machines are out.    |
| Overview  +------------------------------------------------------+
|  Dashboard| [stat] [stat] [stat] [stat]                          |
|  Live map | +------------------------------+ +-----------------+ |
| Fleet     | | Live map                     | | Alerts          | |
|  Machines | |                              | |                 | |
|  Routes   | +------------------------------+ +-----------------+ |
| Fields    | +------------------------------+ +-----------------+ |
| Alerts    | | Machines table               | | Fields          | |
| Reports   | +------------------------------+ +-----------------+ |
| Account   | | Who was in which field today (timeline)          | |
| user      | +--------------------------------------------------+ |
+-----------+------------------------------------------------------+
```

- Spacing follows a 4 px base: 4, 8, 12, 16, 20, 28. Cards are 16 px apart in a row and 20 px apart vertically.
- Stat cards use `repeat(auto-fit, minmax(230px, 1fr))`; the map and alert list split roughly 2:1.
- Content is left aligned. Numbers in tables are right aligned.
- Below 1024 px the sidebar collapses into a top bar with a menu button; below 640 px every card takes the full width and the map keeps at least 300 px of height.

Sidebar groups and pages: Overview (Dashboard, Live map), Fleet (Machines, Routes, Simulation), Fields (Fields, Coverage), Alerts (Alerts, Alert rules), Reports (History and replay, Daily reports, Activity log), Account (Settings). The Alerts item shows a count badge only when there are unreviewed alerts.

## Elevation & Depth

The design is flat. Hierarchy comes from tone and hairlines, not shadows:

1. Sidebar: the darkest layer.
2. Page: Meadow Grey.
3. Cards: white with a 1 px `#E0E6DC` border.
4. Floating elements on the map (legend, zoom buttons, machine labels): white with the same border.

The only shadow in the product is on dropdown menus and popovers that float above other content: `0 8px 24px rgba(15, 42, 27, 0.12)`. Cards never have shadows.

## Shapes

Soft but not bubbly. Cards 12 px; buttons, inputs, segmented controls and sidebar items 8 px; small tags 4 px; status pills, count badges and the live indicator are fully round. Machine markers on the map are circles with a white ring; fields are drawn with round line joins.

## Motion & Micro-interaction

Motion follows live data, not decoration.

- Machine markers glide to each new position over about 0.9 s with linear easing so movement reads as continuous between MQTT messages.
- A new alert slides into the top of the alert list once; the count badge updates without bouncing.
- Buttons, rows and sidebar items change colour within 120 ms on hover and press.
- The sign-in page has one orchestrated moment: a dot traces a short route across a simple field drawing and stops inside the fence. It plays once.
- Nothing loops except the live indicator dot, which pulses slowly while the WebSocket is connected.
- With `prefers-reduced-motion`, markers jump to their new position, the sign-in drawing appears in its final state and the live dot does not pulse.

## Voice & Content Strategy

- **Tone:** plain, factual and calm. The app reports what happened; it does not cheer or alarm.
- **Capitalization:** sentence case for titles, buttons, labels and menu items.
- **Terminology:** "machine" for anything tracked (never "device", "asset" or "vehicle" in the UI), "field" for a geofence area, "route" for a planned path, "alert" for an enter, exit or rule event, "entered" and "left" for geofence crossings.
- **Alert sentences** name the machine, what happened and where: "Harvester 2 entered Orchard." "Drone 5 went 34 km/h in North field. The limit there is 30 km/h."
- **Buttons** name the outcome: "Add machine", "Save field", "Start simulation", "Mark as reviewed", "Download CSV".
- **Page header summary:** one sentence about the current state, built from real data: "Six of eight machines are out."
- **Empty states** say what belongs there and offer the next step: "No fields yet. Draw your first field on the map."
- **Errors** say what failed and what to do: "Lost connection to live updates. Retrying in 5 seconds."
- **Numbers and units:** a space before units ("18.6 km", "5.2 ha", "28 km/h"), one decimal for distance and area, whole numbers for speed and percentages, 24-hour times ("13:04"), dates as "Friday, 1 January" in headers and `YYYY-MM-DD` in tables and CSV files.

## Components

- **Sidebar:** forest background, logo lockup with the farm name under it, grouped navigation with small muted group labels, the active item on `#1F4D33` with a green dot, the user block pinned to the bottom above a hairline.
- **Page header:** white bar with the page title, one state sentence, search field, live pill and at most one primary button.
- **Stat card:** a short label, one big figure with its unit, and one supporting visual that explains the figure (a status split bar, an hourly bar strip, or per-machine bars). No trend arrows or percentages that the backend does not compute.
- **Live map panel:** title row with a segmented control for layers and a link to the full map; MapLibre map; legend at the bottom left; zoom buttons at the top right; machine labels as small white tags next to the marker.
- **Alert list:** each row has a coloured dot for the alert kind, the alert sentence, the time, and a "Mark as reviewed" action for unreviewed alerts.
- **Machines table:** name, status pill, current field, speed, last seen. Rows open the machine page.
- **Field list:** field name, area in hectares, machines inside now, share worked today as a thin bar.
- **Timeline:** one lane per machine across the working day, with field visits as soft green bars labelled with the field name when there is room.
- **Buttons:** primary (Brand Green, white text), secondary (white with hairline border), and text links in `#166534`. Every button and link has a visible 2 px focus ring in Brand Green with a 2 px offset.

## Do's and Don'ts

- Do show only values the backend computes; hide a card instead of filling it with sample numbers.
- Do use Brand Green for one primary action per page.
- Do pair every status colour with a word.
- Do keep the map as the largest element on the dashboard and on the live map page.
- Don't use gradients, glows or neon colours anywhere, including the map.
- Don't add shadows to cards.
- Don't use all-caps labels, tracked-out eyebrows, middle-dot meta strings or arrows appended to links.
- Don't use the status colours for decoration or for the brand.
- Don't draw tractors or other farm vehicles in the UI or the logo; machines are shown as neutral markers so the product works for any fleet.
- Don't use more than one family; Figtree covers headings, body and numbers.
