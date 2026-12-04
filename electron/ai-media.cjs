'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { authToken } = require('./ai-veo.cjs');

const IMAGEN = new Set([
  'imagen-4.0-fast-generate-001',
  'imagen-4.0-generate-001',
  'imagen-4.0-ultra-generate-001'
]);
const IMAGE_RATIOS = new Set(['1:1','3:4','4:3','9:16','16:9']);
const HISTORY_LIMIT = 100;
let working = false;

function requireString(value, label, max) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(label + ' không hợp lệ');
  return value.trim();
}
function validateBase(spec) {
  if (!spec || spec.confirmPaid !== true) throw new Error('Cần xác nhận khả năng phát sinh chi phí trước khi gửi');
  const project = requireString(spec.project, 'Google Cloud Project', 64);
  if (!/^[a-z][a-z0-9-]{4,62}$/.test(project)) throw new Error('Google Cloud Project ID không hợp lệ');
  return project;
}
function validateImage(spec) {
  const project=validateBase(spec);
  const model=requireString(spec.model,'Modelo Imagen',60);
  if (!IMAGEN.has(model)) throw new Error('Model Imagen chưa được hỗ trợ');
  const prompt=requireString(spec.prompt,'Prompt hình ảnh',12000);
  const ratio=requireString(spec.ratio,'Tỷ lệ',8);
  if (!IMAGE_RATIOS.has(ratio)) throw new Error('Tỷ lệ chưa hỗ trợ');
  const count=Number(spec.count);
  if (!Number.isInteger(count)||count<1||count>4) throw new Error('Chỉ hỗ trợ 1–4 ảnh mỗi lần');
  return {project,model,prompt,ratio,count};
}
function validateSpeech(spec) {
  const project=validateBase(spec);
  const text=requireString(spec.text,'Nội dung đọc',4800);
  const language=requireString(spec.language,'Mã ngôn ngữ',15);
  if(!/^[a-z]{2,3}-[A-Z]{2}$/.test(language)) throw new Error('Mã ngôn ngữ không hợp lệ');
  const voice=requireString(spec.voice,'Giọng đọc',100);
  if(!/^[a-zA-Z0-9-]+$/.test(voice)) throw new Error('Tên giọng không hợp lệ');
  const rate=Number(spec.rate);
  if(!Number.isFinite(rate)||rate<0.5||rate>2) throw new Error('Tốc độ đọc từ 0.5 đến 2');
  const encoding=spec.encoding==='LINEAR16'?'LINEAR16':spec.encoding==='MP3'?'MP3':null;
  if(!encoding) throw new Error('Chọn MP3 hoặc WAV');
  return {project,text,language,voice,rate,encoding};
}
async function request(url, {method='POST',body=null,project=null,maxBytes=30*1024*1024,timeout=120000}={}) {
  const token=await authToken();
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeout);
  try {
    const response=await fetch(url,{
      method,signal:controller.signal,
      headers:{
        Authorization:'Bearer '+token,
        ...(body?{'Content-Type':'application/json'}:{}),
        ...(project?{'x-goog-user-project':project}:{})
      },
      ...(body?{body:JSON.stringify(body)}:{})
    });
    const length=Number(response.headers.get('content-length')||0);
    if(length>maxBytes)throw new Error('Phản hồi từ Google vượt giới hạn dữ liệu');
    const chunks=[];
    let size=0;
    for await(const chunk of response.body) {
      size+=chunk.length;
      if(size>maxBytes)throw new Error('Phản hồi Google quá lớn');
      chunks.push(chunk);
    }
    let json;
    try {json=JSON.parse(Buffer.concat(chunks).toString('utf8'));}
    catch {throw new Error('Google trả dữ liệu JSON không hợp lệ (HTTP '+response.status+')');}
    if(!response.ok) throw new Error('Google Cloud '+response.status+': '+String(json.error?.message||'Không thể thực hiện').slice(0,400));
    return json;
  } finally {clearTimeout(timer);}
}
const historyPath = userData => path.join(userData,'ai-media-history.json');
async function readHistory(userData) {
  try {
    const stat=await fs.stat(historyPath(userData));
    if(stat.size>600000)throw new Error('Lịch sử kết quả AI quá lớn');
    const result=JSON.parse(await fs.readFile(historyPath(userData),'utf8'));
    return Array.isArray(result)?result.slice(0,HISTORY_LIMIT):[];
  } catch(e) {if(e.code==='ENOENT')return [];throw e;}
}
async function addHistory(userData,record) {
  const entries=await readHistory(userData);
  const next=[record,...entries].slice(0,HISTORY_LIMIT);
  const file=historyPath(userData);
  await fs.mkdir(userData,{recursive:true});
  const tmp=file+'.tmp';
  await fs.writeFile(tmp,JSON.stringify(next,null,2),{mode:0o600});
  await fs.rename(tmp,file);
}
async function validateDirectory(directory) {
  if(typeof directory!=='string'||!path.isAbsolute(directory))throw new Error('Chọn thư mục đầu ra hợp lệ');
  const stat=await fs.stat(directory);
  if(!stat.isDirectory())throw new Error('Đầu ra không phải thư mục');
}
function imageBytes(base64,mime) {
  if(typeof base64!=='string'||base64.length>20*1024*1024)throw new Error('Ảnh Google trả về không hợp lệ');
  const content=Buffer.from(base64,'base64');
  if(content.length<256||content.length>15*1024*1024)throw new Error('Dung lượng ảnh không hợp lệ');
  const png=content.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const jpg=content[0]===0xff&&content[1]===0xd8&&content[2]===0xff;
  if(!png&&!jpg)throw new Error('Ảnh không có chữ ký JPEG/PNG');
  if(mime && !['image/jpeg','image/png'].includes(mime))throw new Error('MIME ảnh không hợp lệ');
  return {content,ext:png?'png':'jpg'};
}
async function generateImages(userData,spec,directory) {
  if(working)throw new Error('Một tác vụ AI đang chạy');
  const cfg=validateImage(spec);
  await validateDirectory(directory);
  working=true;
  try {
    const endpoint='https://us-central1-aiplatform.googleapis.com/v1/projects/'+encodeURIComponent(cfg.project)+
      '/locations/us-central1/publishers/google/models/'+cfg.model+':predict';
    const data=await request(endpoint,{project:cfg.project,timeout:180000,maxBytes:90*1024*1024,
      body:{instances:[{prompt:cfg.prompt}],parameters:{sampleCount:cfg.count,aspectRatio:cfg.ratio}}});
    if(!Array.isArray(data.predictions)||!data.predictions.length)throw new Error('Google không trả về ảnh; có thể yêu cầu bị chặn bởi bộ lọc');
    const outputs=[];
    const id=crypto.randomUUID();
    for(let i=0;i<data.predictions.length;i++){
      const image=imageBytes(data.predictions[i].bytesBase64Encoded,data.predictions[i].mimeType);
      const output=path.join(directory,'minmin-imagen-'+id+'-'+(i+1)+'.'+image.ext);
      await fs.writeFile(output,image.content,{flag:'wx'});
      outputs.push(output);
    }
    const record={id,kind:'image',provider:'vertex-imagen',model:cfg.model,project:cfg.project,
      files:outputs,prompt:cfg.prompt,createdAt:new Date().toISOString()};
    await addHistory(userData,record);
    return {ok:true,files:outputs,count:outputs.length};
  } finally {working=false;}
}
async function listVoices(project,language) {
  const p=requireString(project,'Google Cloud Project',64);
  if(!/^[a-z][a-z0-9-]{4,62}$/.test(p))throw new Error('Project ID không hợp lệ');
  if(typeof language!=='string'||!/^[a-z]{2,3}-[A-Z]{2}$/.test(language))throw new Error('Ngôn ngữ không hợp lệ');
  const json=await request('https://texttospeech.googleapis.com/v1/voices?languageCode='+encodeURIComponent(language),
    {method:'GET',project:p,maxBytes:2000000,timeout:45000});
  return (Array.isArray(json.voices)?json.voices:[])
    .filter(v=>typeof v.name==='string'&&v.languageCodes?.includes(language))
    .map(v=>({name:v.name,languageCodes:v.languageCodes,gender:v.ssmlGender||'UNSPECIFIED'}))
    .slice(0,200);
}
async function synthesize(userData,spec,directory) {
  if(working)throw new Error('Một tác vụ AI đang chạy');
  const cfg=validateSpeech(spec);
  await validateDirectory(directory);
  working=true;
  try {
    // Use Google Cloud official TTS v1; default LINEAR16 response includes a WAV header.
    const json=await request('https://texttospeech.googleapis.com/v1/text:synthesize',{
      project:cfg.project,maxBytes:22*1024*1024,timeout:120000,
      body:{
        input:{text:cfg.text},
        voice:{languageCode:cfg.language,name:cfg.voice},
        audioConfig:{audioEncoding:cfg.encoding,speakingRate:cfg.rate}
      }
    });
    if(typeof json.audioContent!=='string'||json.audioContent.length>18*1024*1024)throw new Error('Google không trả về âm thanh hợp lệ');
    const bytes=Buffer.from(json.audioContent,'base64');
    if(bytes.length<100||bytes.length>14*1024*1024)throw new Error('File âm thanh không hợp lệ');
    if(cfg.encoding==='MP3'&&!(bytes[0]===0xff&&(bytes[1]&0xe0)===0xe0)&&bytes.subarray(0,3).toString()!=='ID3')
      throw new Error('Dữ liệu Google trả về không phải MP3');
    if(cfg.encoding==='LINEAR16'&&bytes.subarray(0,4).toString()!=='RIFF')
      throw new Error('Dữ liệu WAV không hợp lệ');
    const id=crypto.randomUUID();
    const output=path.join(directory,'minmin-speech-'+id+'.'+(cfg.encoding==='MP3'?'mp3':'wav'));
    await fs.writeFile(output,bytes,{flag:'wx'});
    await addHistory(userData,{
      id,kind:'audio',provider:'google-cloud-tts',project:cfg.project,model:cfg.voice,
      files:[output],prompt:cfg.text.slice(0,1500),createdAt:new Date().toISOString()
    });
    return {ok:true,files:[output],count:1};
  } finally {working=false;}
}
module.exports={validateImage,validateSpeech,readHistory,generateImages,listVoices,synthesize};
