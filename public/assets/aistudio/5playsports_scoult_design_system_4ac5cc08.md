---
name: "5playsports Scoult"
description: "Executive sports scouting and athlete maturation analytics design system combining Power BI precision with clean white cards on light gray canvas."
---

## Overview

5playsports Scoult is a responsive web and mobile scouting intelligence platform built for technical directors, youth academy coordinators, and sports performance analysts. The interface pairs a dark executive header (`#111827`) accented with Power BI gold (`#F2C811`) against a light gray analytical canvas (`#F3F4F6`) populated by crisp white data cards (`#FFFFFF`). Visual hierarchy relies on clean typographic scale, tabular numeric alignment, and purposeful semantic status indicators rather than decorative ornament.

## Colors

The palette preserves the brand's executive dark header (`#111827`), signature gold accent (`#F2C811`), light gray canvas (`#F3F4F6`), and pure white card surfaces (`#FFFFFF`), supported by high-contrast neutral text tones, tactical pitch green, and amber warning states for pending medical/biometric records.

```yaml
colors:
  header-dark: "#111827"
  on-header-dark: "#FFFFFF"
  gold-accent: "#F2C811"
  on-gold-accent: "#111827"
  gold-soft: "#FFF0C7"
  on-gold-soft: "#3B2F00"
  canvas-bg: "#F3F4F6"
  on-canvas-bg: "#111827"
  card-surface: "#FFFFFF"
  on-card-surface: "#111827"
  surface-subtle: "#F0F1F3"
  on-surface-subtle: "#191C1E"
  border-subtle: "#E1E2E4"
  border-strong: "#C5C6C8"
  text-secondary: "#444749"
  text-muted: "#5C5F60"
  pitch-turf: "#15803D"
  on-pitch-turf: "#FFFFFF"
  pitch-light: "#228844"
  success: "#006D30"
  on-success: "#FFFFFF"
  warning: "#D97706"
  on-warning: "#2A2A2A"
  warning-bg: "#FFEDE3"
  on-warning-bg: "#4D2600"
  danger: "#BF0715"
  on-danger: "#FFFFFF"
```

## Typography

**Archivo** anchors headlines, player names, and KPI figures with crisp geometric authority. **Lato** handles all body copy, biographical metadata, and table labels for high legibility across desktop and mobile viewports. **Source Code Pro** formats biometric codes, document IDs, and tabular telemetry.

```yaml
typography:
  display-lg:
    fontFamily: "Archivo"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Archivo"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Archivo"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Archivo"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: 0px
  title-sm:
    fontFamily: "Archivo"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-md:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Lato"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Lato"
    fontSize: 11px
    fontWeight: 700
    lineHeight: 14px
    letterSpacing: 0.4px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop uses a 12-column fluid grid inside a `1440px` max-width container with `24px` page margins and `20px` card gutters. Mobile collapses smoothly to a single-column vertical stack with `16px` page padding and `16px` card gaps. Every spacing token follows a strict 4px/8px grid.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 20px
  gutter-xl: 24px
  section: 32px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is established through crisp `1px` structural borders (`#E1E2E4`) on pure white cards (`#FFFFFF`) resting on the light gray canvas (`#F3F4F6`), paired with subtle ambient card elevation. The dark top header (`#111827`) anchors the viewport with a bottom gold accent rule (`#F2C811`).

## Shapes

Cards and analytical containers use a disciplined `12px` radius (`md`), while inner KPI tiles, buttons, and form controls step down to `8px` (`DEFAULT`) and `4px` (`sm`). Status pills, position tags, and player avatars use `full` (`9999px`) where circular.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are immediate and restrained, suited to an analytical scouting tool. Interactive hover states and tab switches respond in `120ms`, while modal/drawer disclosures settle in `220ms` with smooth deceleration.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Copy is written in clear, technical Brazilian Portuguese suited to football scouting and sports medicine (`Escanometria MMII`, `Idade Óssea`, `Chances criadas`, `Pendências`). Use sentence case for headings and labels, concise verb phrases for actions (`Seguir atleta`, `Ver cadastro completo`), and `tabular-nums` for all heights, ages, dates (`DD/MM/AAAA`), and percentages.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Alert** → `@components/alert.html` — `alert-info`
- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
