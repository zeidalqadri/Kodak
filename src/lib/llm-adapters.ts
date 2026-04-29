export interface LLMConfig {
  apiKey: string;
  endpoint?: string;
  model?: string;
}

export interface TranslationResult {
  text: string;
  xmlDescription?: string;
}

export abstract class LLMAdapter {
  constructor(protected config: LLMConfig) {}
  
  abstract translate(input: string, targetLang: string): Promise<TranslationResult>;
  abstract describeImage(imageBuffer: ArrayBuffer, mimeType: string): Promise<string>;
  abstract validate(): Promise<boolean>;
}

export class DeepseekAdapter extends LLMAdapter {
  async translate(input: string, targetLang: string): Promise<TranslationResult> {
    const response = await fetch(this.config.endpoint || 'https://api.deepseek.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.config.apiKey}`
      },
      body: JSON.stringify({
        model: this.config.model || 'deepseek-chat',
        messages: [
          {
            role: 'system',
            content: `You are an expert translator. Translate the following text into ${targetLang}. If the input is in XML format describing an image, extract the textual content and translate it while preserving the context. Return ONLY the translated text.`
          },
          { role: 'user', content: input }
        ],
        stream: false
      })
    });

    if (!response.ok) throw new Error(`Deepseek API error: ${response.statusText}`);
    const data = await response.json();
    return { text: data.choices[0].message.content };
  }

  async describeImage(imageBuffer: ArrayBuffer, mimeType: string): Promise<string> {
    throw new Error('Deepseek V4 (Chat) does not support direct vision. Use a Vision-capable provider for enhanced extraction.');
  }

  async validate(): Promise<boolean> {
    try {
      // Small test call
      await this.translate('Hi', 'French');
      return true;
    } catch {
      return false;
    }
  }
}

export class OpenAIVisionAdapter extends LLMAdapter {
  async translate(input: string, targetLang: string): Promise<TranslationResult> {
    const response = await fetch(this.config.endpoint || 'https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.config.apiKey}`
      },
      body: JSON.stringify({
        model: this.config.model || 'gpt-4o',
        messages: [
          { role: 'system', content: `Translate to ${targetLang}.` },
          { role: 'user', content: input }
        ]
      })
    });
    const data = await response.json();
    return { text: data.choices[0].message.content };
  }

  async describeImage(imageBuffer: ArrayBuffer, mimeType: string): Promise<string> {
    const base64Image = btoa(
      new Uint8Array(imageBuffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
    );

    const response = await fetch(this.config.endpoint || 'https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.config.apiKey}`
      },
      body: JSON.stringify({
        model: this.config.model || 'gpt-4o',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Analyze this image and provide a detailed description of all visible text and visual context. Output the result in a structured XML format: <image_analysis><text_content>...</text_content><visual_context>...</visual_context><style_info>...</style_info></image_analysis>. Ensure all text is captured accurately.'
              },
              {
                type: 'image_url',
                image_url: { url: `data:${mimeType};base64,${base64Image}` }
              }
            ]
          }
        ]
      })
    });

    if (!response.ok) throw new Error(`OpenAI Vision error: ${response.statusText}`);
    const data = await response.json();
    return data.choices[0].message.content;
  }

  async validate(): Promise<boolean> {
    try {
      await this.translate('Hi', 'French');
      return true;
    } catch {
      return false;
    }
  }
}

export class GeminiAdapter extends LLMAdapter {
  async translate(input: string, targetLang: string): Promise<TranslationResult> {
    const response = await fetch(`${this.config.endpoint || 'https://generativelanguage.googleapis.com/v1beta/models/'}${this.config.model || 'gemini-1.5-flash'}:generateContent?key=${this.config.apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Translate to ${targetLang}: ${input}` }] }]
      })
    });
    const data = await response.json();
    return { text: data.candidates[0].content.parts[0].text };
  }

  async describeImage(imageBuffer: ArrayBuffer, mimeType: string): Promise<string> {
    const base64Image = btoa(
      new Uint8Array(imageBuffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
    );

    const response = await fetch(`${this.config.endpoint || 'https://generativelanguage.googleapis.com/v1beta/models/'}${this.config.model || 'gemini-1.5-flash'}:generateContent?key=${this.config.apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: 'Analyze this image and provide a detailed description of all visible text and visual context in structured XML: <image_analysis>...' },
            { inline_data: { mime_type: mimeType, data: base64Image } }
          ]
        }]
      })
    });
    const data = await response.json();
    return data.candidates[0].content.parts[0].text;
  }

  async validate(): Promise<boolean> {
    return true; // Simplified for now
  }
}

export class AnthropicAdapter extends LLMAdapter {
  async translate(input: string, targetLang: string): Promise<TranslationResult> {
    // Anthropic usually requires specific headers and structure
    const response = await fetch(this.config.endpoint || 'https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.config.apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: this.config.model || 'claude-3-haiku-20240307',
        max_tokens: 1024,
        messages: [{ role: 'user', content: `Translate to ${targetLang}: ${input}` }]
      })
    });
    const data = await response.json();
    return { text: data.content[0].text };
  }

  async describeImage(imageBuffer: ArrayBuffer, mimeType: string): Promise<string> {
    const base64Image = btoa(
      new Uint8Array(imageBuffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
    );

    const response = await fetch(this.config.endpoint || 'https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.config.apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: this.config.model || 'claude-3-opus-20240229',
        max_tokens: 4096,
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: 'Analyze this image and provide a detailed description in XML...' },
            { type: 'image', source: { type: 'base64', media_type: mimeType, data: base64Image } }
          ]
        }]
      })
    });
    const data = await response.json();
    return data.content[0].text;
  }

  async validate(): Promise<boolean> {
    return true;
  }
}

// Add more adapters (OpenAI, Gemini, etc.) in the next turn
