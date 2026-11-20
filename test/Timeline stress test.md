# Timeline stress test

Open this note in **Reading view** and in **Live Preview**. Then run through the checklist at the bottom while you open/close both sidebars, drag the split, and resize the window. Each block has a `# name` and an expectation line (comments are ignored by the plugin).

This paragraph stays in the normal readable column. Timelines should break out of it and span the visible pane (except block 12).

## 1. Degenerate sizes

```timeline
# 1a single event
- [2026] Only one
```

```timeline
# 1b two events
- [1999] First
- [2026] Second | description
```

```timeline
# 1c empty block (expect: friendly "no events" message)
# expect-errors: 0
```

## 2. Evenly spaced, no breaks

```timeline
# 2a ten decades
- [1900] One
- [1910] Two
- [1920] Three
- [1930] Four
- [1940] Five
- [1950] Six
- [1960] Seven
- [1970] Eight
- [1980] Nine
- [1990] Ten
```

## 3. Exact dates (proportional to the day)

```timeline
# 3a one year, many days (incl. leap day)
- [2024-01-01] New year
- [2024-02-29] Leap day
- [2024-03-01] Day after
- [2024-07-04] Summer
- [2024-12-31] Last day
```

```timeline
# 3b months only, mixed precision
- [2025] Year only
- [2025-03] March
- [2025-03-15] Ides
- [2025-06] June
- [2026-01-01] Next year
```

```timeline
# 3c same date, same year, zero gaps (expect: stems stay apart, nothing overlaps)
- [2000-05-05] Alpha
- [2000-05-05] Beta
- [2000-05-05] Gamma
- [2000-05] Delta
- [2000] Epsilon
- [2020] Zeta
```

## 4. BCE, CE, eras

```timeline
# 4a crossing the era boundary (no year zero: 1 BCE -> 1 CE is one year)
- [3 BCE] Three before
- [2 BCE] Two before
- [1 BCE] One before
- [1 CE] One after
- [2 CE] Two after
- [3 CE] Three after
```

```timeline
# 4b era syntax variants (all must parse)
- [500 BCE] BCE
- [450 BC] BC
- [-400] leading minus
- [44-03-15 BCE] exact BCE date
- [30 CE] CE
- [70 AD] AD
- [100] plain
```

```timeline
# 4c deep time with several breaks
- [3000 BCE] Writing
- [2560 BCE] Great Pyramid
- [776 BCE] Olympics
- [44 BCE] Caesar
- [476] Rome falls
- [1492] Columbus
- [1969-07-20] Moon landing
- [2026-11-20] Today
```

## 5. Ranges

```timeline
# 5a five overlapping ranges, mixed sides (thin/thick lanes per side)
- [1800 ~ 1900] Alpha
- [1820 ~ 1880] Beta
- [1840 ~ 1860] Gamma
- [1850 ~ 1950] Delta
- [1870 ~ 1990] Epsilon
- [2000] After
```

```timeline
# 5b last event is a range (bar must extend past its stem)
- [1990] Before
- [2000] Middle
- [2010 ~ 2020] Final range
```

```timeline
# 5c range spanning a break, era-mixed range, tiny range
- [500 BCE ~ 300 BCE] Hellenic
- [27 BCE ~ 14 CE] Augustus
- [1066] Hastings
- [1066-10-14 ~ 1066-12-25] Conquest
- [2000 ~ 2026] Modern
```

## 6. Text stress

```timeline
# 6a long titles, descriptions, inline markdown, long words
- [1725] Francis Hutcheson's *Inquiry into the Original of Our Ideas of Beauty and Virtue* | *Proposes that the best action procures the greatest happiness for the greatest numbers, an early version of the principle.*
- [1781] Jeremy Bentham writes *Introduction to the Principles of Morals and Legislation* | Printed in 1780 and published in 1789. Sets out the principle of utility and the "felicific calculus" for weighing pleasures.
- [1785] **Bold** and *italic* | with a | pipe | in the description
- [1861 ~ 1863] John Stuart Mill's *Utilitarianism* | Published in Fraser's Magazine in 1861 and as a book in 1863.
- [1900] Pneumonoultramicroscopicsilicovolcanoconiosis | Supercalifragilisticexpialidocious
- [1950] Ünïcödé — “quotes” & <angle> brackets
```

```timeline
# 6b identical text everywhere
- [2001] Same title | same description
- [2002] Same title | same description
- [2003] Same title | same description
- [2004] Same title | same description
- [2005] Same title | same description
- [2006] Same title | same description
```

## 7. Density

```timeline
# 7a twenty events across a decade
- [2010-01] Event 01
- [2010-03] Event 02
- [2010-06] Event 03
- [2010-08] Event 04
- [2011-01] Event 05
- [2011-02] Event 06
- [2011-09] Event 07
- [2012-04] Event 08
- [2012-05] Event 09
- [2012-12] Event 10
- [2013-03] Event 11
- [2013-07] Event 12
- [2014-02] Event 13
- [2014-10] Event 14
- [2015-01] Event 15
- [2015-06] Event 16
- [2016-08] Event 17
- [2017-04] Event 18
- [2018-11] Event 19
- [2019-12] Event 20
```

```timeline
# 7b cluster, then a huge silence, then a cluster
- [1900] A1
- [1901] A2
- [1902] A3
- [1903] A4
- [2500] B1
- [2501] B2
- [2502] B3
```

## 8. Options

```timeline
# 8a layout: above
layout: above
- [1900] One
- [1920] Two
- [1950] Three
- [1990] Four
```

```timeline
# 8b layout: below
layout: below
- [1900] One
- [1920] Two
- [1950] Three
- [1990] Four
```

```timeline
# 12. width: text (must stay inside the text column)
width: text
- [1900] One
- [1950] Two | description
- [2000] Three
```

## 9. Bad input (should render what is valid + one error line)

```timeline
# 9a invalid lines mixed with valid ones
# expect-errors: 5
- [2026-02-30] Feb 30th does not exist
- [2026-13] Month thirteen
- [abcd] Not a date
- this line is not an event
- [2023-02-29] Not a leap year
- [2000] Valid one
- [2010] Valid two
```

```timeline
# 9b only errors
# expect-errors: 2
- [nope] x
- garbage
```

## 10. Containers

> [!note] Inside a callout
> ```timeline
> # 10a timeline inside a callout (must still break out / not be clipped)
> - [1900] One
> - [1950] Two | description
> - [2000] Three
> ```

- A list item with a timeline inside:

  ```timeline
  # 10b inside a list
  - [1900] One
  - [1950] Two
  - [2000] Three
  ```

## Manual checklist

- [ ] Text column unchanged; timelines span the visible pane in Reading view and Live Preview
- [ ] Open/close left sidebar: nothing clipped under it, redraws within ~1s
- [ ] Open/close right sidebar, split the pane, drag the divider, resize the window
- [ ] Narrow the window to ~500px: no mid-word breaks, nothing overlapping
- [ ] Dark theme and light theme: lines and text both follow the theme colour
- [ ] Breaks (`//` with `~N years`) appear in 4c, 7b and 5c and the label never touches text
- [ ] 5a: overlapping bars are distinguishable (thin/thick lanes), always on the event's own side
- [ ] 5b: the last range bar is visible
- [ ] 3c: zero-gap events do not overlap
- [ ] Switch note away and back; edit a block in Live Preview; nothing duplicates
- [ ] Export to PDF: acceptable
