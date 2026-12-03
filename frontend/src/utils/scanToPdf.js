/**
 * Utilitas CamScanner Client-Side:
 * - Deteksi tepi/area kertas secara real-time dari frame video
 * - Auto-crop, rotasi, dan filter Magic Color / B&W
 * - Rakit 1 atau banyak halaman menjadi dokumen PDF A4 standar (PDF 1.4)
 */

/**
 * Hitung threshold optimal (metode Otsu) dari array luminansi 0-255.
 */
function hitungOtsuThreshold(lum) {
  const hist = new Int32Array(256);
  for (let i = 0; i < lum.length; i++) hist[lum[i]]++;

  const total = lum.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];

  let sumB = 0;
  let wB = 0;
  let maxVar = 0;
  let threshold = 150;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;

    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const varBetween = wB * wF * (mB - mF) * (mB - mF);

    if (varBetween > maxVar) {
      maxVar = varBetween;
      threshold = t;
    }
  }

  return Math.max(95, Math.min(200, threshold));
}

/**
 * Mendeteksi bounding box kertas paling akurat dari elemen video atau gambar
 * menggunakan Otsu threshold, dilasi ringan, dan komponen terhubung terbesar.
 */
export function deteksiAreaKertas(sourceEl) {
  const srcW = sourceEl?.videoWidth || sourceEl?.naturalWidth || sourceEl?.width || 0;
  const srcH = sourceEl?.videoHeight || sourceEl?.naturalHeight || sourceEl?.height || 0;
  if (!sourceEl || !srcW || !srcH) {
    return { terdeteksi: false, box: null };
  }

  const sw = 96;
  const sh = Math.max(54, Math.min(140, Math.round((sw * srcH) / srcW)));
  const c = deteksiAreaKertas._canvas || (deteksiAreaKertas._canvas = document.createElement('canvas'));
  c.width = sw;
  c.height = sh;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sourceEl, 0, 0, sw, sh);

  const imgData = ctx.getImageData(0, 0, sw, sh).data;
  const lum = new Uint8Array(sw * sh);
  const sat = new Uint8Array(sw * sh);
  for (let i = 0, p = 0; i < imgData.length; i += 4, p++) {
    const r = imgData[i], g = imgData[i + 1], b = imgData[i + 2];
    lum[p] = (r * 77 + g * 150 + b * 29) >> 8;
    const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
    const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
    sat[p] = mx - mn;
  }

  const threshold = hitungOtsuThreshold(lum);

  // Masker piksel kertas: terang DAN netral (saturasi rendah, bukan meja berwarna/berpola)
  const rawMask = new Uint8Array(sw * sh);
  const padX = Math.floor(sw * 0.02);
  const padY = Math.floor(sh * 0.02);
  for (let y = padY; y < sh - padY; y++) {
    for (let x = padX; x < sw - padX; x++) {
      const idx = y * sw + x;
      if (lum[idx] >= threshold && sat[idx] <= 64) {
        rawMask[idx] = 1;
      }
    }
  }

  // Hanya tutup celah 1px vertikal/horizontal di dalam teks, JANGAN dilasi penuh agar garis bayangan tepi kertas tetap memutus latar
  const mask = new Uint8Array(rawMask);
  for (let y = 1; y < sh - 1; y++) {
    for (let x = 1; x < sw - 1; x++) {
      const idx = y * sw + x;
      if (!rawMask[idx] && ((rawMask[idx - sw] && rawMask[idx + sw]) || (rawMask[idx - 1] && rawMask[idx + 1]))) {
        mask[idx] = 1;
      }
    }
  }

  // Cari komponen terhubung terbesar (BFS) agar pantulan/objek kecil di luar kertas terabaikan
  const visited = new Uint8Array(sw * sh);
  const queue = new Int32Array(sw * sh);
  let bestCount = 0;
  let bestMinX = sw, bestMaxX = 0, bestMinY = sh, bestMaxY = 0;

  for (let y = padY; y < sh - padY; y++) {
    for (let x = padX; x < sw - padX; x++) {
      const start = y * sw + x;
      if (!mask[start] || visited[start]) continue;

      let head = 0, tail = 0;
      queue[tail++] = start;
      visited[start] = 1;

      let count = 0;
      let minX = x, maxX = x, minY = y, maxY = y;

      while (head < tail) {
        const curr = queue[head++];
        const cx = curr % sw;
        const cy = (curr / sw) | 0;
        count++;

        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        if (cx > 0 && mask[curr - 1] && !visited[curr - 1]) {
          visited[curr - 1] = 1; queue[tail++] = curr - 1;
        }
        if (cx < sw - 1 && mask[curr + 1] && !visited[curr + 1]) {
          visited[curr + 1] = 1; queue[tail++] = curr + 1;
        }
        if (cy > 0 && mask[curr - sw] && !visited[curr - sw]) {
          visited[curr - sw] = 1; queue[tail++] = curr - sw;
        }
        if (cy < sh - 1 && mask[curr + sw] && !visited[curr + sw]) {
          visited[curr + sw] = 1; queue[tail++] = curr + sw;
        }
      }

      if (count > bestCount) {
        bestCount = count;
        bestMinX = minX; bestMaxX = maxX;
        bestMinY = minY; bestMaxY = maxY;
      }
    }
  }

  // Pangkas tepi latar berpola/berbintik yang kepadatan putih bersihnya < 62%
  while (bestMinY < bestMaxY) {
    let rowOn = 0;
    const spanX = bestMaxX - bestMinX + 1;
    for (let x = bestMinX; x <= bestMaxX; x++) if (rawMask[bestMinY * sw + x]) rowOn++;
    if (rowOn / spanX >= 0.62) break;
    bestMinY++;
  }
  while (bestMaxY > bestMinY) {
    let rowOn = 0;
    const spanX = bestMaxX - bestMinX + 1;
    for (let x = bestMinX; x <= bestMaxX; x++) if (rawMask[bestMaxY * sw + x]) rowOn++;
    if (rowOn / spanX >= 0.62) break;
    bestMaxY--;
  }
  while (bestMinX < bestMaxX) {
    let colOn = 0;
    const spanY = bestMaxY - bestMinY + 1;
    for (let y = bestMinY; y <= bestMaxY; y++) if (rawMask[y * sw + bestMinX]) colOn++;
    if (colOn / spanY >= 0.62) break;
    bestMinX++;
  }
  while (bestMaxX > bestMinX) {
    let colOn = 0;
    const spanY = bestMaxY - bestMinY + 1;
    for (let y = bestMinY; y <= bestMaxY; y++) if (rawMask[y * sw + bestMaxX]) colOn++;
    if (colOn / spanY >= 0.62) break;
    bestMaxX--;
  }

  const boxW = bestMaxX - bestMinX + 1;
  const boxH = bestMaxY - bestMinY + 1;
  const areaRatio = (boxW * boxH) / (sw * sh);
  const fillRatio = boxW > 0 && boxH > 0 ? bestCount / (boxW * boxH) : 0;

  // Pastikan ada kontras antara area kertas dan area gelap di frame (tahan meski kertas menyentuh tepi)
  let inSum = 0, inN = 0;
  const bgSamples = [];
  for (let y = 0; y < sh; y += 2) {
    for (let x = 0; x < sw; x += 2) {
      const val = lum[y * sw + x];
      if (x >= bestMinX && x <= bestMaxX && y >= bestMinY && y <= bestMaxY) {
        inSum += val;
        inN++;
      } else {
        bgSamples.push(val);
      }
    }
  }
  let bgMean = 0;
  if (bgSamples.length > 0) {
    for (let i = 0; i < bgSamples.length; i++) bgMean += bgSamples[i];
    bgMean /= bgSamples.length;
  }
  const inMean = inN ? inSum / inN : 0;
  const contrast = bgSamples.length > 8 ? inMean - bgMean : 20;

  const terdeteksi =
    areaRatio >= 0.10 &&
    areaRatio <= 0.96 &&
    fillRatio >= 0.40 &&
    contrast >= 10 &&
    boxW >= 24 &&
    boxH >= 24;

  if (!terdeteksi) {
    return { terdeteksi: false, box: null };
  }

  // Border pas menempel tepat di tepi kertas tanpa membawa latar belakang
  const x = Math.max(0, bestMinX / sw);
  const y = Math.max(0, bestMinY / sh);
  const w = Math.min(1 - x, boxW / sw);
  const h = Math.min(1 - y, boxH / sh);

  return {
    terdeteksi: true,
    box: { x, y, w, h },
  };
}

/**
 * Wrapper deteksi real-time dari frame video.
 */
export function deteksiKertasDariFrame(videoEl) {
  return deteksiAreaKertas(videoEl);
}

/**
 * Memproses gambar (dari kamera/galeri) dengan auto-crop sesuai ukuran kertas, rotasi, dan filter CamScanner.
 */
export async function prosesHalamanScan(
  fileOrBlob,
  { filterMode = 'magic', cropBox = null, autoCrop = false, rotasi = 0 } = {}
) {
  const img = await muatGambar(fileOrBlob);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  // Jika diminta autoCrop dan belum ada cropBox eksplisit, deteksi tepi kertas langsung dari foto
  let appliedCropBox = cropBox;
  if (autoCrop && !appliedCropBox) {
    const deteksi = deteksiAreaKertas(img);
    if (deteksi.terdeteksi && deteksi.box) {
      appliedCropBox = deteksi.box;
    }
  }

  // Hitung area crop
  const sx = appliedCropBox ? Math.max(0, Math.round(appliedCropBox.x * srcW)) : 0;
  const sy = appliedCropBox ? Math.max(0, Math.round(appliedCropBox.y * srcH)) : 0;
  const sw = appliedCropBox ? Math.min(srcW - sx, Math.round(appliedCropBox.w * srcW)) : srcW;
  const sh = appliedCropBox ? Math.min(srcH - sy, Math.round(appliedCropBox.h * srcH)) : srcH;

  const MAX_DIM = 1400;
  let w = sw;
  let h = sh;
  if (w > MAX_DIM || h > MAX_DIM) {
    const ratio = Math.min(MAX_DIM / w, MAX_DIM / h);
    w = Math.round(w * ratio);
    h = Math.round(h * ratio);
  }

  const isRotated90 = rotasi === 90 || rotasi === 270;
  const canvas = document.createElement('canvas');
  canvas.width = isRotated90 ? h : w;
  canvas.height = isRotated90 ? w : h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotasi * Math.PI) / 180);
  ctx.drawImage(img, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
  ctx.restore();

  // Terapkan filter level piksel ala CamScanner (normalisasi white-point kertas agar rapi & tajam)
  if (filterMode === 'magic' || filterMode === 'bw') {
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imageData.data;

    // Cari titik putih kertas (persentil ke-85 luminansi) agar bayangan tipis tetap jadi putih bersih
    const hist = new Int32Array(256);
    for (let i = 0; i < d.length; i += 16) {
      const l = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
      hist[l]++;
    }
    const sampleTotal = Math.ceil(d.length / 16);
    let acc = 0;
    let whiteRef = 215;
    for (let t = 0; t < 256; t++) {
      acc += hist[t];
      if (acc >= sampleTotal * 0.85) {
        whiteRef = Math.max(155, Math.min(235, t));
        break;
      }
    }
    const whiteCut = whiteRef * 0.80;

    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      if (filterMode === 'bw') {
        // Hitam putih dokumen tajam adaptif terhadap whiteRef
        const hi = whiteCut;
        const lo = whiteCut * 0.62;
        const val = lum >= hi ? 255 : lum <= lo ? 16 : Math.round(((lum - lo) / (hi - lo)) * 255);
        d[i] = d[i + 1] = d[i + 2] = val;
      } else {
        // Magic Color: putihkan latar kertas dengan bersih, pertajam tinta & warna stempel/logo
        const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
        const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
        const sat = mx - mn;

        if (lum >= whiteCut && sat < 55) {
          d[i] = d[i + 1] = d[i + 2] = 255;
        } else if (lum >= whiteCut * 0.86 && sat < 50) {
          const boost = 255 / Math.max(120, whiteRef);
          d[i] = Math.min(255, Math.round(r * boost));
          d[i + 1] = Math.min(255, Math.round(g * boost));
          d[i + 2] = Math.min(255, Math.round(b * boost));
        } else {
          d[i] = Math.max(0, Math.min(255, Math.round((r - 128) * 1.28 + 115)));
          d[i + 1] = Math.max(0, Math.min(255, Math.round((g - 128) * 1.28 + 115)));
          d[i + 2] = Math.max(0, Math.min(255, Math.round((b - 128) * 1.28 + 115)));
        }
      }
    }
    ctx.putImageData(imageData, 0, 0);
  }

  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.80);
  const jpegBytes = base64KeUint8Array(jpegDataUrl.split(',')[1]);

  return {
    previewDataUrl: jpegDataUrl,
    jpegBytes,
    width: canvas.width,
    height: canvas.height,
    cropBox: appliedCropBox,
  };
}

const MAX_PDF_BYTES = 980 * 1024; // Target <= 980 KB agar selalu di bawah batas 1 MB

async function kompresHalaman(hal, scaleFactor, quality) {
  const src = hal.previewDataUrl;
  if (!src) return hal;
  const img = await new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = src;
  });
  const w = Math.max(320, Math.round(hal.width * scaleFactor));
  const h = Math.max(320, Math.round(hal.height * scaleFactor));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const dataUrl = c.toDataURL('image/jpeg', quality);
  return {
    ...hal,
    width: w,
    height: h,
    previewDataUrl: dataUrl,
    jpegBytes: base64KeUint8Array(dataUrl.split(',')[1]),
  };
}

/**
 * Menggabungkan satu atau beberapa halaman hasil scan menjadi 1 file PDF A4 standar
 * dengan kompresi otomatis agar ukuran total tidak melebihi 1 MB.
 */
export async function gabungHalamanJadiPdf(halamanList, namaFile = 'camscanner_surat.pdf') {
  if (!halamanList || halamanList.length === 0) {
    throw new Error('Minimal 1 halaman diperlukan untuk membuat PDF.');
  }

  let currentPages = halamanList;
  let pdfBytes = rakitMultiPagePdfA4(currentPages);

  const steps = [
    { scale: 0.9, quality: 0.72 },
    { scale: 0.8, quality: 0.60 },
    { scale: 0.68, quality: 0.50 },
    { scale: 0.55, quality: 0.42 },
    { scale: 0.45, quality: 0.35 },
  ];

  for (const step of steps) {
    if (pdfBytes.length <= MAX_PDF_BYTES) break;
    currentPages = await Promise.all(
      halamanList.map((h) => kompresHalaman(h, step.scale, step.quality))
    );
    pdfBytes = rakitMultiPagePdfA4(currentPages);
  }

  return new File([pdfBytes], namaFile, { type: 'application/pdf' });
}

/**
 * Helper kompatibilitas 1 halaman langsung ke PDF.
 */
export async function gambarKeScanPdf(fileOrBlob, { modeDokumen = true, namaFile = 'scan_surat_permohonan.pdf' } = {}) {
  const hasil = await prosesHalamanScan(fileOrBlob, {
    filterMode: modeDokumen ? 'magic' : 'asli',
    autoCrop: true,
  });
  const pdfFile = await gabungHalamanJadiPdf([hasil], namaFile);
  return {
    pdfFile,
    previewDataUrl: hasil.previewDataUrl,
    sizeKb: (pdfFile.size / 1024).toFixed(1),
  };
}

function muatGambar(fileOrBlob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(fileOrBlob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function base64KeUint8Array(base64) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

/**
 * Merakit PDF 1.4 multi-halaman dengan ukuran halaman & tata letak 100% persis
 * mengikuti proporsi gambar hasil crop (skala A4, tanpa margin berlebih).
 */
function rakitMultiPagePdfA4(halamanList) {
  const enc = new TextEncoder();

  const chunks = [];
  const offsets = [0]; // objek 0 dummy
  let totalLen = 0;

  const pushStr = (s) => {
    const b = enc.encode(s);
    chunks.push(b);
    totalLen += b.length;
  };
  const pushBytes = (b) => {
    chunks.push(b);
    totalLen += b.length;
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // Obj 1: Catalog
  offsets.push(totalLen);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Hitung object ID untuk tiap halaman (masing-masing 3 objek: Page, Image, Content)
  const pageObjIds = halamanList.map((_, idx) => 3 + idx * 3);

  // Obj 2: Pages
  offsets.push(totalLen);
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${halamanList.length} >>\nendobj\n`);

  halamanList.forEach((hal, idx) => {
    const pageId = 3 + idx * 3;
    const imgId = pageId + 1;
    const contentId = pageId + 2;

    // Ukuran halaman PDF mengikuti 100% rasio gambar hasil crop (skala standar A4)
    const isLandscape = hal.width > hal.height;
    const maxW = isLandscape ? 841.89 : 595.28;
    const maxH = isLandscape ? 595.28 : 841.89;
    const scale = Math.min(maxW / hal.width, maxH / hal.height);
    const pageW = Number((hal.width * scale).toFixed(2));
    const pageH = Number((hal.height * scale).toFixed(2));

    const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
    const contentBytes = enc.encode(contentStream);

    // Page object
    offsets.push(totalLen);
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );

    // Image XObject
    offsets.push(totalLen);
    pushStr(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${hal.width} /Height ${hal.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${hal.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(hal.jpegBytes);
    pushStr('\nendstream\nendobj\n');

    // Content Stream
    offsets.push(totalLen);
    pushStr(`${contentId} 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr('endstream\nendobj\n');
  });

  // XRef table
  const xrefOffset = totalLen;
  pushStr(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i++) {
    pushStr(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
  }
  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}
