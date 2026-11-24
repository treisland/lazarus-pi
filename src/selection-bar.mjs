export function createSelectionBar({label,total,count,onSelectAll,onClear}){
 const bar=document.createElement('div');
 bar.className='evidence-controls evidence-bulk';
 bar.hidden=total===0;
 const all=document.createElement('input');
 all.type='checkbox';
 all.checked=total>0&&count===total;
 all.indeterminate=count>0&&count<total;
 all.setAttribute('aria-label',label);
 all.onchange=()=>onSelectAll(all.checked);
 const summary=document.createElement('span');
 summary.textContent=count?count+' selected':'Select all';
 bar.append(all,summary);
 const clear=document.createElement('button');
 clear.type='button';clear.textContent='Clear selection';clear.onclick=onClear;
 return {bar,all,clear};
}
