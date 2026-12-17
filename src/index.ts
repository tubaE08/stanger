interface Env { ASSETS: Fetcher; CHAT_ROOM: DurableObjectNamespace; MAX_ROOM_USERS?: string }
const ROOMS=new Set(["general","technology","gaming","learning"]);
const LIMIT=300;
const blocked=["send me your password","share your otp","send your phone number","send your address"];
const reply=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const clean=(s:string)=>s.replace(/[<>&"'`]/g,"").replace(/\s+/g," ").trim().slice(0,20);
export default { async fetch(req:Request,env:Env):Promise<Response>{
 const u=new URL(req.url);
 if(u.pathname==="/api/health") return reply({ok:true,service:"EFTY STRANGERS",mode:"temporary-public-topic-chat"});
 if(u.pathname==="/ws"){
  if(req.headers.get("Upgrade")?.toLowerCase()!=="websocket") return reply({error:"WebSocket upgrade required"},426);
  const room=ROOMS.has(u.searchParams.get("room")||"")?u.searchParams.get("room")!:"general";
  const name=clean(u.searchParams.get("name")||"Guest");
  if(!name)return reply({error:"Choose a nickname"},400);
  const id=env.CHAT_ROOM.idFromName(room);
  return env.CHAT_ROOM.get(id).fetch(new Request(req,{headers:req.headers}));
 }
 return env.ASSETS.fetch(req);
}};
export class ChatRoom {
 constructor(private state:DurableObjectState,private env:Env){}
 async fetch(req:Request):Promise<Response>{
  if(req.headers.get("Upgrade")?.toLowerCase()!=="websocket")return reply({error:"WebSocket only"},426);
  const u=new URL(req.url), name=clean(u.searchParams.get("name")||"Guest")||"Guest";
  const max=Math.min(Number(this.env.MAX_ROOM_USERS||40),40);
  if(this.state.getWebSockets().length>=max)return reply({error:"Room is full. Try later."},429);
  const pair=new WebSocketPair(),client=pair[0],server=pair[1];
  this.state.acceptWebSocket(server);
  server.serializeAttachment({name,last:0});
  this.broadcast({type:"system",text:`${name} joined the room.`,online:this.state.getWebSockets().length,at:Date.now()},server);
  server.send(JSON.stringify({type:"welcome",name,online:this.state.getWebSockets().length,notice:"Public room: everyone can see messages. Never share personal information."}));
  return new Response(null,{status:101,webSocket:client});
 }
 webSocketMessage(ws:WebSocket,raw:string|ArrayBuffer){
  if(typeof raw!=="string"){ws.close(1003,"Text only");return;}
  let d:any;try{d=JSON.parse(raw)}catch{ws.send(JSON.stringify({type:"error",text:"Invalid message"}));return}
  const meta=(ws.deserializeAttachment()||{name:"Guest",last:0}) as {name:string,last:number};
  if(d.type==="chat"){
   const text=String(d.text||"").replace(/[\u0000-\u001f]/g," ").trim();
   if(!text)return;
   if(text.length>LIMIT){ws.send(JSON.stringify({type:"error",text:`Maximum ${LIMIT} characters.`}));return}
   const now=Date.now();
   if(now-meta.last<1200){ws.send(JSON.stringify({type:"error",text:"Please slow down."}));return}
   if(blocked.some(x=>text.toLowerCase().includes(x))){ws.send(JSON.stringify({type:"error",text:"Message blocked by the basic safety filter."}));return}
   meta.last=now;ws.serializeAttachment(meta);
   this.broadcast({type:"chat",name:meta.name,text,at:now});return;
  }
  if(d.type==="report")ws.send(JSON.stringify({type:"notice",text:"Report acknowledged in this prototype. It is not delivered to a human moderator."}));
 }
 webSocketClose(ws:WebSocket){
  const m=(ws.deserializeAttachment()||{}) as {name?:string};
  try{ws.close(1000,"Left")}catch{}
  this.broadcast({type:"system",text:`${m.name||"A user"} left the room.`,online:this.state.getWebSockets().length,at:Date.now()});
 }
 webSocketError(ws:WebSocket){try{ws.close(1011,"Connection error")}catch{}}
 private broadcast(data:unknown,except?:WebSocket){
  const msg=JSON.stringify(data);
  for(const s of this.state.getWebSockets())if(s!==except){try{s.send(msg)}catch{}}
 }
}
