#!/usr/bin/env node
// jsbooks 경전 대응(content/_data/correspondences.json) → 모악아카이브 엔진 PUT /v1/parallels 페이로드.
// 이관안 D5(2026-12-08 보고서 5절, 오너 승인). 한 번 넣는 일회성 자료지만, 다시 만들어도 같은 결과가 나오게 둔다.
//
//   node scripts/build-engine-parallels.mjs [--out <파일.json>]     기본 출력: 표준 출력
//
// 위치 표기(엔진 README '경전 대응' 끝 표기): 문장 위치만 넘기고 절은 엔진이 찾는다.
//   cheonjigaebyeokgyeong#1-1-3  → cheonji@-#1-1-3   (엔진이 cheonji@-:1.1.3#1-1-3 으로 풂)
//   donggokbiseo#1-1-752         → donggok@-#1-1-752 (엔진이 donggok@-:1.244#1-1-752 로 풂 — 그 문장이 든 절)
// 상태: curator(사람이 고름) → origin 'human'(엔진이 approved), ai → origin 'engine'(엔진이 pending).
// 근거: evidence = {source:'jsbooks-correspondences', model:'bge-m3', similarity} — source·model 은 본문 머리에서 엔진이 붙인다.
// 되돌리기: 운영 links 에서 tenant='shared' AND matcher='parallel' AND json_extract(evidence,'$.source')='jsbooks-correspondences' 인 줄.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const SOURCE = "jsbooks-correspondences";
export const MODEL = "bge-m3";
export const CURATOR_BY = "jsbooks-curator";

const WORKS = { cheonjigaebyeokgyeong: "cheonji", donggokbiseo: "donggok" };

/** 'donggokbiseo#1-1-752' → 'donggok@-#1-1-752' */
export function toEnd(ref) {
  const m = /^([a-z0-9-]+)#([\w.-]+)$/.exec(ref);
  if (!m) throw new Error(`위치 표기를 읽을 수 없음: ${ref}`);
  const work = WORKS[m[1]];
  if (!work) throw new Error(`엔진 작품이 정해지지 않은 경전: ${m[1]}`);
  return `${work}@-#${m[2]}`;
}

/** correspondences.json(양방향 키) → 쌍 목록(id 하나에 한 쌍, 천지개벽경 쪽을 from) */
export function buildPayload(corr) {
  const byId = new Map();
  for (const list of Object.values(corr)) for (const m of list) if (!byId.has(m.id)) byId.set(m.id, m);
  const pairs = [];
  for (const id of [...byId.keys()].sort()) {
    const m = byId.get(id);
    if (m.status !== "active") continue; // 지금은 모두 active — 숨긴 것(hidden 등)은 옮기지 않는다
    // id = '<출처 slug>-<anchor>__<대상 slug>-<anchor>' 의 앞쪽이 원래 출처(천지개벽경)
    const fwd = id.startsWith(`${m.source_slug}-${m.source_anchor}__`);
    const [from, to] = fwd ? [m.source, m.target] : [m.target, m.source];
    if (m.origin !== "curator" && m.origin !== "ai") throw new Error(`알 수 없는 origin '${m.origin}' (${id})`);
    const p = { from: toEnd(from), to: toEnd(to), origin: m.origin === "curator" ? "human" : "engine", similarity: m.similarity };
    if (p.origin === "human") p.by = CURATOR_BY;
    pairs.push(p);
  }
  return { source: SOURCE, model: MODEL, pairs };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = new URL("..", import.meta.url);
  const corr = JSON.parse(readFileSync(new URL("content/_data/correspondences.json", root), "utf8"));
  const payload = buildPayload(corr);
  const human = payload.pairs.filter((p) => p.origin === "human").length;
  const json = JSON.stringify(payload, null, 2) + "\n";
  const i = process.argv.indexOf("--out");
  if (i > 0) writeFileSync(process.argv[i + 1], json);
  else process.stdout.write(json);
  console.error(`pairs ${payload.pairs.length} (human ${human}, engine ${payload.pairs.length - human})`);
}
