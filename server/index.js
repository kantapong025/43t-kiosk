'use strict';

const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const zlib = require('zlib');

const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const APPS_DIR = path.join(ROOT_DIR, 'apps');
const DATA_DIR = path.join(ROOT_DIR, 'data', 'scanqr');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'posts.json');

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.PORT || process.argv[2] || 8080);
const ADMIN_PIN = String(process.env.SCANQR_ADMIN_PIN || '2027');
const MAX_POSTS_KEPT = 60;
const MAX_BODY_BYTES = 1.6 * 1024 * 1024;
const STATIC_CACHE_MAX_ENTRIES = 160;
const STATIC_CACHE_MAX_FILE_BYTES = 2 * 1024 * 1024;

/* ==========================================================================
   ROUTE MAPPING (Canonical paths + Backward-compatible aliases)
   ========================================================================== */
const APP_MOUNTS = new Map([
  ['christmas', path.join(APPS_DIR, 'christmas')],
  ['gift', path.join(APPS_DIR, 'christmas')],
  ['scanqr', path.join(APPS_DIR, 'scanqr')],
  ['lanterns', path.join(APPS_DIR, 'lanterns')],
  ['chromlong', path.join(APPS_DIR, 'lanterns')],
  ['heritage', path.join(APPS_DIR, 'heritage')],
  ['before', path.join(APPS_DIR, 'heritage')],
  ['temple', path.join(APPS_DIR, 'temple')],
  ['watarun', path.join(APPS_DIR, 'temple')]
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8'
};

const COMPRESSIBLE_EXTS = new Set(['.html', '.css', '.js', '.json', '.svg', '.txt']);

/* ==========================================================================
   IN-MEMORY PRE-COMPRESSED STATIC CACHE (Brotli + Gzip + ETag)
   ========================================================================== */
const staticCache = new Map();

function buildCacheEntry(filePath, stats, rawBuffer, ext) {
  const etag = `W/"${stats.size.toString(16)}-${Math.floor(stats.mtimeMs).toString(16)}"`;
  const isCompressible = COMPRESSIBLE_EXTS.has(ext) && rawBuffer.length >= 512;

  let br = null;
  let gz = null;
  if (isCompressible) {
    try {
      br = zlib.brotliCompressSync(rawBuffer, {
        params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 }
      });
    } catch (e) {
      br = null;
    }
    try {
      gz = zlib.gzipSync(rawBuffer, { level: 6 });
    } catch (e) {
      gz = null;
    }
  }

  const entry = {
    mtimeMs: stats.mtimeMs,
    size: stats.size,
    etag,
    contentType: MIME_TYPES[ext] || 'application/octet-stream',
    raw: rawBuffer,
    br,
    gz
  };

  if (staticCache.size >= STATIC_CACHE_MAX_ENTRIES) {
    const oldestKey = staticCache.keys().next().value;
    if (oldestKey) staticCache.delete(oldestKey);
  }
  staticCache.set(filePath, entry);
  return entry;
}

async function getStaticEntry(filePath) {
  const stats = await fsp.stat(filePath);
  if (!stats.isFile()) return null;

  const cached = staticCache.get(filePath);
  if (cached && cached.mtimeMs === stats.mtimeMs && cached.size === stats.size) {
    return cached;
  }

  const ext = path.extname(filePath).toLowerCase();
  if (stats.size > STATIC_CACHE_MAX_FILE_BYTES) {
    return {
      streamOnly: true,
      mtimeMs: stats.mtimeMs,
      size: stats.size,
      etag: `W/"${stats.size.toString(16)}-${Math.floor(stats.mtimeMs).toString(16)}"`,
      contentType: MIME_TYPES[ext] || 'application/octet-stream'
    };
  }

  const rawBuffer = await fsp.readFile(filePath);
  return buildCacheEntry(filePath, stats, rawBuffer, ext);
}

function pickEncoding(req, entry) {
  const accept = String(req.headers['accept-encoding'] || '');
  if (entry.br && accept.includes('br')) return { enc: 'br', buf: entry.br };
  if (entry.gz && accept.includes('gzip')) return { enc: 'gzip', buf: entry.gz };
  return { enc: null, buf: entry.raw };
}

function getCacheControl(ext, isUpload) {
  if (isUpload) return 'public, max-age=31536000, immutable';
  if (ext === '.html') return 'no-cache';
  return 'public, max-age=3600, stale-while-revalidate=86400';
}

async function serveFile(req, res, filePath, isUpload = false) {
  let entry;
  try {
    entry = await getStaticEntry(filePath);
  } catch (e) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }

  if (!entry) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const baseHeaders = {
    'Content-Type': entry.contentType,
    'Cache-Control': getCacheControl(ext, isUpload),
    'ETag': entry.etag,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin'
  };

  if (req.headers['if-none-match'] === entry.etag) {
    res.writeHead(304, baseHeaders);
    res.end();
    return;
  }

  if (entry.streamOnly) {
    baseHeaders['Content-Length'] = entry.size;
    res.writeHead(200, baseHeaders);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
    stream.pipe(res);
    return;
  }

  const { enc, buf } = pickEncoding(req, entry);
  if (enc) {
    baseHeaders['Content-Encoding'] = enc;
    baseHeaders['Vary'] = 'Accept-Encoding';
  }
  baseHeaders['Content-Length'] = buf.length;

  res.writeHead(200, baseHeaders);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(buf);
}

/* ==========================================================================
   SCANQR PHOTO WALL STORAGE (Async Atomic Saves) & REAL-TIME SSE STATE
   ========================================================================== */
const sseClients = new Set();

function ensureScanQrDirsSync() {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

function normalizeImageUrl(url) {
  if (!url) return null;
  if (url.startsWith('/ScanQR/data/uploads/')) {
    return `/uploads/${path.basename(url)}`;
  }
  return url;
}

function loadScanQrDb() {
  ensureScanQrDirsSync();
  try {
    if (fs.existsSync(DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      const posts = Array.isArray(parsed.posts)
        ? parsed.posts.map((p) => ({ ...p, imageUrl: normalizeImageUrl(p.imageUrl) }))
        : [];
      return {
        moderationRequired: !!parsed.moderationRequired,
        posts
      };
    }
  } catch (e) {
    console.error('[ScanQR] Fallback to clean DB:', e.message);
  }
  return { moderationRequired: false, posts: [] };
}

let scanQrDb = loadScanQrDb();

// Coalesced atomic async DB writer (never blocks event loop or corrupts SD card)
let dbWriteInFlight = null;
let dbWritePending = false;

function scheduleSaveScanQrDb() {
  dbWritePending = true;
  if (dbWriteInFlight) return dbWriteInFlight;

  dbWriteInFlight = (async () => {
    while (dbWritePending) {
      dbWritePending = false;
      const tmpFile = `${DB_FILE}.tmp`;
      try {
        await fsp.mkdir(UPLOAD_DIR, { recursive: true });
        const payload = JSON.stringify(scanQrDb, null, 2);
        await fsp.writeFile(tmpFile, payload, 'utf8');
        await fsp.rename(tmpFile, DB_FILE);
      } catch (e) {
        console.error('[ScanQR] Failed to save posts.json:', e.message);
      }
    }
    dbWriteInFlight = null;
  })();

  return dbWriteInFlight;
}

function broadcastSse(eventName, payload) {
  if (sseClients.size === 0) return;
  const msg = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(msg);
    } catch (e) {
      sseClients.delete(res);
    }
  }
}

// 15s SSE heartbeat keeps Tailscale Funnel / Cloudflare Tunnel proxies alive
const heartbeatTimer = setInterval(() => {
  for (const res of sseClients) {
    try {
      res.write(': ping\n\n');
    } catch (e) {
      sseClients.delete(res);
    }
  }
}, 15000);
heartbeatTimer.unref();

function sendJson(req, res, statusCode, obj) {
  const raw = Buffer.from(JSON.stringify(obj), 'utf8');
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  };

  const accept = String(req.headers['accept-encoding'] || '');
  if (raw.length >= 1024 && accept.includes('gzip')) {
    const gz = zlib.gzipSync(raw, { level: 5 });
    headers['Content-Encoding'] = 'gzip';
    headers['Vary'] = 'Accept-Encoding';
    headers['Content-Length'] = gz.length;
    res.writeHead(statusCode, headers);
    res.end(gz);
    return;
  }

  headers['Content-Length'] = raw.length;
  res.writeHead(statusCode, headers);
  res.end(raw);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function deleteUploadFile(imageUrl) {
  if (!imageUrl) return;
  if (!imageUrl.startsWith('/uploads/') && !imageUrl.startsWith('/ScanQR/data/uploads/')) return;
  const filename = path.basename(imageUrl);
  const full = path.join(UPLOAD_DIR, filename);
  fsp.unlink(full).catch(() => {});
}

function sanitizeText(str, maxLen) {
  return String(str || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/* ==========================================================================
   SCANQR API ROUTER
   ========================================================================== */
async function handleScanQrApi(req, res, parsedUrl) {
  const pathname = parsedUrl.pathname;

  // 1. Live SSE Stream
  if (req.method === 'GET' && pathname === '/api/scanqr/stream') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    });
    res.write('retry: 3000\n: connected\n\n');
    sseClients.add(res);
    req.on('close', () => {
      sseClients.delete(res);
    });
    return true;
  }

  // 2. Fetch Posts (?scope=approved | all)
  if (req.method === 'GET' && pathname === '/api/scanqr/posts') {
    const scope = parsedUrl.searchParams.get('scope') || 'approved';
    if (scope === 'all') {
      const pin = parsedUrl.searchParams.get('pin') || req.headers['x-admin-pin'] || '';
      if (pin !== ADMIN_PIN) {
        sendJson(req, res, 401, { error: 'รหัสผ่านแอดมินไม่ถูกต้อง' });
        return true;
      }
      sendJson(req, res, 200, {
        moderationRequired: scanQrDb.moderationRequired,
        posts: scanQrDb.posts
      });
      return true;
    }

    const approved = scanQrDb.posts.filter((p) => p.status === 'approved');
    sendJson(req, res, 200, {
      moderationRequired: scanQrDb.moderationRequired,
      posts: approved
    });
    return true;
  }

  // 3. Submit New Selfie & Wish from Mobile
  if (req.method === 'POST' && pathname === '/api/scanqr/posts') {
    try {
      const body = await readJsonBody(req);
      const name = sanitizeText(body.name, 28) || 'ผู้ร่วมงานปีใหม่';
      const message = sanitizeText(body.message, 120);
      const frame = ['gold', 'crimson', 'midnight', 'rose'].includes(body.frame) ? body.frame : 'gold';
      const emoji = sanitizeText(body.emoji, 8) || '🎆';

      if (!message && !body.imageDataUrl) {
        sendJson(req, res, 400, { error: 'กรุณาถ่ายรูปหรือพิมพ์คำอวยพรอย่างน้อย 1 อย่าง' });
        return true;
      }

      let imageUrl = null;
      if (typeof body.imageDataUrl === 'string' && body.imageDataUrl.startsWith('data:image/')) {
        const match = body.imageDataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i);
        if (!match) {
          sendJson(req, res, 400, { error: 'รูปแบบไฟล์รูปภาพไม่รองรับ' });
          return true;
        }
        const rawExt = match[1].toLowerCase();
        const ext = rawExt === 'png' ? 'png' : rawExt === 'webp' ? 'webp' : 'jpg';
        const imgBuf = Buffer.from(match[2], 'base64');
        if (imgBuf.length > 1.1 * 1024 * 1024) {
          sendJson(req, res, 400, { error: 'ไฟล์รูปภาพใหญ่เกินไป' });
          return true;
        }
        await fsp.mkdir(UPLOAD_DIR, { recursive: true });
        const fileId = `p_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
        await fsp.writeFile(path.join(UPLOAD_DIR, fileId), imgBuf);
        imageUrl = `/uploads/${fileId}`;
      }

      const post = {
        id: `post_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name,
        message: message || 'สวัสดีปีใหม่ 2027 ขอให้มีความสุขมากๆ!',
        frame,
        emoji,
        imageUrl,
        status: scanQrDb.moderationRequired ? 'pending' : 'approved',
        createdAt: Date.now()
      };

      scanQrDb.posts.unshift(post);

      while (scanQrDb.posts.length > MAX_POSTS_KEPT) {
        const removed = scanQrDb.posts.pop();
        if (removed && removed.imageUrl) deleteUploadFile(removed.imageUrl);
      }

      scheduleSaveScanQrDb();

      if (post.status === 'approved') {
        broadcastSse('new_approved', { post });
      }
      broadcastSse('admin_update', {
        moderationRequired: scanQrDb.moderationRequired,
        post
      });

      sendJson(req, res, 201, {
        ok: true,
        post,
        moderationRequired: scanQrDb.moderationRequired
      });
    } catch (err) {
      const code = err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
      sendJson(req, res, code, {
        error: err.message === 'PAYLOAD_TOO_LARGE' ? 'รูปภาพมีขนาดใหญ่เกินกำหนด' : 'ข้อมูลไม่ถูกต้อง'
      });
    }
    return true;
  }

  // 4. Admin Moderation Actions
  if (req.method === 'POST' && pathname === '/api/scanqr/admin/action') {
    try {
      const body = await readJsonBody(req);
      const pin = String(body.pin || req.headers['x-admin-pin'] || '');
      if (pin !== ADMIN_PIN) {
        sendJson(req, res, 401, { error: 'รหัสผ่านแอดมินไม่ถูกต้อง' });
        return true;
      }

      const action = body.action;
      const id = body.id;

      if (action === 'verify') {
        sendJson(req, res, 200, { ok: true, moderationRequired: scanQrDb.moderationRequired });
        return true;
      }

      if (action === 'toggle_moderation') {
        scanQrDb.moderationRequired = !!body.moderationRequired;
        scheduleSaveScanQrDb();
        broadcastSse('admin_update', { moderationRequired: scanQrDb.moderationRequired });
        sendJson(req, res, 200, { ok: true, moderationRequired: scanQrDb.moderationRequired });
        return true;
      }

      if (action === 'clear_all') {
        scanQrDb.posts.forEach((p) => deleteUploadFile(p.imageUrl));
        scanQrDb.posts = [];
        scheduleSaveScanQrDb();
        broadcastSse('sync_required', { reason: 'clear_all' });
        sendJson(req, res, 200, { ok: true });
        return true;
      }

      const idx = scanQrDb.posts.findIndex((p) => p.id === id);
      if (idx === -1) {
        sendJson(req, res, 404, { error: 'ไม่พบรายการที่ต้องการ' });
        return true;
      }

      const target = scanQrDb.posts[idx];

      if (action === 'approve') {
        target.status = 'approved';
        scheduleSaveScanQrDb();
        broadcastSse('new_approved', { post: target });
        broadcastSse('admin_update', { moderationRequired: scanQrDb.moderationRequired });
        sendJson(req, res, 200, { ok: true, post: target });
        return true;
      }

      if (action === 'reject' || action === 'hide') {
        target.status = 'hidden';
        scheduleSaveScanQrDb();
        broadcastSse('sync_required', { reason: 'hidden', id });
        broadcastSse('admin_update', { moderationRequired: scanQrDb.moderationRequired });
        sendJson(req, res, 200, { ok: true, post: target });
        return true;
      }

      if (action === 'spotlight') {
        target.status = 'approved';
        scheduleSaveScanQrDb();
        broadcastSse('spotlight', { post: target });
        broadcastSse('admin_update', { moderationRequired: scanQrDb.moderationRequired });
        sendJson(req, res, 200, { ok: true, post: target });
        return true;
      }

      if (action === 'delete') {
        deleteUploadFile(target.imageUrl);
        scanQrDb.posts.splice(idx, 1);
        scheduleSaveScanQrDb();
        broadcastSse('sync_required', { reason: 'deleted', id });
        broadcastSse('admin_update', { moderationRequired: scanQrDb.moderationRequired });
        sendJson(req, res, 200, { ok: true });
        return true;
      }

      sendJson(req, res, 400, { error: 'Unknown action' });
    } catch (e) {
      sendJson(req, res, 400, { error: 'Invalid request' });
    }
    return true;
  }

  return false;
}

/* ==========================================================================
   SAFE PATH RESOLUTION & STATIC ROUTER
   ========================================================================== */
function safeResolve(baseDir, relPath) {
  const target = path.resolve(baseDir, relPath.replace(/^\/+/, ''));
  const normalizedBase = baseDir.endsWith(path.sep) ? baseDir : baseDir + path.sep;
  if (target !== baseDir && !target.startsWith(normalizedBase)) {
    return null;
  }
  return target;
}

function getLanAddresses() {
  const nets = os.networkInterfaces();
  const addresses = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      const isIPv4 = net.family === 'IPv4' || net.family === 4;
      if (isIPv4 && !net.internal) {
        addresses.push({ name, address: net.address });
      }
    }
  }
  return addresses;
}

const server = http.createServer(async (req, res) => {
  let parsedUrl;
  try {
    parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('400 Bad Request');
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(parsedUrl.pathname);
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('400 Bad Request');
    return;
  }

  // Health check endpoint (useful for monitoring / Raspberry Pi scripts)
  if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/healthz') {
    const memMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
    sendJson(req, res, 200, {
      ok: true,
      uptimeSec: Math.round(process.uptime()),
      memoryMb: memMb,
      sseClients: sseClients.size,
      cachedStaticFiles: staticCache.size,
      posts: scanQrDb.posts.length
    });
    return;
  }

  // ScanQR API & SSE
  if (pathname.startsWith('/api/scanqr/')) {
    const handled = await handleScanQrApi(req, res, parsedUrl);
    if (handled) return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('405 Method Not Allowed');
    return;
  }

  // 1. Uploaded Photos (/uploads/<file> + legacy /ScanQR/data/uploads/<file>)
  if (pathname.startsWith('/uploads/') || pathname.startsWith('/ScanQR/data/uploads/')) {
    const fileName = path.basename(pathname);
    const uploadPath = safeResolve(UPLOAD_DIR, fileName);
    if (!uploadPath) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('403 Forbidden');
      return;
    }
    await serveFile(req, res, uploadPath, true);
    return;
  }

  // 2. Portal Hub Root (/)
  if (pathname === '/' || pathname === '/index.html') {
    await serveFile(req, res, path.join(PUBLIC_DIR, 'index.html'), false);
    return;
  }

  // 3. Mounted App Subpaths (/christmas/, /scanqr/, /lanterns/, /heritage/ + aliases)
  const trimmed = pathname.replace(/^\/+/, '');
  const slashIdx = trimmed.indexOf('/');
  const firstSeg = (slashIdx === -1 ? trimmed : trimmed.slice(0, slashIdx)).toLowerCase();

  if (APP_MOUNTS.has(firstSeg)) {
    // Ensure trailing slash for directory root so relative assets (styles.css, app.js) resolve cleanly
    if (slashIdx === -1) {
      res.writeHead(301, { Location: `/${firstSeg}/` });
      res.end();
      return;
    }

    const baseDir = APP_MOUNTS.get(firstSeg);
    let subPath = trimmed.slice(slashIdx + 1);
    if (!subPath || subPath.endsWith('/')) {
      subPath += 'index.html';
    }

    const resolved = safeResolve(baseDir, subPath);
    if (!resolved) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('403 Forbidden');
      return;
    }
    await serveFile(req, res, resolved, false);
    return;
  }

  // 4. Fallback to public/ assets (e.g. favicon.svg)
  const publicPath = safeResolve(PUBLIC_DIR, trimmed);
  if (publicPath) {
    await serveFile(req, res, publicPath, false);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('404 Not Found');
});

// Keep-Alive tuning for Tailscale Funnel & Cloudflare Tunnel stability
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n[ERROR] พอร์ต ${PORT} ถูกใช้งานอยู่แล้ว ลองเปลี่ยนพอร์ต เช่น: node server.js 8090\n`);
  } else {
    console.error('\n[ERROR]', err.message);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const lans = getLanAddresses();
  console.log('\n====================================================================');
  console.log('  🚀 Kiosk Portal Server (Raspberry Pi Fast Edition) — พร้อมใช้งาน!');
  console.log('====================================================================');
  console.log(`  🏠 หน้าเมนูรวม (Hub)       : http://localhost:${PORT}/`);
  console.log(`  🎄 เปิดกล่องคริสต์มาส      : http://localhost:${PORT}/christmas/`);
  console.log(`  📸 ScanQR Photo Wall      : http://localhost:${PORT}/scanqr/`);
  console.log(`  📱 หน้ามือถือส่งรูป        : http://localhost:${PORT}/scanqr/send.html`);
  console.log(`  🛡️  แอดมิน (PIN ${ADMIN_PIN})      : http://localhost:${PORT}/scanqr/admin.html`);
  console.log(`  🏮 โคมลอยปีใหม่           : http://localhost:${PORT}/lanterns/`);
  console.log(`  🏛️  ประวัติบริษัท           : http://localhost:${PORT}/heritage/`);
  console.log(`  🛕 วัดอรุณ (สไลด์อัตโนมัติ) : http://localhost:${PORT}/temple/`);
  if (lans.length > 0) {
    console.log('\n  เปิดจากเครื่องอื่นใน Wi-Fi / LAN เดียวกัน:');
    lans.forEach((item) => {
      console.log(`    ➜  http://${item.address}:${PORT}/   (${item.name})`);
    });
  }
  console.log('====================================================================\n');
});

// Graceful shutdown for systemd / Raspberry Pi reboot
async function shutdown(signal) {
  console.log(`\n[Server] ได้รับสัญญาณ ${signal} กำลังปิดเซิร์ฟเวอร์อย่างปลอดภัย...`);
  for (const res of sseClients) {
    try { res.end(); } catch (e) {}
  }
  sseClients.clear();
  if (dbWriteInFlight) {
    await dbWriteInFlight;
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
