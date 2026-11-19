import test from 'node:test';import assert from 'node:assert/strict';
import {blankProject,card,addEvidence,addEvidenceRecord,removeCard,deleteEvidence,validateProject,clone,timeline} from '../src/core.mjs';
import {newClaim,addClaim,placeClaim,updateClaim,promoteConnector,claimNeighborhood,reportingLevels} from '../src/relationship-claims.mjs';
import {effectiveConnection} from '../src/connection-settings.mjs';import {newConnection} from '../src/connectors.mjs';import {eventAttributes,eventDateText} from '../src/timeline-events.mjs';
import {claimEvidence, investigationClaim, weightedClaimEvidence} from '../src/investigation-claims.mjs';

test('weighted hypothesis evidence groups origins, excludes context and applies a net weight', () => {
 const make = (role, weight, originSourceId) => claimEvidence({role, weight, originSourceId});
 const items = [
  make('supports', 'strong', 'interview'), make('supports', 'moderate', 'interview'),
  make('contradicts', 'weak', 'interview'), make('contradicts', 'moderate', 'log'),
  make('context', 'strong', 'report'), make('supports', 'unassessed', 'another'),
  make('supports', 'weak', 'mixed'), make('contradicts', 'weak', 'mixed')
 ];
 const result = weightedClaimEvidence(items, link => link.originSourceId);
 assert.deepEqual(result.supports.map(group => group.points), [2]);
 assert.equal(result.supports[0].links.length, 3);
 assert.deepEqual(result.contradicts.map(group => group.points), [2]);
 assert.equal(result.mixed.length, 1);
 assert.equal(result.unassessed, 1);
});

test('deleting a relationship through evidence cleanup detaches hypothesis links', () => {
 const {p} = fixture();
 const a = addEvidenceRecord(p, card('person'));
 const b = addEvidenceRecord(p, card('person'));
 const relationship = addClaim(p, newClaim(a.id, b.id, {type:'Knows'}));
 const claim = investigationClaim('They met that morning');
 const hypothesis = {...investigationClaim('They met to review the report'), kind:'hypothesis'};
 hypothesis.evidence.push(claimEvidence({claimId:relationship.id}), claimEvidence({claimId:claim.id}));
 p.investigationClaims = [claim, hypothesis];
 validateProject(clone(p));
 deleteEvidence(p, a.id);
 assert.deepEqual(hypothesis.evidence.map(link => link.claimId), [claim.id]);
 validateProject(p);
});
test('optional times sort within a day and can describe a range across midnight',()=>{
 const {p,b}=fixture(),dateStart='2026-05-14';
 for(const [title,timeStart] of [['Untimed',''],['Late','23:40'],['Early','09:42']]){
  const event=card('event');event.title=title;
  event.attributes=eventAttributes({dateStart,timeStart});addEvidence(p,event,b);
 }
 assert.deepEqual(timeline(p,b).map(event=>event.title),['Early','Late','Untimed']);
 const late=p.evidence.find(event=>event.title==='Late');
 Object.assign(late.attributes,eventAttributes({...late.attributes,dateEnd:'2026-05-15',timeEnd:'00:20',timeZone:'MST',datePrecision:'disputed'}));
 validateProject(p);
 assert.match(eventDateText(late),/MST · disputed/);
 late.attributes.dateEnd=dateStart;
 assert.throws(()=>validateProject(p),/end time/);
});
function fixture(){const p=blankProject(),b=p.boards[0].id,records=['Alice','Bob','Organization'].map((title,i)=>{const e=card('person');e.title=title;e.attributes.entityKind=i===2?'organization':'person';return addEvidenceRecord(p,e);});p.boards.push({id:crypto.randomUUID(),title:'Second board',folderId:null});return {p,b,records};}
test('events preserve unknown/approximate/range dates and shared evidence identity',()=>{const {p,b}=fixture();for(const [title,dateStart,dateEnd,datePrecision]of [['Late','2026-11-11','','exact'],['Unknown','','','unknown'],['Early','2026-01-01','2026-01-10','approximate']]){const e=card('event');e.title=title;e.attributes=eventAttributes({dateStart,dateEnd,datePrecision});addEvidence(p,e,b);}assert.deepEqual(timeline(p,b).map(e=>e.title),['Early','Late','Unknown']);assert.match(eventDateText(timeline(p,b)[0]),/approximate/);assert.equal(eventDateText(timeline(p,b)[2]),'Date unknown');assert.throws(()=>eventAttributes({dateStart:'2026-02-30'}));assert.throws(()=>eventAttributes({dateEnd:'2026-01-01'}));assert.throws(()=>eventAttributes({dateStart:'2026-02-02',dateEnd:'2026-01-01'}));validateProject(p);});
test('a disputed canonical claim updates two boards, including endpoints, with independent visual overrides',()=>{const {p,b,records:[a,bob,org]}=fixture(),claim=addClaim(p,newClaim(a.id,bob.id,{type:'Reports to',certainty:'disputed',periodLabel:'2024–2026'})),edge1=placeClaim(p,claim.id,b),edge2=placeClaim(p,claim.id,p.boards[1].id);edge1.appearanceOverrides.color='#bd4545';assert.equal(p.relationshipClaims.length,1);assert.equal(effectiveConnection(p,edge1).claimCertainty,'disputed');updateClaim(p,claim.id,{type:'Advises',toEvidenceId:org.id,periodLabel:'2025'});assert.equal(effectiveConnection(p,edge2).label,'Advises · 2025');for(const e of [edge1,edge2])assert.equal(p.cards.find(c=>c.id===e.to).evidenceId,org.id);assert.equal(effectiveConnection(p,edge1).color,'#bd4545');validateProject(p);const restored=validateProject(clone(p));assert.equal(restored.relationshipClaims[0].certainty,'disputed');assert.throws(()=>updateClaim(p,claim.id,{toEvidenceId:a.id}));});
test('removing a placement preserves canonical record, citations and claim; deleting evidence cleans references',()=>{const {p,b,records:[a,bob]}=fixture();p.sources.push({id:'source-1',kind:'url',title:'Archive',url:'https://example.com',author:'',date:'',description:''});a.citations=[{sourceId:'source-1',locator:'Paragraph 3'}];const note=addEvidenceRecord(p,card('note')),claim=addClaim(p,newClaim(a.id,bob.id,{supportingEvidenceIds:[note.id],citations:[{sourceId:'source-1',locator:'Page 4'}]})),edge=placeClaim(p,claim.id,b);removeCard(p,edge.from);assert(p.evidence.includes(a));assert.equal(a.citations.length,1);assert.equal(p.relationshipClaims.length,1);placeClaim(p,claim.id,b);deleteEvidence(p,note.id);assert.deepEqual(claim.supportingEvidenceIds,[]);deleteEvidence(p,a.id);assert.equal(p.relationshipClaims.length,0);assert.equal(p.connections.length,0);validateProject(p);});
test('promotion is explicit, keeps geometry, and competing claims remain visible; graph follows explicit claims',()=>{const {p,b,records:[a,bob,org]}=fixture();const c1=placeClaim(p,addClaim(p,newClaim(a.id,bob.id,{type:'Reports to'})).id,b),raw=newConnection(b,c1.from,c1.to);raw.label='Reports to';raw.notes='Conflicting archive';raw.certainty='unverified';p.connections.push(raw);assert.equal(p.relationshipClaims.length,1);const promoted=promoteConnector(p,raw.id);assert.equal(p.relationshipClaims.length,2);assert.equal(raw.claimId,promoted.id);assert.equal(promoted.notes,'Conflicting archive');addClaim(p,newClaim(bob.id,org.id,{type:'Reports to'}));assert.equal(claimNeighborhood(p,a.id,1).entities.length,2);assert.equal(claimNeighborhood(p,a.id,2).entities.length,3);assert.equal(reportingLevels(p).levels.get(a.id),2);addClaim(p,newClaim(org.id,a.id,{type:'Reports to'}));assert.equal(reportingLevels(p).cycles.size,3);validateProject(p);});

test('reporting hierarchy handles a deep chain without recursion and does not infer links from other types',()=>{const p=blankProject();for(let i=0;i<5000;i++)p.evidence.push({id:'e'+i,type:'person',attributes:{}});for(let i=0;i<4999;i++)p.relationshipClaims.push({id:'c'+i,fromEvidenceId:'e'+i,toEvidenceId:'e'+(i+1),type:'Reports to',directed:true});p.relationshipClaims.push({id:'other',fromEvidenceId:'e4999',toEvidenceId:'e0',type:'Knows',directed:true});const graph=reportingLevels(p);assert.equal(graph.levels.get('e0'),4999);assert.equal(graph.cycles.size,0);assert.equal(graph.links.length,4999);});

test('claim citations appear in source backlinks, while audience output excludes research evidence and citations',async()=>{const {p,b,records:[a,bob]}=fixture(),{sourceBacklinks}=await import('../src/source-links.mjs'),{projectConnections}=await import('../src/connectors.mjs'),{connectionLabelText}=await import('../src/appearance-render.mjs');p.sources.push({id:'claim-source',kind:'reference',title:'Private archive'});const claim=addClaim(p,newClaim(a.id,bob.id,{type:'Reports to',certainty:'disputed',notes:'PRIVATE_CLAIM_NOTE',citations:[{sourceId:'claim-source',locator:'Paragraph 2'}]})),edge=placeClaim(p,claim.id,b);assert.equal(sourceBacklinks(p,'claim-source').claims[0].id,claim.id);const effective=effectiveConnection(p,edge);assert.match(connectionLabelText({...effective,showStatus:true}),/Disputed/);const projected=projectConnections(p,new Set([edge.from,edge.to])).connections[0];assert.equal(projected.claimCertainty,'disputed');assert.equal(projected.notes,undefined);assert.equal(projected.citations,undefined);assert.equal(projected.claimId,undefined);assert(!JSON.stringify(projected).includes('PRIVATE_CLAIM_NOTE'));assert.throws(()=>validateProject({...p,relationshipClaims:[{...claim,supportingEvidenceIds:['missing']}]}));assert.throws(()=>validateProject({...p,relationshipClaims:[{...claim,toEvidenceId:a.id}]}));});
