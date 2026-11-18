import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {addEvidence, addEvidenceRecord, card, reuseEvidence} from '../src/core.mjs';
import {
  claimEvidence, claimFollowUp, investigationClaim, statementDetails, statementExcerpt
} from '../src/investigation-claims.mjs';

export async function addNewsroomSample(project, directory) {
  const eventDate = '2026-11-16';
  const board = {id: randomUUID(), title: 'Juniper Hospital · newsroom exercise', folderId: null, kind: 'evidence'};
  project.boards.push(board);
  async function document(name, title, text) {
    const asset = 'assets/newsroom-' + name + '.txt';
    await fs.writeFile(path.join(directory, asset), 'FICTIONAL NEWSROOM EXERCISE\n\n' + text, {flag: 'wx'});
    const source = {id: randomUUID(), title, kind: 'document', asset, date: eventDate};
    project.sources.push(source);
    return source;
  }

  const disclosure = await document('disclosure', 'Hospital statement · cyberattack disclosure',
    'At 08:00 local time, fictional Juniper Hospital disclosed a cyberattack and said it was investigating potential access to patient records.');
  const diversion = await document('diversion', 'County EMS notice · ambulance diversion',
    'At 07:20 local time, county EMS announced that ambulances bound for Juniper Hospital would be diverted until 11:00.');
  const allegation = await document('allegation', 'Public post · unverified data-theft allegation',
    'A group claimed publicly that it had taken patient records. The newsroom had not independently verified that assertion.');
  const confirmation = await document('confirmation', 'Later update · hospital confirms data theft',
    'The following day, Juniper Hospital confirmed that patient records had been taken. The hospital did not identify who took the records.');
  confirmation.date = '2026-11-17';

  const firsthand = 'We switched to paper charts in my unit at six.';
  const secondhand = 'A coworker told me patient files had been stolen. They said they read it in the group’s public post.';
  const interview = await document('interview', 'Fictional nurse interview · restricted transcript',
    firsthand + '\n\n' + secondhand);
  const nurse = addEvidenceRecord(project, {...card('person'), title: 'Sam Rivera · fictional nurse', private: true});
  const witness = addEvidenceRecord(project, {
    ...card('statement'), title: 'Nurse interview · paper charting and data-theft allegation',
    text: firsthand + '\n\n' + secondhand, private: true, sourceId: interview.id,
    attributes: {statement: statementDetails({
      speaker: 'Sam Rivera', personId: nurse.id, interviewDate: eventDate, eventDate,
      notes: 'The nurse could describe only their own unit. Keep the original interview private.'
    })}
  });
  const cite = (source, locator = 'Original document') => ({sourceId: source.id, locator});
  const observation = statementExcerpt(firsthand, {
    kind: 'firsthand', citation: cite(interview, 'First paragraph')
  });
  const rumor = statementExcerpt(secondhand, {
    kind: 'secondhand', attribution: 'Coworker, repeating the public post',
    originSourceId: allegation.id, citation: cite(interview, 'Second paragraph')
  });
  witness.attributes.statement.excerpts.push(observation, rumor);
  reuseEvidence(project, nurse.id, board.id, 100, 400);
  reuseEvidence(project, witness.id, board.id, 420, 400);

  function reportedClaim(title, source, rationale) {
    return {
      ...investigationClaim(title), status: 'supported', rationale, citations: [cite(source)],
      evidence: [claimEvidence({citation: cite(source), role: 'supports', explanation: rationale})]
    };
  }
  const attack = reportedClaim('Juniper Hospital disclosed a cyberattack', disclosure, 'Attribute the disclosure to the hospital.');
  const ambulances = reportedClaim('County EMS diverted ambulances from Juniper Hospital', diversion, 'The notice covers 07:20–11:00 local time.');
  const paper = investigationClaim('One Juniper Hospital unit switched to paper charts');
  paper.status = 'supported';
  paper.rationale = 'Attribute the change to the nurse and limit the claim to their own unit.';
  paper.evidence.push(claimEvidence({
    evidenceId: witness.id, excerptId: observation.id, role: 'supports',
    explanation: 'The nurse describes a change they observed personally.',
    limitations: 'The account covers one unit.'
  }));
  const theft = investigationClaim('Patient records were stolen from Juniper Hospital');
  theft.rationale = 'The public allegation and the coworker’s account trace to one post. Seek hospital confirmation.';
  theft.evidence.push(
    claimEvidence({citation: cite(allegation), explanation: 'The group made a public allegation.'}),
    claimEvidence({evidenceId: witness.id, excerptId: rumor.id, explanation: 'The nurse relayed what a coworker had read.'})
  );
  theft.followUps.push(claimFollowUp('Ask the hospital what it has confirmed about data access or theft.'));
  project.investigationClaims = [attack, ambulances, paper, theft];

  for (const [title, time, source, x] of [
    ['County EMS announced ambulance diversion', '07:20', diversion, 100],
    ['Juniper Hospital disclosed the cyberattack', '08:00', disclosure, 420]
  ]) {
    addEvidence(project, {
      ...card('event', x, 100), title, citations: [cite(source)],
      attributes: {dateStart: eventDate, dateEnd: '', datePrecision: 'exact', timeStart: time}
    }, board.id);
  }
}
