import {existsSync,copyFileSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs'
const files={}
const types={mp3:'audio/mpeg',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',png:'image/png',html:'text/html; charset=utf-8',webmanifest:'application/manifest+json'}
for(const name of ['index.html','studio.js','studio.css','workspace.css','workspace.js','sw.js','manifest.webmanifest','icon-192.png','icon-512.png','cover.png','rain.mp3','sea.mp3','forest.mp3','cafe.mp3']){
 files['/'+name]=[types[name.split('.').pop()],readFileSync('public/'+name).toString('base64')]
}
mkdirSync('dist/server',{recursive:true})
writeFileSync('dist/server/index.js','const files='+JSON.stringify(files)+'\n'+readFileSync('server/worker.mjs','utf8'))

if(existsSync('.openai/hosting.json')){
 mkdirSync('dist/.openai',{recursive:true})
 copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
}
