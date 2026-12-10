(function initPackingSolver(root, factory) {
  const api = factory();
  root.PackingSolver = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function buildPackingSolver() {
  "use strict";

  const EPSILON = 1e-7;
  const ALL_ROTATIONS = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0]
  ];

  function roundKey(value) {
    return Math.round(value * 1e6) / 1e6;
  }

  function dimensionKey(dimensions) {
    return dimensions.map(roundKey).join("×");
  }

  function createOrientations(itemDimensions, rotationMode) {
    const permutations = rotationMode === "fixed"
      ? [[0, 1, 2]]
      : rotationMode === "upright"
        ? [[0, 1, 2], [1, 0, 2]]
        : ALL_ROTATIONS;

    const seen = new Set();
    const orientations = [];

    permutations.forEach((indices) => {
      const dimensions = indices.map((index) => itemDimensions[index]);
      const key = dimensionKey(dimensions);
      if (seen.has(key)) return;
      seen.add(key);
      orientations.push({
        indices,
        dimensions,
        key
      });
    });

    return orientations;
  }

  function addClearance(orientations, clearance) {
    return orientations.map((orientation) => ({
      ...orientation,
      effectiveDimensions: orientation.dimensions.map((dimension) => dimension + clearance)
    }));
  }

  function quickGridForDimensions(dimensions, orientations) {
    let best = {
      count: 0,
      orientationIndex: -1,
      repetitions: [0, 0, 0]
    };

    orientations.forEach((orientation, orientationIndex) => {
      const repetitions = dimensions.map((dimension, axis) => {
        const cell = orientation.effectiveDimensions[axis];
        const clearance = Math.max(0, cell - orientation.dimensions[axis]);
        return cell > EPSILON ? Math.floor((dimension + clearance + EPSILON) / cell) : 0;
      });
      const count = repetitions[0] * repetitions[1] * repetitions[2];

      if (count > best.count) {
        best = {
          count,
          orientationIndex,
          repetitions
        };
      }
    });

    return best;
  }

  function leafNode(orientationIndex, repetitions, count) {
    if (count <= 0) {
      return {
        type: "empty",
        count: 0
      };
    }

    return {
      type: "leaf",
      count,
      orientationIndex,
      repetitions: repetitions.slice()
    };
  }

  function splitNode(axis, cut, first, second, count) {
    return {
      type: "split",
      count,
      axis,
      cut,
      first,
      second
    };
  }

  function candidateCuts(dimensions, orientations, axis, maxCuts) {
    const length = dimensions[axis];
    const cutMap = new Map();

    orientations.forEach((orientation) => {
      const cell = orientation.effectiveDimensions[axis];
      if (cell <= EPSILON) return;
      const maximum = Math.floor((length + EPSILON) / cell);

      for (let repetition = 1; repetition <= maximum; repetition += 1) {
        const position = repetition * cell;
        const reversePosition = length - position;
        [position, reversePosition].forEach((cut) => {
          if (cut > EPSILON && length - cut > EPSILON) {
            cutMap.set(roundKey(cut), roundKey(cut));
          }
        });
      }
    });

    const scored = [];
    cutMap.forEach((cut) => {
      const firstDimensions = dimensions.slice();
      const secondDimensions = dimensions.slice();
      firstDimensions[axis] = cut;
      secondDimensions[axis] = length - cut;

      const firstGrid = quickGridForDimensions(firstDimensions, orientations);
      const secondGrid = quickGridForDimensions(secondDimensions, orientations);
      scored.push({
        cut,
        score: firstGrid.count + secondGrid.count
      });
    });

    scored.sort((first, second) => {
      if (second.score !== first.score) return second.score - first.score;
      return Math.abs(length / 2 - first.cut) - Math.abs(length / 2 - second.cut);
    });

    return scored.slice(0, maxCuts);
  }

  function solvePacking(outerDimensions, itemDimensions, options) {
    const config = options || {};
    const clearance = Math.max(0, Number(config.gap) || 0);
    const rotationMode = config.rotationMode || "full";
    const budgetMs = Math.max(10, Number(config.budgetMs) || 180);
    const maxStates = Math.max(30, Number(config.maxStates) || 620);
    const maxCutsPerAxis = Math.max(1, Number(config.maxCutsPerAxis) || 6);
    const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    const deadline = startedAt + budgetMs;
    const baseOrientations = createOrientations(itemDimensions, rotationMode);
    const orientations = addClearance(baseOrientations, clearance);
    const cache = new Map();
    let states = 0;
    let timedOut = false;

    if (
      outerDimensions.some((dimension) => !Number.isFinite(dimension) || dimension <= 0) ||
      itemDimensions.some((dimension) => !Number.isFinite(dimension) || dimension <= 0) ||
      orientations.length === 0
    ) {
      return {
        count: 0,
        tree: { type: "empty", count: 0 },
        orientations,
        purePlans: [],
        bestSingle: null,
        timedOut: false,
        states: 0,
        elapsedMs: 0
      };
    }

    const minimumItemVolume = Math.min(
      ...orientations.map((orientation) => (
        orientation.dimensions[0] *
        orientation.dimensions[1] *
        orientation.dimensions[2]
      ))
    );

    function now() {
      return typeof performance !== "undefined" ? performance.now() : Date.now();
    }

    function solveRegion(dimensions) {
      const key = dimensions.map(roundKey).join("|");
      if (cache.has(key)) {
        return cache.get(key);
      }

      states += 1;
      const grid = quickGridForDimensions(dimensions, orientations);
      let best = leafNode(grid.orientationIndex, grid.repetitions, grid.count);

      if (best.count <= 0) {
        cache.set(key, best);
        return best;
      }

      const volumeBound = Math.floor(
        (dimensions[0] * dimensions[1] * dimensions[2]) / minimumItemVolume + EPSILON
      );

      if (best.count >= volumeBound) {
        cache.set(key, best);
        return best;
      }

      if (states >= maxStates || now() >= deadline) {
        timedOut = true;
        cache.set(key, best);
        return best;
      }

      const branches = [];
      for (let axis = 0; axis < 3; axis += 1) {
        const cuts = candidateCuts(dimensions, orientations, axis, maxCutsPerAxis);
        cuts.forEach((candidate) => {
          if (candidate.score < best.count && branches.length >= maxCutsPerAxis * 2) {
            return;
          }
          branches.push({
            axis,
            cut: candidate.cut,
            score: candidate.score
          });
        });
      }

      branches.sort((first, second) => second.score - first.score);

      for (let index = 0; index < branches.length; index += 1) {
        if (states >= maxStates || now() >= deadline) {
          timedOut = true;
          break;
        }

        if (best.count >= volumeBound) {
          break;
        }

        const branch = branches[index];
        const firstDimensions = dimensions.slice();
        const secondDimensions = dimensions.slice();
        firstDimensions[branch.axis] = branch.cut;
        secondDimensions[branch.axis] = dimensions[branch.axis] - branch.cut;

        const first = solveRegion(firstDimensions);
        const second = solveRegion(secondDimensions);
        const count = first.count + second.count;

        if (count > best.count) {
          best = splitNode(branch.axis, branch.cut, first, second, count);
        }
      }

      cache.set(key, best);
      return best;
    }

    const mixedTree = solveRegion(outerDimensions);
    const purePlans = [];
    const seenPure = new Set();

    orientations.forEach((orientation, orientationIndex) => {
      const repetitions = outerDimensions.map((dimension, axis) => {
        const cell = orientation.effectiveDimensions[axis];
        const clearance = Math.max(0, cell - orientation.dimensions[axis]);
        return Math.floor((dimension + clearance + EPSILON) / cell);
      });
      const count = repetitions[0] * repetitions[1] * repetitions[2];
      if (count <= 0 || seenPure.has(orientation.key)) return;
      seenPure.add(orientation.key);
      purePlans.push({
        count,
        tree: leafNode(orientationIndex, repetitions, count),
        orientationIndex
      });
    });

    purePlans.sort((first, second) => second.count - first.count);
    const bestSingle = purePlans[0] || null;

    return {
      count: mixedTree.count,
      tree: mixedTree,
      orientations,
      purePlans,
      bestSingle,
      timedOut,
      states,
      elapsedMs: now() - startedAt
    };
  }

  function collectLeaves(tree, orientations, origin) {
    const baseOrigin = origin || [0, 0, 0];
    const leaves = [];

    function visit(node, offset) {
      if (!node || node.count <= 0 || node.type === "empty") return;

      if (node.type === "leaf") {
        leaves.push({
          node,
          orientation: orientations[node.orientationIndex],
          origin: offset
        });
        return;
      }

      if (node.type === "split") {
        visit(node.first, offset);
        const secondOrigin = offset.slice();
        secondOrigin[node.axis] += node.cut;
        visit(node.second, secondOrigin);
      }
    }

    visit(tree, baseOrigin);
    return leaves;
  }

  function aggregateOrientations(tree, orientations) {
    const aggregate = new Map();
    const leaves = collectLeaves(tree, orientations);

    leaves.forEach(({ node, orientation }) => {
      const current = aggregate.get(orientation.key) || {
        key: orientation.key,
        dimensions: orientation.dimensions,
        count: 0,
        leaves: 0
      };
      current.count += node.count;
      current.leaves += 1;
      aggregate.set(orientation.key, current);
    });

    return Array.from(aggregate.values()).sort((first, second) => second.count - first.count);
  }

  function aggregateOrientationsLimited(tree, orientations, targetCount) {
    const aggregate = new Map();
    const leaves = collectLeaves(tree, orientations);
    const limit = Math.max(0, Math.min(Number(targetCount) || 0, tree.count));
    let previousTotal = 0;

    leaves.forEach(({ node, orientation }) => {
      const nextTotal = previousTotal + node.count;
      const visibleCount = Math.max(0, Math.min(limit, nextTotal) - previousTotal);

      if (visibleCount > 0) {
        const current = aggregate.get(orientation.key) || {
          key: orientation.key,
          dimensions: orientation.dimensions,
          count: 0,
          leaves: 0
        };
        current.count += visibleCount;
        current.leaves += 1;
        aggregate.set(orientation.key, current);
      }

      previousTotal = nextTotal;
    });

    return Array.from(aggregate.values()).sort((first, second) => second.count - first.count);
  }

  function getPackedExtent(tree, orientations, clearance) {
    const extent = [0, 0, 0];
    const leaves = collectLeaves(tree, orientations);
    const gap = Math.max(0, Number(clearance) || 0);

    leaves.forEach(({ node, orientation, origin }) => {
      orientation.effectiveDimensions.forEach((cellDimension, axis) => {
        const usedSpan = (
          (node.repetitions[axis] - 1) * cellDimension +
          orientation.dimensions[axis]
        );
        extent[axis] = Math.max(extent[axis], origin[axis] + usedSpan);
      });
    });

    return extent;
  }

  function localBoxFromIndex(leaf, localIndex) {
    const nx = leaf.node.repetitions[0];
    const ny = leaf.node.repetitions[1];
    const plane = nx * ny;
    const xIndex = localIndex % nx;
    const yIndex = Math.floor(localIndex / nx) % ny;
    const zIndex = Math.floor(localIndex / plane);
    const position = leaf.origin.map((coordinate, axis) => {
      const step = leaf.orientation.effectiveDimensions[axis];
      const repetition = [xIndex, yIndex, zIndex][axis];
      return coordinate + repetition * step;
    });

    return {
      position,
      dimensions: leaf.orientation.dimensions.slice(),
      orientationKey: leaf.orientation.key,
      orientationIndex: null
    };
  }

  function sampleBoxes(tree, orientations, options) {
    const config = options || {};
    const maxBoxes = Math.max(1, Number(config.maxBoxes) || 900);
    const targetCount = Math.max(0, Math.min(Number(config.targetCount) || tree.count, tree.count));
    const leaves = collectLeaves(tree, orientations).map((leaf, index) => ({
      ...leaf,
      orientationIndex: index
    }));

    if (targetCount <= 0 || leaves.length === 0) {
      return {
        boxes: [],
        total: tree.count,
        targetCount,
        shown: 0,
        truncated: false
      };
    }

    const cumulative = [];
    let runningTotal = 0;
    leaves.forEach((leaf) => {
      runningTotal += leaf.node.count;
      cumulative.push(runningTotal);
    });

    const boxTotal = Math.min(targetCount, runningTotal);
    const resultLimit = Math.min(maxBoxes, boxTotal);
    const indices = [];

    if (boxTotal <= resultLimit) {
      for (let index = 0; index < boxTotal; index += 1) {
        indices.push(index);
      }
    } else {
      const lastIndex = boxTotal - 1;
      for (let index = 0; index < resultLimit; index += 1) {
        const ratio = resultLimit === 1 ? 0 : index / (resultLimit - 1);
        indices.push(Math.round(ratio * lastIndex));
      }
    }

    function findLeafIndex(linearIndex) {
      let low = 0;
      let high = cumulative.length - 1;

      while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (linearIndex < cumulative[middle]) {
          high = middle;
        } else {
          low = middle + 1;
        }
      }

      return low;
    }

    const boxes = indices.map((linearIndex) => {
      const leafIndex = findLeafIndex(linearIndex);
      const previousTotal = leafIndex === 0 ? 0 : cumulative[leafIndex - 1];
      const box = localBoxFromIndex(leaves[leafIndex], linearIndex - previousTotal);
      box.orientationIndex = leaves[leafIndex].orientationIndex;
      return box;
    });

    return {
      boxes,
      total: tree.count,
      targetCount: boxTotal,
      shown: boxes.length,
      truncated: boxes.length < boxTotal
    };
  }

  function countLeaves(tree) {
    if (!tree || tree.count <= 0 || tree.type === "empty") return 0;
    if (tree.type === "leaf") return 1;
    return countLeaves(tree.first) + countLeaves(tree.second);
  }

  return {
    createOrientations,
    solvePacking,
    collectLeaves,
    aggregateOrientations,
    aggregateOrientationsLimited,
    getPackedExtent,
    sampleBoxes,
    countLeaves,
    dimensionKey
  };
});
