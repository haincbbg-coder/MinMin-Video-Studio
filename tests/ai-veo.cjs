'use strict';
const assert=require('node:assert/strict');
const {validateSubmission}=require('../electron/ai-veo.cjs');
const valid={
  project:'minmin-video-12345',bucket:'gs://minmin-veo-output/videos',
  model:'veo-3.1-fast-generate-001',prompt:'A cinematic red car at sunset',
  ratio:'16:9',duration:8,count:1,confirmPaid:true
};
assert.equal(validateSubmission(valid).count,1);
assert.equal(validateSubmission({...valid,model:'veo-3.1-generate-001',ratio:'9:16',duration:4}).duration,4);
assert.equal(validateSubmission({...valid,kind:'image_to_video',imagePath:'C:\\\\sample\\\\frame.png'}).kind,'image_to_video');
assert.equal(validateSubmission({...valid,kind:'reference_to_video',referencePaths:['C:\\\\one.jpg'],duration:8,count:1}).kind,'reference_to_video');
for (const invalid of [
  {...valid,confirmPaid:false},
  {...valid,model:'veo-3.1-fast-generate-preview'},
  {...valid,project:'../traversal'},
  {...valid,bucket:'https://unknown.com/anything'},
  {...valid,count:500},
  {...valid,prompt:''},
  {...valid,duration:30},
  {...valid,ratio:'1:1'},
  {...valid,kind:'image_to_video'},
  {...valid,kind:'reference_to_video'},
  {...valid,kind:'reference_to_video',referencePaths:['a.jpg','b.jpg','c.jpg','d.jpg']},
  {...valid,kind:'reference_to_video',referencePaths:['a.jpg'],duration:6},
  {...valid,kind:'reference_to_video',referencePaths:['a.jpg'],count:2}
]) assert.throws(()=>validateSubmission(invalid));
console.log('PASS: GA model allowlist, paid consent, inputs validation (offline, no API calls)');
