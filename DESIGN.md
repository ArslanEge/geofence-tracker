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
  status:
    working: "#16A34A"
    paused: "#D97706"
    stopped: "#A3ADA1"
    no-signal: "#DC2626"
  alert:
    entered: "#16A34A"
    left: "#D97706"
    rule-broken: "#DC2626"
    rule-broken-background: "#FEE2E2"
    rule-broken-text: "#B91C1C"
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
  sidebar-width-collapsed: 68px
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
    backgroundColor: "{colors.alert.rule-broken-background}"
    textColor: "{colors.alert.rule-broken-text}"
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

- Source files: `@frontend/public/logo.svg` (mark for light backgrounds), `@frontend/public/logo-dark.svg` (mark for dark backgrounds) and `@frontend/public/favicon.svg` (the dark-background mark on a forest `#0F2A1B` rounded tile, so it reads at 16 px on both light and dark browser tabs).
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
- **Entered (#16A34A), Left (#D97706), Rule broken (#DC2626)** for alerts.

Map colours are muted so that machines and routes stand out: land `#E4ECDD`, parcels `#D9E5CD`, roads white, water `#BFD9E6`, fields `#DCEFD3` with a Brand Green outline, worked rows `#9CCB86`, the active route in amber `#D97706`.

All body text meets WCAG AA on its background. Status is never shown by colour alone: every dot is paired with a word ("Working", "Entered").

### Dark theme: Charcoal

Near-black surfaces with a slight green tint, in clear steps: the sidebar is the darkest, then the page, then cards and panels, and the map sits one step lighter than the page so fields and machines stand out. Green stays the accent (selected states, field edges, "Working"), so both themes read as the same app; the logo does not change. The sidebar takes the charcoal tones too, because a forest-green sidebar next to a grey page looked like two different apps. The status colours are a little brighter so they hold on dark surfaces. The theme is chosen in Settings (Light or Dark, with a small preview of each); Light is the default.

| Token | Light | Dark |
|---|---|---|
| page | `#F4F6F1` | `#141716` |
| surface | `#FFFFFF` | `#1A1E1C` |
| sunken | `#F7F9F5` | `#171A19` |
| ink | `#14231A` | `#EEF1EE` |
| muted | `#56675B` | `#9BA59E` |
| line | `#E0E6DC` | `#2A2F2C` |
| sidebar / active item | `#0F2A1B` / `#1F4D33` | `#0F1211` / `#1F2B24` |
| link | `#166534` | `#6EE7A0` |
| working / paused / stopped / danger | `#16A34A` / `#D97706` / `#A3ADA1` / `#DC2626` | `#22C55E` / `#F59E0B` / `#747D77` / `#EF4444` |

The map uses OpenFreeMap's dark base map, repainted layer by layer in the same charcoal tones (`frontend/src/map/baseMap.ts`): background `#1C201E`, land `#1F2421`, water `#17211F`, buildings `#242927`, roads `#2C312E`, labels `#8A948D`. Fields get a light `#4ADE80` fill with a solid `#4ADE80` edge, and machine markers get a ring in the map colour instead of white.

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

A fixed left sidebar (248 px, folding to a 68 px icon rail) and a fluid main column. The main column has a white page header (title and the page's controls, 73 px tall on every page) and a content area with 28 px side padding.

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
- The sidebar has a fold button next to the logo. Folded, it shows only the item icons (with their names as tooltips), the logo mark and the account avatar; the choice is remembered in the browser.
- Below 1024 px the sidebar collapses into a top bar with a menu button; below 640 px every card takes the full width and the map keeps at least 300 px of height.

Sidebar groups and pages: Overview (Dashboard, Live map), Fleet (Machines, Simulation), Fields (Fields), Alerts (Alerts), Reports (Daily report, History and replay, Activity log). Each field has its own page with its coverage, rules, busy hours and visits, opened from the Fields list. Every alert row opens its machine; each machine's kind, working width and simulation speed are edited on its page, and its route is drawn on the map of that page ("Draw route" links elsewhere open it with `?draw=1`; the old `/routes` address forwards there). Simulation stays a page of its own: it is the demo's remote control, not part of the product.

## Elevation & Depth

The design is flat. Hierarchy comes from tone and hairlines, not shadows:

1. Sidebar: the darkest layer.
2. Page: Meadow Grey.
3. Cards: white with a 1 px `#E0E6DC` border.
4. Floating elements on the map (legend, zoom buttons, machine labels): white with the same border.

The only shadow in the product is on dropdown menus and popovers that float above other content: `0 8px 24px rgba(15, 42, 27, 0.12)`. Cards never have shadows.

## Shapes

Soft but not bubbly. Cards 12 px; buttons, inputs, segmented controls and sidebar items 8 px; small tags 4 px; status pills, count badges and avatars are fully round. Machine markers on the map are circles with a white ring; fields are drawn with round line joins.

## Motion & Micro-interaction

Motion follows live data, not decoration.

- Machine markers glide to each new position over about 0.9 s with linear easing so movement reads as continuous between MQTT messages.
- A new alert slides into the top of the alert list once; the count badge updates without bouncing.
- Buttons, rows and sidebar items change colour within 120 ms on hover and press.
- The sign-in page has one orchestrated moment: a dot traces a short route across a simple field drawing and stops inside the fence. It plays once.
- Nothing loops. A lost live connection shows a "Reconnecting" notice at the top of the page only while it lasts.
- With `prefers-reduced-motion`, markers jump to their new position and the sign-in drawing appears in its final state.

## Voice & Content Strategy

- **Tone:** plain, factual and calm. The app reports what happened; it does not cheer or alarm.
- **Capitalization:** sentence case for titles, buttons, labels and menu items.
- **Terminology:** "machine" for anything tracked (never "device", "asset" or "vehicle" in the UI), "field" for a geofence area, "route" for a planned path, "alert" for an enter, exit or rule event, "entered" and "left" for geofence crossings.
- **Alert sentences** name the machine, what happened and where: "Harvester 2 entered Orchard." "Drone 5 went 34 km/h in North field. The limit there is 30 km/h."
- **Buttons** name the outcome: "Add machine", "Save field", "Start simulation", "Save rules", "Download CSV".
- **No header sentences:** the page header holds the title and controls only. A figure that is not shown anywhere else on the page goes next to what it describes, like the Total row under the daily report.
- **Empty states** say what belongs there and offer the next step: "No fields yet. Draw your first field on the map."
- **Errors** say what failed and what to do: "Lost connection to live updates. Retrying in 5 seconds."
- **Numbers and units:** a space before units ("18.6 km", "5.2 ha", "28 km/h"), one decimal for distance and area, whole numbers for speed and percentages, 24-hour times ("13:04"), dates as "Wednesday 30 December" in titles, "Wed 30 Dec" on buttons and `YYYY-MM-DD` in tables and CSV files.

## Components

- **Sidebar:** forest background, logo lockup with the fold button beside it, grouped navigation with small muted group labels and a 16 px stroke icon per item, the active item on `#1F4D33` in white semibold (no dot: green dots mean "Working" everywhere else), and the account pinned to the bottom above a hairline. Clicking the account opens the Settings dialog: Appearance (Light or Dark) and the signed-in address with Sign out.
- **Page header:** white bar with the page title and the page's controls, at most one primary button.
- **Simulation controls:** only what can be done now: Start when stopped, Pause and Stop while driving, Resume and Stop when paused, a "Draw route" link when there is no route. In a list, a hidden Stop keeps its place so the rows line up.
- **Confirm dialogs:** red confirm button for what cannot be undone (deleting a machine or field), a dark neutral one for a big step that can be undone (Stop all), green otherwise. Single-machine controls and Start all do not ask.
- **Dropdowns:** drawn by the app with Radix UI Select, never the browser's own menu, so they take the theme in every browser: a bordered trigger with a chevron, a popover on the card colour with the popover shadow, a soft highlight on the hovered option and a green check on the chosen one. Machine and field lists are sorted by name. Arrow keys, Enter, Esc and typing a letter work as in a native menu.
- **Date picker:** previous-day arrow, a button with the short day ("Today", "Wed 30 Dec") that opens a month calendar, next-day arrow. Days after today and before the field or account existed cannot be picked. The day is kept in `?day=YYYY-MM-DD`.
- **Stat card:** a short label, one big figure with its unit, and one supporting visual that explains the figure (a status split bar, an hourly bar strip, or per-machine bars). No trend arrows or percentages that the backend does not compute.
- **Live map panel:** title row with a segmented control for layers and a link to the full map; MapLibre map; legend at the bottom left, one line of 12 px text that folds into a small "Legend" button (open or folded is remembered for every map); zoom buttons and a full-screen button at the top right (full screen takes the map with its legend and banners, not the side panels); machine labels as small white tags next to the marker.
- **Where a machine is now:** "Field now" (machine page, Machines and dashboard tables, live map list) shows the field of the last position. A machine with no signal shows "Unknown, last in Orchard" and its speed as "Unknown", and it is left out of "Machines in a field now" and a field's machines: the app does not claim to know where it is.
- **Past days:** a field page on an earlier day shows no live machine markers, only that day's worked ground.
- **History map:** only the track and the replay position; no live marker of the same machine, so there is one machine on the map. The replay position is drawn like a live machine: a green dot with a white ring and the machine's name next to it.
- **Rare and destructive actions:** "Delete machine" and "Delete field" sit in a "⋯" menu at the right end of the page header (Radix dropdown), not as buttons on the page; choosing one opens the confirm dialog.
- **Toasts:** only for broken rules (speed, stay, no signal). Entering and leaving fields are listed in Alerts but do not pop up.
- **Tables:** every row that opens a page is clickable as a whole, with a hover background (Machines, Fields, dashboard machines, Daily report). Scrolling tables sit in a `relative overflow-x-auto` box so only the table scrolls on a phone, never the page.
- **Machine map:** two layers only: the field ground it worked today as one flat light-green area (merged on the server and cut to the fields, so overlapping passes do not darken and driving between fields does not count), and its route as the orange dashed line on top. The card header says "Worked today: 8.65 ha" (or "No field work today"), because a narrow machine's strip can be a pixel or two wide when the map shows the whole farm. Where it drove in detail is what History is for. While a route is drawn or waiting to be saved, the map shows only what it is drawn against: field outlines without their fill, the machine and its current route; the worked area and its legend entry come back after Save or Discard.
- **Lists open, detail pages act:** rows in the Machines table, the Fields list and the alert list have no buttons. The whole row opens the machine or field, with a soft hover background and a chevron on the right; pointing at a field in the Fields list lights it up on the map. Delete and Edit live on the detail page, where the confirm dialog says what goes with it. The Simulation table is the one exception: starting and stopping is what that page is for.
- **Alert list:** each row has the time, a tinted pill for the alert kind and the alert sentence. The whole row opens the machine's page; a chevron appears on hover. No per-row buttons: the machine page has the history link.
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
