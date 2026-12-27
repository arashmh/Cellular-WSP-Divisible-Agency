<div align="center">

# Basal Agency in Cellular Automata
### Self-Organizing Collectives Reveal Unexpected Behavioral Competencies

**Arash Moaddel** · **Ashkan Moaddel** · **Nina Uller**
<br>
ibiLAB · Luleå University of Technology

[🌐 **Online demo**](https://cellular-wsp-divisible-agency.onrender.com) &nbsp;·&nbsp;
[📄 **Article**](https://comp-minds-research.onrender.com/blob/blob.html) &nbsp;·&nbsp;
[🔬 **Behavioral gallery**](https://comp-minds-research.onrender.com/blob/lab.html) &nbsp;·&nbsp;
[🧠 **Network view**](https://cellular-wsp-divisible-agency.onrender.com/viz/) &nbsp;·&nbsp;
[📝 **Citation**](#-citation)

</div>

---

Identical cells following purely local rules—with no central controller and no representation of a global self—give rise to unprogrammed collective behaviors, from goal-driven fission and parallel foraging to single-neuron clinical syndromes. The network is a standard neural-cellular-automaton rule (a 3 × 3 convolution followed by two 1 × 1 layers), applied identically in every cell, with **954 functionally active weights** (1,058 non-zero of 47,083 total; 104 vestigial dead-end units). Each cell sees nothing but its own twelve registers and those of its eight neighbours, yet the collective smells food through a maze, walks to it, stretches into single file to squeeze through a gap, eats, grows, and explores when there is nothing to smell. **Slice the body in two—or drop a competing food pile mid-chase—and each piece hunts independently.** Everything in this repository runs in the browser, computed directly from those weights.

<p align="center"><img src="assets/blob-network-tour.gif" width="100%" alt="Tour of the 3D network view: one cell's network, unit by unit, while the blob moves through its world"><br>
<sub><b>Inside one cell.</b> The 3D network view: every unit and weight of the cell's rule, animated while the blob moves through its world. <a href="assets/blob-network-tour.mp4">MP4</a></sub></p>

## ✨ Key findings

| Finding | Summary |
|---|---|
| 🔢 **Architecture** | **954 functionally active weights** (1,058 non-zero of 47,083 total; 104 vestigial dead-end units), 12 channels, 48-step synchronous clock (`U→D→L→R`), exact mass conservation by construction |
| ✂️ **Goal-induced fission** | Dropping a competing food pile mid-chase slices a moving `2×6` collective along a curved 7-tile Voronoi fission ridge without cutting; **3 / 3 (100%)** `3×3` mid-squeeze doorway trials sever their neck inside the 1-cell pore to harvest both piles simultaneously |
| 📈 **Mitosis beats optimal TSP** | Crossing the critical cohesion size (`Nc ≈ 6`) triggers colonial mitosis that beats the `134`-period optimal indivisible single-body TSP lower bound by **1.37×** (`2×2`, `98p`) and **1.89×** (`4×4`, `71p`) via parallel harvesting |
| 🔄 **Live rerouting & fast prey** | Survives sequential mid-run wall slams with zero register resets (`t = 132`) and intercepts orbital prey moving up to **`v = 4.0 cells/period`** (**8×** the blob's `0.5` motor ceiling) via interior chord-cutting, failing only above the `4.0` wavefront speed (`v = 6.0`) |
| 🔁 **1-neuron curable deadlocks** | Automated search over 76 procedural worlds uncovers 4 permanent period-2 deadlocks (`5.3%`); silencing a single neuron (**`L2#23: glow`**) instantly cures **3 / 4** (`t = 31, 35, 41`), separating computational compulsion from steric jamming (Trial 39) |
| 🩹 **Autotomy, PFF & chimeras** | Paralyzing 1–2 internal cells (`GO = 0`) triggers **8 / 8 (100%)** autonomous autotomy; bilateral front-corner paralysis *accelerates* arrival by **`Δt = −2`** periods (enhancing paradoxical functional facilitation); `Fast (MV=1)`/`Slow (MV=3)` chimeras self-sort (`+1.31` cells lead vs. `+0.13` null) |
| 🧠 **Single-neuron clinical syndromes** | Intact achieves **`4 / 4`** radial-maze alternation; **`L2#5 = 0`** (*Trail Amnesia*) collapses alternation to **`1 / 4`** with 100% intact food taxis, **`L2#18,19 = 0`** (*Anosmia*) abolishes food taxis with 100% intact exploration, and **`L2#34 = 0`** induces *Left Hemineglect* (`250/250p` confined to right hemifield) |
| 🧱 **Phase cliffs & learning limit** | Discontinuous solid-jamming cliff at **`COH = DIG = 80`** (`2.0× STEP`), exact 1-cell **Cognitive Light Cone** cliff at **`d = 500 → 501`**, noise tolerance up to `σ = 0.05` (phantom eating at `σ ≥ 0.07`), `p = 0.999` clock fragility (`11p`), and **`0%` habituation** to a non-consumable blinking decoy |

Every non-zero weight belongs to a named circuit module: world, clock, field, trail, worth, decide, follow, handover, and eating—allowing every behavioral phenomenon and pathology above to be traced directly to individual neurons.

## 🕹️ Demos

| | Page | What it does |
|---|---|---|
| 🧠 | [`viz/`](viz/) | **Inside one cell, in 3D.** The cell's network drawn from its weights (input, 3 × 3 gather, two hidden layers, outputs and residual update), each unit labelled with the program part it belongs to, beside a blob walking a maze. Orbit, zoom, click a node for a plain-language explanation. |
| 🟨 | [`blob/`](blob/) | **Play with the blob.** A 31 × 31 maze, a pile of food and a 2 × 2 blob, run live by the 1,058-weight automaton. Paint walls, ground, food or more blob, rub part of it out, add noise, and inspect any cell: its neighbourhood, what it decides this step, its twelve registers and the units that fire. |
| ✂️ | [`behaviour/`](behaviour/) | **Cut it, tempt it, crowd it.** Recorded behaviour runs: a blob cut in pieces, a pile painted behind it, two or three piles, several blobs, walls, gaps and dead ends, and exploring with nothing to eat. **Run it live** loads any run into the engine, which reproduces it exactly and lets you paint onto it. |

`index.html` is a hub page that links to all three.

## 🚀 Run locally

No build step and no dependencies: the pages are static files (the 3D view loads three.js from jsDelivr). Serve the folder and open the hub:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

## 📁 Repository layout

```
.
├── index.html               hub page: links to the three demos
├── js/
│   ├── automaton.js         the automaton's step in plain JavaScript, from its non-zero weights (window.BlobCA)
│   ├── blog.js              the live demo (window.BlobBlog): the blob's world, painting tools, cell inspector
│   └── behavior.js          the behaviour replays (window.BehaviorBlog), with "run it live"
├── models/
│   ├── model-data.js        the blob automaton: 1,058 non-zero weights of 47,083
│   └── model-graph.js       the blob automaton as a full graph model (every tensor), for the 3D view
├── blob/index.html          demo: play with the blob
├── behaviour/
│   ├── index.html           demo: the behaviour experiments
│   └── behavior-data.js     the recorded runs, one frame per period
├── viz/index.html           the 3D network view (three.js)
└── assets/                  the hub's network-view image, favicon
```

## 👥 Authors

- **Arash Moaddel**, PhD
- **Ashkan Moaddel**, PhD student, Luleå University of Technology
- **Nina Uller**, ibiLAB

## 📝 Citation

If you use this work, please cite:

```bibtex
@misc{moaddel2026blob,
  title  = {{Basal Agency in Cellular Automata: Self-Organizing Collectives Reveal Unexpected Behavioral Competencies}},
  author = {Moaddel, Arash and Moaddel, Ashkan and Uller, Nina},
  year   = {2026},
  month  = nov,
  note   = {Blog post, ibiLAB, Copenhagen},
  url    = {https://comp-minds-research.onrender.com/blob/blob.html}
}
```

## 🙏 Acknowledgements

The 3D view uses [three.js](https://threejs.org/).
