<script lang="ts">
  import { onMount } from 'svelte';
  import { Shield, Cpu, Globe, Key, Save, CheckCircle2, AlertCircle } from 'lucide-svelte';
  import { getSecureSettings, saveSecureSettings, encryptData, decryptData } from '../lib/storage';

  let providers = [
    { id: 'deepseek', name: 'Deepseek', type: 'LLM' },
    { id: 'openai', name: 'OpenAI', type: 'Vision/LLM' },
    { id: 'anthropic', name: 'Anthropic', type: 'Vision/LLM' },
    { id: 'gemini', name: 'Google Gemini', type: 'Vision/LLM' }
  ];

  let settings: any = {
    primaryProvider: 'deepseek',
    enhancedExtraction: false,
    targetLanguage: 'English'
  };

  let apiKeys: Record<string, string> = {};
  let endpoints: Record<string, string> = {};
  
  let status: 'idle' | 'validating' | 'success' | 'error' = 'idle';
  let statusMessage = '';

  onMount(async () => {
    const saved = await getSecureSettings();
    settings = {
      primaryProvider: saved.primaryProvider,
      enhancedExtraction: saved.enhancedExtraction,
      targetLanguage: saved.targetLanguage,
      visionProvider: saved.visionProvider
    };
    endpoints = saved.endpoints;
    
    // Decrypt keys for display (masked)
    for (const [provider, secure] of Object.entries(saved.apiKeys)) {
      apiKeys[provider] = await decryptData(secure.encrypted, secure.iv);
    }
  });

  async function handleSave() {
    status = 'validating';
    try {
      const secureKeys: Record<string, any> = {};
      for (const [provider, key] of Object.entries(apiKeys)) {
        if (key) secureKeys[provider] = await encryptData(key);
      }

      await saveSecureSettings({
        ...settings,
        apiKeys: secureKeys,
        endpoints
      });

      status = 'success';
      statusMessage = 'Settings saved and encrypted successfully!';
    } catch (e: any) {
      status = 'error';
      statusMessage = `Failed to save: ${e.message}`;
    }
  }
</script>

<main class="min-h-screen bg-slate-950 text-slate-100 p-8 flex justify-center">
  <div class="max-w-2xl w-full">
    <header class="mb-10">
      <h1 class="text-3xl font-bold mb-2">Settings</h1>
      <p class="text-slate-400">Configure your LLM providers and API keys securely.</p>
    </header>

    <div class="space-y-6">
      <!-- Provider Selection -->
      <section class="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div class="flex items-center gap-3 mb-6">
          <div class="bg-blue-500/10 p-2 rounded-lg text-blue-400">
            <Cpu size={20} />
          </div>
          <h2 class="text-lg font-semibold">LLM Provider</h2>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div class="space-y-2">
            <label for="provider" class="text-sm font-medium text-slate-400">Primary Provider</label>
            <select 
              id="provider"
              bind:value={settings.primaryProvider}
              class="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
            >
              {#each providers as provider}
                <option value={provider.id}>{provider.name}</option>
              {/each}
            </select>
          </div>

          <div class="space-y-2">
            <label for="vision" class="text-sm font-medium text-slate-400">Vision Provider (for Enhanced)</label>
            <select 
              id="vision"
              bind:value={settings.visionProvider}
              class="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
            >
              <option value={undefined}>None</option>
              {#each providers.filter(p => p.type.includes('Vision')) as provider}
                <option value={provider.id}>{provider.name}</option>
              {/each}
            </select>
          </div>
        </div>

        <div class="space-y-6">
          {#each providers as provider}
            <div class="space-y-2">
              <label for="key-{provider.id}" class="text-sm font-medium text-slate-400 flex justify-between">
                <span>{provider.name} API Key</span>
                {#if apiKeys[provider.id]}
                  <span class="text-xs text-green-400 flex items-center gap-1">
                    <CheckCircle2 size={12} /> Configured
                  </span>
                {/if}
              </label>
              <div class="relative">
                <input 
                  id="key-{provider.id}"
                  type="password"
                  bind:value={apiKeys[provider.id]}
                  placeholder="sk-..."
                  class="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 pl-11 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
                />
                <div class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">
                  <Key size={18} />
                </div>
              </div>
            </div>
          {/each}
        </div>
      </section>

      <!-- Advanced Settings -->
      <section class="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div class="flex items-center gap-3 mb-6">
          <div class="bg-purple-500/10 p-2 rounded-lg text-purple-400">
            <Globe size={20} />
          </div>
          <h2 class="text-lg font-semibold">General</h2>
        </div>

        <div class="space-y-4">
          <label class="flex items-center justify-between cursor-pointer group">
            <div>
              <p class="font-medium group-hover:text-blue-400 transition-colors">Enhanced Extraction (Vision LLM)</p>
              <p class="text-sm text-slate-500">Use Vision-capable models for higher accuracy on complex images.</p>
            </div>
            <input type="checkbox" bind:checked={settings.enhancedExtraction} class="w-5 h-5 rounded border-slate-700 bg-slate-800 text-blue-500 focus:ring-blue-500/50" />
          </label>

          <div class="space-y-2">
            <label for="targetLang" class="text-sm font-medium text-slate-400">Target Language</label>
            <input 
              id="targetLang"
              type="text"
              bind:value={settings.targetLanguage}
              placeholder="e.g., English, Chinese, Spanish"
              class="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
            />
          </div>
        </div>
      </section>

      <!-- Save Button & Status -->
      <div class="flex flex-col gap-4">
        <button 
          on:click={handleSave}
          disabled={status === 'validating'}
          class="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-blue-800 text-white font-bold py-3.5 rounded-xl transition-all shadow-lg shadow-blue-900/20 flex items-center justify-center gap-2"
        >
          {#if status === 'validating'}
            <div class="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            Validating...
          {:else}
            <Save size={20} />
            Save Configuration
          {/if}
        </button>

        {#if status === 'success'}
          <div class="bg-green-500/10 border border-green-500/20 text-green-400 p-4 rounded-xl flex items-center gap-3">
            <CheckCircle2 size={20} />
            <p class="text-sm font-medium">{statusMessage}</p>
          </div>
        {:else if status === 'error'}
          <div class="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl flex items-center gap-3">
            <AlertCircle size={20} />
            <p class="text-sm font-medium">{statusMessage}</p>
          </div>
        {/if}
      </div>
    </div>
  </div>
</main>
