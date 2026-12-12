---
name: PehlaMinute
description: Hindi-first roadside emergency care in a night highway instrument interface
colors:
  bg: "#141517"
  panel: "#1c1d20"
  surface: "#242528"
  surface-deep: "#151619"
  border: "#393a3d"
  line: "#303135"
  text: "#f5f1e8"
  muted: "#b9b6af"
  dim: "#a29f99"
  amber: "#ffbb45"
  amber-ink: "#231703"
  red: "#ff7772"
  green: "#9fd5b3"
  focus: "#ffd37f"
typography:
  display:
    fontFamily: '"Pehla Hindi", "Pehla Latin", "Noto Sans Devanagari", system-ui, sans-serif'
    fontSize: "3.45rem"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "-.032em"
  title:
    fontFamily: '"Pehla Hindi", "Pehla Latin", "Noto Sans Devanagari", system-ui, sans-serif'
    fontSize: "1.28rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-.015em"
  body:
    fontFamily: '"Pehla Hindi", "Pehla Latin", "Noto Sans Devanagari", system-ui, sans-serif'
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: '"Pehla Latin", system-ui, sans-serif'
    fontSize: ".69rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: ".055em"
  timer:
    fontFamily: 'ui-monospace, "SFMono-Regular", Consolas, monospace'
    fontSize: "7.4rem"
    fontWeight: 800
    lineHeight: 1.07
    letterSpacing: "-.04em"
rounded:
  tag: "6px"
  field: "8px"
  control: "9px"
  panel: "14px"
  dialog: "17px"
spacing:
  card-gap: "16px"
  panel-inset: "23px"
  panel-inset-compact: "17px"
  panel-inset-narrow: "13px"
components:
  button-primary:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.amber-ink}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
    height: "48px"
  button-secondary:
    backgroundColor: "#292a2d"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
    height: "48px"
  button-cancel:
    backgroundColor: "#ffdb9b"
    textColor: "{colors.amber-ink}"
    rounded: "{rounded.control}"
    height: "81px"
  input-text:
    backgroundColor: "{colors.surface-deep}"
    textColor: "{colors.text}"
    rounded: "{rounded.field}"
    padding: "10px"
    height: "48px"
  navigation:
    backgroundColor: "{colors.surface-deep}"
    textColor: "{colors.muted}"
    rounded: "{rounded.control}"
    padding: "7px 12px"
    height: "48px"
  status-tag:
    backgroundColor: "#27282b"
    textColor: "#e2dfd9"
    typography: "{typography.label}"
    rounded: "{rounded.tag}"
    padding: "4px 8px"
    height: "25px"
  panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.text}"
    rounded: "{rounded.panel}"
    padding: "{spacing.panel-inset}"
  countdown:
    backgroundColor: "#251a1c"
    textColor: "{colors.text}"
    rounded: "{rounded.dialog}"
    width: "490px"
---

# Design System · PehlaMinute

## Overview

**Creative North Star: "Night highway instrument"**

Matte charcoal surfaces, warm ivory type, and spare line icons carry the visual language across Ride, Responder, Bystander, and Evidence. Hindi leads each bilingual label. English appears directly underneath.

The Ride screen puts the arm control above the motion trace. Escalation takes over with a large red timer and a full-width cancel button. Dispatch states and simulated data remain visible in text throughout the handoff.

**Key Characteristics:**

- Hindi-first labels with secondary English
- Amber actions, red escalation, and green confirmation
- Tabular numerals for timers, readings, and estimated travel

## Colors

Amber marks primary actions, key readings, and selected navigation. Red marks severe status and emergency calling. Green marks live monitoring and completed steps. Charcoal tiers distinguish the page, panels, raised rows, and recessed fields. Muted and dim text support the primary ivory labels.

Tags pair color with a written state such as SIMULATED, SAMPLE DATA, or the incident status. Use the explicit sample or GPS source label beside location data.

## Typography

The app serves local Noto Sans Devanagari and Latin subsets under the Pehla Hindi and Pehla Latin family names. Hindi leads at the larger size. English generally uses 78% of the parent size, weight 500, and muted foreground. Labels on filled buttons inherit the button foreground. The display heading scales from 3.45rem to 2.7rem at 720px. Use the monospaced stack and tabular numerals for the countdown, instrument values, timestamps, and packet text.

## Layout

The page shell is capped at 1260px with 16px side gutters, reduced to 12px at 440px. The main dashboard, ride, guide, and evidence grids use 16px gaps and stack at 720px. The responder inbox and detail area sit side by side above that breakpoint. The bystander call actions appear before instructions and stack at 440px. Panel padding steps from 23px to 17px at 940px and 13px at 440px.

## Elevation & Depth

Tonal surfaces and 1px outlines separate panels, selectable rows, and controls. The native countdown dialog sits over a dark backdrop. A 2px amber outline with a 4px offset marks keyboard focus.

## Shapes

Status tags use 6px corners, fields 8px, buttons and navigation 9px, and panels 14px. The countdown dialog uses 17px corners. Circular marks indicate the current state or a completed timeline step.

## Components

- **Buttons.** Primary buttons use amber fill and dark ink. Secondary buttons use charcoal fill and a visible border. Both have a 48px minimum height and 150ms transitions. The arm control uses a 59px minimum. The 81px full-width cancel button sits below the countdown.
- **Fields.** Recessed fields use an 8px radius and a 48px minimum height. Textareas retain vertical resize. Packet fields use monospace.
- **Navigation.** The current page has amber text and a warm dark fill. At 720px, four equal slots retain the Hindi and English labels and hide the icons.
- **Status tags.** Neutral, amber, red, and green treatments share the same compact text and border pattern.
- **Motion trace.** A recessed grid shows the amber trace and g-axis. The source appears as text above the graph.
- **Countdown.** The emergency dialog centers tabular digits over a red time bar. The source label sits above the timer. A live region announces remaining seconds, and the cancel action receives focus.
- **Ranked facilities.** The selected facility has an amber border. Distance and ETA pair numbers with amber and blue bars. Each entry includes the reason for its rank.

## Do's and Don'ts

- Do keep Hindi first and place its English label immediately beneath it.
- Do keep sample and simulated labels beside the affected data.
- Do give primary actions a 48px minimum height and a visible focus outline.
- Do pair each status color with a written label.
