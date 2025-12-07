import { ExtractedFrame } from '../types';

interface DiffResult {
  mse: number;
  changedBlockCount: number;
}

/**
 * Calculates differences using a grid system to distinguish between 
 * global changes (slide transitions) and local changes (speaker moving).
 */
function calculateSmartDiff(
  prevData: Uint8ClampedArray, 
  currData: Uint8ClampedArray, 
  width: number, 
  height: number,
  blockRows: number = 5,
  blockCols: number = 5
): DiffResult {
  let totalSum = 0;
  let changedBlockCount = 0;
  
  const blockW = Math.floor(width / blockCols);
  const blockH = Math.floor(height / blockRows);
  
  // Threshold to consider a single block as "changed"
  // This needs to be high enough to ignore video compression noise
  const blockMSEThreshold = 400; 

  for (let r = 0; r < blockRows; r++) {
    for (let c = 0; c < blockCols; c++) {
      let blockSum = 0;
      let pixelCount = 0;
      
      const startX = c * blockW;
      const startY = r * blockH;
      
      // Iterate pixels in block
      for (let y = startY; y < startY + blockH; y++) {
        for (let x = startX; x < startX + blockW; x++) {
          const i = (y * width + x) * 4;
          
          // Simple RGB Euclidean distance squared
          const rD = prevData[i] - currData[i];
          const gD = prevData[i + 1] - currData[i + 1];
          const bD = prevData[i + 2] - currData[i + 2];
          
          blockSum += rD * rD + gD * gD + bD * bD;
          pixelCount++;
        }
      }
      
      const blockMSE = blockSum / (pixelCount * 3);
      totalSum += blockSum;
      
      if (blockMSE > blockMSEThreshold) {
        changedBlockCount++;
      }
    }
  }

  const globalMSE = totalSum / (width * height * 3);
  return { mse: globalMSE, changedBlockCount };
}

export const processVideo = async (
  videoFile: File,
  settings: { threshold: number; interval: number },
  onProgress: (progress: number, frame: ExtractedFrame | null) => void
): Promise<ExtractedFrame[]> => {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(videoFile);
    video.src = url;
    video.muted = true;
    video.playsInline = true;

    // Small canvas for difference calculation (performance & grid logic)
    // 80x45 is divisible by 5 (resulting in 16x9 pixel blocks)
    const diffWidth = 80; 
    const diffHeight = 45;
    const diffCanvas = document.createElement('canvas');
    diffCanvas.width = diffWidth;
    diffCanvas.height = diffHeight;
    const diffCtx = diffCanvas.getContext('2d', { willReadFrequently: true });

    // Full res canvas for saving
    const saveCanvas = document.createElement('canvas');
    const saveCtx = saveCanvas.getContext('2d');

    let frames: ExtractedFrame[] = [];
    
    // We compare primarily against the LAST SAVED frame to find *new* content.
    let lastSavedData: Uint8ClampedArray | null = null;
    let lastSavedTime = -1;

    video.onloadeddata = async () => {
      const duration = video.duration;
      saveCanvas.width = video.videoWidth;
      saveCanvas.height = video.videoHeight;

      let currentTime = 0;

      const processFrame = async () => {
        if (currentTime >= duration) {
          URL.revokeObjectURL(url);
          resolve(frames);
          return;
        }
        video.currentTime = currentTime;
      };

      video.onseeked = async () => {
        if (!diffCtx || !saveCtx) {
            reject("Canvas Context Error");
            return;
        }

        // 1. Draw small frame for analysis
        diffCtx.drawImage(video, 0, 0, diffWidth, diffHeight);
        const currentFrameData = diffCtx.getImageData(0, 0, diffWidth, diffHeight).data;

        let shouldSave = false;
        let diffScore = 0;

        if (!lastSavedData) {
          // Always save the first frame found
          shouldSave = true;
        } else {
          // 2. Calculate smart difference vs Last Saved Slide
          const diffResult = calculateSmartDiff(lastSavedData, currentFrameData, diffWidth, diffHeight, 5, 5);
          diffScore = diffResult.mse;

          // 3. User threshold logic
          // settings.threshold is 1-100 (Sensitivity). 
          // High Sensitivity (90) -> Low Trigger Threshold.
          const sensitivityFactor = (100 - settings.threshold) / 100; // 0.1 (High Sens) to 0.9 (Low Sens)
          
          const mseTrigger = 200 + (sensitivityFactor * 4000); 
          // Min trigger 200 (very sensitive), Max trigger 4200 (very coarse)

          // 4. SPATIAL FILTER: 
          // We require a minimum number of blocks to change to consider it a slide change.
          // 5x5 grid = 25 blocks.
          // If a speaker moves, maybe 2-4 blocks change.
          // If a slide changes, usually >10 blocks change.
          const minChangedBlocks = 5; // At least 20% of the screen must change

          if (diffResult.mse > mseTrigger && diffResult.changedBlockCount >= minChangedBlocks) {
             // 5. Cooldown check
             if (currentTime - lastSavedTime > 1.5) {
                shouldSave = true;
             }
          }
        }

        if (shouldSave) {
          // Draw full resolution frame
          saveCtx.drawImage(video, 0, 0);
          const blob = await new Promise<Blob | null>(r => saveCanvas.toBlob(r, 'image/jpeg', 0.85));
          
          if (blob) {
            const frame: ExtractedFrame = {
              id: crypto.randomUUID(),
              blob,
              imageUrl: URL.createObjectURL(blob),
              timestamp: currentTime,
              diffScore: Math.round(diffScore)
            };
            frames.push(frame);
            
            // Update reference frame
            lastSavedData = currentFrameData; 
            lastSavedTime = currentTime;
            
            onProgress((currentTime / duration) * 100, frame);
          }
        } else {
             onProgress((currentTime / duration) * 100, null);
        }

        currentTime += settings.interval;
        processFrame();
      };

      processFrame();
    };

    video.onerror = (e) => {
      reject(e);
    };
  });
};