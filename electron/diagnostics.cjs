'use strict';
const {spawn} = require('node:child_process');
const os = require('node:os');

function runStatus(command,args,timeout=12000) {
  return new Promise(resolve=>{
    let done=false,output='',error='';
    let child;
    try {
      child=spawn(command,args,{windowsHide:true,shell:process.platform==='win32' && /\.cmd$/i.test(command),stdio:['ignore','pipe','pipe']});
    } catch(e) {return resolve({ok:false,message:'Không khởi động được chương trình'});}
    const finish=(status,message='')=>{
      if(done)return;done=true;clearTimeout(timer);resolve({ok:status,message:String(message).slice(0,180)});
    };
    const timer=setTimeout(()=>{child.kill();finish(false,'Quá thời gian kiểm tra');},timeout);
    child.stdout.on('data',b=>{output=(output+b.toString()).slice(0,1800);});
    child.stderr.on('data',b=>{error=(error+b.toString()).slice(-500);});
    child.on('error',()=>finish(false,'Không tìm thấy chương trình trong PATH'));
    child.on('close',code=>finish(code===0,code===0?'Sẵn sàng':(error.includes('not found')?'Chưa cài đặt hoặc chưa đăng nhập':'Không sẵn sàng')));
  });
}
async function inspectEnvironment() {
  const ffmpeg=await runStatus('ffmpeg',['-version']);
  const ffprobe=await runStatus('ffprobe',['-version']);
  const gcloud=await runStatus(process.platform==='win32'?'gcloud.cmd':'gcloud',['--version']);
  let login={ok:false,message:'Cần cài Google Cloud CLI'};
  if(gcloud.ok) {
    // Sensitive stdout (access token) is never returned to Electron UI or stored.
    login=await runStatus(process.platform==='win32'?'gcloud.cmd':'gcloud',['auth','print-access-token'],18000);
    login={ok:login.ok,message:login.ok?'Đã có phiên đăng nhập hợp lệ':'Chưa đăng nhập hoặc phiên đăng nhập đã hết hạn'};
  }
  return {
    os:os.platform()+' '+os.arch(),
    ffmpeg:{ok:ffmpeg.ok,message:ffmpeg.ok?'FFmpeg sẵn sàng':'Chưa tìm thấy FFmpeg trong PATH'},
    ffprobe:{ok:ffprobe.ok,message:ffprobe.ok?'FFprobe sẵn sàng':'Chưa tìm thấy FFprobe trong PATH'},
    gcloud:{ok:gcloud.ok,message:gcloud.ok?'Google Cloud CLI sẵn sàng':'Chưa cài Google Cloud CLI hoặc chưa có trong PATH'},
    login
  };
}
module.exports={inspectEnvironment};