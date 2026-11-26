const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const page = { selection: [], on() {}, off() {} };
const context = vm.createContext({
  __html__: "",
  figma: {
    currentPage: page,
    showUI() {},
    ui: {},
    on() {},
    variables: { getVariableByIdAsync: async () => ({ name: "Brand/Ink" }) },
  },
});
vm.runInContext(fs.readFileSync("dist/code.js", "utf8"), context);
test("reference OKLCH values for sRGB primaries and neutrals", () => {
  for (const [rgb, expected] of [
    [
      [1, 1, 1],
      [1, 0],
    ],
    [
      [0, 0, 0],
      [0, 0],
    ],
    [
      [0.5, 0.5, 0.5],
      [0.59818, 0],
    ],
    [
      [1, 0, 0],
      [0.62796, 0.25768, 29.23],
    ],
    [
      [0, 1, 0],
      [0.86644, 0.29483, 142.5],
    ],
    [
      [0, 0, 1],
      [0.45201, 0.31321, 264.05],
    ],
  ]) {
    const components = context
      .rgbToOklch(...rgb)
      .slice(6, -1)
      .split(" ");
    expected.forEach((v, i) =>
      assert.ok(
        Math.abs(Number(components[i]) - v) < (i === 2 ? 0.02 : 0.00002),
      ),
    );
    if (!expected[1]) assert.equal(components[2], "none");
  }
});
test("keeps stroke opacity, variable names and gradient stop opacity", async () => {
  const black = { r: 0, g: 0, b: 0 };
  const catches = await context.inspectLayer({
    name: "Border",
    fills: [
      { type: "SOLID", visible: false, color: black },
      {
        type: "GRADIENT_LINEAR",
        opacity: 0.5,
        gradientStops: [{ position: 0, color: { ...black, a: 0.5 } }],
      },
    ],
    strokes: [
      {
        type: "SOLID",
        color: black,
        opacity: 0.2,
        boundVariables: { color: { id: "ink" } },
      },
    ],
  });
  assert.equal(catches.length, 2);
  assert.equal(catches[0].alpha, 0.25);
  assert.equal(catches[1].variable, "Brand/Ink");
  assert.equal(catches[1].values.css, "rgb(0 0 0 / 20%)");
  assert.equal(catches[1].values.hex.toLowerCase(), "#00000033");
  assert.notEqual(catches[0].identity, catches[1].identity);
});
