import { expect, it } from "vitest";
import { HanPathDatabase } from "@db/hanpathDb";
import { exportBackup, importBackup } from "@db/backup";
import { readStudioCue, readStudioShelf, saveStudioPlace } from "@domain/cinema/studioResume";
import { studioChapters } from "@domain/cinema/studio";
it("restores per-chapter Studio cues and latest chapter into a fresh synthetic profile", async () => {
  const name="studio_transfer_"+crypto.randomUUID();
  const from=new HanPathDatabase(name+"_a"), into=new HanPathDatabase(name+"_b");
  try {
    for (const ch of studioChapters) for (const cue of ch.cues) {
      await saveStudioPlace(ch.id,cue.id,from);
      expect(await readStudioCue(ch.id,from)).toBe(cue.id);
    }
    await saveStudioPlace("studio-ticket","line-3",from);
    await saveStudioPlace("studio-photo","bridge-name",from);
    await saveStudioPlace("studio-map","invalid",from);
    await saveStudioPlace("local","line-1",from);
    const portable=JSON.parse(JSON.stringify(await exportBackup(from)));
    expect(await readStudioShelf(into)).toBeUndefined();
    await importBackup(portable,into);
    expect(await readStudioShelf(into)).toBe("studio-photo");
    expect(await readStudioCue("studio-ticket",into)).toBe("line-3");
    expect(await readStudioCue("studio-photo",into)).toBe("bridge-name");
    expect(await readStudioCue("local",into)).toBeUndefined();
  } finally { await from.delete(); await into.delete(); }
});
