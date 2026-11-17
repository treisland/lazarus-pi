function validateRecording(data){
 const length=data?.byteLength??data?.length;if(!Number.isInteger(length)||length<46||length>50*1024*1024)throw Error('Recording must be a WAV file under 50 MB.');
 const b=Buffer.from(data);if(b.toString('ascii',0,4)!=='RIFF'||b.readUInt32LE(4)!==b.length-8||b.toString('ascii',8,16)!=='WAVEfmt '||b.readUInt32LE(16)!==16||b.readUInt16LE(20)!==1||b.readUInt16LE(34)!==16||b.toString('ascii',36,40)!=='data'||b.readUInt32LE(40)!==b.length-44)throw Error('Invalid PCM WAV recording.');
 const channels=b.readUInt16LE(22),sampleRate=b.readUInt32LE(24),align=channels*2;if(channels<1||channels>2||sampleRate<8000||sampleRate>96000||b.readUInt16LE(32)!==align||b.readUInt32LE(28)!==sampleRate*align||(b.length-44)%align)throw Error('Invalid recording format.');const duration=(b.length-44)/(sampleRate*align);if(duration<=0||duration>300.5)throw Error('Recording limit: five minutes.');return {buffer:b,duration};
}
function mayCapture({editorId,requesterId,permission,approvedUntil,now=Date.now(),isMainFrame,requestingUrl,editorUrl,mediaTypes}){return !!editorId&&requesterId===editorId&&permission==='media'&&approvedUntil>now&&isMainFrame===true&&requestingUrl===editorUrl&&Array.isArray(mediaTypes)&&mediaTypes.length===1&&mediaTypes[0]==='audio';}
module.exports={validateRecording,mayCapture};
