# Design Guidelines: Selva Dentro Real Estate Sales Dashboard

## Design Approach

**Selected Approach**: Design System + Industry Reference Hybrid
- **System Foundation**: shadcn/ui component library for consistency and rapid development
- **Industry References**: Linear (for clean data tables), Notion (for modular cards), Stripe Dashboard (for sophisticated metrics display)
- **Justification**: This is a data-intensive enterprise dashboard requiring visual clarity, professional polish, and efficient information hierarchy. The gamification elements need to feel rewarding without compromising the professional tone expected in luxury real estate.

## Core Design Principles

**Tulum Luxury Philosophy**:
- Sophisticated minimalism reflecting the upscale market
- Clean white canvas (bg-white) with generous breathing room
- Dark, confident typography (text-slate-900) for authority
- Strategic use of brand accents for emotional triggers (points, achievements, status)

## Typography System

**Font Stack**: Inter (primary), fallback to system-ui
- **Headings**: font-semibold to font-bold
- **H1/Dashboard Title**: text-2xl md:text-3xl font-bold
- **H2/Section Headers**: text-xl font-semibold
- **H3/Card Titles**: text-lg font-semibold
- **Body Text**: text-sm to text-base, text-slate-700 for secondary
- **Micro Text** (timestamps, labels): text-xs text-slate-500

## Layout & Spacing System

**Tailwind Spacing Primitives**: Consistent use of 4, 6, 8, 12, 16, 24 units
- **Component Padding**: p-6 (cards), p-4 (compact cards), p-8 (page containers)
- **Section Gaps**: space-y-6 for stacked sections, gap-4 for grids
- **Page Container**: max-w-7xl mx-auto px-4 md:px-6
- **Sidebar**: Fixed w-64, bg-slate-50 with subtle border-r border-slate-200

## Color Strategy

**Primary Palette** (No colors mentioned in components, but strategic accent usage):
- **Jungle Green** (emerald-600): Points earned, positive metrics, success states
- **Earth Gold** (amber-500): Achievements, leaderboard rankings, premium features
- **Neutral Base**: slate-50 (subtle backgrounds), slate-200 (borders), slate-900 (primary text)

**Status Colors** (for AI Intent & System Health):
- High Intent/Active: emerald-500 background, emerald-700 text
- Medium Intent: amber-500 background, amber-700 text
- Low Intent/Warning: red-500 background, red-700 text
- Neutral: slate-300

## Component Library

### Navigation & Layout
**Sidebar**:
- Fixed position, full-height
- Logo at top (h-16 with p-4)
- Nav items: hover:bg-slate-100, active:bg-emerald-50 with emerald-600 accent border-l-4
- Icons from Lucide React (size-5)

**Top Header**:
- System Health indicator: Badge components showing "4/4" with dot indicators
- Timestamp in text-xs text-slate-500
- Right-aligned utilities

### Data Display
**KPI Cards**:
- White background with subtle shadow (shadow-sm)
- Border: border border-slate-200
- Rounded: rounded-lg
- Icon + Metric + Label structure
- Large numbers: text-3xl font-bold with accent color
- Progress indicators below when applicable

**Leaderboard Table**:
- Clean rows with hover:bg-slate-50
- Avatar (size-10) + Name + Points
- Rank indicator with badge styling
- Top 3 get special treatment with gold/silver/bronze accents
- Sticky header with bg-slate-50

**AI Intent Visualization**:
- Progress bar component (h-2 rounded-full)
- Color coding: emerald (>80%), amber (50-79%), red (<50%)
- Percentage label (text-sm font-medium) adjacent
- Container with flex justify-between items-center

### Interactive Elements
**Buttons**:
- Primary: emerald-600 background with hover:emerald-700
- Secondary: border border-slate-300 with hover:bg-slate-50
- Rounded: rounded-md, padding: px-4 py-2
- Font: text-sm font-medium

**Badges**:
- For statuses: rounded-full px-3 py-1 text-xs font-medium
- Lead sources: slate-100 background with slate-700 text
- Point indicators: emerald/amber based on context

### Charts & Visualizations
**Using Recharts**:
- Donut chart for point breakdown: emerald/amber/slate color scheme
- Clean legend with text-sm
- Responsive container (aspect-[4/3] on mobile, aspect-[16/9] on desktop)
- Minimal grid lines, focus on data

**Activity Feed**:
- Reverse chronological list
- Each item: Avatar + Action + Points (badge) + Timestamp
- Divide by border-b border-slate-100
- Scroll container with max-h-96 overflow-y-auto

## Responsive Strategy

**Breakpoints**:
- Mobile: Single column, collapsible sidebar
- Tablet (md:768px): 2-column grid for KPIs, visible sidebar
- Desktop (lg:1024px): 3-4 column layouts, full feature set

**Grid Patterns**:
- KPIs: grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6
- Cards: grid-cols-1 lg:grid-cols-2 gap-6
- Leaderboard: Single column with horizontal scroll on mobile for wide tables

## Interaction Patterns

**Micro-interactions**:
- Smooth transitions: transition-colors duration-200
- Hover states: Subtle bg changes, no dramatic transformations
- Loading states: Skeleton loaders matching component structure
- Toast notifications for point awards (emerald background)

**Modals**:
- AI Script viewer: max-w-2xl, centered, backdrop blur
- Clean header with close button
- Content area with proper spacing (p-6)
- Action buttons at bottom

## Accessibility

- All interactive elements: Proper focus states (ring-2 ring-emerald-500)
- Color contrast: WCAG AA minimum (text-slate-900 on white)
- Icon-only buttons: aria-labels included
- Keyboard navigation: Full support for tables and lists

## Images

**Dashboard Context**: This is primarily a data-driven interface. Images are minimal:
- **Broker Avatars**: Circular (rounded-full), size-8 to size-10, with fallback initials
- **No Hero Image**: Not applicable for dashboard view
- **Icons**: All from Lucide React, consistent size-5 for navigation, size-4 for inline

## Performance Considerations

- Lazy load charts (Recharts) below the fold
- Virtualized tables for large lead lists
- Optimistic UI updates for gamification (instant point reflection)
- WebSocket connection for real-time feed without polling