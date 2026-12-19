/* ==========================================================================
   MOBILE SELFIE & NEW YEAR WISH UPLOADER + POLAROID SOUVENIR GENERATOR
   ========================================================================== */

(function () {
  'use strict';

  const polaroidPreview = document.getElementById('polaroidPreview');
  const photoSlot = document.getElementById('photoSlot');
  const previewImg = document.getElementById('previewImg');
  const previewEmoji = document.getElementById('previewEmoji');
  const previewMsg = document.getElementById('previewMsg');
  const previewName = document.getElementById('previewName');

  const uploadForm = document.getElementById('uploadForm');
  const inputCamera = document.getElementById('inputCamera');
  const inputGallery = document.getElementById('inputGallery');
  const btnTakeSelfie = document.getElementById('btnTakeSelfie');
  const btnPickGallery = document.getElementById('btnPickGallery');

  const inputName = document.getElementById('inputName');
  const inputMessage = document.getElementById('inputMessage');
  const presetChips = document.getElementById('presetChips');
  const framePicker = document.getElementById('framePicker');
  const emojiPicker = document.getElementById('emojiPicker');
  const errorMsg = document.getElementById('errorMsg');
  const btnSubmit = document.getElementById('btnSubmit');
  const submitText = document.getElementById('submitText');

  const successPanel = document.getElementById('successPanel');
  const successHeading = document.getElementById('successHeading');
  const successDetail = document.getElementById('successDetail');
  const btnSaveSouvenir = document.getElementById('btnSaveSouvenir');
  const btnSendAnother = document.getElementById('btnSendAnother');

  let selectedFrame = 'gold';
  let selectedEmoji = '🎆';
  let compressedImageDataUrl = null;
  let lastSubmitted = null;

  /* Live Preview Sync */
  function updatePreview() {
    polaroidPreview.className = `polaroid-preview frame-${selectedFrame}`;
    previewEmoji.textContent = selectedEmoji;
    previewMsg.textContent = inputMessage.value.trim() || 'สวัสดีปีใหม่ 2027 ขอให้มีความสุขมากๆ!';
    previewName.textContent = `— ${inputName.value.trim() || 'ชื่อของคุณ'}`;
  }

  function showError(msg) {
    errorMsg.textContent = msg;
    errorMsg.style.display = msg ? 'block' : 'none';
  }

  /* Encode canvas to smallest fast format (WebP if supported, JPEG fallback) */
  function encodeCompressedImage(canvas) {
    try {
      const webp = canvas.toDataURL('image/webp', 0.78);
      if (webp && webp.startsWith('data:image/webp')) {
        return webp;
      }
    } catch (e) {}
    return canvas.toDataURL('image/jpeg', 0.78);
  }

  /* Center-crop & compress any phone photo fast to 640x640 (~25-45KB) */
  async function processPhotoFile(file) {
    if (!file) return;
    showError('');

    const drawSource = (src, width, height) => {
      const size = 640;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');

      const minSide = Math.min(width, height);
      const sx = (width - minSide) * 0.5;
      const sy = (height - minSide) * 0.5;

      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(src, sx, sy, minSide, minSide, 0, 0, size, size);

      compressedImageDataUrl = encodeCompressedImage(canvas);
      previewImg.src = compressedImageDataUrl;
      photoSlot.classList.add('has-photo');
    };

    // Fast path: createImageBitmap decodes off main thread without giant base64 strings
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file);
        try {
          drawSource(bitmap, bitmap.width, bitmap.height);
        } finally {
          bitmap.close();
        }
        return;
      } catch (e) {
        // Fallback to ObjectURL below
      }
    }

    const objUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        drawSource(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      showError('ไม่สามารถอ่านไฟล์รูปภาพนี้ได้ กรุณาลองรูปอื่น');
    };
    img.src = objUrl;
  }

  btnTakeSelfie.addEventListener('click', () => inputCamera.click());
  btnPickGallery.addEventListener('click', () => inputGallery.click());
  inputCamera.addEventListener('change', (e) => processPhotoFile(e.target.files[0]));
  inputGallery.addEventListener('change', (e) => processPhotoFile(e.target.files[0]));

  inputName.addEventListener('input', updatePreview);
  inputMessage.addEventListener('input', updatePreview);

  presetChips.addEventListener('click', (e) => {
    const btn = e.target.closest('.preset-btn');
    if (!btn) return;
    inputMessage.value = btn.dataset.txt;
    updatePreview();
  });

  framePicker.addEventListener('click', (e) => {
    const btn = e.target.closest('.frame-btn');
    if (!btn) return;
    selectedFrame = btn.dataset.frame;
    framePicker.querySelectorAll('.frame-btn').forEach((b) => b.classList.toggle('active', b === btn));
    updatePreview();
  });

  emojiPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('.emoji-btn');
    if (!btn) return;
    selectedEmoji = btn.dataset.emoji;
    emojiPicker.querySelectorAll('.emoji-btn').forEach((b) => b.classList.toggle('active', b === btn));
    updatePreview();
  });

  /* Submit to Server */
  uploadForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showError('');

    const name = inputName.value.trim() || 'ผู้ร่วมงานปีใหม่';
    const message = inputMessage.value.trim() || 'สวัสดีปีใหม่ 2027 ขอให้มีความสุขมากๆ!';

    btnSubmit.disabled = true;
    submitText.textContent = 'กำลังส่งขึ้นจอยักษ์...';

    try {
      const res = await fetch('/api/scanqr/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          message,
          frame: selectedFrame,
          emoji: selectedEmoji,
          imageDataUrl: compressedImageDataUrl
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ส่งข้อมูลไม่สำเร็จ');
      }

      lastSubmitted = {
        name,
        message,
        frame: selectedFrame,
        emoji: selectedEmoji,
        imageDataUrl: compressedImageDataUrl
      };

      uploadForm.classList.add('hidden');
      successPanel.classList.add('show');

      if (data.moderationRequired) {
        successHeading.textContent = 'ส่งคำอวยพรเรียบร้อยแล้ว! ✨';
        successDetail.textContent = 'รูปและข้อความของคุณเข้าคิวเรียบร้อย รอทีมงานกดอนุมัติขึ้นจอยักษ์สักครู่นะครับ';
      } else {
        successHeading.textContent = 'ส่งขึ้นจอยักษ์เรียบร้อยแล้ว! 🎆';
        successDetail.textContent = 'เงยหน้าดูที่จอยักษ์ได้เลย! รูปโพลารอยด์และคำอวยพรของคุณกำลังเด้งโชว์แบบเรียลไทม์';
      }
    } catch (err) {
      showError(err.message || 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่');
    } finally {
      btnSubmit.disabled = false;
      submitText.textContent = 'ส่งรูป & คำอวยพรขึ้นจอยักษ์!';
    }
  });

  /* Generate & Download Polaroid Souvenir PNG to Customer's Phone */
  btnSaveSouvenir.addEventListener('click', () => {
    if (!lastSubmitted) return;
    const themes = {
      gold:     { bg: '#FEF3C7', border: '#F59E0B', text: '#2A190B' },
      crimson:  { bg: '#FEE2E2', border: '#EF4444', text: '#450A0A' },
      midnight: { bg: '#13203E', border: '#38BDF8', text: '#F8FAFC' },
      rose:     { bg: '#FCE7F3', border: '#EC4899', text: '#500724' }
    };
    const t = themes[lastSubmitted.frame] || themes.gold;

    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 1140;
    const ctx = c.getContext('2d');

    // Outer Polaroid card
    ctx.fillStyle = t.bg;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = t.border;
    ctx.lineWidth = 22;
    ctx.strokeRect(11, 11, c.width - 22, c.height - 22);

    const finishRender = () => {
      // Emoji badge
      ctx.fillStyle = 'rgba(10, 15, 32, 0.82)';
      ctx.beginPath();
      ctx.arc(786, 786, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '50px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lastSubmitted.emoji, 786, 789);

      // Message text
      ctx.fillStyle = t.text;
      ctx.font = '700 36px Prompt, sans-serif';
      ctx.textAlign = 'center';
      const msg = lastSubmitted.message;
      if (msg.length > 26) {
        const mid = Math.ceil(msg.length / 2);
        ctx.fillText(msg.slice(0, mid), 450, 940, 780);
        ctx.fillText(msg.slice(mid), 450, 990, 780);
      } else {
        ctx.fillText(msg, 450, 965, 780);
      }

      // Author & HNY 2027 stamp
      ctx.font = '600 28px Prompt, sans-serif';
      ctx.globalAlpha = 0.8;
      ctx.fillText(`— ${lastSubmitted.name}  •  HAPPY NEW YEAR 2027`, 450, 1072);
      ctx.globalAlpha = 1;

      const link = document.createElement('a');
      link.download = `HNY2027-Polaroid-${Date.now()}.png`;
      link.href = c.toDataURL('image/png');
      link.click();
    };

    if (lastSubmitted.imageDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 60, 60, 780, 780);
        finishRender();
      };
      img.src = lastSubmitted.imageDataUrl;
    } else {
      ctx.fillStyle = '#0F1A38';
      ctx.fillRect(60, 60, 780, 780);
      ctx.font = '180px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lastSubmitted.emoji, 450, 410);
      ctx.fillStyle = '#FBBF24';
      ctx.font = '700 42px Prompt, sans-serif';
      ctx.fillText('HAPPY NEW YEAR 2027', 450, 600);
      finishRender();
    }
  });

  btnSendAnother.addEventListener('click', () => {
    compressedImageDataUrl = null;
    previewImg.src = '';
    photoSlot.classList.remove('has-photo');
    inputCamera.value = '';
    inputGallery.value = '';
    inputMessage.value = '';
    successPanel.classList.remove('show');
    uploadForm.classList.remove('hidden');
    updatePreview();
  });

  updatePreview();
})();
