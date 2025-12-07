export interface ExtractedFrame {
  id: string;
  blob: Blob;
  imageUrl: string;
  timestamp: number;
  diffScore: number;
  analysis?: SlideAnalysis;
  isProcessing?: boolean;
}

export interface SlideAnalysis {
  title: string;
  summary: string;
}

export interface ProcessingSettings {
  threshold: number; // 0-100, sensitivity of difference
  interval: number; // seconds between checks
  minDuration: number; // minimum duration to consider a stable slide
}

export enum ProcessingStatus {
  IDLE = 'IDLE',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}
