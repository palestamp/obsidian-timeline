# Minimal Timeline

Two-colour, LaTeX-style (Computer Modern) timeline for Obsidian. No build step needed to use it.

## Install
Copy or symlink this folder to `<vault>/.obsidian/plugins/minimal-timeline/` and enable it.

## Usage
````
```timeline
layout: alternate     # alternate (default) | above | below
- [776 BCE] First Olympic Games
- [44-03-15 BCE] Assassination of Caesar | *Ides of March*
- [27 BCE ~ 14 CE] Augustus
- [1969-07-20] Moon landing
```
````
- Dates: `YYYY`, `YYYY-MM`, `YYYY-MM-DD`, with optional `BCE`/`BC`/`CE`/`AD` (or a leading `-` for BCE). Ranges use `~`.
- Spacing is proportional to real time (exact dates count). Gaps far larger than the rest are cut with a `-||-` break; very close events get a minimum spacing.
- Inline `*italic*` and `**bold**` work in titles and descriptions.
- Layout re-flows when the pane is resized.

## Development
Edit `src.css`, then run `node build.js` to regenerate `styles.css` (embeds the fonts from `fonts/`).
