import { describe, it, expect } from "vitest";
import { describeVoice, readVoiceWav } from "@domain/audio/voicePractice";

function wav(freq:number) {
  const rate=16000,n=rate/2,bytes=new ArrayBuffer(44+2*n),v=new DataView(bytes);
  const tag=(x:number,s:string)=>Array.from(s).forEach((c,i)=>v.setUint8(x+i,c.charCodeAt(0)));
  tag(0,"RIFF");v.setUint32(4,bytes.byteLength-8,true);tag(8,"WAVE");tag(12,"fmt ");
  v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);
  v.setUint32(28,2*rate,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,"data");v.setUint32(40,n*2,true);
  for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.round(12000*Math.sin(2*Math.PI*freq*i/rate)),true);
  return bytes;
}
describe("local voice practice",()=>{
  it("decodes actual PCM and normalizes pitch against this take, not an ideal voice",()=>{
    for (const hz of [160,185,200,245,320]){
      const {samples,rate}=readVoiceWav(wav(hz)); const trace=describeVoice(samples,rate);
      expect(trace.seconds).toBe(.5);expect(Math.abs(trace.medianHz! - hz)).toBeLessThan(2);
      expect(trace.relative.filter(x=>x!==null).length).toBeGreaterThan(10);
      expect(trace.relative.every(x=>x===null||Math.abs(x)<.25)).toBe(true);
    }
  });
  it("returns no contour on silence and rejects malformed or oversized headers",()=>{
    const silent=readVoiceWav(wav(0)); expect(describeVoice(silent.samples,silent.rate).medianHz).toBeNull();
    const bad=wav(200);new DataView(bad).setUint32(40,0xffffffff,true);expect(()=>readVoiceWav(bad)).toThrow();
    expect(()=>readVoiceWav(new ArrayBuffer(20))).toThrow();
  });
});
