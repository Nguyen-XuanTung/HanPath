import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { normalizeCurriculumV3Lesson } from "../../src/infrastructure/data/curriculumV3";

test("all HSK4 chapters carry the authored reorder pieces and an attainable model answer into the player", () => {
  const level = JSON.parse(readFileSync("public/data/curriculum/v3/hsk4.json","utf8"));
  expect(level.lessons).toHaveLength(15);
  for (const source of level.lessons) {
    const authored = source.sections.find((s:{kind:string})=>s.kind==="practice").content.tasks.find((x:{kind:string})=>x.kind==="sentenceReorder");
    const normalized = normalizeCurriculumV3Lesson(source).sections.find(s=>s.kind==="practice")!.exercises.find(e=>e.pieces);
    expect(normalized?.pieces).toEqual(authored.pieces);
    expect(normalized?.answer).toBe(authored.answerZh);
    const answer = authored.answerZh.replace(/[\p{P}\s]/gu, "");
    const ordered = [...authored.pieces].sort((a:string,b:string)=>answer.indexOf(a)-answer.indexOf(b));
    expect(ordered.join("")).toBe(answer);
  }
});
