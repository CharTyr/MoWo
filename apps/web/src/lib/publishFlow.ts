import { roomStore } from '../store/roomStore';
import { publishRoom, createUploadRequest, completeUpload } from '../lib/api';

export interface PublishCallbacks {
  onGeneratingThumb: () => void;
  onUploading: () => void;
  onPublishing: () => void;
  onSuccess: (versionNo: number) => void;
  onError: (msg: string) => void;
}

/**
 * Publish flow:
 * 1. Generate 512×512 thumbnail from canvas
 * 2. Upload thumbnail to S3 via presigned URL
 * 3. Call publish API with baseRevision
 */
export async function executePublishFlow(
  canvas: HTMLCanvasElement,
  callbacks: PublishCallbacks,
): Promise<void> {
  const { roomId, draftRevision } = roomStore.getState();
  if (!roomId) {
    callbacks.onError('No room loaded');
    return;
  }

  try {
    // 1. Generate thumbnail
    callbacks.onGeneratingThumb();
    const thumbBlob = await generateThumbnail(canvas, 512, 512);

    // 2. Upload thumbnail
    callbacks.onUploading();
    const { assetId, uploadUrl } = await createUploadRequest(roomId, 'thumb-512.png', 'image/png');

    await fetch(uploadUrl, {
      method: 'PUT',
      body: thumbBlob,
      headers: { 'Content-Type': 'image/png' },
    });

    const { url: thumbnailUrl } = await completeUpload(assetId, {
      sizeBytes: thumbBlob.size,
      width: 512,
      height: 512,
    });

    // 3. Publish with thumbnailUrl
    callbacks.onPublishing();
    const result = await publishRoom(roomId, draftRevision, thumbnailUrl);
    roomStore.getState().setRoom({ publishedVersionNo: result.versionNo });

    callbacks.onSuccess(result.versionNo);
  } catch (err) {
    callbacks.onError(err instanceof Error ? err.message : 'Publish failed');
  }
}

/**
 * Generate a thumbnail from the canvas by drawing it onto a
 * smaller OffscreenCanvas.
 */
async function generateThumbnail(canvas: HTMLCanvasElement, width: number, height: number): Promise<Blob> {
  const offscreen = new OffscreenCanvas(width, height);
  const ctx = offscreen.getContext('2d')!;

  // Scale canvas content to fit thumbnail
  ctx.drawImage(canvas, 0, 0, canvas.width, canvas.height, 0, 0, width, height);

  return offscreen.convertToBlob({ type: 'image/png' });
}
