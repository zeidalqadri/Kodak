<script lang="ts">
  import { onMount } from 'svelte';
  import { Image, Upload, Settings, History, ClipboardPaste, Copy, Check, Loader2, AlertCircle } from 'lucide-svelte';

  let processing = false;
  let translatedText = "";
  let originalImage: string | null = null;
  let copied = false;
  let error = "";

  async function handleUpload(e: Event) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (event: any) => {
      const file = event.target.files[0];
      if (file) await processFile(file);
    };
    input.click();
  }

  async function handlePaste() {
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        for (const type of item.types) {
          if (type.startsWith('image/')) {
            const blob = await item.getType(type);
            await processFile(new File([blob], 'pasted-image.png', { type }));
            return;
          }
        }
      }
      error = "No image found in clipboard";
    } catch (err) {
      error = "Failed to read clipboard";
    }
  }

  async function processFile(file: File) {
    if (file.size > 10 * 1024 * 1024) {
      error = "Image too large (max 10MB)";
      return;
    }

    processing = true;
    error = "";
    translatedText = "";
    
    // Preview
    const reader = new FileReader();
    reader.onload = (e) => originalImage = e.target?.result as string;
    reader.readAsDataURL(file);

    try {
      const base64 = await fileToBase64(file);
      const response = await chrome.runtime.sendMessage({
        type: 'TRANSLATE_IMAGE',
        payload: { image: base64, mimeType: file.type }
      });

      if (response.success) {
        translatedText = response.result.text;
      } else {
        error = response.error;
      }
    } catch (err: any) {
      error = err.message;
    } finally {
      processing = false;
    }
  }

  function fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function copyToClipboard() {
    await navigator.clipboard.writeText(translatedText);
    copied = true;
    setTimeout(() => copied = false, 2000);
  }

  function openSettings() {
    chrome.runtime.openOptionsPage();
  }
</script>

<main class="w-[450px] min-h-[550px] bg-slate-900 text-slate-100 flex flex-col p-5">
  <header class="flex justify-between items-center mb-6">
    <div class="flex items-center gap-2">
      <div class="bg-blue-500 p-1.5 rounded-lg shadow-lg shadow-blue-500/20">
        <Image size={20} class="text-white" />
      </div>
      <h1 class="text-xl font-bold tracking-tight">Kodak</h1>
    </div>
    <button on:click={openSettings} class="p-2 hover:bg-slate-800 rounded-full transition-colors">
      <Settings size={20} />
    </button>
  </header>

  {#if !originalImage && !processing}
    <div class="flex-1 flex flex-col gap-4">
      <!-- Dropzone -->
      <button 
        class="flex-1 border-2 border-dashed border-slate-700 rounded-3xl flex flex-col items-center justify-center gap-4 hover:border-blue-500/50 hover:bg-slate-800/50 transition-all cursor-pointer group"
        on:click={handleUpload}
      >
        <div class="bg-slate-800 p-5 rounded-full group-hover:scale-110 transition-transform shadow-xl">
          <Upload size={36} class="text-slate-400 group-hover:text-blue-400" />
        </div>
        <div class="text-center">
          <p class="text-lg font-semibold">Drop an image here</p>
          <p class="text-sm text-slate-500">or click to browse your files</p>
        </div>
      </button>

      <!-- Paste Button -->
      <button 
        on:click={handlePaste}
        class="flex items-center justify-center gap-2 bg-slate-800 py-4 rounded-2xl hover:bg-slate-700 transition-all font-semibold shadow-lg active:scale-[0.98]"
      >
        <ClipboardPaste size={20} />
        Paste from Clipboard
      </button>
    </div>
  {:else}
    <div class="flex-1 flex flex-col gap-6 overflow-hidden">
      <!-- Side-by-side or stacked view -->
      <div class="flex-1 flex flex-col gap-4 overflow-y-auto pr-1 custom-scrollbar">
        <div class="bg-slate-800 rounded-2xl p-2 border border-slate-700 shadow-xl overflow-hidden">
          <img src={originalImage} alt="Original" class="w-full h-auto rounded-xl max-h-[200px] object-contain bg-slate-950" />
        </div>

        <div class="flex-1 flex flex-col bg-slate-800/50 border border-slate-700 rounded-2xl p-4 min-h-[150px] relative">
          {#if processing}
            <div class="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/40 backdrop-blur-[2px] rounded-2xl">
              <Loader2 size={32} class="text-blue-500 animate-spin mb-3" />
              <p class="text-sm font-medium text-slate-300">Translating text...</p>
            </div>
          {/if}

          <div class="flex justify-between items-center mb-3">
            <span class="text-xs font-bold uppercase tracking-wider text-slate-500">Translation</span>
            {#if translatedText}
              <button 
                on:click={copyToClipboard}
                class="p-2 hover:bg-slate-700 rounded-lg transition-colors text-slate-400 hover:text-white"
                title="Copy to clipboard"
              >
                {#if copied}
                  <Check size={16} class="text-green-500" />
                {:else}
                  <Copy size={16} />
                {/if}
              </button>
            {/if}
          </div>

          <p class="text-slate-200 leading-relaxed whitespace-pre-wrap">
            {translatedText || (processing ? "" : "Wait for it...")}
          </p>
          
          {#if error}
            <div class="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm flex items-center gap-2">
              <AlertCircle size={16} />
              {error}
            </div>
          {/if}
        </div>
      </div>

      <button 
        on:click={() => { originalImage = null; translatedText = ""; error = ""; }}
        class="bg-slate-800 py-3 rounded-xl hover:bg-slate-700 transition-colors font-medium text-slate-400"
      >
        Start Over
      </button>
    </div>
  {/if}

  <footer class="mt-6 flex justify-between items-center text-xs text-slate-500">
    <div class="flex items-center gap-1.5">
      <div class="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]"></div>
      Deepseek V4 Ready
    </div>
    <button class="hover:text-slate-300 flex items-center gap-1.5 transition-colors">
      <History size={14} />
      View History
    </button>
  </footer>
</main>

<style>
  :global(body) {
    background-color: transparent;
  }
  .custom-scrollbar::-webkit-scrollbar {
    width: 4px;
  }
  .custom-scrollbar::-webkit-scrollbar-track {
    background: transparent;
  }
  .custom-scrollbar::-webkit-scrollbar-thumb {
    background: #334155;
    border-radius: 10px;
  }
</style>
