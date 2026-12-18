// node --test scripts/build-engine-parallels.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildPayload, toEnd } from "./build-engine-parallels.mjs";

test("위치 표기 변환", () => {
  assert.equal(toEnd("cheonjigaebyeokgyeong#1-1-3"), "cheonji@-#1-1-3");
  assert.equal(toEnd("donggokbiseo#1-1-752"), "donggok@-#1-1-752");
  assert.throws(() => toEnd("hwaeundang-silgi#3-7"));
});

test("양방향 키를 한 쌍으로, curator→human·ai→engine", () => {
  const m = { id: "cheonjigaebyeokgyeong-1-1-3__donggokbiseo-1-1-752", similarity: 0.7292, origin: "curator", status: "active" };
  const fwd = { ...m, source: "cheonjigaebyeokgyeong#1-1-3", target: "donggokbiseo#1-1-752", source_slug: "cheonjigaebyeokgyeong", source_anchor: "1-1-3" };
  const rev = { ...m, source: "donggokbiseo#1-1-752", target: "cheonjigaebyeokgyeong#1-1-3", source_slug: "donggokbiseo", source_anchor: "1-1-752" };
  const p = buildPayload({ a: [rev], b: [fwd] });
  assert.deepEqual(p.pairs, [{ from: "cheonji@-#1-1-3", to: "donggok@-#1-1-752", origin: "human", similarity: 0.7292, by: "jsbooks-curator" }]);
  assert.equal(p.source, "jsbooks-correspondences");
  assert.equal(p.model, "bge-m3");
});

test("실제 자료: 91쌍, 사람 56·AI 35, 모두 천지개벽경 → 동곡비서, 중복 없음", () => {
  const corr = JSON.parse(readFileSync(new URL("../content/_data/correspondences.json", import.meta.url), "utf8"));
  const { pairs } = buildPayload(corr);
  assert.equal(pairs.length, 91);
  assert.equal(pairs.filter((p) => p.origin === "human").length, 56);
  assert.equal(pairs.filter((p) => p.origin === "engine").length, 35);
  assert.ok(pairs.every((p) => p.from.startsWith("cheonji@-#") && p.to.startsWith("donggok@-#")));
  assert.equal(new Set(pairs.map((p) => `${p.from}|${p.to}`)).size, 91);
});
