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
