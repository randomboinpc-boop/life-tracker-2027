// Private device-only Vision Board storage (never leaves your phone, never synced to Sheets/GitHub/JSON).
(function () {
  const VISION_KEY = 'life_tracker_2027_vision_v1';
  const IMG_EXT_RE = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;

  function loadItems() {
    try {
      const raw = localStorage.getItem(VISION_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter((x) => x && typeof x === 'object' && typeof x.img === 'string' && x.img.startsWith('data:image/')) : [];
    } catch {
      return [];
    }
  }

  let items = loadItems();

  function saveItems() {
    try {
      localStorage.setItem(VISION_KEY, JSON.stringify(items));
      return { ok: true };
    } catch {
      return { ok: false, error: 'Device storage is full — remove an older photo first.' };
    }
  }

  function getItems() {
    return items.slice();
  }

  function drawToJpeg(source, srcW, srcH, maxDim, quality) {
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable on this browser.');
    ctx.fillStyle = '#09090B';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(source, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', quality);
  }

  function loadViaObjectUrl(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          resolve({ src: img, w: img.naturalWidth || img.width, h: img.naturalHeight || img.height, cleanup: () => URL.revokeObjectURL(url) });
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Image format not supported (try JPG or PNG screenshot).'));
      };
      img.src = url;
    });
  }

  function loadViaDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Browser blocked reading this file. Try picking a JPG/PNG from Files.'));
      reader.onload = () => {
        const img = new Image();
        img.onload = () => resolve({ src: img, w: img.naturalWidth || img.width, h: img.naturalHeight || img.height, cleanup: () => {} });
        img.onerror = () => reject(new Error('Unsupported image format (try JPG or PNG).'));
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  async function compressImage(file, maxDim = 640, quality = 0.72) {
    if (!file) throw new Error('Please choose an image file.');
    const looksImage = (file.type && file.type.startsWith('image/')) || IMG_EXT_RE.test(file.name || '');
    if (!looksImage) {
      throw new Error('Please pick a JPG, PNG, or WebP photo.');
    }
    if (file.size > 20 * 1024 * 1024) {
      throw new Error('Image too large (max 20 MB).');
    }

    // 1. Try createImageBitmap (fastest & handles Android gallery streams best)
    if (typeof createImageBitmap === 'function') {
      try {
        const bmp = await createImageBitmap(file);
        try {
          return drawToJpeg(bmp, bmp.width, bmp.height, maxDim, quality);
        } finally {
          if (bmp.close) bmp.close();
        }
      } catch { /* fall through to objectURL */ }
    }

    // 2. Fallback: URL.createObjectURL (avoids duplicating huge base64 strings)
    try {
      const loaded = await loadViaObjectUrl(file);
      try {
        return drawToJpeg(loaded.src, loaded.w, loaded.h, maxDim, quality);
      } finally {
        loaded.cleanup();
      }
    } catch { /* fall through to FileReader */ }

    // 3. Final fallback: FileReader data URL
    const loaded = await loadViaDataUrl(file);
    return drawToJpeg(loaded.src, loaded.w, loaded.h, maxDim, quality);
  }

  function addItem({ title, bucket = 'all', targetDays = 30, blurReveal = true, img }) {
    if (!img || !String(img).startsWith('data:image/')) {
      return { ok: false, error: 'Please pick a photo first.' };
    }
    const id = 'vb_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    items.unshift({
      id,
      title: String(title || 'Goal').trim().slice(0, 80),
      bucket: String(bucket || 'all'),
      targetDays: Math.max(1, Math.round(Number(targetDays) || 30)),
      blurReveal: Boolean(blurReveal),
      img,
      createdAt: new Date().toISOString(),
    });
    const res = saveItems();
    if (!res.ok) items.shift();
    return res;
  }

  function deleteItem(id) {
    items = items.filter((x) => x.id !== id);
    saveItems();
  }

  function getProgress(item) {
    const st = window.Store;
    let streak = 0;
    if (item.bucket === 'all') {
      streak = st.getLoggingStreak(null);
    } else if (item.bucket === 'cigs') {
      streak = st.getSmokeFreeStreak();
    } else {
      streak = st.getLoggingStreak(new Set([item.bucket]));
    }
    const target = Math.max(1, Number(item.targetDays) || 30);
    const pct = Math.min(100, Math.round((streak / target) * 100));
    const blurPx = item.blurReveal ? Math.max(0, +(14 * (1 - pct / 100)).toFixed(1)) : 0;
    return { streak, target, pct, blurPx };
  }

  window.Vision = {
    getItems,
    compressImage,
    addItem,
    deleteItem,
    getProgress,
  };
})();
