# Name each Case from the Cube State, not from the search

A Learn Solve step's Case is described by looking at the Cube State before the step, in separate code from the search that picks the Moves. This keeps the search of ADR 0003 and still lets every Stage say what the beginner is looking at. The risk is that a Case name and the chosen algorithm drift apart, so tests must check, for every Case that can occur, that the step's Moves resolve it.
