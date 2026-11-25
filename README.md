<div align="center">

# Cellular Weight-Space Programming
### Divisible Agency in a 1,058-Weight Neural Cellular Automaton

**Arash Moaddel** · **Ashkan Moaddel** · **Nina Uller**
<br>
ibiLAB · Luleå University of Technology

[🌐 **Online demo**](https://cellular-wsp-divisible-agency.onrender.com) &nbsp;·&nbsp;
[📄 **Article**](https://comp-minds-research.onrender.com/blob/blob.html) &nbsp;·&nbsp;
[🧠 **Network view**](https://cellular-wsp-divisible-agency.onrender.com/viz/) &nbsp;·&nbsp;
[📝 **Citation**](#-citation)

</div>

---

An AI agent (Claude Opus 5.5, in Claude Code) programmed the weights of a neural cellular automaton directly in weight space, with no training, no data and no gradient descent. The network is a standard neural-cellular-automaton rule (a 3 × 3 convolution followed by two 1 × 1 layers), applied identically in every cell, and only **1,058 of its 47,083 numbers are non-zero**. Each cell sees nothing but its own twelve registers and those of its eight neighbours, yet the grid behaves like a small creature: a yellow blob that smells food through a maze, walks to it, stretches into single file to squeeze through a gap, eats, grows, and explores when there is nothing to smell. No cell is told where the food or the body is, and each blob cell decides for itself whether to move, so there is no "the blob" to cut: **slice the body in two and each half sets off for the food nearest it**. Everything in this repository runs in the browser, computed from those weights.

<p align="center"><img src="assets/blob-network-tour.gif" width="100%" alt="Tour of the 3D network view: one cell's network, unit by unit, while the blob moves through its world"><br>
<sub><b>Inside one cell.</b> The 3D network view: every unit and weight of the cell's rule, animated while the blob moves through its world. <a href="assets/blob-network-tour.mp4">MP4</a></sub></p>

## ✨ Key results

| | |
|---|---|
| 🔢 **Size** | **1,058** non-zero weights of 47,083 numbers (12 channels, 224 + 96 hidden units, of which 213 + 59 are used) |
| 🎯 **Goal seeking** | **29 / 29** piles reached, in open rooms and mazes, at a median of **2.0** periods (of 48 steps) per square of route |
| ✂️ **Divisible** | the halves of a cut bar ate the pile nearest them in **12 / 12** cases |
| 🔄 **Goal switching** | a newly painted, nearer pile was eaten first in **41 / 44** runs; the turn came a median of 3 periods after the paint, as the field's spread of four squares a period predicts |
| ⚖️ **Mass conservation** | **0** cells lost or gained without eating, in **456** behaviour runs and three long runs of up to 1,500 periods |
| 🧭 **Exploring** | with nothing to eat, a one-cell blob covered **29%** of an empty room against **12%** for a random walker with the same number of moves |
| 🌫️ **Noise** | piles eaten on time at every noise level up to σ = 0.05 on every register update, with no cell lost |
| ⚠️ **Limits** | bodies of six or more cells keep coming apart; the nearest pile by route always wins, whatever its size; every cell must step on the same clock |

Nothing was trained. Every non-zero weight belongs to a named part of the program: the world, the clock, the field, the trail, the value of a square, the decision, the follow rule, the handover and eating.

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

The weights, the program and the demos were produced by **Claude Opus 5.5** (Anthropic), working as a coding agent in Claude Code, which programmed the weight space directly.

## 📝 Citation

If you use this work, please cite:

```bibtex
@misc{moaddel2026blob,
  title  = {{Divisible Agency Emerges in a 1,058-Weight Neural Cellular Automaton Programmed Directly by an AI Agent}},
  author = {Moaddel, Arash and Moaddel, Ashkan and Uller, Nina},
  year   = {2026},
  month  = nov,
  note   = {Blog post, ibiLAB, Copenhagen},
  url    = {https://comp-minds-research.onrender.com/blob/blob.html}
}
```

## 🙏 Acknowledgements

The 3D view uses [three.js](https://threejs.org/).
