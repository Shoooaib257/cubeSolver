# Cube Solver

A website that solves 2x2 and 3x3 cubes. Scan the cube with your camera or paint the stickers, pick a Short Solve or a Learn Solve, and follow the moves on a 3D cube. The Learn solve names the situation at each step ("two top edges show yellow, forming an L") and keeps the pieces it talks about bright on the 3D cube. In the Learn solve you can switch on "Try it yourself" to pick each move yourself and get scored; playback also has a speed slider and arrow keys. You can also type a scramble instead of painting, and copy the moves or a share link (the link holds the cube and solve kind, never the moves). There is also a Cube of the Day with a result to share, a Case drill for the last layer, moves read aloud, a view that follows the moving face, and the moves to set up any cube on a real solved one. Everything runs in the browser.

It can be installed to a home screen and works offline once it has been opened online.

There are four views, each with its own address: Solve, a Timer with saved times and averages, an Algorithm Sheet for the last layer, and the Case Drill. The bare address shows an opening page.

## Run it

```bash
npm install
```

```bash
npm run dev
```

`npm test` runs the cube logic tests. `npm run build` writes the static site to `dist/`.

## How to hold the cube

On a 3x3, hold the yellow centre on top and the green centre facing you (so orange is on the right and white is underneath). A 2x2 can be held any way, as long as it stays that way; the solution finishes with yellow on top and green in front.

## Where things are

- `src/cube/model.js` – stickers and moves
- `src/cube/scan.js` – reads a Cube State from pictures of its sides
- `sw-plugin.js`, `src/update.js` – offline use and new versions
- `public/` – icons, link preview and app manifest
- `src/cube/validate.js` – checks that a painted cube can exist
- `src/cube/short.js` – Short Solve, using [cubing.js](https://github.com/cubing/cubing.js) (MPL-2.0 or GPL-3.0-or-later)
- `src/cube/learn.js` – Learn Solve, the layer-by-layer method
- `src/cube/timer.js` – averages, penalties and saved times
- `src/cube/algorithms.js` – the setups behind the Algorithm Sheet
- `src/components/` – the views, the Net, the 3D cube and Playback

Terms are defined in [CONTEXT.md](CONTEXT.md); decisions are in [docs/adr](docs/adr).
