# tdorffer.com rebuild: Phase 1 plan

Status: **for Tomás's review. Nothing is built yet.** Tokens are in `design/tokens.json`, rules in `DESIGN.md`, inventory and decisions in `DESIGN_LOG.md`. This file holds the wireframes, the storyboard, the copy and the self-review.

Contents: 1. The page in one paragraph, 2. Wireframes, 3. Storyboard, 4. Copy, 5. Review against the brief, 6. Budgets, 7. Milestones, 8. What I need from you

---

## 1. The page in one paragraph

The first screen is the banner, live: two blue plates on grey; in the left one the Rodero heart as halftone dots, beating at 60 bpm, its aorta poking out of the plate's top edge and a few dots dripping off the bottom onto the blue band; in the right one, in Ice, the name (its width beats with the heart) and "I teach physics to neural networks." Scrolling, the heart's plate grows to fill the screen and the camera dives through the wall into the fibres, then pulls back to an MRI plane and its motion field, and then the heart drains: 2,048 dots land on a grid and become the collocation points of a PINN you can train and draw on. Then the 3D world ends and the page turns ordinary and fast: four demo plates on grey, three case studies, about and CV on white paper, and contact back on a blue plate, where the email is the one big thing and the heart sits small and calm.

Legend for the wireframes: `╭╮╰╯` rounded corners are plates (the only rounded thing). `┌┐└┘` square corners are Paper bands, figures and buttons. `•●·` are dots drawn by data. `_text_` is an underlined link, `[ text ]` a button. Right-margin notes describe what the line is.

---

## 2. Wireframes

### 2.1 Hero (scene 1, 0–100vh)

**1440 × 900.** The banner's composition: heart plate on cols 1–7, text plate on cols 8–12, edge margin and gutter in the banner's proportions. The heart's canvas covers the whole viewport (it's `aria-hidden`), so the aorta can break the plate's top edge (those dots turn Plate blue on Mist) and the drips can fall onto the band.

```
┌ 1440 × 900 ──────────────────────────────────────────────────────────────────────────────────────┐
│  Tomás Erdmannsdörffer                                        Demos  Work  About  Contact  CV     │ header on Mist, Ink, step −1
│                                       •••                                                         │ aorta breaks the edge
│  ╭────────────────────────────────────•••────────────╮ ╭─────────────────────────────────────╮  │
│  │                         ••••••••••••••••           │ │                                     │  │
│  │                    ••••••••••••••••••••••••••      │ │  Tomás Erdmannsdörffer              │  │ name: step 3, wdth 62↔75 on the beat
│  │                  •••••••●●●●●●●●•••••••••••••      │ │                                     │  │
│  │                 ••••●●●●●●●●●●●●●●●●•••••••••      │ │  I teach physics                    │  │ h1: step 7, display, Ice
│  │                  ••●●●●●●●●●●●●●●●●●●●••••••       │ │  to neural networks.                │  │
│  │                    ••●●●●●●●●●●●●●●●••••••         │ │                                     │  │
│  │                       •••●●●●●●●●●••••             │ │  I'm an ML engineer in Santiago,    │  │ body, Ice, ≤ 40ch here
│  │                          ••••••••••                │ │  Chile, and I build physics-        │  │
│  │                            •  • ••                 │ │  informed neural networks for       │  │
│  │  The average adult heart, from 19 CT scans.        │ │  heart mechanics.                   │  │ caption: Ice, step −1
│  │  Click it; it's simulated.   60 bpm   _Pause_      │ │                                     │  │ readout: tabular; Pause (WCAG 2.2.2)
│  ╰───────────────────────────────────•──•──•─────────╯ │  [ See the demos ]   _Read the CV_  │  │
│                                      •  •  •           ╰─────────────────────────────────────╯  │
│  · · · · · · · · · · · · · · · · · · ·•· · · · · · · · · · · · · · · · · · · · · · · · · · · ·  │ halftone band, SVG tile
│  • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • •  │ Signal dots on Mist, growing
│  ███████████████████████████████████████████████████████████████████████████████████████████████ │ solid Signal strip; drips land here
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
  The heart's hit area is a DOM element over its projected box: focusable, role=slider, touch-action: pan-y.
  Until the 3D chunk arrives, the plate shows the AVIF poster of this exact frame (the LCP candidate along with the h1).
```

**390 × 844.** The banner stacked: heart plate (40svh), then the text plate. The caption says "Tap" on touch screens.

```
┌ 390 × 844 ─────────────────────────┐
│ Tomás Erdmannsdörffer         Menu │ Menu expands the nav in place
│                ••                  │
│ ╭──────────────••─────────────────╮│
│ │         •••••••••••••           ││ heart plate, 40svh
│ │      ••••●●●●●●●●●•••••         ││
│ │     •••●●●●●●●●●●●●●●•••        ││
│ │       ••●●●●●●●●●●●•••          ││
│ │          •••●●●●•••             ││
│ │ The average adult heart, from   ││ caption, step −1
│ │ 19 CT scans. Tap it. 60 bpm     ││
│ ╰─────────────────•──•──•─────────╯│
│ ╭─────────────────•──•────────────╮│
│ │ Tomás Erdmannsdörffer           ││ step 2
│ │ I teach physics                 ││ h1: step 4 (44px), 3 lines
│ │ to neural                       ││
│ │ networks.                       ││
│ │ I'm an ML engineer in Santiago, ││ 18px, 4 lines
│ │ Chile, and I build physics-     ││
│ │ informed neural networks for    ││
│ │ heart mechanics.                ││
│ │ [ See the demos ]  _Read the CV_││
│ ╰─────────────────────────────────╯│
│ · • • ●●████████████████████████████│ band, 36px on phones
└────────────────────────────────────┘
  768: same stack; heart plate 46svh; text plate 2 columns (h1 left, intro + CTAs right).
```

### 2.2 The dive (scene 2, 100–220vh)

The heart plate's inset and corners go to 0 (CSS scroll-driven), so the screen is Plate; the text plate has scrolled away above. Text sits in a left column; dots that would pass under it fade out.

```
┌ 1440 × 900 ──────────────────────────────────────────────────────────────────────────────────────┐
│                                                  ••••••••••••••••••••••••••••••••••••••            │ full-bleed Plate
│  A heart is a pump                         •••••••••••••••••         ••••••••••••••••••••          │ h2: step 5, Ice
│  made of fibres.                         •••••••••••••                   •••••••••••••••••        │
│                                         ••••••••••••      (camera)        ••••••••••••••••        │ dots part around
│  Its muscle cells are wound in           ••••••••••••••                  •••••••••••••••••         │ the camera's path
│  sheets around the ventricles. When        •••••••••••••••••        •••••••••••••••••••           │
│  they shorten together, the wall                 ••••••••••••••••••••••••••••••••••••              │ body: cols 1–5, Ice
│  thickens, the base pulls down …                                                                   │
│  ┌──────────────────────────┐                                                                      │
│  │ Lower, 1669 (tinted)     │  Richard Lower drew the fibres on the heart's                        │ figure: 4 cols
│  └──────────────────────────┘  surface in 1669 …                                                   │
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
```

```
┌ 390 × 844 ─────────────────────────┐
│      ••••••••••••••••••••••        │ heart: top 55%
│   •••••••••        •••••••••       │
│  ••••••     (cam)     •••••••      │
│   •••••••••        •••••••••       │
│      ••••••••••••••••••••••        │
│                                    │ dots fade out below 55%
│ A heart is a pump                  │ h2: step 3
│ made of fibres.                    │
│ Its muscle cells are wound in      │ body, 6 lines
│ sheets around the ventricles. …    │
│ ┌────────┐ Richard Lower drew the  │ figure 1/3 width
│ └────────┘ fibres … 1669 …         │
└────────────────────────────────────┘
```

### 2.3 The fibres (scene 3, 220–380vh)

Inside the left-ventricular wall. Fibres are dot trails; as the camera moves from the outside of the wall to the inside, their angle turns and the readout follows the field's own angle at the camera's depth.

```
┌ 1440 × 900 ──────────────────────────────────────────────────────────────────────────────────────┐
│        ╲ ╲ ╲ ╲ ╲ ╲ ╲ ╲ ╲ ╲ ╲ ╲ ╲      trails of dots; their angle turns as the camera goes in     │
│  −60° outside,      • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • •         │ h2: step 5
│  +80° inside.         • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • •           │
│                     • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • •         │
│  Through the thickness of the wall,                                                                │
│  the fibres turn by about 140 degrees …                          Helix angle                       │ readout: step 3,
│                                                                  −24°                              │ tabular figures
│  ┌───────────────────┐                                           Outside ••••••●······ Inside      │ depth gauge, in dots
│  │ Pettigrew, 1860   │  James Bell Pettigrew dissected …                                           │
│  └───────────────────┘  Run the pointer through the fibres; they comb flat and spring back.       │ caption, hover devices only
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
```

```
┌ 390 × 844 ─────────────────────────┐
│ • • • • • • • • • • • • • • • • •  │
│  • • • • • • • • • • • • • • • •   │ trails: top 50%
│ • • • • • • • • • • • • • • • • •  │
│              Helix angle   −24°    │ readout over the text zone's top edge
│              Outside ••●···· Inside│
│ −60° outside,                      │ h2: step 3
│ +80° inside.                       │
│ Through the thickness of the wall, │
│ the fibres turn by about 140 …     │
│ ┌────────┐ James Bell Pettigrew …  │
│ └────────┘                         │
└────────────────────────────────────┘
```

### 2.4 Images to motion (scene 4, 380–500vh)

The camera pulls back out. A four-chamber plane cuts the heart (dots in front of it are cut away); on the plane, the cine MRI is redrawn as halftone dots; displacement arrows are short dot comets. Dragging the base along the long axis scrubs the beat (see `DESIGN_LOG.md`, decision 11).

```
┌ 1440 × 900 ──────────────────────────────────────────────────────────────────────────────────────┐
│                                           ╱‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾╱                           │
│  From images                             ╱  ● ● • • · · • • ● ●  ↘   ╱     MRI drawn in dots      │ h2: step 5
│  to motion.                     ••••••  ╱  ●  ↓ • ·  ·  · • ↓  ●    ╱ ••••                         │ ↘ = dot comets
│                               •••••••• ╱  ● • • · · · · • • ● ↙   ╱ ••••••                         │
│  From February to August 2026 I was   ╱‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾╱ •••••                          │
│  a visiting researcher in Federica       ••••••••••••••••••••••••••                                │
│  Caforio's group at the University       ↕  base: drag toward the apex                             │ drag handle (focusable)
│  of Graz …                                                                                         │
│  A cine MRI: four chambers in one slice, drawn in dots. Drag the base toward the apex;             │ caption
│  that's systole. MRI: Doregan, Wikimedia Commons, CC BY-SA 4.0, redrawn in dots.                   │ credit
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
```

```
┌ 390 × 844 ─────────────────────────┐
│        ╱‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾╱  ••     │ plane + heart: top 50%
│  •••  ╱ ● • · · · • ●  ↘ ╱ ••••    │
│ •••• ╱ ● ↓ · · · ↓ ●    ╱ •••      │
│     ╱‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾╱            │
│        ↕ base                      │
│ From images                        │
│ to motion.                         │
│ From February to August 2026 I was │
│ a visiting researcher in …         │
│ A cine MRI … Drag the base …       │ caption + credit
└────────────────────────────────────┘
```

### 2.5 The drain (scene 5, 500–580vh)

The drip becomes a downpour. Every dot leaves the heart on its own gravity arc; 2,048 of them land on a grid facing the camera; the rest fall through the bottom edge.

```
┌ 1440 × 900 ──────────────────────────────────────────────────────────────────────────────────────┐
│                                         ••••••••••                                                 │
│  Every dot on this page                • • • ••• • •          the heart empties downward            │ h2: step 5
│  was a sample point.                   •  •  •  •   •                                              │
│                                         •   •   •    •                                             │
│  Here's what they're for. …             •  •    •  •                                               │
│                                           ●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●            │ 2,048 land
│                                           ●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●            │ on a 64 × 32 grid
│                                           ●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●            │
│                                         •    •    •    •    •    •    the rest fall through        │
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
```

```
┌ 390 × 844 ─────────────────────────┐
│        • • ••• • •                 │
│       •  •  •  •   •               │ falling
│     ●●●●●●●●●●●●●●●●●●●●●●●●       │ 1,152 land (48 × 24)
│     ●●●●●●●●●●●●●●●●●●●●●●●●       │
│      •    •    •    •    •         │
│ Every dot on this page             │ h2: step 3
│ was a sample point.                │
│ Here's what they're for. …         │
└────────────────────────────────────┘
```

### 2.6 PINN Playground (scene 6, 580–700vh)

The grid is the collocation set in the x–t plane. Dot size is the PDE residual at that point, shrinking as the network trains. Above the grid, a row of dots draws the current u(x, t) at a sweeping t. The bottom row (t = 0) is where you draw your own starting wave.

```
┌ 1440 × 900 ──────────────────────────────────────────────────────────────────────────────────────┐
│  PINN Playground                       u(x, 0.42)   • • • ••••••                                   │ h2: step 5
│                                                    •           •••• • • • • • •                    │ slice of u, dots
│  A small network learns Burgers'      t = 1   ● ● ● ● • • • · · · · · · · · · · • • ● ● ●          │
│  equation with no data at all: its            ● ● ● • • · · · · · · · · · · · · · • • ● ●          │ dot size = |residual|
│  loss is the equation itself,                 ● ● • • · · · · · · · · · · · · · · · • • ●          │
│  checked at every dot. …               t = 0  ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○           │ draw row (touch-action: none)
│                                               x = −1                                 x = 1         │ axis labels, step −1
│  Step 1,240        Loss 3.1 × 10⁻³                                                                 │ readouts: step 2
│  [ Train ]  [ Draw a starting wave ]  _Reset_                                                      │
│  _Open the PINN demo_                                                                              │
│  Draw something steep; shocks are where PINNs struggle.                                            │ caption
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
```

```
┌ 390 × 844 ─────────────────────────┐
│ u(x, 0.42)  • • •••••• • •         │
│ ● ● ● • • · · · · · · · • • ● ●    │ grid 48 × 24: top 45%
│ ● ● • • · · · · · · · · · • • ●    │
│ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○    │ draw row
│ PINN Playground                    │
│ A small network learns …           │
│ Step 1,240    Loss 3.1 × 10⁻³      │
│ [ Train ] [ Draw a starting wave ] │
│ _Reset_   _Open the PINN demo_     │
└────────────────────────────────────┘
```

After 700vh the full-bleed plate takes its corners and margins back and slides away, and Mist returns: the 3D world is over. The canvas stops rendering.

### 2.7 Demos (on Mist)

Four plates, each shaped by what it shows, with one sentence beside or below it. Each canvas is 2D, starts only when on screen, and sits over an AVIF poster of itself.

```
┌ 1440 ─────────────────────────────────────────────────────────────────────────────────────────────┐
│  Four more demos, running in your browser.                                                         │ h2: step 4, Ink on Mist
│  No server and nothing recorded: each is a solver or a model running on your machine.             │
│                                                                                                    │
│  ╭────────────────────────────────────────────────────────╮                                       │
│  │ the 24 passages as a wall of small text; the four     │  Ask Research                         │ h3: step 2, Ink
│  │ retrieved for a sample question brighten to Ice, the  │  Ask anything about the 24 passages   │
│  │ rest stay Halftone                    cols 1–8, 16:9  │  I keep from scientific-ML papers …   │
│  ╰────────────────────────────────────────────────────────╯  _Open Ask Research_                  │
│                                                                                                    │
│  FNO vs. Solver                  ╭─────────────────────────────────────────────────────────────╮  │
│  One Burgers problem, two        │ solver    ••••••••••••••••••••  step 412 of 1,000           │  │ two race strips
│  methods: …                      │ operator  ●  one call                                       │  │ cols 5–12, 3:1
│  _Open FNO vs. Solver_           ╰─────────────────────────────────────────────────────────────╯  │
│                                                                                                    │
│  ╭───────────────────────────╮                                                                     │
│  │ dye in Ice on Plate,      │  Fluid Playground                                                   │ square, cols 1–5
│  │ stirred by two slow       │  Jos Stam's stable fluids in plain JavaScript; drag across          │
│  │ emitters and your drag    │  the plate to stir it.                                              │
│  ╰───────────────────────────╯  _Open the Fluid Playground_                                        │
│                                                                                                    │
│  ╭───────────────────────────────────────────────────────────────────────────────────────────────╮│
│  │ the loss surface as dot contours, top down; four trails told apart by dot size and spacing,  ││ full width, 2.4:1
│  │ each labelled at its head:   SGD •·•·•·      Momentum ●●●●●●●●●●      RMSProp ••••   Adam ◦◦ ││
│  ╰───────────────────────────────────────────────────────────────────────────────────────────────╯│
│  Optimizer Race    SGD, momentum, RMSProp and Adam start from one point …   _Open the Optimizer Race_│
└────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

```
┌ 390 ───────────────────────────────┐
│ Four more demos, running in your   │ h2: step 3
│ browser.                           │
│ No server and nothing recorded: …  │
│ ╭────────────────────────────────╮ │
│ │ text wall              4:3     │ │
│ ╰────────────────────────────────╯ │
│ Ask Research                       │
│ Ask anything about the 24 …        │
│ _Open Ask Research_                │
│ ╭────────────────────────────────╮ │
│ │ solver ••••••••  operator ●  2:1│ │
│ ╰────────────────────────────────╯ │
│ FNO vs. Solver …                   │
│ ╭────────────────────────────────╮ │
│ │ fluid                   1:1    │ │
│ ╰────────────────────────────────╯ │
│ Fluid Playground …                 │
│ ╭────────────────────────────────╮ │
│ │ optimizer trails        4:3    │ │
│ ╰────────────────────────────────╯ │
│ Optimizer Race …                   │
└────────────────────────────────────┘
```

### 2.8 Selected work (Paper)

A full-width white band, no radius. Text on the left, figure on the right, every entry the same way round (no zig-zag). The number lives inside a sentence, in weight 600.

```
┌ 1440, Paper ──────────────────────────────────────────────────────────────────────────────────────┐
│  Three projects and their numbers.                                       h2: step 4, heading, Ink  │
│                                                                                                    │
│  WarpPINN-Fiber                           ┌─────────────────────────────────────────────────┐     │ h3: step 2
│  Visiting research, University of Graz,   │ figure: TODO, a result of yours, Ink on Paper    │     │
│  2026.                                    │                                                 │     │
│  Cine MRI shows the heart moving, not     │                                                 │     │
│  the fibres that move it. [method]        └─────────────────────────────────────────────────┘     │
│  [Result sentence with **the number**.]   caption, Muted                                          │
│  _Read the WarpPINN-Fiber case study_                                                             │
│                                                                                                    │
│  Smaller PINNs for Carbopol flow          ┌─────────────────────────────────────────────────┐     │
│  …                                        └─────────────────────────────────────────────────┘     │
│  Parameter Golf                           ┌─────────────────────────────────────────────────┐     │
│  …                                        └─────────────────────────────────────────────────┘     │
└────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

```
┌ 390, Paper ────────────────────────┐
│ Three projects and their numbers.  │
│ WarpPINN-Fiber                     │
│ Visiting research, University of   │
│ Graz, 2026.                        │
│ ┌────────────────────────────────┐ │
│ │ figure                         │ │
│ └────────────────────────────────┘ │
│ Cine MRI shows the heart moving …  │
│ [Result with **the number**.]      │
│ _Read the WarpPINN-Fiber case study│
│ … two more                         │
└────────────────────────────────────┘
```

### 2.9 About (Paper, same band)

```
┌ 1440 ─────────────────────────────────────────────────────────────────────────────────────────────┐
│  About                                                                    h2: step 4               │
│  ( 64px )   I came to machine learning through scientific computing, and most of what I've         │ letter: cols 2–8, ≤ 66ch
│  avatar     done since is about making neural networks respect the physics they approximate.       │
│             …                                                                                      │
│             Tomás, Santiago, Chile                                                                 │
└────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

```
┌ 390 ───────────────────────────────┐
│ About                              │
│ (64px avatar)                      │
│ I came to machine learning through │
│ scientific computing, …            │
│ Tomás, Santiago, Chile             │
└────────────────────────────────────┘
```

### 2.10 CV (Paper, same band)

A two-column list: dates (Muted, tabular) and entries. No line, no bullets, no dots: dots are reserved for data.

```
┌ 1440 ─────────────────────────────────────────────────────────────────────────────────────────────┐
│  Where I've been.                                                         h2: step 4               │
│                                                                                                    │
│  Feb to Aug 2026    Visiting researcher                                                            │ dates cols 1–3
│                     University of Graz, Federica Caforio's group                                   │ entries cols 4–10
│                     PINN architectures for cardiac mechanics in JAX: …                             │
│  Since 2025         MSc in Engineering, PUC Chile, advised by Francisco Sahli                      │
│  …                                                                                                 │
│  Day to day: Python, PyTorch, JAX, CUDA … Also: JavaScript, C and C++, SQL, …                      │
│  _Download the CV (PDF, 84 KB)_                                                                    │
└────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

```
┌ 390 ───────────────────────────────┐
│ Where I've been.                   │
│ Feb to Aug 2026                    │ dates above entries
│ Visiting researcher                │
│ University of Graz, …              │
│ Since 2025                         │
│ MSc in Engineering, PUC Chile …    │
│ …                                  │
│ _Download the CV (PDF, 84 KB)_     │
└────────────────────────────────────┘
```

### 2.11 Contact and the end of the page

Back on a plate. The email is the one large element, set at the largest scale step that fits the plate (container queries). The heart returns small, at 60 bpm, rendered by the same renderer into a sub-rectangle of the canvas (no second context). Credits sit inside the plate in Ice. The page ends like the banner: halftone band into a Signal strip.

```
┌ 1440 ─────────────────────────────────────────────────────────────────────────────────────────────┐
│  ╭─────────────────────────────────────────────────────────────────────────────────────────────╮  │
│  │  Write to me.                                                       ••••••                   │  │ step 2, Periwinkle
│  │                                                                   ••●●●●••   small heart     │  │
│  │  terdmannsdorffer@gmail.com                                        ••●●••    at 60 bpm       │  │ email: up to step 7, Ice
│  │                                                                      ••                      │  │
│  │  _GitHub_   _LinkedIn_   _CV (PDF)_                                                          │  │
│  │                                                                                              │  │
│  │  © 2026 Tomás Erdmannsdörffer. Heart: Rodero et al. 2021 … CC BY 4.0. MRI: …   _Back to top_ │  │ credits: Ice, step −1
│  ╰─────────────────────────────────────────────────────────────────────────────────────────────╯  │
│  · · · • • • • ● ● ● ██████████████████████████████████████████████████████████████████████████  │ end band
└────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

```
┌ 390 ───────────────────────────────┐
│ ╭────────────────────────────────╮ │
│ │ Write to me.           •••     │ │
│ │                       ••●●••   │ │
│ │ terdmannsdorffer@gmail.com     │ │ step 1 (22.5px) fits 318px at wdth 62
│ │ _GitHub_ _LinkedIn_ _CV (PDF)_ │ │
│ │ © 2026 … credits, 7 lines      │ │
│ ╰────────────────────────────────╯ │
│ · • • ●●███████████████████████████│
└────────────────────────────────────┘
```

### 2.12 404

Zero JS apart from 300 bytes: the button spikes the line once, then goes home (straight home under reduced motion).

```
┌ 1440 ─────────────────────────────────────────────────────────────────────────────────────────────┐
│  Tomás Erdmannsdörffer                                                                             │
│  ╭─────────────────────────────────────────────────────────────────────────────────────────────╮  │
│  │                                                                                             │  │
│  │  • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • • •  │  │ a flat ECG in dots (inline SVG)
│  │                                                                                             │  │
│  ╰─────────────────────────────────────────────────────────────────────────────────────────────╯  │
│  No pulse at this address.                                                h1: step 6, Ink on Mist  │
│  This page doesn't exist, or it moved when the site was rebuilt.                                   │
│  [ Defibrillate ]  takes you to the home page                                                      │
└────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

```
┌ 390 ───────────────────────────────┐
│ Tomás Erdmannsdörffer              │
│ ╭────────────────────────────────╮ │
│ │ • • • • • • • • • • • • • • •  │ │
│ ╰────────────────────────────────╯ │
│ No pulse at this                   │
│ address.                           │
│ This page doesn't exist, or it …   │
│ [ Defibrillate ]                   │
│ takes you to the home page         │
└────────────────────────────────────┘
```

### 2.13 Case-study page (Paper)

```
┌ 1440 ─────────────────────────────────────────────────────────────────────────────────────────────┐
│  Tomás Erdmannsdörffer                                        Demos  Work  About  Contact  CV      │ Mist strip
│ ┌────────────────────────────────────────────────────────────────────────────────────────────────┐ │
│ │  WarpPINN-Fiber                                                         h1: step 6, heading    │ │ Paper
│ │  Visiting research at the University of Graz, February to August 2026.                         │ │
│ │                                                                                                │ │
│ │  The problem          paragraph, ≤ 66ch                                                        │ │ h2: step 2
│ │  What I did           paragraphs; equations, if any, in MathML                                 │ │
│ │  ┌──────────────────────────────────────────────────────┐                                      │ │
│ │  │ the one figure                                       │  caption, Muted                      │ │
│ │  └──────────────────────────────────────────────────────┘                                      │ │
│ │  The result           one sentence with **the number** and how it was measured                 │ │
│ │  Links                _Paper_  _Code_  (only those that exist)                                 │ │
│ │  Next: Smaller PINNs for Carbopol flow                                                         │ │
│ └────────────────────────────────────────────────────────────────────────────────────────────────┘ │
│  ╭ compact contact plate: Write to me. + email ╮                                                   │
└────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

390: one column; figure full width; same order.

---

## 3. Storyboard

### 3.1 Scroll ranges

Phones compress scenes 2–6 by 40%; the hero keeps its full screen.

| Scene | Desktop | Phone | Text beat (sticky within its range) |
|---|---|---|---|
| 1 The plate | 0–100vh | 0–100vh | Hero text plate (normal flow; scrolls away) |
| 2 The dive | 100–220vh | 100–172vh | "A heart is a pump made of fibres." |
| 3 The fibres | 220–380vh | 172–268vh | "−60° outside, +80° inside." + readout |
| 4 Images to motion | 380–500vh | 268–340vh | "From images to motion." |
| 5 The drain | 500–580vh | 340–388vh | "Every dot on this page was a sample point." |
| 6 PINN Playground | 580–700vh | 388–460vh | "PINN Playground" + controls |
| Release | 700–740vh | 460–490vh | Plate regains corners and margins, slides up; Mist returns |

### 3.2 Scene by scene

**1. The plate.** *Camera:* 3/4 view from anterior-left, slightly above, apex down-left (the banner's pose), framed so the aorta crosses the plate's top edge. *Dots:* the 30k/80k/200k surface set; radius from N·L with a key light from the upper left; Halftone on the plate, Plate blue where they cross onto Mist (a rounded-rect test against the plate's rect, passed as a uniform). *Beat:* the kinematic model from the current site (activation front, base descent of 13% of the long axis, wall thickening, apex/base counter-twist, atria first), at 60 bpm. *Drip:* about 1% of dots, those lowest along screen-down, detach on a per-dot delay, fall on a gravity arc with a short trail of 3 ghost dots, and recycle. *Interactions:* click/tap +10 bpm, decays to 60 over ~4 s; drag (desktop) or long-press 400 ms (touch) squeezes along the drag and springs back; over 180 bpm the dots fibrillate (irregular beat, per-dot jitter) and "Defibrillate" appears beside the readout; keyboard: focus the heart, +/− (and ↑/↓) ±10 bpm, Enter squeezes. The name's width follows the beat. *Poster:* `hero-desktop.avif`, `hero-mobile.avif`.

**2. The dive.** *Plate:* inset and radius go to 0 over 60–130vh. *Camera:* dollies along the Blender path toward the left ventricle's lateral wall, 3/4 → face-on → through. *Dots:* within a radius of the camera's ray, dots are pushed outward in view space by an amount that grows as the camera nears (they part around it); the beat slows to a hold so the dive reads. *Poster:* `dive.avif`.

**3. The fibres.** *Camera:* inside the wall, moving from the outer surface to the inner along the transmural direction, looking roughly along the circumferential direction. *Dots:* the wall-trail set (dots every ~1 mm along streamlines through an LV free-wall sector, depth per dot); trails ahead of the camera are full size, those near it fade. *Readout:* the helix angle of the layer at the camera's depth, read from the field (−60° outside to +80° inside), plus a depth gauge drawn in dots. *Interaction:* pointer hover combs trails within ~40 px perpendicular to their direction, springing back (analytic: displacement × decay since the pointer last moved; no per-dot state). *Poster:* `fibres.avif`.

**4. Images to motion.** *Camera:* backs out through the endocardium into the cavity and out the base to a wider 3/4 view. *Dots:* surface set returns; dots on the viewer's side of the four-chamber plane are cut away; on the plane, a grid of dots samples the MRI video's luminance (TSL reads the video texture), so the MRI is drawn in the same halftone; displacement arrows are comets of 3–5 dots. *Interaction:* drag the base handle along the long axis, or ↑/↓, scrubbing the cardiac phase; the MRI frame and the arrows follow. *Arrows' source:* depends on your answer to question 2. *Poster:* `motion.avif`.

**5. The drain.** *Camera:* pulls back and squares up to a plane facing it. *Dots:* each dot falls on a gravity arc with its own delay (seeded by index); 2,048 (phones: 1,152) are assigned grid cells and ease from the arc to their cell; the rest fall past the bottom edge. All analytic in the vertex stage: `mix(arc(p0, t − delay), gridCell, ease(t))`. *Poster:* `drain.avif`.

**6. PINN Playground.** *Camera:* fixed, square to the grid. *Dots:* the grid; size = normalised log |residual| at that point, updated from the worker every training step (one `Float32Array` of 2,048 values, an instanced attribute); a row of dots above draws u(x, t) at a sweeping t. *Trainer:* Burgers u_t + u u_x = ν u_xx on x ∈ [−1, 1], t ∈ [0, 1], u(±1, t) = 0, ν = 0.02 (gentler than the classic 0.01/π, so it converges in under a minute), default u₀ = −sin(πx); 2→20→20→20→1 tanh, Adam, in a worker; target ≥ 30 steps/s on a mid-range laptop. *Interaction:* "Train"/"Pause", "Reset", "Draw a starting wave" turns the t = 0 row into a drawing strip (pointer y → u₀(x), smoothed and tapered to 0 at the ends), and training restarts on release. *Poster:* `pinn.avif` (a trained state).

### 3.3 Loading, detail and robustness

- **First paint:** HTML with inline CSS, the SVG band, the preloaded font and the preloaded hero poster (`fetchpriority="high"`, one per breakpoint). No JS needed to see or read anything.
- **Initial JS:** a bootstrap (< 15 KB gzip): capability check (WebGPU, else WebGL 2, else none), device tier, the loader, observers.
- **3D chunk:** imported after `load` on idle, or at the first scroll or pointer move if that comes first. If it isn't ready when the hero has been visible 2.5 s, or when the reader reaches scene 2, the loader appears in the plate: "Warming up the heart", its bpm counting from 0 toward 72, gone as soon as the first frame draws.
- **Detail:** phones 30k (80k only if the first 2 s hold 50 fps; phones never fetch 200k); desktops 80k, then 200k on idle once frame time is stable. If frame time stays above 20 ms for 2 s, step down a level. DPR clamped at 1.75.
- **Pausing:** rendering stops when the story is off screen (IntersectionObserver), when the tab is hidden, and when "Pause" is pressed. The contact heart renders only while the contact plate is on screen.
- **No WebGPU and no WebGL 2:** the story becomes a sequence of plates with posters and all the text; the PINN scene shows its poster and "Open the PINN demo". Same layout as reduced motion.
- **Reduced motion:** no flythrough, no smooth scroll, no breathing name, no drip; each scene is a poster with its text; a tap on the heart switches its dots from Halftone to Ice (and back), nothing moves.

---

## 4. Copy

Everything that will appear, section by section. `[TODO …]` marks facts I need from you. Light lines are marked *(light)*; there's at most one per section.

### Head

- Title: Tomás Erdmannsdörffer, ML engineer
- Description: ML engineer in Santiago, Chile. I build physics-informed neural networks for heart mechanics. Five demos that run in your browser.
- Console greeting: "The dots are the average adult heart from Rodero et al. 2021 (CC BY 4.0, doi.org/10.5281/zenodo.4593739). The sampled points and fibres are in /data/heart/, and the script that makes them is github.com/Terdmannsdorffer/WebPortfolio/blob/main/tools/build_heart_points.py"

### Header

Links: Tomás Erdmannsdörffer (home), Demos, Work, About, Contact, CV. Skip link: "Skip to content".

### 1. Hero

- Name: Tomás Erdmannsdörffer
- h1: I teach physics to neural networks.
- Intro: I'm an ML engineer in Santiago, Chile, and I build physics-informed neural networks for heart mechanics.
- Buttons: See the demos / Read the CV
- Plate caption: The average adult heart, from 19 CT scans. Click it; it's simulated. *(light; "Tap it" on touch screens. 19, not 20: Rodero et al. scanned 20 people and built the shape model, and so this average, from 19.)*
- Readout: 60 bpm. Pause control: Pause / Play
- Over 180 bpm: Defibrillate
- Heart's accessible name: "Simulated heart, 60 beats per minute. Press plus or minus to change the rate, Enter to squeeze it."
- Loader (only if late): Warming up the heart, 0 bpm … 72 bpm

### 2. The dive

- h2: A heart is a pump made of fibres.
- Body: Its muscle cells are wound in sheets around the ventricles. When they shorten together, the wall thickens, the base pulls down toward the apex and the whole organ wrings itself out.
- Figure caption: Richard Lower drew the fibres on the surface of the heart in 1669, in Tractatus de Corde. Wellcome Collection, CC BY 4.0, tinted.

### 3. The fibres

- h2: −60° outside, +80° inside.
- Body: Through the thickness of the wall, the fibres turn by about 140 degrees. These trails follow the fibre field that comes with this mesh, the same one a simulation of it would use. My MSc at PUC Chile, with Francisco Sahli, models these fibres with physics-informed networks.
- Readout: Helix angle −60° … +80°, read from the mesh's own fibre field. Gauge ends: Outside / Inside
- Caption (hover devices): Run the pointer through the fibres; they comb flat and spring back. *(light)*
- Figure caption: James Bell Pettigrew dissected the vortex at the apex in 1860 and drew its spirals by hand. Public domain, tinted.

### 4. Images to motion

- h2: From images to motion.
- Body: From February to August 2026 I was a visiting researcher in Federica Caforio's group at the University of Graz, and we still work together. I worked on WarpPINN-Fiber. WarpPINN (Buoso, Joyce and Kozerke, 2023) estimates how the heart moves from cine MRI with a physics-informed network; [TODO: one sentence on what WarpPINN-Fiber adds, e.g. "we gave its mechanics an anisotropic law that follows the fibres"]. All of it in JAX.
- Caption: A cine MRI of a heart with an old inferior infarct: four chambers in one slice, drawn in dots. Drag the base toward the apex; that's systole. *(light: the last sentence)*
- Arrows caption: [depends on question 2] (a) "Arrows: displacement estimated by WarpPINN-Fiber on [data]." or (b) "Arrows: displacement from optical flow on this MRI, not from the model."
- Credit: MRI: Doregan, Wikimedia Commons, CC BY-SA 4.0, redrawn in dots.

### 5. The drain

- h2: Every dot on this page was a sample point.
- Body: Here's what they're for. A physics-informed network is trained at collocation points: places where its output has to satisfy the equation. 2,048 of these dots are about to become them. *(the number is 1,152 on phones and is set by the page)*

### 6. PINN Playground

- h2: PINN Playground
- Body: A small network learns Burgers' equation with no data at all: its loss is the equation itself, checked at every dot. Each dot shrinks as the equation's error there goes to zero.
- Readouts: "Step 1,240" and "Loss 3.1 × 10⁻³"
- Buttons: Train / Pause, Draw a starting wave, Reset
- Drawing hint (while drawing): Drag along the bottom row to draw u at t = 0.
- Link: Open the PINN demo
- Caption: Draw something steep; shocks are where PINNs struggle. *(light)*

### Demos

- h2: Four more demos, running in your browser.
- Lede: No server and nothing recorded: each is a solver or a model running on your machine.
- **Ask Research.** Ask anything about the 24 passages I keep from scientific-ML papers: BM25 finds the right ones in the page, and a model you choose can answer from them. Link: Open Ask Research
- **FNO vs. Solver.** One Burgers problem, two methods: a finite-difference solver steps through time while an operator jumps straight to the answer (an exact Cole-Hopf operator, standing in for a trained FNO), and your machine times both. Link: Open FNO vs. Solver
- **Fluid Playground.** Jos Stam's stable fluids in plain JavaScript; drag across the plate to stir it. Link: Open the Fluid Playground
- **Optimizer Race.** SGD, momentum, RMSProp and Adam start from one point on the same bumpy loss surface; momentum is the one that rolls out of the first dip. Link: Open the Optimizer Race
- Ask Research page, key notice: Your key stays in this tab's memory and is gone when you reload or close it. It's only sent to the endpoint you enter.

### Selected work

- h2: Three projects and their numbers.
- **WarpPINN-Fiber.** Visiting research, University of Graz, 2026. Cine MRI shows the heart moving, not the fibres that move it. [TODO method sentence.] [TODO result sentence with one number and what it was measured against.] Link: Read the WarpPINN-Fiber case study
- **Smaller PINNs for Carbopol flow.** Undergraduate thesis, Universidad de los Andes, 2024 to 2025. A PINN surrogate of Carbopol, a non-Newtonian gel, is accurate but large. I applied distillation, pruning and quantization and measured what each costs in accuracy. [TODO: e.g. "The quantized student is N× smaller and its error rises by X."] Link: Read the case study
- **Parameter Golf.** OpenAI's open challenge, since 2025. Train the best language model that fits in 16 MB, scored in bits per byte on FineWeb. Custom tokenizers, quantized weights and small transformers, trained at home on one RTX 5060. [TODO: your best bits per byte, and the leaderboard position if you want it shown.] Link: Read the case study

### About

- h2: About
- I came to machine learning through scientific computing, and most of what I've done since is about making neural networks respect the physics they approximate.
- My undergraduate thesis at Universidad de los Andes compressed physics-informed networks for non-Newtonian flow. Since 2025 I've been doing an MSc at PUC Chile with Francisco Sahli, which took me to Federica Caforio's group in Graz from February to August 2026.
- The rest of the time I build things to find out whether they work: the demos on this page, language models under 16 MB, and a file-transfer system that still runs at a mining company.
- I'm open to ML and AI roles, remote or in Santiago: part-time while I finish the MSc, full-time after. Spanish is my first language and English my second; my German is A1.
- Sign-off: Tomás, Santiago, Chile

### CV: "Where I've been."

| When | What | Where / detail |
|---|---|---|
| Feb to Aug 2026 | Visiting researcher | University of Graz, Federica Caforio's group. PINN architectures for cardiac mechanics in JAX: anisotropic hyperelastic models of the myocardium, evaluated across cardiac views with MSE and SSIM. |
| Since 2025 | MSc in Engineering [TODO: "Engineering Sciences" (site) or "Engineering, Mechanical Engineering" (CV)?] | PUC Chile, advised by Francisco Sahli. PINNs for cardiac fibre modelling. |
| Since 2025 | Parameter Golf | Language models under 16 MB, scored in bits per byte on FineWeb. |
| Jan to Feb 2025 | DevOps intern | Citi, Chile Tech Center. Kept three legacy applications running and reworked the production CI/CD pipeline. |
| 2024 to 2025 | Undergraduate thesis | Universidad de los Andes. Distillation, pruning and quantization of PINN surrogates of Carbopol flow. |
| Sep 2024 | Turbo Files | In production at a mining company: fault-tolerant transfer of large files in fragments, in Django. |
| Sep 2023 | Course selection app [new, from your CV; keep?] | Led a team of seven; the whole university used it to plan schedules for a year. Django and React. |
| 2023 to 2024 | Teaching assistant, six courses | Universidad de los Andes, computer science. |
| Dec 2023 to Feb 2024 | AI research intern | Falabella Retail. A prototype that generates product descriptions, which continued after the internship. |
| 2020 to 2025 | BSc in Computer Science engineering | Universidad de los Andes, minor in innovation. |

- Tools: **Day to day:** Python, PyTorch, JAX, CUDA; HuggingFace and TensorFlow when a project lives there. **Also:** JavaScript, C and C++, SQL, Django, React, Docker, AWS, Linux.
- Link: Download the CV (PDF, 84 KB)

### Contact

- Write to me.
- terdmannsdorffer@gmail.com
- GitHub / LinkedIn / CV (PDF)
- Caption by the small heart: Back to 60. *(light)*
- Credits: © 2026 Tomás Erdmannsdörffer. Heart and fibres: the average four-chamber mesh of Rodero et al. 2021, Zenodo 4593739, CC BY 4.0, resampled into points. MRI: Doregan, Wikimedia Commons, CC BY-SA 4.0, redrawn in dots. Engravings: Richard Lower, 1669, Wellcome Collection, CC BY 4.0; James Bell Pettigrew, 1860, public domain; both tinted. Type: Archivo, SIL Open Font License.
- Back to top

### 404

- h1: No pulse at this address.
- Body: This page doesn't exist, or it moved when the site was rebuilt.
- Button: Defibrillate. Note beside it: takes you to the home page

### Case-study template

- h1: project name. Context line as a sentence ("Visiting research at the University of Graz, February to August 2026.")
- h2s: The problem / What I did / The result / Links
- Footer link: Next: [next case study]

---

## 5. Review against the brief

For each part I asked whether I'd produce the same thing for any other ML portfolio. Where the answer was yes, I changed it. First draft on the left, what the plan now says on the right.

| # | Part | First draft | Changed to | Why |
|---|---|---|---|---|
| 1 | Hero | Giant name on the left, 3D object on the right, headline under the name | The banner's two plates: heart plate and text plate, aorta breaking the top edge, drips falling onto the Signal band, headline the largest text, name small but beating | Giant name + 3D object is the default portfolio hero. The leaking, dripping plate is his banner and nobody else's. |
| 2 | Hero buttons | Pill primary + ghost secondary | Flat Ice rectangle + underlined link | Pills are banned; ghost buttons are template. Radius belongs to plates only. |
| 3 | Story text | Each beat's text fades in | Text scrolls natively and holds (sticky) within its range; the scene changes, not the text | Fade-up on every block is the main thing the brief replaces. |
| 4 | Fibre readout | A huge "−60°" as the scene's hero number | A step-3 readout beside a depth gauge drawn in dots, read from the field at the camera's depth | A giant number is the stat-banner move; the gauge says where you are in the wall. |
| 5 | MRI | The MRI video as a flat rectangle floating in 3D | The MRI redrawn as halftone dots on the cutting plane; arrows as dot comets | A video screen in 3D is a cliché, and it would break the one-dot-language idea. |
| 6 | Drain | All the dots rain into a grid | Exactly the collocation count lands (2,048, or 1,152 on phones); the rest fall through | An all-dot rain is a particle effect. A counted landing is the training set. |
| 7 | PINN scene | A heat map of u and a loss chart | Dot size = residual at that point, a dot slice of u, loss as a readout | Loss curves are in every ML demo; residual per collocation point is what's specific to a PINN, and it continues the dots. |
| 8 | Demos | Four equal plates in a 2×2 grid | Each plate shaped by its content (text wall, race strips, square fluid, wide surface), text beside or below accordingly | A 2×2 of equal panels is a bento grid. |
| 9 | Optimizer | Four coloured lines and a colour legend | Trails told apart by dot size and spacing, labelled at their heads | No third hue, and direct labels read better than a legend. |
| 10 | Selected work | "Selected work" heading, cards each with a big number and a small label | "Three projects and their numbers."; text + figure; the number inside a sentence in weight 600 | Stat tiles and card grids are templates; a number in a sentence says what it measures. |
| 11 | CV | A vertical line with a dot per entry | Two-column list, dates and entries, no line and no dots | The dot-on-a-line timeline is a template, and dots on this site mean data. |
| 12 | About | Photo card with a bio | His letter, shortened, with a 64px avatar | He has said big portraits are too big. |
| 13 | Contact | "Let's work together" + a form | "Write to me." small, the email large, the heart back at 60 | Banned phrase; a form adds nothing over the address. |
| 14 | Loader | A progress bar | "Warming up the heart", bpm counting toward 72, only when late | Percentage preloaders are banned; the bpm is the site's own unit. |
| 15 | Background | Dot grid over the whole page | Dots only at the bottom of the first screen and the end of the page, growing into a Signal strip | An all-over dot grid is generic "tech"; the gradient band is the banner's. |
| 16 | Header | Sticky, translucent, blurred | Not sticky, on Mist, no blur | Glassmorphism is banned; sticky chrome over a 3D story is clutter. |
| 17 | Section labels | Small labels ("Research", "Demos") above each heading | None; the heading sentence does the work | Eyebrows are banned. |
| 18 | Case-study pages | Overview / Challenge / Solution / Impact | The problem / What I did / The result / Links | The first is a consultancy template; the second is how he'd say it. |
| 19 | 404 | "Oops! Page not found" + illustration | A flat ECG in dots, "No pulse at this address.", Defibrillate | The brief's touch, in the site's own language. |
| 20 | Intro line | "ML engineer passionate about scientific machine learning" | "I'm an ML engineer in Santiago, Chile, and I build physics-informed neural networks for heart mechanics." | Banned word; the rewrite says what he builds and where. |

Conflicts inside the brief, and how the plan resolves them:

- **"These interactions and no others" vs WCAG 2.2.2.** The heart moves on its own for longer than 5 s next to other content, which AA requires to be pausable. The plan keeps one small "Pause" control in the hero caption; it stops the beat, the drip and the breathing name.
- **Focus ring "2px Signal".** Invisible on Plate (1.05:1). Ice on Plate, Signal elsewhere.
- **The MRI drag "along the long axis".** See `DESIGN_LOG.md`, decision 11.
- **The helix angle range.** The brief (and today's site) say −60° to +60°. This mesh's fibres run from −60° at the epicardium to +80° at the endocardium (Rodero et al. 2021, section 2.6, and the Zenodo record), so the heading, the body ("about 140 degrees") and the readout follow the data.
- **"From 20 CT scans".** The paper scanned 20 people and built the shape model from 19, so the caption says 19.
- **"Keep the framing protection".** It doesn't exist yet; M1 adds it. See `DESIGN_LOG.md`.
- **Equations in case studies.** One family, except MathML in the browser's math font if a case study needs an equation. No KaTeX.
- **Contact email "large".** Set at the largest step on the scale that fits, chosen with container queries, so it stays on the scale and never overflows.

---

## 6. Budgets: the plan's estimate, to be measured from M1 on

| Item | Phone | Desktop | Budget |
|---|---|---|---|
| HTML + inline CSS + SVG band | ~25 KB | ~25 KB | |
| Font (one woff2) | ~70 KB | ~70 KB | |
| Hero poster (AVIF) | ~35 KB | ~60 KB | |
| Initial JS | < 15 KB | < 15 KB | ≤ 120 KB gzip |
| 3D chunk: three/webgpu ~305 + GSAP ~45 + scene ~25 | ~375 KB | ~375 KB | after first paint |
| Surface dots | 30k ≈ 250 KB | 80k ≈ 600 KB, then 200k ≈ +1.0 MB on idle | preview ≤ 300 KB; full ≤ 2 MB |
| Wall trails, MRI video, PINN worker | ~250 KB | ~350 KB | |
| Demo posters + avatar + case-study figures (lazy) | ~180 KB | ~250 KB | |
| **Whole page, scrolled to the end** | **~1.2 MB** | **~2.75 MB** | 1.5 MB / 3 MB |

Desktop is close to its 3 MB budget. If M1's data build comes in heavier than estimated, the 200k level shrinks (say to 160k) and the log records the measured number. LCP: the h1 and the hero poster are both in the HTML, preloaded, with nothing hidden; estimated around 1.5 s on Slow 4G with 4× CPU throttling and 0.6 s on desktop. CLS: metric-matched fallbacks, the name in its fixed box, every plate and poster with explicit dimensions.

---

## 7. Milestones

- **M1:** Astro skeleton, tokens from `design/tokens.json`, the font pipeline, all content and pages (home with posters in place of 3D, case studies as MDX, demo pages ported to the same URLs and reskinned, 404), `_headers` with the framing protection, `tools/build_heart_points.py` + data + posters, README section on regenerating the data. No 3D. Meets every budget on its own.
- **M2:** the hero plate and the live heart: WebGPU/WebGL 2 dots, the beat, the drip, all heart interactions, the breathing name, the loader, detail tiers, pausing.
- **M3:** scenes 2–5 and the Blender camera path.
- **M4:** scene 6 (worker PINN), the four demo plates' live canvases, the two security fixes, re-verified.
- **M5:** polish, per-page OG images, sitemap, canonical URLs, the brand skill.

Each milestone ends with the self-check loop from the brief (four viewports, art-director critique, the `DESIGN.md` checklist, a throttled trace and Lighthouse, keyboard, reduced-motion and no-WebGL passes) and an entry in `DESIGN_LOG.md`.

---

## 8. What I need from you

1. **Case studies and numbers.** Which three (or four) can I publish, and for each, the one number, what it was measured against, a figure I can use and any links (paper, code, slides)? Candidates: WarpPINN-Fiber, the Carbopol compression thesis, Parameter Golf.
2. **Graz motion data.** Can scene 4 show a displacement field from your Graz work? If not, I'd draw the arrows from optical flow on the public MRI and label them as such, or leave the arrows out.
3. **Copy approval.** Section 4, including the factual checks marked TODO: what WarpPINN-Fiber adds; whether "we still work together" is still true; the MSc's name; whether to add the course-selection app from your CV.
