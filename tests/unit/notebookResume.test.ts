import { describe, expect, it } from "vitest";
import { watchingHref, cinemaNoteLink, catalogueReadingHref } from "../../src/ui/pages/notebookResume";
describe("resume destinations", () => {
  it("separates publisher, studio, legacy and private sources", () => {
    expect(watchingHref("peppa-muddy-puddles")).toBe("/cinema?episode=peppa-muddy-puddles");
    expect(watchingHref("studio-map")).toBe("/cinema?episode=studio-map");
    expect(watchingHref("vid-0001")).toBe("/watch/vid-0001");
    expect(watchingHref("local-abc-12345")).toBeNull();
  });
  it("renders only known publisher episode timestamps", () => {
    const prefix="/cinema?episode=peppa-muddy-puddles&t=";
    expect(cinemaNoteLink(prefix+"12.5")?.href).toBe(prefix+"12.5");
    for(const tag of [prefix+"-1",prefix+"172801",prefix+"NaN",prefix+"3&redirect=x",prefix+"2\n","https://example.com","/cinema?episode=unknown&t=1"]) expect(cinemaNoteLink(tag)).toBeNull();
  });
  it("never puts personal reading text into a URL", () => {
    expect(catalogueReadingHref("story","paste:personal")).toBeNull();
    expect(catalogueReadingHref("what_if","whatif-001")).toBe("/what-if?id=whatif-001");
    expect(catalogueReadingHref("story","pilot-ser-01-ch03")).toBe("/stories/pilot-ser-01-ch03");
  });
});
