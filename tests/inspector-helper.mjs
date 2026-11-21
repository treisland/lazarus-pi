import {boardControl} from './startup-helper.mjs';
export async function inspectorTab(page,name){await boardControl(page,'#inspector','dossier');const tab=page.locator('#inspector').getByRole('tab',{name,exact:true});if(await tab.count()&&await tab.getAttribute('aria-selected')!=='true')await tab.click();if(name==='Appearance'){for(const selector of ['.card-typography','.media-fit-controls']){const target=page.locator('#inspector '+selector);if(await target.count())await revealInspector(page,'#inspector '+selector);}}}
export async function clickSourceAction(page,selector){const target=page.locator(selector);if(!await target.isVisible()){const menu=page.locator('.source-add-menu');if(await menu.isVisible()&&!await menu.evaluate(n=>n.open))await menu.locator('summary').click();}await target.click();}

export async function connectionStyle(page,value){await boardControl(page,'#inspector','dossier');const pill=page.locator('#inspector [data-connection-prop=style][data-connection-value="'+value+'"]');if(await pill.count())await pill.click();else await page.locator('[data-field=style]').selectOption(value);}

export async function inspectorAction(page,action){await boardControl(page,'#inspector','dossier');const target=page.locator('#inspector [data-action="'+action+'"]');if(!await target.isVisible()){const menu=page.locator('#inspector .dossier-menu');if(await menu.count()&&!await menu.evaluate(n=>n.open))await menu.locator('summary').click();}await target.click();}

export async function revealInspector(page,selector){await boardControl(page,'#inspector','dossier');const target=page.locator(selector);for(let attempts=0;attempts<8;attempts++){const closed=target.locator('xpath=ancestor::details[not(@open)]').last();if(!await closed.count())break;await closed.locator(':scope > summary').click();}return target;}

export async function bringCardToFront(page,id){await page.locator('[data-card="'+id+'"]').focus();await page.keyboard.press('Shift+F10');const menu=page.locator('#board-context-menu');await menu.getByRole('menuitem',{name:'Stacking',exact:true}).click();await menu.getByRole('menuitem',{name:'Bring to front',exact:true}).click();}
