import React from "react";
import { cleanup, render, screen, act } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ErrorNotebookPage } from "@ui/pages/ErrorNotebookPage";
import { AdaptiveToday } from "@domain/adaptiveLearning/AdaptiveToday";
import { db } from "@db/hanpathDb";

vi.mock("@ui/components/PlaybookQuickDrawer",()=>({PlaybookQuickDrawer:()=>null}));
vi.mock("@db/hanpathDb",async(importOriginal)=>{
  const mod=await importOriginal<typeof import("@db/hanpathDb")>();
  return {...mod,db:new mod.HanPathDatabase("hanpath-adaptive-ui-fixture")};
});
const issue={id:"err-standalone",module:"writing" as const,category:"measure_word" as const,hskLevel:2 as const,originalInput:"一个书",correctedAnswer:"一本书",explanationVi:"Dùng 本 để đếm sách.",relatedKnowledgeId:"v-178",relatedKnowledgeLabel:"本",occurrences:3,detectedAt:"2025-01-01T00:00:00Z",nextReviewAt:"2025-01-01T00:00:00Z",status:"open" as const};
beforeEach(async()=>{
  vi.stubGlobal("fetch",vi.fn(async()=>new Response("[]",{status:200})));
  await db.errors.put(issue);
});
afterEach(async()=>{cleanup();vi.unstubAllGlobals();await db.errors.delete(issue.id);});
describe("adaptive tutor into actual error notebook",()=>{
  it("opens the observed error's transfer questions from its recommendation",async()=>{
    render(<MemoryRouter initialEntries={["/"]}><Routes><Route path="/" element={<AdaptiveToday duration={15} level={2}/>}/><Route path="/errors" element={<ErrorNotebookPage/>}/></Routes></MemoryRouter>);
    const next=await screen.findByRole("link",{name:"Thiếu hoặc sai lượng từ"});
    expect(next.getAttribute("href")).toBe("/errors?entry=err-standalone");
    await act(async()=>next.click());
    expect(await screen.findByRole("heading",{name:"Khắc phục lỗi lượng từ và số đếm tiếng Trung"})).toBeVisible();
    expect(screen.getByRole("button",{name:"Kiểm tra bài chuyển hóa"})).toBeDisabled();
  });
  it("does not substitute a different learner error for a missing entry",async()=>{
    render(<MemoryRouter initialEntries={["/errors?entry=unknown"]}><ErrorNotebookPage/></MemoryRouter>);
    await screen.findByText("Dùng 本 để đếm sách.");
    expect(screen.queryByRole("button",{name:"Kiểm tra bài chuyển hóa"})).toBeNull();
  });
});
