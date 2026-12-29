'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {execFileSync}=require('node:child_process')
const {Pool}=require('pg')
const dir=path.resolve(__dirname,'../.env.localride-full')
const data=path.join(dir,'data'),key=path.join(dir,'password')
const host='127.0.0.1',port=55890,user='ride_practice'
function pg(name,args){
  return execFileSync(path.join(process.env.PG_BIN||'C:/Program Files/PostgreSQL/17/bin',name),args,
    {cwd:dir,stdio:name==='pg_ctl'?'ignore':'pipe',windowsHide:true,timeout:60000})
}
function start(){
  fs.mkdirSync(dir,{recursive:true})
  if(!fs.existsSync(key)){
    if(fs.existsSync(data))throw Error('Missing local practice credentials')
    fs.writeFileSync(key,crypto.randomBytes(32).toString('hex'),{flag:'wx',mode:0o600})
  }
  if(!fs.existsSync(path.join(data,'PG_VERSION')))pg('initdb',['-D',data,'-U',user,'--pwfile='+key,'-A','scram-sha-256','--no-locale','-E','UTF8'])
  try{pg('pg_ctl',['status','-D',data])}
  catch{pg('pg_ctl',['start','-D',data,'-l',path.join(dir,'postgres.log'),'-o','-h '+host+' -p '+port,'-w'])}
}
function pool(schema){
  if(!/^ride_(practice|test_[a-f0-9]{16})$/.test(schema))throw Error('Invalid local schema')
  return new Pool({host,port,user,password:fs.readFileSync(key,'utf8').trim(),database:'postgres',ssl:false,connectionTimeoutMillis:3000,options:'-c search_path='+schema})
}
module.exports={pool,start}
if(require.main===module)start()
