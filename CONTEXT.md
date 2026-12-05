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
_Avoid_: Scanning, input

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
