const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { TASKS } = require("../lib/tasks");

describe("TASKS data integrity", () => {
  it("contains exactly 48 tasks", () => {
    assert.equal(TASKS.length, 48);
  });

  it("every task has required fields: id, skill, category, prompt, system_prompt", () => {
    for (const task of TASKS) {
      assert.ok(task.id && typeof task.id === "string", `Task missing id`);
      assert.ok(task.skill && typeof task.skill === "string", `Task ${task.id} missing skill`);
      assert.ok(task.category && typeof task.category === "string", `Task ${task.id} missing category`);
      assert.ok(task.prompt && typeof task.prompt === "string", `Task ${task.id} missing prompt`);
      assert.ok(task.system_prompt && typeof task.system_prompt === "string", `Task ${task.id} missing system_prompt`);
    }
  });

  it("all task IDs are unique", () => {
    const ids = TASKS.map((t) => t.id);
    const unique = new Set(ids);
    assert.equal(unique.size, ids.length, `Duplicate task IDs found`);
  });

  it("tasks cover all 6 skill types", () => {
    const skills = new Set(TASKS.map((t) => t.skill));
    const expected = ["dep_sel", "code_gen", "api_integration", "infra", "research", "workflow_auto"];
    for (const skill of expected) {
      assert.ok(skills.has(skill), `Missing skill type: ${skill}`);
    }
  });

  it("skill types have expected counts: 10, 8, 8, 8, 8, 6", () => {
    const counts = {};
    for (const task of TASKS) {
      counts[task.skill] = (counts[task.skill] || 0) + 1;
    }
    assert.equal(counts.dep_sel, 10, "dep_sel should have 10 tasks");
    assert.equal(counts.code_gen, 8, "code_gen should have 8 tasks");
    assert.equal(counts.api_integration, 8, "api_integration should have 8 tasks");
    assert.equal(counts.infra, 8, "infra should have 8 tasks");
    assert.equal(counts.research, 8, "research should have 8 tasks");
    assert.equal(counts.workflow_auto, 6, "workflow_auto should have 6 tasks");
  });

  it("every task prompt is at least 20 characters long", () => {
    for (const task of TASKS) {
      assert.ok(
        task.prompt.length >= 20,
        `Task ${task.id} prompt too short (${task.prompt.length} chars)`
      );
    }
  });
});
