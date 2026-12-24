# Minimal Timeline

A two-colour timeline for [Obsidian](https://obsidian.md) in the style of a LaTeX document. Write dated events in a `timeline` code block and the plugin sets them along an axis, spaced in proportion to real time.

![Timeline of Kant's works and their context, 1739 to 1863, with events alternating above and below a proportional axis](images/kant-timeline.png)

- BCE and CE dates, exact to the day, and date ranges
- Long empty stretches are cut and labelled with the time they skip
- Follows your theme's colours, and re-flows when the pane is resized
- Works offline; the Computer Modern font is embedded

## Installation

### From Obsidian
1. Open **Settings → Community plugins** and turn on community plugins if asked.
2. Select **Browse**, search for **Minimal Timeline**, then select **Install** and **Enable**.

You can also select **Add to Obsidian** on the [plugin's page](https://community.obsidian.md/plugins/minimal-timeline).

### Manual
1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/palestamp/obsidian-timeline/releases/latest).
2. Put them in `<vault>/.obsidian/plugins/minimal-timeline/`. Create the folders if they don't exist. `.obsidian` is hidden by default in most file managers.
3. Restart Obsidian, then enable **Minimal Timeline** under **Settings → Community plugins**.

## Quick start

Paste this into a note:

````markdown
```timeline
- [1724] Kant is born
- [1785] *Groundwork* published | The categorical imperative.
- [1804] Kant dies
```
````

## Full example

This is the source of the timeline pictured above. It uses ranges, italic titles and descriptions, and the plugin adds the break before 1861 by itself.

````markdown
```timeline
layout: alternate
- [1739 ~ 1748] Hume's *Treatise* and *Enquiry concerning Human Understanding* | *Hume's doubts about causation and necessary connection are what, by Kant's own account in the Prolegomena, "interrupted my dogmatic slumber". In ethics Hume grounds morals in sentiment, which is the empirical approach Kant rejects.*
- [1762] Rousseau's *Émile* and *The Social Contract* | *Kant credits Rousseau with teaching him to respect ordinary people. Rousseau's idea that obeying a law you give yourself is freedom anticipates Kantian autonomy.*
- [1781] *Critique of Pure Reason* (1st edition) | *Asks how synthetic a priori knowledge is possible and limits theoretical reason to possible experience. Freedom cannot be proved here, only shown to be thinkable.*
- [1783] *Prolegomena to Any Future Metaphysics* | *A shorter, more accessible restatement of the first Critique's project.*
- [1785] *Groundwork for the Metaphysics of Morals* | *Seeks out and establishes the supreme principle of morality: the categorical imperative. Moral worth lies in acting from duty, not in consequences.*
- [1788] *Critique of Practical Reason* | *Develops the moral philosophy of the Groundwork. Freedom, God and immortality become "postulates" of practical reason.*
- [1797] *The Metaphysics of Morals* | *The actual "metaphysics of morals" the Groundwork prepares the ground for, split into the Doctrine of Right and the Doctrine of Virtue.*
- [1861 ~ 1863] Mill's *Utilitarianism* | *In Chapter 1 Mill argues that Kant's universalisation test only rules out immoral maxims by appeal to their consequences.*
```
````

## Syntax

Each event is one line:

```text
- [date] Title | Optional description
- [start ~ end] Title | Optional description
```

Events can be in any order; they are sorted by start date. `*italic*` and `**bold**` work in titles and descriptions. Lines starting with `#` are comments. A line that can't be read is listed below the timeline, and the rest is still drawn.

### Dates

| Write | Shown as |
|---|---|
| `[1785]` | 1785 |
| `[1969-07]` | July 1969 |
| `[1969-07-20]` | 20 July 1969 |
| `[776 BCE]` or `[-776]` | 776 BCE |
| `[44-03-15 BCE]` | 15 March 44 BCE |
| `[1968-12-21 ~ 1968-12-27]` | 21 – 27 Dec 1968 |
| `[27 BCE ~ 14 CE]` | 27 BCE – 14 CE |

`BC` and `AD` are accepted too. If only one end of a range has an era, the other end takes the same one, so write both when a range crosses from BCE to CE.

### Options

Put options on their own lines inside the block. They override the defaults from the plugin settings.

| Option | Values |
|---|---|
| `layout` | `alternate` (both sides of the axis), `above`, `below` |
| `width` | `full` (the whole pane), `text` (the text column) |

````markdown
```timeline
# Ancient Rome, above the axis only
layout: above
width: text
- [264 BCE ~ 146 BCE] Punic Wars | *Three wars between Rome and Carthage.*
- [44-03-15 BCE] Ides of March | *Caesar is assassinated.*
- [27 BCE ~ 14 CE] Augustus | *First Roman emperor.*
```
````

More examples are in [`test/Timeline showcase.md`](test/Timeline%20showcase.md).

## How it is drawn

- **Spacing** is proportional to time, but very close events keep a minimum distance so their text stays readable.
- **Breaks**: a gap far larger than the others is shortened, marked with two slashes and, where there is room, labelled with the time it skips.
- **Ranges** are bars along the axis, on the event's own side. Overlapping ranges are stacked.

## Settings

Under **Settings → Minimal Timeline**:

- **Default layout** and **Default width**, used when a block doesn't set them
- **Text colour** and **Line colour**, which follow your theme until you change them
- **Computer Modern font**: turn it off to use your theme's font

## Development

The plugin is plain JavaScript with no dependencies. Edit `main.js` directly. For styles, edit `src.css` and run `node build.js`, which regenerates `styles.css` with the fonts from `fonts/` embedded. Run the layout checks with `node test/check.js`.

## License

MIT, see [LICENSE](LICENSE). The embedded Computer Modern fonts come from [KaTeX](https://katex.org) (MIT, see [`fonts/KATEX-LICENSE.txt`](fonts/KATEX-LICENSE.txt)).
