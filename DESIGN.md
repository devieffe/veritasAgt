# Design Guidelines (`veritasAgt`)

Common layout, color, typography, and interaction rules for the web explorer in `web/`.

## Color Palette

- **Page background**: `#ffffff`
- **Soft card surface**: `#f5f5f7` (`#ededf1` on card hover, `#fafafa` on white list item hover)
- **Primary ink**: `#802da2` (`text-[#802da2]` with opacity steps `/85`, `/80`, `/75`, `/65` for secondary copy)
- **Accent**: `#d100a8` (brand mark, active dataset dot, dataset size progress bars)
- **Lightbox backdrop**: `rgba(61, 22, 77, 0.22)` (`bg-[#3d164d]/22`) with `220ms` fade in/out
- **Neutral pills & controls**: `bg-neutral-100` / active `bg-neutral-200`, text `text-neutral-800` / `text-neutral-900`

## Typography

- **Font stack**: `Inter` (`sans-serif`), base `16px`
- **Page headings (`h1`)**: `text-2xl sm:text-[26px] font-bold leading-[1.2] tracking-tight` (`py-0.5 -my-0.5` when paired with `truncate` so descenders like `g`, `p`, `y` are never clipped)
- **Card / section headings (`h2`)**: `text-base font-bold leading-[1.2]`
- **Body copy & turns**: `text-[15px]` (or `text-sm` in compact metadata/tooltips/breadcrumbs) with `leading-relaxed`
- **Section micro-labels**: `text-sm font-bold uppercase tracking-[.06em]` (or `.08em`)

## Buttons & Icons

- **Icon size & padding**: Prefer crisp icons (`16px–20px`) paired with compact padding (`h-7 px-2` for secondary controls, `h-8` for topbar utilities).
- **Minimal utility buttons**: Do not wrap standalone icon actions (`Copy`, `Open` / `Expand`, `Sample .jsonl`, header `Add dataset`) in heavy button fills.
- **Toggle states**: Active toggles use `bg-neutral-200 text-neutral-900`; inactive toggles stay backgroundless (`text-neutral-600`). Feature toggles with icons (such as `Cues`) draw a 45° strikethrough stroke across the icon when inactive.
- **Action arrows**: Internal action buttons (`Explore`, `Browse cases`, `Filter in explorer`, `Open`) point right (`ArrowRight`); conversation drawer links point up-right (`ArrowUpRight`) in `#802da2`.

## Layout, Spacing & Alignment

- **Header alignment & short titles**: Keep desktop and mobile topbar height at `60px` (`py-3`) and main top padding at `pt-2` (`8px`) with `h-8` (`32px`) title groups so page `<h1>` headings sit vertically centered alongside the first sidebar menu item (`68px–100px`). Keep main headers concise (`Overview`, `Datasets`, `Tests`, `Add dataset`, `Live mode`).
- **Borderless overview columns & flexible dropdowns**: Show `Datasets` and `Label coverage` side by side without card backgrounds, using padded hover rows (`-mx-2.5 px-2.5 py-1.5 rounded-lg`). Size `<Select>` dynamically to the active label while letting it shrink and truncate (`min-w-0 shrink`) so header rows stay on a single line.
- **Independent stacked cards**: Separate independent white blocks (`Expected checks` and `Note`) with normal `#f5f5f7` background gaps (`gap-3`); stack into one column inside narrow split panes and place side-by-side (`sm:grid-cols-2`) inside wide modals when notes are present.
- **Drawers & transitions**: Quick `160ms` fade between inner routes; mobile navigation slides smoothly from the left (`220ms`); drawer modals slide from the right (`220ms`) and step further right on nested depth (`calc(104px + depth * 72px)` on desktop). Conversation modals size to short transcripts and cap at viewport height with internal message scroll on long ones.
- **Sidebar list**: Scroll dataset rows naturally with a short `20px` bottom white gradient mask (`h-5 bg-gradient-to-t from-white to-transparent`), keeping an equal `mt-7` (`28px`) gap between navigation, datasets, and the `Local evaluation` box.

## Copy & Data Style

- Keep conversation logs and notes free of em/en dashes (`—`, `–`) and stray hyphens in prose (use `,` for pauses).
- Keep sample conversations grounded in safe, normal topics (`graphic design`, `ui`, `ux`, `web design`) with distinct non-round dataset counts.
