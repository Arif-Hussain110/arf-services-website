const { randomBytes, createHash, timingSafeEqual } = require('node:crypto');
const hash = value => createHash('sha256').update(value).digest('hex');
const secret = () => randomBytes(32).toString('hex');
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const states = ['Open', 'In progress', 'Resolved'];

async function transaction(commands) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) fail(503, 'Support desk is unavailable. Please contact ARF by email or WhatsApp.');
  const response = await fetch(url.replace(/\/$/, '') + '/multi-exec', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands), signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error('Storage unavailable');
  const rows = await response.json();
  if (!Array.isArray(rows) || rows.length !== commands.length || rows.some(r => r.error)) throw new Error('Storage error');
  return rows.map(r => r.result);
}
const run = async (...args) => (await transaction([args]))[0];
function field(body, key, max, required = true) {
  const value = body[key] ?? '';
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) fail(400, 'Please check the ' + key + ' field.');
  return value.trim();
}
async function limit(key, seconds, max) {
  const [count] = await transaction([['INCR', key], ['EXPIRE', key, seconds, 'NX']]);
  if (count > max) fail(429, 'Too many attempts. Please try again later.');
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  try {
    if (req.method !== 'POST') fail(405, 'POST required.');
    if (!(req.headers['content-type'] || '').startsWith('application/json')) fail(415, 'JSON required.');
    if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) fail(403, 'Origin denied.');
    const b = req.body;
    if (!b || typeof b !== 'object' || Array.isArray(b)) fail(400, 'Invalid request.');
    const ip = hash(String(req.headers['x-vercel-forwarded-for'] || req.socket.remoteAddress));
    const cookie = (req.headers.cookie || '').match(/(?:^|;\s*)arfdesk=([a-f0-9]{64})(?:;|$)/)?.[1];
    const sessionKey = cookie && 'arf:s:' + hash(cookie);
    const setCookie = (value, age) => res.setHeader('Set-Cookie', 'arfdesk=' + value + '; Path=/api; Max-Age=' + age + '; HttpOnly; Secure; SameSite=Strict');
    let result = {};
    if (b.action === 'login') {
      const pwd = process.env.ARF_ADMIN_PASSWORD;
      if (!pwd || pwd.length < 16) fail(503, 'Admin login requires configuration.');
      await limit('arf:login:' + ip, 900, 10);
      if (!timingSafeEqual(Buffer.from(hash(field(b,'password',512))), Buffer.from(hash(pwd)))) fail(401, 'Invalid login.');
      const value = secret();
      await run('SET', 'arf:s:' + hash(value), hash(pwd), 'EX', 28800);
      setCookie(value, 28800);
    } else if (b.action === 'create') {
      if (b.website) fail(400, 'Submission rejected.');
      const info = {};
      for (const [key,max,required] of [['name',120,true],['company',160,false],['email',160,true],['phone',80,false],['country',120,false],['interest',180,true]]) info[key] = field(b,key,max,required);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(info.email)) fail(400, 'Please check your email.');
      const text = field(b,'message',5000);
      await limit('arf:new:' + ip, 3600, 15);
      const id = randomBytes(12).toString('hex'), key = secret(), date = new Date().toISOString();
      await transaction([['SET','arf:i:'+id,JSON.stringify({...info,id,date,access:hash(key)})],['SET','arf:state:'+id,'Open'],['RPUSH','arf:m:'+id,JSON.stringify({role:'Client',date,text})],['ZADD','arf:index',Date.now(),id]]);
      result = {id,key};
    } else if (b.action === 'logout') {
      if (sessionKey) await run('DEL',sessionKey);
      setCookie('',0);
    } else {
      const admin = sessionKey && process.env.ARF_ADMIN_PASSWORD && await run('GET',sessionKey) === hash(process.env.ARF_ADMIN_PASSWORD);
      if (!admin && !['read','reply'].includes(b.action)) fail(401, 'Sign in required.');
      if (b.action === 'list') {
        const offset = Number(b.offset || 0);
        if (!Number.isSafeInteger(offset) || offset < 0) fail(400, 'Invalid page.');
        const ids = await run('ZREVRANGE','arf:index',offset,offset+24);
        result.items = [];
        if (ids.length) {
          const [infos,statuses] = await transaction([['MGET',...ids.map(id=>'arf:i:'+id)],['MGET',...ids.map(id=>'arf:state:'+id)]]);
          result.items = infos.map((item,i)=>{const {access,...info}=JSON.parse(item);return {...info,status:statuses[i]};});
        }
      } else {
        const id = field(b,'id',24);
        if (!/^[a-f0-9]{24}$/.test(id)) fail(404,'Request unavailable.');
        const info = JSON.parse(await run('GET','arf:i:'+id));
        if (!info || (!admin && info.access !== hash(field(b,'key',64)))) fail(404,'Request unavailable.');
        if (b.action === 'read') {
          const [status, rows] = await transaction([['GET','arf:state:'+id],['LRANGE','arf:m:'+id,0,-1]]);
          const {access,...details} = info;
          result = {...details,status,messages:rows.map(row=>JSON.parse(row))};
        } else if (b.action === 'reply') {
          const text = field(b,'message',5000);
          if (!admin) await limit('arf:reply:'+id,3600,30);
          await transaction([['RPUSH','arf:m:'+id,JSON.stringify({role:admin?'ARF Support':'Client',date:new Date().toISOString(),text})],['SET','arf:state:'+id,'In progress'],['ZADD','arf:index',Date.now(),id]]);
        } else if (b.action === 'status' && admin && states.includes(b.status)) {
          await run('SET','arf:state:'+id,b.status);
        } else fail(400,'Invalid action.');
      }
    }
    return res.status(200).json(result);
  } catch (e) {
    return res.status(e.status || 503).json({error:e.status ? e.message : 'Service temporarily unavailable. Please retry or contact ARF directly.'});
  }
};
