export async function compressImageFile(
  file: File,
  options: { rotation?: number; maxDimension?: number; maxBytes?: number } = {}
): Promise<File> {
  const rotation = ((options.rotation || 0) % 360 + 360) % 360;
  const maxDimension = options.maxDimension ?? 1400;
  const maxBytes = options.maxBytes ?? 600 * 1024;
  const source = URL.createObjectURL(file);

  try {
    const image = new Image();
    image.src = source;
    try {
      await image.decode();
    } catch {
      throw new Error("This image could not be decoded. Try saving it as JPG or choose another photo.");
    }
    if (!image.naturalWidth || !image.naturalHeight) {
      throw new Error("This image is empty or corrupted. Choose another photo.");
    }

    const rotated = rotation === 90 || rotation === 270;
    let scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
    let quality = 0.8;

    for (let attempt = 0; attempt < 8; attempt += 1) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round((rotated ? image.naturalHeight : image.naturalWidth) * scale));
      canvas.height = Math.max(1, Math.round((rotated ? image.naturalWidth : image.naturalHeight) * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Image compression is unavailable in this browser.");
      context.translate(canvas.width / 2, canvas.height / 2);
      context.rotate((rotation * Math.PI) / 180);
      context.drawImage(
        image,
        (-image.naturalWidth * scale) / 2,
        (-image.naturalHeight * scale) / 2,
        image.naturalWidth * scale,
        image.naturalHeight * scale
      );

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (!blob) throw new Error("Could not compress this photo. Try saving it as JPG and upload again.");
      if (blob.size <= maxBytes) {
        const name = file.name.replace(/\.[^.]+$/, "") || "photo";
        return new File([blob], `${name}.jpg`, { type: "image/jpeg" });
      }

      scale *= 0.82;
      quality = Math.max(0.55, quality - 0.04);
    }

    throw new Error("This photo is too detailed to compress safely. Crop it and try again.");
  } catch (error) {
    if (error instanceof Error && error.message) throw error;
    throw new Error("This image format is unsupported or corrupted. Choose another photo.");
  } finally {
    URL.revokeObjectURL(source);
  }
}
