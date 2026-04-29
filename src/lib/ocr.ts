import { createWorker } from 'tesseract.js';

export async function performLocalOCR(imageSource: string | File): Promise<string> {
  const worker = await createWorker('eng+chi_sim+jpn+fra+deu+spa'); // Common languages
  
  try {
    const imageUrl = typeof imageSource === 'string' ? imageSource : URL.createObjectURL(imageSource);
    const { data: { text } } = await worker.recognize(imageUrl);
    
    if (typeof imageSource !== 'string') {
      URL.revokeObjectURL(imageUrl);
    }
    
    return text;
  } finally {
    await worker.terminate();
  }
}
