# Cube Solver

A website where a person describes a scrambled cube and is shown how to solve it.

## Language

**Cube**:
A 2x2 or 3x3 twisty puzzle.
_Avoid_: Rubies, puzzle

**Sticker**:
One coloured square on a face of the Cube.
_Avoid_: Tile, facelet

**Net**:
The flat, unfolded view of all six faces.

**Painting**:
Assigning colours to the Stickers on the Net to describe a real Cube.
_Avoid_: Input

**Scan**:
Reading the Cube State from a picture of each side, taken with the camera or chosen as photos. Stickers the site is not sure of are marked for the person to check. Pictures never leave the device.

**Cube State**:
The arrangement of colours across all Stickers. It is valid only if a real Cube could reach it by turning.

**Move**:
A single turn in standard notation, such as R, U' or F2.
_Avoid_: Step, rotation

**Solution**:
The ordered Moves that take a Cube State to solved.

**Short Solve**:
A Solution found by computer search, with as few Moves as practical and no teaching.
_Avoid_: Fast mode, optimal solve

**Learn Solve**:
A longer Solution following the beginner layer-by-layer method, split into explained Stages.
_Avoid_: Tutorial

**Stage**:
A named part of a Learn Solve with its own goal, such as the first layer.

**Playback**:
Showing a Solution on a 3D Cube, one Move at a time.

**Case**:
The recognisable situation a Learn Solve step starts from, named so a beginner can spot it, such as "yellow line" or "corner on top, white facing right". Worked out from the Cube State before the step, not from the Moves chosen.
_Avoid_: Pattern, scenario

**Highlight**:
Keeping the Stickers a Case talks about bright on the 3D Cube while the rest dim.

**Scramble**:
Moves that turn a solved Cube into the Cube State to solve, whether typed by the person, chosen at random or worked out by the site. Typed Scrambles accept only the six face turns with ' and 2.
_Avoid_: Input moves

**Share Link**:
A page address that carries a Cube State and the kind of Solution, and opens with the Cube painted and the Solution ready. It never carries the Solution itself.

**Practice**:
Playback of a Learn Solve where the person picks each Move themselves and the Cube turns only when they are right. The Moves are hidden until answered, and the score counts Moves right on the first try.
_Avoid_: Quiz, test

**Cube of the Day**:
The one Scramble everyone gets on the same calendar date, solved as a Learn Solve in Practice. Only the first finish of a day counts towards the result and the streak.
_Avoid_: Daily challenge, puzzle of the day

**Case Drill**:
Naming the Case of a random last-layer step, without solving the Cube.
_Avoid_: Quiz, flashcards

**Timer**:
Timing a person solving a real Cube from a Scramble the site gives, with an optional 15-second inspection.
_Avoid_: Stopwatch

**Time**:
One recorded solve from the Timer, with any penalty: +2 or DNF (did not finish). Kept only in the person's browser.
_Avoid_: Score, result

**Algorithm Sheet**:
The list of every last-layer Case with the Moves the Learn Solve uses for it.
_Avoid_: OLL/PLL sheet (it does not cover them)
