# HealthMap — UI/UX Design Specification

> **Version:** 2.0 | **Date:** March 7, 2026 | **Status:** Approved

---

## 1. Design Philosophy

| Principle | Application |
|---|---|
| **Glassmorphism + Dark Mode** | Frosted glass cards over deep dark backgrounds — premium, modern feel |
| **Color as Signal** | 🟢 Green = Normal · 🟡 Amber = Borderline · 🔴 Red = Critical — used consistently everywhere |
| **Data-Rich, Not Cluttered** | Progressive disclosure: summary first, details on expand/click |
| **Motion Adds Meaning** | Subtle animations on data load, chart draw, status transitions |
| **Mobile Responsive** | Sidebar collapses gracefully; charts reflow on small screens |

---

## 2. Design System

### 2.1 Color Palette
```
Base Background:      #060B18   (deep navy — feels like a medical control room)
Surface (Card):       rgba(255,255,255,0.05)  with backdrop-blur  ← glassmorphism
Surface Hover:        rgba(255,255,255,0.09)
Card Border:          rgba(255,255,255,0.10)
Primary Accent:       #38BDF8  (sky-400 — modern teal-blue)
Secondary Accent:     #818CF8  (indigo-400)

Status Colors:
  Normal:     #22C55E  (green-500)
  Borderline: #F59E0B  (amber-500)
  Critical:   #EF4444  (red-500)

Text Primary:         #F1F5F9
Text Secondary:       #94A3B8
Text Muted:           #475569
Gradient Accent:      linear-gradient(135deg, #38BDF8, #818CF8)
```

### 2.2 Typography
- **Primary Font:** Inter (Google Fonts) — headings + body
- **Numeric Font:** JetBrains Mono — all lab values for clinical precision feel
- **Scale:** 12px muted labels → 14px body → 16px subheading → 24px heading → 40px hero metric

### 2.3 Glassmorphism Card Style
```css
background: rgba(255, 255, 255, 0.05);
backdrop-filter: blur(12px);
border: 1px solid rgba(255, 255, 255, 0.10);
border-radius: 16px;
box-shadow: 0 4px 24px rgba(0, 0, 0, 0.3);
```

### 2.4 Micro-Animations
- Stat cards: number count-up animation on load
- Charts: draw animation (left → right)
- Status badges: pulse glow on Critical
- Sidebar items: slide-in on hover
- Upload progress: animated shimmer bar

---

## 3. Layout Structure

```
┌────────────────────────────────────────────────────────────────┐
│  SIDEBAR (fixed 240px, glass)    │   MAIN CONTENT (fluid)      │
│                                  │                             │
│  ✦ HealthMap                     │  ┌─────────────────────┐   │
│                                  │  │ TOP BAR (glass)      │   │
│  ● Dashboard                     │  │ [User Switcher ▾]    │   │
│  ● Users                         │  │        [+ Upload]    │   │
│  ● Upload                        │  └─────────────────────┘   │
│  ● Analysis                      │                             │
│  ● Trends                        │  [PAGE CONTENT]             │
│  ● History                       │                             │
│                                  │                             │
│  ─────────────────               │                             │
│  Active User                     │                             │
│  [Avatar] Kalyan, 42M            │                             │
│  Health Score: 72 🟡             │                             │
└────────────────────────────────────────────────────────────────┘
```

---

## 4. Chart Types & Visualizations

### 4.1 Trendline Chart (Line Chart with Connected Dots)
Used on: Trends page, Dashboard mini-trends

```
Chart.js — type: 'line'
  ● Smooth bezier curves connecting data points (tension: 0.4)
  ● Filled area under line (gradient fill from accent to transparent)
  ● Reference range shown as a colored band (green = safe zone)
  ● Data points: colored circles (green/amber/red based on status)
  ● Hover tooltip: date, value, status, delta from previous
  ● Animated draw from left to right on load
```

```
 130 ┤                         ⬤ (red)
 120 ┤          ⬤ ─────────────
 110 ┤ ⬤ ──────       ⬤ (amber)
─────┼─────────────────────────── 100 (upper normal - green band top)
 90  ┤
─────┼─────────────────────────── 70 (lower normal - green band bottom)
     Jan    Feb    Mar    Apr
```

### 4.2 Gauge / Donut Chart — Health Score
Used on: Dashboard header, User card

```
Chart.js — type: 'doughnut' (semi-circle gauge)
  ● 0–100 score rendered as arc
  ● Color zones: 0-40 red, 41-70 amber, 71-100 green
  ● Center label: large score number + status text
  ● Animation: arc draws clockwise on load
```

### 4.3 Sparklines — Parameter Mini Trend
Used on: Parameter table rows, Dashboard abnormal list

```
Chart.js — type: 'line' (tiny, no axes, no legend)
  ● Inline 80×30px mini chart per parameter
  ● Shows last 5 values as a connected line
  ● Color = trend direction (climbing red = worsening, dropping green = improving)
  ● No tooltip — click goes to full Trends page
```

### 4.4 Bar Chart — Report-to-Report Comparison
Used on: Report History comparison view

```
Chart.js — type: 'bar'
  ● Grouped bars: Report A (blue) vs Report B (indigo)
  ● Reference range shown as a horizontal line overlay
  ● Color-coded: bar turns red if value exceeds range
  ● Horizontal orientation for readability with long parameter names
```

### 4.5 Radar / Spider Chart — Health Panel Overview
Used on: Dashboard, Analysis summary

```
Chart.js — type: 'radar'
  ● Axes = health panels (Metabolic, Lipid, Thyroid, Kidney, Liver, Blood)
  ● Value = % of parameters in normal range per panel
  ● 100% = fully green; lower = worse
  ● Filled polygon with gradient + border glow
  ● Great for spotting which body systems need attention at a glance
```

### 4.6 Heatmap Calendar — Report Frequency
Used on: Report History page header

```
Custom canvas / CSS grid:
  ● GitHub-style contribution grid (12 months × dates)
  ● Cell color = abnormal severity of report on that date
  ● Empty = no report; Green = normal; Amber = borderline; Red = critical
  ● Hover shows report summary tooltip
```

---

## 5. Page Designs (Updated)

### 5.1 Dashboard Page

```
┌──────────────────────────────────────────────────────────────┐
│  Hello, Kalyan 👋   Last Report: Feb 28, 2026                │
│                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────┐  ┌──────┐ │
│  │  [GAUGE]     │  │ 12           │  │ 5 🔴     │  │ 8    │ │
│  │   72/100     │  │ Total Reports│  │ Abnormal │  │Tracked│ │
│  │  🟡 Fair     │  │              │  │ Params   │  │Params │ │
│  └──────────────┘  └──────────────┘  └──────────┘  └──────┘ │
│                                                              │
│  ┌──────────────────────────┐  ┌───────────────────────────┐ │
│  │ 🔴 Health Alerts         │  │ Health Radar              │ │
│  │ • Sugar elevated 3x      │  │   [RADAR CHART]           │ │
│  │ • TSH trending up        │  │   Metabolic, Lipid,       │ │
│  │ • LDL borderline 2x      │  │   Thyroid, Kidney...      │ │
│  └──────────────────────────┘  └───────────────────────────┘ │
│                                                              │
│  LATEST ABNORMAL — with Sparklines                          │
│  Parameter       Value  Range      Sparkline    Status      │
│  Fasting Sugar   115    70-100     ╱╲╱↗         🔴 High    │
│  TSH             5.8    0.4-4.0   ╱↗↗↗          🔴 High    │
│  LDL             135    <100       ─╲╱↗          🟡 Border  │
└──────────────────────────────────────────────────────────────┘
```

### 5.2 Users Page
```
User profile cards in a responsive grid:
  ● Glassmorphism card with avatar initials circle (gradient fill)
  ● Health score gauge (mini donut) per user
  ● "Active" highlight on selected user
  ● Add/Edit modal with smooth slide-in animation
```

### 5.3 Upload Report Page
```
  ● Stepper UI: Select User → Report Details → Upload File → Review
  ● Large drag-drop zone with animated dashed border on hover
  ● Shimmer progress bar during OCR extraction
  ● After extraction: preview table of parsed parameters before saving
  ● Confidence score per parameter (if AI used)
```

### 5.4 Analysis Tab
```
  ● Top: Report selector dropdown + date
  ● Filter pills: All | Abnormal | Borderline | Normal
  ● Parameter table with inline sparklines (last 5 values)
  ● Expandable row → shows full history chart for that parameter
  ● AI Insights panel (card with lightbulb icon, gradient border)
  ● Export button → PDF summary of the analysis
```

### 5.5 Trends Page
```
  ● Panel selector pills: Metabolic | Lipid | Thyroid | Kidney | Liver | Custom
  ● Main trendline chart (full width, connected line + reference band)
  ● Date range selector: 3M | 6M | 1Y | All
  ● Multi-parameter overlay: toggle multiple parameters on same chart
  ● My Watchlist section below: user's custom tracked parameters
  ● [+ Add Custom] opens parameter picker from all known params
```

### 5.6 Report History Page
```
  ● Heatmap calendar at top (12 months)
  ● Timeline list below (grouped by year)
  ● Each row: date, lab, report type, abnormal badge, actions
  ● Compare mode: checkbox-select 2 reports → grouped bar chart + side-by-side table
```

---

## 6. Component Library

| Component | Chart.js Type | Description |
|---|---|---|
| **HealthGauge** | doughnut (semi) | Health score 0–100 arc |
| **TrendLine** | line (bezier) | Connected dots + filled area + reference band |
| **Sparkline** | line (mini) | 80×30px inline trend per parameter row |
| **CompareBar** | bar (grouped) | Side-by-side report comparison |
| **HealthRadar** | radar | Panel health overview polygon |
| **HeatmapCalendar** | custom canvas | Report frequency + severity calendar |
| **StatCard** | — | Glassmorphism card with icon + metric |
| **AlertBanner** | — | Rule-alert row with severity glow |
| **ParameterTable** | — | Sortable table with sparklines + badges |
| **UploadDropzone** | — | Animated drag-drop + shimmer progress |
| **InsightCard** | — | AI insight text with gradient border |
| **UserCard** | — | Profile + mini gauge + report count |
| **ModalDialog** | — | Slide-in modal for Add/Edit/Confirm |
| **PillFilter** | — | Horizontal scrollable filter buttons |
| **StepperBar** | — | Multi-step workflow progress indicator |

---

## 7. LLM Usage Decision

| Feature | Without LLM | With LLM |
|---|---|---|
| OCR Extraction | Tesseract + Regex (good for clean reports) | Gemini Vision (excellent for all formats) |
| Abnormality Detection | Value vs. range rules | Context-aware (bold, H/L flags, narrative) |
| Health Insights | Hardcoded rules | Personalized natural language insights |
| Parameter Parsing | Regex (may miss unusual tables) | Structured JSON from any format |

**Decision:** LLM is **optional but recommended**. Architecture supports:
- **Mode A:** Full offline (Tesseract only) — zero cost
- **Mode B:** Hybrid (Tesseract → Gemini fallback when online) — free tier sufficient

---

## 8. Responsive Breakpoints

| Breakpoint | Layout |
|---|---|
| Mobile (<768px) | Bottom tab bar; stacked cards; charts full-width |
| Tablet (768–1024px) | Icon-only sidebar; 2-column card grid |
| Desktop (>1024px) | Full sidebar; 4-column card grid; side-by-side panels |

---

*End of UI/UX Design Spec v2.0*
