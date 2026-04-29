export async function encryptData(data: string): Promise<{ encrypted: string; iv: string }> {
  const encoder = new TextEncoder();
  const encoded = encoder.encode(data);
  
  // Use a stable key derived from chrome.storage.local or similar if possible, 
  // but for simplicity in this extension context, we'll use a device-linked key
  // or a user-specific salt stored in storage.
  
  const key = await getEncryptionKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded
  );
  
  return {
    encrypted: btoa(String.fromCharCode(...new Uint8Array(encrypted))),
    iv: btoa(String.fromCharCode(...iv))
  };
}

export async function decryptData(encryptedB64: string, ivB64: string): Promise<string> {
  const key = await getEncryptionKey();
  const encrypted = new Uint8Array(atob(encryptedB64).split('').map(c => c.charCodeAt(0)));
  const iv = new Uint8Array(atob(ivB64).split('').map(c => c.charCodeAt(0)));
  
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    encrypted
  );
  
  return new TextDecoder().decode(decrypted);
}

async function getEncryptionKey(): Promise<CryptoKey> {
  const { salt } = await chrome.storage.local.get('salt');
  let currentSalt = salt;
  
  if (!currentSalt) {
    currentSalt = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
    await chrome.storage.local.set({ salt: currentSalt });
  }
  
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode('kodak-secure-key-2026'), // In production, this should be more dynamic
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  
  return await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: new TextEncoder().encode(currentSalt),
      iterations: 100000,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export interface SecureSettings {
  apiKeys: Record<string, { encrypted: string; iv: string }>;
  endpoints: Record<string, string>;
  primaryProvider: string;
  visionProvider?: string;
  enhancedExtraction: boolean;
  targetLanguage: string;
}

export async function saveSecureSettings(settings: Partial<SecureSettings>) {
  await chrome.storage.sync.set(settings);
}

export async function getSecureSettings(): Promise<SecureSettings> {
  const defaults: SecureSettings = {
    apiKeys: {},
    endpoints: {},
    primaryProvider: 'deepseek',
    enhancedExtraction: false,
    targetLanguage: 'English'
  };
  
  const settings = await chrome.storage.sync.get(Object.keys(defaults));
  return { ...defaults, ...settings } as SecureSettings;
}
