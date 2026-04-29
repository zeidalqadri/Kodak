import { performLocalOCR } from './ocr';
import { DeepseekAdapter, OpenAIVisionAdapter, GeminiAdapter, AnthropicAdapter, type LLMAdapter, type TranslationResult } from './llm-adapters';

export interface EngineSettings {
  primaryProvider: 'deepseek' | 'openai' | 'anthropic' | 'gemini' | 'ollama';
  visionProvider?: 'openai' | 'anthropic' | 'gemini';
  enhancedExtraction: boolean;
  targetLanguage: string;
  apiKeys: Record<string, string>;
  endpoints: Record<string, string>;
}

export class TranslationEngine {
  constructor(private settings: EngineSettings) {}

  private getAdapter(provider: string): LLMAdapter {
    const config = {
      apiKey: this.settings.apiKeys[provider] || '',
      endpoint: this.settings.endpoints[provider]
    };

    switch (provider) {
      case 'openai': return new OpenAIVisionAdapter(config);
      case 'deepseek': return new DeepseekAdapter(config);
      case 'gemini': return new GeminiAdapter(config);
      case 'anthropic': return new AnthropicAdapter(config);
      default: throw new Error(`Unsupported provider: ${provider}`);
    }
  }

  async processImage(image: File | string, mimeType: string): Promise<TranslationResult> {
    let extractionInput: string;

    if (this.settings.enhancedExtraction && this.settings.visionProvider) {
      // Stage 1: Enhanced Vision-to-XML
      const visionAdapter = this.getAdapter(this.settings.visionProvider);
      let buffer: ArrayBuffer;
      
      if (typeof image === 'string') {
        const response = await fetch(image);
        buffer = await response.arrayBuffer();
      } else {
        buffer = await image.arrayBuffer();
      }

      extractionInput = await visionAdapter.describeImage(buffer, mimeType);
    } else {
      // Stage 1: Local OCR
      extractionInput = await performLocalOCR(image);
    }

    // Stage 2: Translation with Primary Provider (Optimized for Deepseek)
    const primaryAdapter = this.getAdapter(this.settings.primaryProvider);
    return await primaryAdapter.translate(extractionInput, this.settings.targetLanguage);
  }
}
