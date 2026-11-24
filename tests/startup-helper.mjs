// Legacy editor journeys enter through the same Case Desk actions as a user.
// Dedicated Case Desk journeys cover first launch, recovery and preference behavior.
export async function enterInvestigation(page){
 await page.waitForFunction(()=>{const state=document.documentElement.dataset.startupState;return state?state==='ready':!!document.querySelector('.evidence-card');});
 if(!await page.locator('body').evaluate(node=>node.classList.contains('case-desk-open')))return;
 for(const selector of ['[data-case-action="resume"]','[data-case-action="recover-draft"]','[data-case-action="sample"]']){
  const button=page.locator(selector).first();if(await button.isVisible()&&await button.isEnabled()){await button.click();await page.waitForFunction(()=>!document.body.classList.contains('case-desk-open'));return;}
 }
 throw Error('Case Desk has no usable Resume, recovery or sample action.');
}

export async function boardControl(page, selector, surface) {
 if(selector==='#save-view'&&await page.locator('#story-save-board').isVisible())return page.locator('#story-save-board');
 const trigger = {
  navigation: '#toggle-navigation',
  dossier: '#restore-inspector',
  filters: '#board-filters',
  layout: '#board-layout',
 }[surface];
 const button = page.locator(trigger);
 const panel = {
  dossier: '#inspector',
  filters: '#board-filters-panel',
  layout: '#board-layout-panel',
 }[surface];
 if (surface === 'navigation') await page.locator('#input-dialog[open]').waitFor({state: 'hidden'});
 if(selector==='#reuse-evidence'){
  await page.locator('#board-add:visible,#rail-add-evidence:visible,#add-evidence:visible').last().click();
  return page.locator(selector);
 }
 if(['#board-settings','#new-board','#new-folder'].includes(selector)||selector.startsWith('[data-folder')||selector.startsWith('[aria-label="Edit folder ')){
  if(!await page.locator('#board-picker-trigger').isVisible()){
   const board=page.locator('[data-panel=board]');
   if(!await board.isVisible())await page.locator('#toggle-navigation').click();
   await board.click();
  }
  if(selector==='#board-settings'){
   if(!await page.locator(selector).isVisible())await page.locator('#board-options summary').click();
  }else if(!await page.locator('#board-picker').isVisible())await page.locator('#board-picker-trigger').click();
  return page.locator(selector);
 }

 if (surface === 'navigation' || surface === 'filters' && selector === '#search' && !await button.isVisible()) {
  const navigation = page.locator('#toggle-navigation');
  if (await navigation.getAttribute('aria-expanded') === 'false' && !await page.locator(selector).first().isVisible()) await navigation.click();
 } else if (await button.isVisible() && !await page.locator(panel).isVisible()) await button.click();
 if (surface === 'filters' && selector.startsWith('[data-tag-filter')) {
  const disclosure = page.locator('#tag-filters > details');
  if (await disclosure.isVisible() && !await disclosure.evaluate(node => node.open)) {
   await disclosure.locator('summary').click();
  }
 }
 return page.locator(selector);
}

export async function waitForBoardMotion(page) {
 await page.waitForFunction(()=>document.querySelector('#world').getAnimations().length===0);
}

export async function openEvidencePlacement(page,cardId){
 await page.locator('[data-board-appearance="'+cardId+'"] [data-select-evidence]').click();
 const placement=page.locator('#inspector [data-jump-card="'+cardId+'"]');
 if(!await placement.isVisible()){
  const tab=await placement.evaluate(button=>button.closest('[role=tabpanel]')?.getAttribute('aria-labelledby'));
  if(tab)await page.locator('#'+tab).click();
 }
 await placement.click();
}

export async function openSampleInvestigation(page) {
 await page.keyboard.press('Control+Shift+p');
 const palette=page.getByRole('dialog',{name:'Command palette'});
 await palette.getByRole('searchbox').fill('Open sample investigation');
 await palette.getByRole('button',{name:'Open sample investigation',exact:true}).click();
}
