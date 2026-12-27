// Private device-only Vision Board storage (never leaves your phone, never synced to Sheets/GitHub/JSON).
(function () {
  const VISION_KEY = 'life_tracker_2027_vision_v1';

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

  function compressImage(file, maxDim = 640, quality = 0.72) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type || !file.type.startsWith('image/')) {
        reject(new Error('Please choose an image file.'));
        return;
      }
      if (file.size > 12 * 1024 * 1024) {
        reject(new Error('Image too large (max 12 MB).'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read image.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file.'));
        img.onload = () => {
          let { width, height } = img;
          const scale = Math.min(1, maxDim / Math.max(width, height));
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(dataUrl);
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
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
