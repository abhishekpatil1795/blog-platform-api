const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const file = path.resolve('./test/tmp-db.json');
process.env.DATA_FILE = file;
process.env.JWT_SECRET = 'test-secret';
const app = require('../src/app');
let server, base;
function request(method, url, body, token) { return new Promise((resolve, reject) => { const req = http.request(`${base}${url}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) } }, res => { let data=''; res.on('data', c => data += c); res.on('end', () => resolve({ status: res.statusCode, body: data ? JSON.parse(data) : null })); }); req.on('error', reject); if (body) req.write(JSON.stringify(body)); req.end(); }); }
test.before(async () => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.rmSync(file, { force: true }); server = app.listen(0); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => { server.close(); fs.rmSync(file, { force: true }); });
test('register, create, search, comment and like flow works', async () => {
  const reg = await request('POST', '/api/v1/auth/register', { name:'Test User', email:'test@example.com', password:'password123' }); assert.equal(reg.status, 201); const token = reg.body.token;
  const post = await request('POST', '/api/v1/posts', { title:'Hello API', content:'This is a sufficiently long post body.', tags:['Node'], published:true }, token); assert.equal(post.status, 201);
  const list = await request('GET', '/api/v1/posts?search=hello'); assert.equal(list.status, 200); assert.equal(list.body.data.length, 1);
  const comment = await request('POST', `/api/v1/posts/${post.body.post.id}/comments`, { content:'Great post!' }, token); assert.equal(comment.status, 201);
  const like = await request('POST', `/api/v1/posts/${post.body.post.id}/like`, null, token); assert.deepEqual(like.body, { liked:true, likes:1 });
});
