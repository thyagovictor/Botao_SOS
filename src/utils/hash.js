import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);

export function criarHashDeBusca(valor) {
  return createHash('sha256').update(valor.trim().toUpperCase()).digest('hex');
}

export async function criarHashSecreto(valor) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scrypt(valor, salt, 64);
  return `${salt}:${hash.toString('hex')}`;
}

export async function compararHashSecreto(valor, hashArmazenado) {
  try {
    const [salt, hashHex] = hashArmazenado.split(':');
    const hashInformado = await scrypt(valor, salt, 64);
    const hashOriginal = Buffer.from(hashHex, 'hex');
    return hashOriginal.length === hashInformado.length && timingSafeEqual(hashOriginal, hashInformado);
  } catch {
    return false;
  }
}
