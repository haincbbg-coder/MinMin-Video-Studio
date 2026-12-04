'use strict';
// Official Vertex AI Veo 3.1 GA REST. Credentials come from the user's gcloud CLI session.
// No token or service-account key is ever stored by MinMin.
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const MODELS = new Set(['veo-3.1-fast-generate-001','veo-3.1-generate-001']);
const LOCATION = 'us-central1';
const MAX_JOBS = 120;
let submitting = false;

function nonEmpty(value, name, max = 300) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(name + ' không hợp lệ');
  return value.trim();
}
function validateConfig(c) {
  if (!c || typeof c !== 'object') throw new Error('Chưa cấu hình Google Cloud');
  const project = nonEmpty(c.project, 'Project ID', 64);
  if (!/^[a-z][a-z0-9-]{4,62}$/.test(project)) throw new Error('Project ID Google Cloud không hợp lệ');
  const bucket = nonEmpty(c.bucket, 'Đường dẫn Cloud Storage', 600).replace(/\/+$/, '');
  if (!/^gs:\/\/[a-z0-9][a-z0-9._-]{2,220}(\/[a-zA-Z0-9_./-]+)?$/.test(bucket) || bucket.includes('..')) {
    throw new Error('Đường dẫn lưu phải bắt đầu bằng gs://bucket/tùy-chọn');
  }
  return {project, bucket};
}
function checkedModel(value) {
  if (!MODELS.has(value)) throw new Error('Model không nằm trong danh sách đã xác minh');
  return value;
}
function filePath(userData) { return path.join(userData, 'ai-veo-jobs.json'); }
async function readJobs(userData) {
  try {
    const data = await fs.readFile(filePath(userData), 'utf8');
    if (data.length > 900000) throw new Error('File tác vụ quá lớn');
    const entries = JSON.parse(data);
    return Array.isArray(entries) ? entries.slice(0, MAX_JOBS) : [];
  } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}
async function saveJobs(userData, items) {
  const dest = filePath(userData);
  await fs.mkdir(userData, {recursive:true});
  const temp = dest + '.tmp';
  await fs.writeFile(temp, JSON.stringify(items.slice(0, MAX_JOBS), null, 2), {mode:0o600});
  await fs.rename(temp,dest);
}
function runGcloud(args, timeout = 45000) {
  return new Promise((resolve,reject)=>{
    const child=spawn(process.platform==='win32' ? 'gcloud.cmd' : 'gcloud', args,
      {shell:process.platform==='win32',windowsHide:true,stdio:['ignore','pipe','pipe']});
    let out='',err='';
    const timer=setTimeout(()=>child.kill(),timeout);
    child.stdout.on('data',b=>{out+=b.toString();if(out.length>1000000)child.kill();});
    child.stderr.on('data',b=>{err=(err+b.toString()).slice(-1500);});
    child.on('error',e=>{clearTimeout(timer);reject(new Error('Không chạy được gcloud CLI: '+e.message));});
    child.on('close',code=>{clearTimeout(timer);if(code===0)resolve(out.trim());
      else reject(new Error('gcloud chưa đăng nhập hoặc thiếu quyền: '+err.slice(-500)));});
  });
}
async function authToken() {
  const token=await runGcloud(['auth','print-access-token']);
  if(!token || !/^[\w.\-]+$/.test(token))throw new Error('Không nhận được access token hợp lệ từ gcloud');
  return token;
}
async function googlePost(url, body) {
  const token=await authToken();
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),45000);
  try {
    const response=await fetch(url, {method:'POST',headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify(body),signal:controller.signal});
    const raw=await response.text();
    let json;
    try {json=JSON.parse(raw);} catch {throw new Error('Google trả dữ liệu không hợp lệ, HTTP '+response.status);}
    if(!response.ok)throw new Error('Google Cloud HTTP '+response.status+': '+String(json.error?.message||'Yêu cầu thất bại').slice(0,350));
    return json;
  } finally {clearTimeout(timer);}
}
function endpoint(project, model, action) {
  return 'https://us-central1-aiplatform.googleapis.com/v1/projects/'+encodeURIComponent(project)+
    '/locations/'+LOCATION+'/publishers/google/models/'+checkedModel(model)+':'+action;
}
function validateSubmission(spec) {
  if(!spec || spec.confirmPaid !== true)throw new Error('Bố phải xác nhận tác vụ có thể phát sinh phí trước khi gửi');
  const {project,bucket}=validateConfig(spec);
  const model=checkedModel(spec.model);
  const prompt=nonEmpty(spec.prompt,'Prompt',12000);
  const ratio=spec.ratio==='9:16'?'9:16':spec.ratio==='16:9'?'16:9':null;
  if(!ratio)throw new Error('Chỉ hỗ trợ 16:9 hoặc 9:16');
  const duration=Number(spec.duration);
  if(![4,6,8].includes(duration))throw new Error('Thời lượng chỉ được 4, 6 hoặc 8 giây');
  const count=Number(spec.count);
  if(!Number.isInteger(count)||count<1||count>4)throw new Error('Số lượng kết quả phải từ 1 đến 4');
  const kind=['text_to_video','image_to_video','reference_to_video'].includes(spec.kind)?spec.kind:'text_to_video';
  const imagePath=kind==='image_to_video'?nonEmpty(spec.imagePath,'Ảnh đầu vào',2048):null;
  const referencePaths=kind==='reference_to_video'?spec.referencePaths:[];
  if(kind==='reference_to_video' && (!Array.isArray(referencePaths) || referencePaths.length<1 || referencePaths.length>3)) {
    throw new Error('Cần chọn từ 1 đến 3 ảnh tham chiếu');
  }
  if(kind==='reference_to_video' && duration!==8) throw new Error('Video tham chiếu yêu cầu thời lượng 8 giây');
  if(kind==='reference_to_video' && count!==1) throw new Error('Chế độ ảnh tham chiếu hiện chỉ tạo một video mỗi lần');
  return {project,bucket,model,prompt,ratio,duration,count,kind,imagePath,referencePaths};
}
async function readImageForVeo(imagePath) {
  if(typeof imagePath!=='string'||!path.isAbsolute(imagePath)||
     ![/\.png$/i,/\.jpe?g$/i].some(re=>re.test(imagePath))) {
    throw new Error('Ảnh phải là JPEG hoặc PNG trên máy');
  }
  const stat=await fs.stat(imagePath);
  if(!stat.isFile()||stat.size<100||stat.size>10*1024*1024)throw new Error('Mỗi ảnh cần nhỏ hơn 10 MB');
  const bytes=await fs.readFile(imagePath);
  const png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const jpeg=bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff;
  if(!png&&!jpeg)throw new Error('Nội dung ảnh không đúng định dạng JPEG/PNG');
  return {bytesBase64Encoded:bytes.toString('base64'),mimeType:png?'image/png':'image/jpeg'};
}
async function submit(userData, spec) {
  if(submitting)throw new Error('Đang gửi yêu cầu khác');
  const cfg=validateSubmission(spec);
  submitting=true;
  try {
    const jobId=crypto.randomUUID();
    // Distinct output prefix prevents collision across jobs.
    const outputPrefix=cfg.bucket+'/minmin-'+jobId+'/';
    const instance={prompt:cfg.prompt};
    if(cfg.kind==='image_to_video') {
      instance.image=await readImageForVeo(cfg.imagePath);
    }
    if(cfg.kind==='reference_to_video') {
      instance.referenceImages=[];
      for(const filepath of cfg.referencePaths) {
        instance.referenceImages.push({image:await readImageForVeo(filepath),referenceType:'asset'});
      }
    }
    const data=await googlePost(endpoint(cfg.project,cfg.model,'predictLongRunning'),{
      instances:[instance],
      parameters:{storageUri:outputPrefix,sampleCount:cfg.count,durationSeconds:cfg.duration,aspectRatio:cfg.ratio}
    });
    if(typeof data.name!=='string'||!data.name.startsWith('projects/'+cfg.project+'/locations/'+LOCATION+'/')) {
      throw new Error('Google đã phản hồi nhưng thiếu tên operation; kiểm tra nhật ký trên Google Cloud Console');
    }
    const job={id:jobId,provider:'vertex-veo',status:'submitted',project:cfg.project,model:cfg.model,
      prompt:cfg.prompt,ratio:cfg.ratio,duration:cfg.duration,count:cfg.count,
      kind:cfg.kind,imageName:cfg.imagePath?path.basename(cfg.imagePath):null,
      referenceNames:cfg.referencePaths.map(x=>path.basename(x)),
      operation:data.name,outputPrefix,outputs:[],createdAt:new Date().toISOString(),checkedAt:null,error:null};
    const items=await readJobs(userData);
    await saveJobs(userData,[job,...items]);
    return job;
  } finally {submitting=false;}
}
async function refresh(userData,id) {
  const items=await readJobs(userData);
  const index=items.findIndex(x=>x.id===id);
  if(index<0)throw new Error('Không tìm thấy tác vụ');
  const job=items[index];
  if(job.status==='done'||job.status==='error')return job;
  if(!job.operation.startsWith('projects/'+job.project+'/locations/'+LOCATION+'/publishers/google/models/'+job.model+'/operations/')) {
    throw new Error('Operation không khớp dự án và model');
  }
  const result=await googlePost(endpoint(job.project,job.model,'fetchPredictOperation'),{operationName:job.operation});
  job.checkedAt=new Date().toISOString();
  if(result.done) {
    job.status=result.error?'error':'done';
    job.error=result.error?String(result.error.message||'Google không tạo được video').slice(0,400):null;
    job.outputs=Array.isArray(result.response?.videos)
      ?result.response.videos.map(v=>v.gcsUri).filter(v=>typeof v==='string'&&v.startsWith('gs://')):[];
    if(job.status==='done'&&!job.outputs.length) job.error='Hoàn tất nhưng Google chưa trả về đường dẫn video; kiểm tra Cloud Storage.';
  } else job.status='running';
  items[index]=job;
  await saveJobs(userData,items);
  return job;
}
async function download(userData,id,directory) {
  const jobs=await readJobs(userData);
  const job=jobs.find(x=>x.id===id);
  if(!job||job.status!=='done'||!job.outputs?.length)throw new Error('Tác vụ chưa có video để tải');
  if(typeof directory!=='string'||!path.isAbsolute(directory))throw new Error('Thư mục tải không hợp lệ');
  await fs.access(directory);
  const token=await authToken();
  let completed=0;
  for(const uri of job.outputs) {
    if(!uri.startsWith(job.outputPrefix))throw new Error('Video không thuộc tác vụ đã tạo');
    const match=/^gs:\/\/([^/]+)\/(.+)$/.exec(uri);
    if(!match)throw new Error('Đường dẫn Cloud Storage không hợp lệ');
    const [,bucket,objectName]=match;
    const name=path.posix.basename(objectName);
    if(!/^[\w.-]{1,180}\.mp4$/i.test(name))throw new Error('Tên file MP4 trên Cloud Storage không hợp lệ');
    const target=path.join(directory,name);
    const temporary=path.join(directory,'.minmin-'+crypto.randomUUID()+'.download');
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),5*60*1000);
    try {
      const url='https://storage.googleapis.com/storage/v1/b/'+encodeURIComponent(bucket)+
        '/o/'+encodeURIComponent(objectName)+'?alt=media';
      const response=await fetch(url,{headers:{Authorization:'Bearer '+token},signal:controller.signal});
      if(!response.ok||!response.body)throw new Error('Không tải được video từ Cloud Storage (HTTP '+response.status+')');
      const size=Number(response.headers.get('content-length')||0);
      if(size>2*1024*1024*1024)throw new Error('Video lớn hơn giới hạn 2 GB của bản thử nghiệm');
      await pipeline(Readable.fromWeb(response.body),fsSync.createWriteStream(temporary,{flags:'wx'}));
      await fs.copyFile(temporary,target,fsSync.constants.COPYFILE_EXCL);
      completed++;
    } finally {
      clearTimeout(timer);
      await fs.rm(temporary,{force:true}).catch(()=>{});
    }
  }
  return {ok:true,count:completed,directory};
}
module.exports={validateSubmission,readJobs,submit,refresh,download,authToken};
