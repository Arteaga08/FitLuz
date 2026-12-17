// What the recorder asks of the camera and of the browser. The video is recorded here, so these numbers are what keeps it light.
const MAX_VIDEO_SECONDS = 60;
const COUNTDOWN_SECONDS = 3;
// ~2.5 Mbit/s of video: about 19 MB in 60 s, inside the 15–30 MB the storage plan expects.
const VIDEO_BITS_PER_SECOND = 2_500_000;

// Rear camera at 720p. Ideal, not exact: a device that cannot do it still opens a camera.
const cameraConstraints: MediaStreamConstraints = {
  video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
  // No microphone: the videos are to check technique, and her voice is not needed for that.
  audio: false,
};

// mp4 first (what iPhone records and every phone plays), webm for the browsers that only know that.
const MIME_CANDIDATES = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'] as const;

const pickMimeType = (isSupported: (type: string) => boolean): string | null =>
  MIME_CANDIDATES.find((type) => isSupported(type)) ?? null;

// The file type without the codecs: "video/webm;codecs=vp9" → "video/webm".
const baseMimeType = (mimeType: string): string => mimeType.split(';')[0] ?? mimeType;

export { COUNTDOWN_SECONDS, MAX_VIDEO_SECONDS, VIDEO_BITS_PER_SECOND, baseMimeType, cameraConstraints, pickMimeType };
