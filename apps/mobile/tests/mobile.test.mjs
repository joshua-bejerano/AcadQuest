// Run from apps/mobile with node --import tsx --test tests/mobile.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { palette, updatePalette, statusBarStyle } from "../palette.ts";
import { previewLayout } from "../src/previewLayout.ts";
import { workspaceResults, leaderboardRows, pageMatches } from "../src/workspaceResults.ts";
import { merge } from "../src/messageHistory.ts";

test("explicit themes own status bar content, System follows the device", () => {
  for (const system of ["light", "dark"]) {
    for (const preference of ["light", "dark", "system"]) {
      updatePalette(preference, system);
      const mode = preference === "system" ? system : preference;
      assert.equal(palette.mode, mode);
      assert.equal(
        statusBarStyle(palette.mode),
        mode === "light" ? "dark" : "light",
      );
    }
  }
});

test("preview and scrollable menu stay within safe bounds at all four edges", () => {
  for (const [width, height] of [
    [300, 450],
    [370, 720],
    [700, 282],
    [1000, 1200],
  ]) {
    const area = { x: 25, y: 56, width, height };
    for (const x of [-50, 42, width - 30])
      for (const y of [-25, 235, height + 10]) {
        for (const [w, h] of [
          [160, 210],
          [390, 100],
          [800, 1500],
        ])
          for (const menuHeight of [50, 200, 800]) {
            const { scale, card, menu } = previewLayout(
              { x, y, width: w, height: h },
              area,
              menuHeight,
            );
            const left = card.left + ((1 - scale) * w) / 2;
            const top = card.top + ((1 - scale) * h) / 2;
            const epsilon = 0.0001;
            assert(scale > 0);
            for (const [l, t, r, b] of [
              [left, top, left + w * scale, top + h * scale],
              [
                menu.left,
                menu.top,
                menu.left + menu.width,
                menu.top + menu.height,
              ],
            ]) {
              assert(l >= area.x - epsilon && t >= area.y - epsilon);
              assert(
                r <= area.x + width + epsilon && b <= area.y + height + epsilon,
              );
            }
            assert(
              top + h * scale <= menu.top + epsilon ||
                menu.top + menu.height <= top + epsilon,
            );
          }
      }
  }
});

test("categories filter destinations even with ambiguous names and no query", () => {
  const room = {
    id: "r",
    name: "Lessons on design",
    members: [
      { id: "a", name: "Anna", active: true },
      { id: "b", name: "Anne", active: false },
    ],
    quizzes: [{ id: "q", title: "Lessons quiz", type: "Quiz" }],
    tasks: [],
    rewards: [],
    lessons: [
      { id: "a", title: "Test" },
      { id: "b", title: "Test draft", draft: true },
      { id: "c", title: "Test hidden", hidden: true },
    ],
  };
  const student = workspaceResults([room], false);
  assert.deepEqual(
    student.find("", "Lessons").map((item) => item.value.id),
    ["a"],
  );
  assert.equal(student.find("lessons", "Assessments")[0].value.id, "q");
  assert.equal(student.find("ann", "Grades").length, 0);
  assert.equal(
    workspaceResults([{ ...room, members: [room.members[1]] }], false).find(
      "test",
      "All",
    ).length,
    0,
  );
  const teacher = workspaceResults([room, { ...room, id: "another", lessons: [], members: [{id:"c", name:"Chris",active:true}] }], true);
  assert.equal(teacher.find("", "Students", "r").length, 2);
  assert.equal(teacher.find("chris", "Students", "r").length, 0);
  assert.equal(teacher.find("", "Grades", "r").length, 1);
  const board = { ...room, leaderboard: [{ name: "Anonymous", earned: 10 }] };
  const aliases = leaderboardRows([board], "r");
  assert.equal(pageMatches(aliases, "anna").length, 0);
  assert.equal(pageMatches(aliases, "ANON")[0].value, "0");
  assert.deepEqual(leaderboardRows([{...board, members: [room.members[1]]}], "r"), []);
  assert.equal(pageMatches(Array(15).fill(aliases[0]), "anon").length, 15);
  assert.equal(teacher.find("test", "Lessons").length, 3);
  assert.equal(teacher.find("ann", "Students").length, 2);
  assert.deepEqual(
    teacher.find("ann", "Grades").map((item) => item.value.id),
    ["a"],
  );
});

test("history merges reordered retries, socket echoes and paged messages", () => {
  const pending = {
    id: "a",
    sender: "me",
    text: "Hello",
    time: 1,
    sequence: 0,
    pending: true,
  };
  const sent = { ...pending, sequence: 3, pending: false };
  const other = { ...sent, sender: "peer", sequence: 2 };
  const first = { ...other, id: "first", sequence: 1 };
  const history = merge([pending], [sent, other]);
  assert.deepEqual(
    merge(history, [first, sent, { ...pending, failure: "timeout" }]),
    [sent, other, first],
  );
});

import { dismissSwipe, fieldOffset } from "../src/formGeometry.ts";

test("form drag requires downward travel or an intentional flick", () => {
  assert.equal(dismissSwipe(-110, 1), false);
  assert.equal(dismissSwipe(16, 2), false);
  assert.equal(dismissSwipe(50, 0.25), false);
  assert.equal(dismissSwipe(32, 1), true);
  assert.equal(dismissSwipe(90, 0), true);
});

test("focused fields stay within the form body as the keyboard resizes it", () => {
  assert.equal(fieldOffset(0, 120, 550, 460, 58), 0);
  assert.equal(fieldOffset(0, 120, 300, 460, 58), 110);
  assert.equal(fieldOffset(110, 120, 300, 350, 58), 110);
  assert.equal(fieldOffset(110, 120, 300, 81, 58), 59);
  assert.equal(fieldOffset(0, 120, 300, 121, 58), 0);
  assert.equal(fieldOffset(80, 120, 160, 100, 300), 80);
});
