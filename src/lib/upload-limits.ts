/**
 * Single source of truth for image upload size limits across both
 * client-side pre-upload validation and the /api/upload serverless handler.
 * Kept at 4MB to stay safely below Vercel's 4.5MB serverless payload cap.
 */
export const MAX_IMAGE_UPLOAD_BYTES = 4 * 1024 * 1024;
export const MAX_IMAGE_UPLOAD_LABEL = "4MB";
