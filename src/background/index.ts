import { TranslationEngine, type EngineSettings } from '../lib/engine';
import { getSecureSettings, decryptData } from '../lib/storage';

console.log('[Kodak] Background worker initialized');

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'translate-image',
    title: 'Translate Image with Kodak',
    contexts: ['image']
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'TRANSLATE_IMAGE') {
    handleTranslation(message.payload).then(sendResponse);
    return true; // Keep channel open for async response
  }
});

async function handleTranslation(payload: { image: string, mimeType: string }) {
  try {
    const settings = await getSecureSettings();
    
    // Decrypt API keys
    const decryptedKeys: Record<string, string> = {};
    for (const [provider, secure] of Object.entries(settings.apiKeys)) {
      decryptedKeys[provider] = await decryptData(secure.encrypted, secure.iv);
    }

    const engineSettings: EngineSettings = {
      ...settings,
      primaryProvider: settings.primaryProvider as any,
      visionProvider: settings.visionProvider as any,
      apiKeys: decryptedKeys,
    };

    const engine = new TranslationEngine(engineSettings);
    const result = await engine.processImage(payload.image, payload.mimeType);

    // Save to history
    await saveToHistory(payload.image, result.text);

    return { success: true, result };
  } catch (error: any) {
    console.error('Translation error:', error);
    return { success: false, error: error.message };
  }
}

async function saveToHistory(image: string, translatedText: string) {
  const { history = [] } = await chrome.storage.local.get('history');
  const newItem = {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    image,
    translatedText
  };
  await chrome.storage.local.set({ history: [newItem, ...history].slice(0, 50) });
}
