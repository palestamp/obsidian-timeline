# Minimal Timeline

Two-colour, LaTeX-style (Computer Modern) timeline for Obsidian. No build step needed to use it.

![Timeline of Kant's works and their context, 1739 to 1863, with events alternating above and below a proportional axis](images/kant-timeline.png)

## Install
Copy or symlink this folder to `<vault>/.obsidian/plugins/minimal-timeline/` and enable it.

## Usage
````
```timeline
layout: alternate     # alternate (default) | above | below
width: full           # full (default: spans the whole pane) | text (stay within the text column)
- [776 BCE] First Olympic Games
- [44-03-15 BCE] Assassination of Caesar | *Ides of March*
- [27 BCE ~ 14 CE] Augustus
- [1969-07-20] Moon landing
```
````
- Dates: `YYYY`, `YYYY-MM`, `YYYY-MM-DD`, with optional `BCE`/`BC`/`CE`/`AD` (or a leading `-` for BCE). Ranges use `~`.
- Spacing is proportional to real time (exact dates count). Gaps far larger than the rest are cut with a `-||-` break; very close events get a minimum spacing.
- Each `//` break is labelled on the axis with the time it hides (e.g. `1.4k yrs`).
- Ranges are drawn as bars with end caps on the event's own side of the axis; overlapping ranges get separate lanes (thin / thick).
- Inline `*italic*` and `**bold**` work in titles and descriptions.
- Layout re-flows when the pane is resized.

## Development
Edit `src.css`, then run `node build.js` to regenerate `styles.css` (embeds the fonts from `fonts/`).

## License
MIT, see `LICENSE`. The embedded Computer Modern fonts come from KaTeX (MIT, see `fonts/KATEX-LICENSE.txt`).
