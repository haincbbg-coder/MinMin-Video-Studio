'use strict';
const assert=require('node:assert/strict');
const {validateImage,validateSpeech}=require('../electron/ai-media.cjs');
const image={
  confirmPaid:true,project:'minmin-video-12345',
  model:'imagen-4.0-generate-001',prompt:'Photorealistic garment',ratio:'9:16',count:1
};
const speech={
  confirmPaid:true,project:'minmin-video-12345',text:'Xin chào!',
  language:'vi-VN',voice:'vi-VN-Standard-A',rate:1,encoding:'MP3'
};
assert.equal(validateImage(image).model,'imagen-4.0-generate-001');
assert.equal(validateSpeech(speech).language,'vi-VN');
for(const bad of [
  {...image,confirmPaid:false},{...image,count:5},
  {...image,model:'imagen-preview'},{...image,ratio:'5:7'},{...image,prompt:''}
])assert.throws(()=>validateImage(bad));
for(const bad of [
  {...speech,confirmPaid:false},{...speech,voice:'hello; rm -rf /'},
  {...speech,rate:9},{...speech,encoding:'FLAC'},{...speech,language:'xx/injection'}
])assert.throws(()=>validateSpeech(bad));
console.log('PASS: Imagen and TTS input/cost validation, no live API calls');
