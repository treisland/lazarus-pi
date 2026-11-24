export const EVIDENCE_STATES=['Unreviewed','Reported','Documented','Interpretation','Open question'];

export function markEvidence(record,{status=record.status,designation='keep'}){
 record.status=status;
 if(status==='Unreviewed'||designation==='exclude')delete record.markedEvidence;
 else if(designation==='include')record.markedEvidence=true;
}
