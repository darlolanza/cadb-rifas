/** Verifica el formato por sus bytes, no solamente por el Content-Type enviado por el navegador. */
export function matchesFileSignature(data: Uint8Array, mime: string): boolean {
  const at = (offset: number, bytes: number[]) =>
    data.length >= offset + bytes.length && bytes.every((byte, i) => data[offset + i] === byte);
  switch (mime) {
    case "image/jpeg": return at(0, [0xff, 0xd8, 0xff]);
    case "image/png": return at(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/webp": return at(0, [0x52, 0x49, 0x46, 0x46]) && at(8, [0x57, 0x45, 0x42, 0x50]);
    case "application/pdf": return at(0, [0x25, 0x50, 0x44, 0x46, 0x2d]);
    default: return false;
  }
}
