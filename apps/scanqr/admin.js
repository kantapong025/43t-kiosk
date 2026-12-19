/* ==========================================================================
   ADMIN MODERATION & APPROVAL DASHBOARD FOR NEW YEAR PHOTO WALL
   ========================================================================== */

(function () {
  'use strict';

  const PIN_STORAGE_KEY = 'scanqr_admin_pin_session';

  const loginSection = document.getElementById('loginSection');
  const dashSection = document.getElementById('dashSection');
  const inputPin = document.getElementById('inputPin');
  const btnLogin = document.getElementById('btnLogin');
  const loginErr = document.getElementById('loginErr');

  const modeTitle = document.getElementById('modeTitle');
  const modeDesc = document.getElementById('modeDesc');
  const btnToggleMode = document.getElementById('btnToggleMode');
  const btnClearAll = document.getElementById('btnClearAll');

  const filterTabs = document.getElementById('filterTabs');
  const cntAll = document.getElementById('cntAll');
  const cntPending = document.getElementById('cntPending');
  const cntApproved = document.getElementById('cntApproved');
  const cntHidden = document.getElementById('cntHidden');
  const postsGrid = document.getElementById('postsGrid');

  let adminPin = sessionStorage.getItem(PIN_STORAGE_KEY) || '';
  let moderationRequired = false;
  let allPosts = [];
  let activeFilter = 'all';

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatTime(ts) {
    try {
      return new Date(ts).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch (e) {
      return '';
    }
  }

  async function adminApi(payload) {
    const res = await fetch('/api/scanqr/admin/action', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Pin': adminPin
      },
      body: JSON.stringify({ ...payload, pin: adminPin })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'เกิดข้อผิดพลาด');
    return data;
  }

  function updateModeUI() {
    if (moderationRequired) {
      modeTitle.textContent = '🔒 โหมดตรวจก่อนขึ้นจอ (ต้องรออนุมัติ)';
      modeDesc.textContent = 'รูปใหม่ทั้งหมดจะเข้าคิว "รออนุมัติ" ก่อนจนกว่าแอดมินจะกดอนุมัติขึ้นจอยักษ์';
      btnToggleMode.textContent = 'สลับเป็น: ขึ้นจออัตโนมัติ';
      btnToggleMode.classList.add('is-strict');
    } else {
      modeTitle.textContent = '⚡ โหมดขึ้นจออัตโนมัติ (Auto-Approve)';
      modeDesc.textContent = 'รูปที่ลูกค้าส่งจะขึ้นจอยักษ์ทันที และแอดมินสามารถกดซ่อนหรือลบทีหลังได้';
      btnToggleMode.textContent = 'สลับเป็น: ตรวจก่อนขึ้นจอ';
      btnToggleMode.classList.remove('is-strict');
    }
  }

  function renderPosts() {
    const pendingList = allPosts.filter((p) => p.status === 'pending');
    const approvedList = allPosts.filter((p) => p.status === 'approved');
    const hiddenList = allPosts.filter((p) => p.status === 'hidden');

    cntAll.textContent = String(allPosts.length);
    cntPending.textContent = String(pendingList.length);
    cntApproved.textContent = String(approvedList.length);
    cntHidden.textContent = String(hiddenList.length);

    const list = activeFilter === 'pending'
      ? pendingList
      : activeFilter === 'approved'
        ? approvedList
        : activeFilter === 'hidden'
          ? hiddenList
          : allPosts;

    if (list.length === 0) {
      postsGrid.innerHTML = `<div class="empty-state">ยังไม่มีรายการในหมวดนี้ — ลองสแกน QR จากมือถือส่งรูปทดสอบได้เลย!</div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    list.forEach((post) => {
      const card = document.createElement('article');
      card.className = `post-card status-${post.status}`;

      const statusText = post.status === 'pending'
        ? '⏳ รออนุมัติ'
        : post.status === 'approved'
          ? '✅ โชว์บนจอ'
          : '🚫 ซ่อนอยู่';

      const mediaHtml = post.imageUrl
        ? `<img src="${escapeHtml(post.imageUrl)}" alt="Photo" loading="lazy" decoding="async" />`
        : `<div class="no-img-emoji">${escapeHtml(post.emoji || '🎆')}</div>`;

      const primaryBtn = post.status === 'approved'
        ? `<button class="act-btn spotlight" data-act="spotlight" data-id="${escapeHtml(post.id)}" type="button">⭐ โชว์เด่นบนจอ</button>`
        : `<button class="act-btn approve" data-act="approve" data-id="${escapeHtml(post.id)}" type="button">✅ อนุมัติขึ้นจอ</button>`;

      const secondaryBtn = post.status === 'approved'
        ? `<button class="act-btn hide" data-act="hide" data-id="${escapeHtml(post.id)}" type="button">🚫 ซ่อนจากจอ</button>`
        : `<button class="act-btn delete" data-act="delete" data-id="${escapeHtml(post.id)}" type="button">🗑️ ลบถาวร</button>`;

      const extraDelete = post.status === 'approved'
        ? `<button class="act-btn delete" style="grid-column:1 / -1" data-act="delete" data-id="${escapeHtml(post.id)}" type="button">🗑️ ลบถาวร</button>`
        : '';

      card.innerHTML = `
        <div class="post-media">
          ${mediaHtml}
          <span class="status-pill pill-${post.status}">${statusText}</span>
        </div>
        <div class="post-body">
          <div class="post-author">${escapeHtml(post.emoji || '🎆')} ${escapeHtml(post.name)}</div>
          <div class="post-msg">${escapeHtml(post.message)}</div>
          <div class="post-time">ส่งเมื่อ ${formatTime(post.createdAt)} • กรอบ ${escapeHtml(post.frame)}</div>
        </div>
        <div class="post-actions">
          ${primaryBtn}
          ${secondaryBtn}
          ${extraDelete}
        </div>
      `;
      frag.appendChild(card);
    });
    postsGrid.replaceChildren(frag);
  }

  async function loadAdminPosts() {
    try {
      const res = await fetch(`/api/scanqr/posts?scope=all&pin=${encodeURIComponent(adminPin)}`, { cache: 'no-store' });
      if (res.status === 401) {
        sessionStorage.removeItem(PIN_STORAGE_KEY);
        dashSection.classList.add('hidden');
        loginSection.classList.remove('hidden');
        return;
      }
      const data = await res.json();
      moderationRequired = !!data.moderationRequired;
      allPosts = Array.isArray(data.posts) ? data.posts : [];
      updateModeUI();
      renderPosts();
    } catch (e) {}
  }

  let sseReloadTimer = null;
  function scheduleAdminReload() {
    if (sseReloadTimer) return;
    sseReloadTimer = setTimeout(() => {
      sseReloadTimer = null;
      loadAdminPosts();
    }, 180);
  }

  function connectAdminStream() {
    if (typeof EventSource === 'undefined') return;
    try {
      const es = new EventSource('/api/scanqr/stream');
      es.addEventListener('admin_update', scheduleAdminReload);
      es.addEventListener('sync_required', scheduleAdminReload);
    } catch (e) {}
  }

  async function tryLogin(pinVal) {
    loginErr.textContent = '';
    adminPin = pinVal.trim();
    if (!adminPin) {
      loginErr.textContent = 'กรุณากรอกรหัส PIN';
      return;
    }
    try {
      await adminApi({ action: 'verify' });
      sessionStorage.setItem(PIN_STORAGE_KEY, adminPin);
      loginSection.classList.add('hidden');
      dashSection.classList.remove('hidden');
      await loadAdminPosts();
      connectAdminStream();
    } catch (err) {
      loginErr.textContent = err.message || 'รหัส PIN ไม่ถูกต้อง';
    }
  }

  btnLogin.addEventListener('click', () => tryLogin(inputPin.value));
  inputPin.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') tryLogin(inputPin.value);
  });

  btnToggleMode.addEventListener('click', async () => {
    try {
      const res = await adminApi({ action: 'toggle_moderation', moderationRequired: !moderationRequired });
      moderationRequired = !!res.moderationRequired;
      updateModeUI();
    } catch (e) {
      alert(e.message);
    }
  });

  btnClearAll.addEventListener('click', async () => {
    if (!confirm('ต้องการลบรูปและคำอวยพรทั้งหมดบน Photo Wall ใช่หรือไม่?')) return;
    try {
      await adminApi({ action: 'clear_all' });
      await loadAdminPosts();
    } catch (e) {
      alert(e.message);
    }
  });

  filterTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;
    activeFilter = btn.dataset.filter;
    filterTabs.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    renderPosts();
  });

  postsGrid.addEventListener('click', async (e) => {
    const btn = e.target.closest('.act-btn');
    if (!btn) return;
    const act = btn.dataset.act;
    const id = btn.dataset.id;
    if (act === 'delete' && !confirm('ยืนยันลบรายการนี้ถาวร?')) return;

    btn.disabled = true;
    try {
      await adminApi({ action: act, id });
      await loadAdminPosts();
    } catch (err) {
      alert(err.message);
      btn.disabled = false;
    }
  });

  // Auto-login if PIN already verified in this browser tab
  if (adminPin) {
    tryLogin(adminPin);
  }
})();
