const precisions = ['unknown', 'exact', 'approximate', 'range', 'disputed'];
const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const dayFormat = new Intl.DateTimeFormat(undefined, {dateStyle:'medium',timeZone:'UTC'});
const timeFormat = new Intl.DateTimeFormat(undefined, {hour:'numeric',minute:'2-digit',timeZone:'UTC'});

export function eventAttributes({dateStart='',dateEnd='',datePrecision='unknown',location='',timeStart='',timeEnd='',timeZone=''}) {
 const valid=d=>!d||/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
 if(!valid(dateStart)||!valid(dateEnd))throw Error('Enter valid event dates.');
 if(dateEnd&&!dateStart)throw Error('A range needs a start date.');
 if(dateStart&&dateEnd&&dateStart>dateEnd)throw Error('Event end date must follow its start.');
 if(!precisions.includes(datePrecision))throw Error('Choose a valid date certainty.');
 if(typeof timeStart!=='string'||typeof timeEnd!=='string'||typeof timeZone!=='string'||timeZone.length>80||
    (timeStart&&(!dateStart||!clock.test(timeStart)))||(timeEnd&&(!timeStart||!clock.test(timeEnd)))||
    (timeEnd&&(!dateEnd||dateEnd===dateStart)&&timeEnd<timeStart)||(timeZone.trim()&&!timeStart)){
  throw Error('Enter a dated start time and an end time that follows it. A time zone requires a start time.');
 }
 return {dateStart,dateEnd,datePrecision:dateStart?datePrecision:'unknown',location,timeStart,timeEnd,timeZone:timeZone.trim()};
}

export function compareEvents(a,b) {
 const key=event=>{const {dateStart,timeStart}=event.attributes||{};return dateStart?dateStart+'T'+(timeStart||'~'):'~';};
 const first=key(a),second=key(b);
 return first<second?-1:first>second?1:0;
}

export function eventDateText(event) {
 const a=event.attributes||{};
 if(!a.dateStart)return 'Date unknown';
 const date=value=>dayFormat.format(Date.parse(value));
 const time=value=>timeFormat.format(Date.parse('2000-01-01T'+value+'Z'));
 const start=date(a.dateStart)+(a.timeStart?', '+time(a.timeStart):'');
 const fullEnd=a.dateEnd&&a.dateEnd!==a.dateStart;
 const end=fullEnd?date(a.dateEnd)+(a.timeEnd?', '+time(a.timeEnd):''):a.timeEnd?time(a.timeEnd):'';
 const certainty={approximate:'approximate',disputed:'disputed',unknown:'certainty unknown'}[a.datePrecision];
 return start+(end?' – '+end:'')+(a.timeZone?' '+a.timeZone:'')+(certainty?' · '+certainty:'');
}

export const minute=60_000;
export const day=1_440*minute;

// Use the recorded clock time. A missing zone is never inferred from the computer.
export function eventSpan(event) {
 const {dateStart,dateEnd,timeStart,timeEnd}=event.attributes||{};
 const startDay=Date.parse(dateStart);
 if(!Number.isFinite(startDay))return null;
 const start=timeStart?Date.parse(dateStart+'T'+timeStart+'Z'):startDay;
 const end=timeEnd?Date.parse((dateEnd||dateStart)+'T'+timeEnd+'Z'):dateEnd?Date.parse(dateEnd)+day:timeStart?start:startDay+day;
 return {start,end,dateOnly:!timeStart&&(!dateEnd||dateEnd===dateStart),endExclusive:!timeEnd&&(!timeStart||!!dateEnd)};
}
