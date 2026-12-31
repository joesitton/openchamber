# Motion

Animate live changes with `transform` and `opacity`. In an animation that repeats, use `transform: rotate(...)`: individual `rotate` can recalculate style for as long as it runs. A single short turn, such as a chevron's, may use `rotate`. Geometry also triggers layout.

Rows the pointer sweeps across (lists, trees, menus, tabs, group headers inside a list) take their hover fill and text colour at once, so give them no `transition-colors`. A fade leaves the highlight trailing the pointer. Buttons and icons keep theirs. When the list puts space between its rows, give each row `oc-row-reach-<gap>` with the list's own gap, such as `oc-row-reach-0.5` under `gap-0.5`. Without it the highlight drops out while the pointer crosses the space.

Windows and lists opened from the keyboard many times a day appear at once: pass `instant` to `DialogContent`, as the command palette does. The composer's autocomplete lists have no motion either.

`Button` shrinks to 0.97 while pressed and keeps its resting box clickable (`oc-control-press` in `control-states.css`). `DropdownMenuTrigger` keeps that look until the pointer is let go, because the opening menu takes focus and ends `:active`. The `link` variant does not. Add `oc-control-still` to a `Button` drawn as a full-width row or a picture. `Button` already fades its colours and opacity, so leave out a `transition-*` class of your own: it replaces the list and the press jumps. A plain `<button>` drawn as an icon or pill takes `oc-control-press` with `oc-press-ease`, or with `oc-press-fade` where its colour or opacity fades too, and no `transition-*` class. Close with `--oc-ease-out`, never `ease-in`, which holds the popup on screen for a moment after it is dismissed.

Tailwind's `translate-*`, `scale-*` and `rotate-*` write the properties of those names. Name them in the transition: `transition-[opacity,translate]` moves, `transition-[opacity,transform]` only fades. `transition-transform` covers all of them.

Shared pieces, each with its reduced motion handling: `oc-chevron-turn` turns a disclosure's chevron, and `oc-bar-slide` with `barSlideStyle(share)` fills a usage or progress bar without layout. Use `--oc-ease-out` for entrances, exits and presses and `--oc-ease-drawer` for phone sheets, instead of typing a curve.

## Springs and size changes

Use `oc-popup-motion` for menus, selects and tooltips. Avoid `transition-all`. Use the layout spring for these accepted size transitions once per content change:

- Small controls following their value use `useWidthMorph(ref)` in `lib/motion/useSizeMorph.ts` to clip text and retarget late changes from the current width.
- Open popups use `useHeightMorph(ref)` on the box. `DropdownMenuContent` already does. Keep the trigger edge fixed every frame with the Base UI positioner or `bottom-full`. The hook handles size alone.

Tune via `Cmd+Alt+M` in development. Change duration and bounce in `MOTION_SPRINGS` in `lib/motion/springs.ts`, then copy generated `--oc-motion-<name>-duration` and `-easing` values into `design-system.css`. Check the spring test.

For a new technique with recurring frame cost, measure it in the affected interaction. `bun run profile:animation` isolates a technique with a fixture variant. See `performance-engineering` and `scripts/perf/DOCUMENTATION.md` for compositor measurements.

## Persistent indicators

- Steady states use static icons in state colours. This includes connection problems, unavailable states, provider logos during work and read-aloud playback (`--primary-text`).
- Use `Spinner` for potentially long waits such as CI, setup or loading sessions. Reserve `animate-spin` for waits bounded to seconds like quick button feedback.
- Dots (`size-1.5`), recording marks and skeletons use `useWaitingBlink(active)`. Splash roof tiers step via `useWaitingPhase`. End waiting labels with `BusyDots` and remove the textual ellipsis.
- Keep shared clock hooks including `useDurationTickerNow` inside the indicator. Each tick rerenders the caller. Wrap mounted hidden content in `PauseClock`. `inert` pauses CSS animations.
- No persistent infinite CSS animations beyond the marks under Animated running indicators (the working dots and the action heartbeat) and the agent pets' overlays, which one shared clock advances. This fork has the marks on by default, unless the OS asks for reduced motion on the first load. Check `lib/infiniteAnimations.test.ts`.
