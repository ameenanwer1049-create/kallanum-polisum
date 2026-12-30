/* Realistic Portrait Avatars & Client-Side Photo Upload/Compression */

const AVATAR_STORAGE_KEY = 'kp_avatar';

export const DEFAULT_PRESET_AVATARS = [
  { url: '/avatars/avatar-1.jpg', label: 'Portrait 1' },
  { url: '/avatars/avatar-2.jpg', label: 'Portrait 2' },
  { url: '/avatars/avatar-3.jpg', label: 'Portrait 3' }
];

export async function fetchAvailableAvatars() {
  try {
    const res = await fetch('/api/avatars');
    if (!res.ok) return DEFAULT_PRESET_AVATARS;
    const data = await res.json();
    if (data && Array.isArray(data.avatars) && data.avatars.length > 0) {
      return data.avatars.map((url, idx) => ({ url, label: `Portrait ${idx + 1}` }));
    }
  } catch {
    // fallback
  }
  return DEFAULT_PRESET_AVATARS;
}

export function loadSavedAvatar() {
  try {
    const saved = localStorage.getItem(AVATAR_STORAGE_KEY);
    if (saved) return saved;
  } catch {
    // ignore
  }
  return DEFAULT_PRESET_AVATARS[0].url;
}

export function saveAvatar(avatarUrl) {
  try {
    localStorage.setItem(AVATAR_STORAGE_KEY, avatarUrl);
  } catch {
    // ignore quota errors
  }
}

/**
 * Center-crop and compress a user-selected/camera image file into a crisp 256x256 JPEG data URI
 * so socket payloads stay tiny (~12–25 KB) even with 15 players in a room.
 */
export function compressImageFileToDataUrl(file, size = 256, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      return reject(new Error('Invalid image file'));
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to load image'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');

        // Center square crop biased slightly upward for faces
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = Math.max(0, (img.height - minDim) * 0.25);

        ctx.fillStyle = '#1b1410';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

        // Subtle warm vignette matching tabletop portraits
        const grad = ctx.createRadialGradient(
          size / 2,
          size / 2,
          size * 0.34,
          size / 2,
          size / 2,
          size * 0.72
        );
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(18,12,8,0.28)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);

        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length > 140000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.65);
        }
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Refined engraved metallic SVG emblems for each role (no flat cartoon emojis).
 */
export const ROLE_SVG_ICONS = {
  king: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18l1.5-10 4.5 4.5L12 5l3 7.5L19.5 8 21 18H3z"/><path d="M4 21h16"/><circle cx="12" cy="4" r="1"/></svg>`,
  queen: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17l2-9 4 4 2-6 2 6 4-4 2 9H4z"/><path d="M6 20h12"/><circle cx="12" cy="14" r="1.2"/></svg>`,
  minister: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h10a2 2 0 0 1 0 4H8V4z"/><path d="M8 8v10a2 2 0 0 1-4 0V6a2 2 0 0 1 2-2h2"/><path d="M8 18h10a2 2 0 0 1 0 4H6"/><path d="M11 12h5"/></svg>`,
  general: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/><path d="M14.5 6.5L18 3h3v3l-3.5 3.5"/><path d="M5 14l4 4"/><path d="M7 17l-3 3"/></svg>`,
  judge: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18"/><path d="M5 7h14"/><path d="M3 13l2-6 2 6a2.5 2.5 0 0 1-4 0z"/><path d="M17 13l2-6 2 6a2.5 2.5 0 0 1-4 0z"/><path d="M8 21h8"/></svg>`,
  merchant: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7"/><path d="M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/></svg>`,
  doctor: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3"/><path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4"/><circle cx="20" cy="10" r="2"/></svg>`,
  teacher: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M9 7h7"/><path d="M9 11h5"/></svg>`,
  farmer: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22V8"/><path d="M12 12c-3.5 0-6-2.2-6-5.5 3.5 0 6 2.2 6 5.5z"/><path d="M12 12c3.5 0 6-2.2 6-5.5-3.5 0-6 2.2-6 5.5z"/><path d="M12 17c-3 0-5-1.8-5-4.5 3 0 5 1.8 5 4.5z"/><path d="M12 17c3 0 5-1.8 5-4.5-3 0-5 1.8-5 4.5z"/><path d="M12 8V2"/></svg>`,
  artisan: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"/><path d="M10 3v3l-4 5c-1.5 2-1.5 7 2 10h8c3.5-3 3.5-8 2-10l-4-5V3"/><path d="M7.5 13h9"/></svg>`,
  coolie: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11l2-6h10l2 6"/><path d="M3 11h18l-2 9H5l-2-9z"/><path d="M9 15h6"/></svg>`,
  guard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v8"/><path d="M9 11h6"/></svg>`,
  helper: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11 17l-4-4a2.8 2.8 0 0 1 4-4l1 1 1-1a2.8 2.8 0 0 1 4 4l-4 4"/><path d="M7 13l-3 3a2.8 2.8 0 0 0 4 4l3-3"/><path d="M17 13l3 3a2.8 2.8 0 0 1-4 4l-3-3"/></svg>`,
  police: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3 2.5 4 .5 1 4 2 3-2 3-1 4-4 .5L12 22l-3-2.5-4-.5-1-4-2-3 2-3 1-4 4-.5L12 2z"/><polygon points="12 7 13.5 10.5 17 11 14.3 13.4 15 17 12 15.2 9 17 9.7 13.4 7 11 10.5 10.5 12 7"/></svg>`,
  thief: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 11c2.5-3.5 6-5 10-5s7.5 1.5 10 5c-1.8 3.2-4.2 5-7 5-1.5 0-2.4-.8-3-1.8-.6 1-1.5 1.8-3 1.8-2.8 0-5.2-1.8-7-5z"/><circle cx="8.2" cy="11.4" r="1.4" fill="currentColor"/><circle cx="15.8" cy="11.4" r="1.4" fill="currentColor"/></svg>`
};

export function getRoleIconSvg(roleId) {
  return ROLE_SVG_ICONS[roleId] || ROLE_SVG_ICONS.helper;
}
