// Fotoğrafı tarayıcıda küçültür. Claude'a giden kopya uzun kenarı 1568 piksel
// olacak şekilde küçültülür (yaklaşık 2.400 token, fotoğraf başına ~0,02 cent);
// kayıtta yalnızca küçük bir önizleme saklanır.

export const SEND_SIDE = 1568
export const THUMB_SIDE = 192

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Fotoğraf açılamadı. Başka bir fotoğraf dene.'))
    }
    img.src = url
  })
}

/** Görseli uzun kenarı en fazla `side` piksel olacak şekilde JPEG'e çevirir. */
function toJpeg(img: HTMLImageElement, side: number, quality: number): string {
  const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight))
  const w = Math.max(1, Math.round(img.naturalWidth * scale))
  const h = Math.max(1, Math.round(img.naturalHeight * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Fotoğraf işlenemedi.')
  ctx.drawImage(img, 0, 0, w, h)
  return canvas.toDataURL('image/jpeg', quality)
}

export interface PreparedPhoto {
  /** Claude'a gidecek JPEG, base64 (data: öneki olmadan). */
  base64: string
  /** Kayıtta saklanacak küçük önizleme, data URL. */
  thumb: string
}

export async function preparePhoto(file: Blob): Promise<PreparedPhoto> {
  const img = await loadImage(file)
  const send = toJpeg(img, SEND_SIDE, 0.85)
  return { base64: send.slice(send.indexOf(',') + 1), thumb: toJpeg(img, THUMB_SIDE, 0.7) }
}
