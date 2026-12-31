// Server-side only: the key is a dedicated 256-bit Cloudflare secret.
import {createCipheriv,createDecipheriv,createHash,randomBytes} from "node:crypto";
function getKey(key) {
  if(typeof key!=="string"||!/^[a-f0-9]{64}$/i.test(key))throw new Error("Clave de cifrado no configurada");
  return Buffer.from(key,"hex");
}
function tokenHash(token){return createHash("sha256").update(token).digest("hex")}
function aad(hash){return Buffer.from("cadb-reservation-token:v1:"+hash)}
export function encryptPrivateToken(token,key){
  if(!/^[a-f0-9]{64}$/.test(token))throw new Error("Token inválido");
  const iv=randomBytes(12);
  const cipher=createCipheriv("aes-256-gcm",getKey(key),iv);
  cipher.setAAD(aad(tokenHash(token)));
  const ciphertext=Buffer.concat([cipher.update(token,"utf8"),cipher.final()]);
  return ["v1",iv.toString("hex"),ciphertext.toString("hex"),cipher.getAuthTag().toString("hex")].join(":");
}
export function decryptPrivateToken(envelope,hash,key){
  if(!/^v1:[a-f0-9]{24}:[a-f0-9]{128}:[a-f0-9]{32}$/.test(envelope)||!/^[a-f0-9]{64}$/.test(hash))throw new Error("Enlace cifrado inválido");
  const [,iv,ciphertext,tag]=envelope.split(":");
  const decipher=createDecipheriv("aes-256-gcm",getKey(key),Buffer.from(iv,"hex"));
  decipher.setAAD(aad(hash));decipher.setAuthTag(Buffer.from(tag,"hex"));
  const token=Buffer.concat([decipher.update(Buffer.from(ciphertext,"hex")),decipher.final()]).toString("utf8");
  if(!/^[a-f0-9]{64}$/.test(token)||tokenHash(token)!==hash)throw new Error("Enlace cifrado inválido");
  return token;
}
