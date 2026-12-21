const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_IMAGE_SIDE = 1600;
const OPTIMIZE_ABOVE_BYTES = 5 * 1024 * 1024;
const STORAGE_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Não foi possível abrir esta imagem."));
    };
    image.src = objectUrl;
  });
}

function canvasToJpeg(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Não foi possível otimizar a imagem."));
        }
      },
      "image/jpeg",
      0.82,
    );
  });
}

async function optimizeImage(file) {
  const image = await loadImage(file);
  const longestSide = Math.max(image.naturalWidth, image.naturalHeight);
  const needsOptimization =
    longestSide > MAX_IMAGE_SIDE ||
    file.size > OPTIMIZE_ABOVE_BYTES ||
    !STORAGE_IMAGE_TYPES.has(file.type);

  if (!needsOptimization) return { file, wasOptimized: false };

  const scale = Math.min(1, MAX_IMAGE_SIDE / longestSide);
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { alpha: false });

  canvas.width = width;
  canvas.height = height;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);

  const blob = await canvasToJpeg(canvas);
  const baseName = file.name.replace(/\.[^.]+$/, "") || "brinquedo";
  const optimizedFile = new File([blob], `${baseName}.jpg`, {
    type: "image/jpeg",
    lastModified: Date.now(),
  });

  if (optimizedFile.size > MAX_UPLOAD_BYTES) {
    throw new Error("A foto continua muito grande após a otimização. Escolha outra imagem.");
  }

  return { file: optimizedFile, wasOptimized: true };
}

export async function validateImageSignature(file) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
  const webp = String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  if (!(file.type === "image/jpeg" && jpeg || file.type === "image/png" && png ||
      file.type === "image/webp" && webp)) {
    throw new Error("Escolha uma foto JPG, PNG ou WebP válida.");
  }
}

export async function prepareImageFile(file, { fallbackToOriginal = false } = {}) {
  if (!file.type.startsWith("image/")) {
    throw new Error("Escolha um arquivo de imagem válido.");
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error("A foto deve ter no máximo 15 MB antes da otimização.");
  }

  let result;
  try {
    result = await optimizeImage(file);
  } catch (error) {
    if (!fallbackToOriginal || !STORAGE_IMAGE_TYPES.has(file.type) || file.size > MAX_UPLOAD_BYTES) throw error;
    // Só preserva um original que o navegador consegue decodificar e que o bucket aceita.
    await loadImage(file);
    result = { file, wasOptimized: false, usedOriginal: true };
  }
  if (result.file.size > MAX_UPLOAD_BYTES) {
    throw new Error("A foto deve ter no máximo 10 MB para envio.");
  }

  return {
    file: result.file,
    originalName: file.name,
    details: result.usedOriginal ? `Foto original: ${formatBytes(result.file.size)}. Não foi possível otimizar.`
      : result.wasOptimized
      ? `Otimizada: ${formatBytes(result.file.size)}.`
      : formatBytes(result.file.size),
  };
}
