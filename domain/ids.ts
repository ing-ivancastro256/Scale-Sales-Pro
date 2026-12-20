export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const rand = (Math.random() * 16) | 0;
    const value = char === 'x' ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

export function nowUtc(): string {
  return new Date().toISOString();
}

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'negocio';
}

/**
 * Hash determinista local exclusivamente para la autenticación simulada de la Fase A.
 * NO ofrece seguridad criptográfica ni se usa en la Fase B (Supabase Auth).
 */
export function localSimulatedHash(plain: string): string {
  let hash = 5381;
  for (let i = 0; i < plain.length; i += 1) {
    hash = (hash * 33) ^ plain.charCodeAt(i);
  }
  return `sim_${(hash >>> 0).toString(16)}`;
}
