const Solver = require("../../solver.js");

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function overlapLength(firstStart, firstLength, secondStart, secondLength) {
  return Math.max(
    0,
    Math.min(firstStart + firstLength, secondStart + secondLength) -
      Math.max(firstStart, secondStart)
  );
}

function validateBoxes(boxes, outer, tolerance) {
  boxes.forEach((box) => {
    box.dimensions.forEach((dimension, axis) => {
      if (
        box.position[axis] < -tolerance ||
        box.position[axis] + dimension > outer[axis] + tolerance
      ) {
        throw new Error(`Box exits outer container on axis ${axis}`);
      }
    });
  });

  for (let firstIndex = 0; firstIndex < boxes.length; firstIndex += 1) {
    for (let secondIndex = firstIndex + 1; secondIndex < boxes.length; secondIndex += 1) {
      const first = boxes[firstIndex];
      const second = boxes[secondIndex];
      const overlaps = [0, 1, 2].map((axis) => overlapLength(
        first.position[axis],
        first.dimensions[axis],
        second.position[axis],
        second.dimensions[axis]
      ));
      if (overlaps.every((length) => length > 1e-5)) {
        throw new Error(`Boxes overlap: ${firstIndex} and ${secondIndex}`);
      }
    }
  }
}

function run() {
  const known = Solver.solvePacking([600, 400, 400], [210, 145, 95], {
    gap: 2,
    rotationMode: "full",
    budgetMs: 900,
    maxStates: 20000,
    maxCutsPerAxis: 8
  });
  if (known.count !== 26) {
    throw new Error(`Expected known case to pack 26, received ${known.count}`);
  }

  const gapBoundary = Solver.solvePacking([402, 100, 100], [200, 90, 90], {
    gap: 2,
    rotationMode: "fixed",
    budgetMs: 50,
    maxStates: 100
  });
  if (gapBoundary.count !== 2) {
    throw new Error(`Expected two boxes with one internal gap, received ${gapBoundary.count}`);
  }

  let validatedCases = 0;
  let validatedBoxes = 0;

  for (let testIndex = 0; testIndex < 60; testIndex += 1) {
    const outer = [
      Math.round(randomBetween(180, 620)),
      Math.round(randomBetween(160, 520)),
      Math.round(randomBetween(140, 460))
    ];
    const inner = [
      Math.round(randomBetween(70, 190)),
      Math.round(randomBetween(65, 180)),
      Math.round(randomBetween(60, 170))
    ];
    const gap = Math.round(randomBetween(0, 6) * 10) / 10;
    const rotationMode = ["full", "upright", "fixed"][testIndex % 3];
    const result = Solver.solvePacking(outer, inner, {
      gap,
      rotationMode,
      budgetMs: 120,
      maxStates: 1800,
      maxCutsPerAxis: 5
    });
    const sample = Solver.sampleBoxes(result.tree, result.orientations, {
      maxBoxes: Math.max(1, result.count),
      targetCount: result.count
    });

    if (sample.shown !== result.count) {
      throw new Error(`Expected all ${result.count} boxes in compact test, received ${sample.shown}`);
    }

    validateBoxes(sample.boxes, outer, 1e-5);
    validatedCases += 1;
    validatedBoxes += sample.boxes.length;
  }

  console.log(JSON.stringify({
    knownCasePieces: known.count,
    knownCaseLeaves: Solver.countLeaves(known.tree),
    gapBoundaryPieces: gapBoundary.count,
    validatedCases,
    validatedBoxes
  }, null, 2));
}

run();
