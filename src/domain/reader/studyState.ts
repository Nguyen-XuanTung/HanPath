import type { FSRSCardState } from "@domain/schemas";
export type ReaderStudyState = "unseen" | "saved" | "learning" | "reviewed" | "due";
export function readerStudyState(saved:boolean,card:Pick<FSRSCardState,"reps"|"state"|"dueAt">|undefined,now:number):ReaderStudyState {
  if(card && card.reps>0) {
    if(Date.parse(card.dueAt)<=now)return "due";
    return card.state==="review"?"reviewed":"learning";
  }
  return saved?"saved":"unseen";
}
