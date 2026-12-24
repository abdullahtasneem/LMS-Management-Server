/**
 * Reusable UI Avatar Component & Gender Silhouette Helper
 * Renders uploaded custom photos or clean, minimalist vector silhouette
 * icons differentiated by gender when no photo is uploaded.
 */

export interface AvatarOptions {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | string;
  shape?: 'square' | '2xl' | string;
  rounded?: string;
  class?: string;
  className?: string;
  alt?: string;
  gender?: string;
}

export interface AvatarEntity {
  photoUrl?: string | null;
  avatarUrl?: string | null;
  photo_url?: string | null;
  gender?: string | null;
  fullName?: string | null;
  name?: string | null;
  user?: {
    avatarUrl?: string | null;
    photoUrl?: string | null;
    gender?: string | null;
    fullName?: string | null;
  } | null;
}

/**
 * Returns inline SVG for Female Silhouette
 */
export function getFemaleSilhouetteSvg(
  sizeClass = 'w-10 h-10',
  shapeClass = 'rounded-full',
  customClass = ''
): string {
  return `<div class="${sizeClass} ${shapeClass} overflow-hidden bg-gradient-to-b from-rose-50 to-slate-100 dark:from-slate-800 dark:to-slate-900 border border-rose-200/60 dark:border-slate-700 flex items-center justify-center text-rose-600 dark:text-rose-400 shadow-inner select-none ${customClass}" title="ছবি নেই (ছাত্রী) - No Photo Uploaded (Female)" role="img" aria-label="No Photo Uploaded - Female">
    <svg class="w-full h-full p-1" viewBox="0 0 64 64" fill="currentColor">
      <path d="M32 10c-6.627 0-12 5.373-12 12 0 4.148 2.112 7.803 5.324 9.945C19.78 34.34 16 39.81 16 46.5c0 1.933 1.567 3.5 3.5 3.5h25c1.933 0 3.5-1.567 3.5-3.5 0-6.69-3.78-12.16-9.324-14.555C41.888 29.803 44 26.148 44 22c0-6.627-5.373-12-12-12z" opacity="0.12"/>
      <!-- Head -->
      <circle cx="32" cy="22" r="8" fill="currentColor" opacity="0.85"/>
      <path d="M24 24c0 4.418 2.5 8 8 8s8-3.582 8-8c0-5-3-9-8-9s-8 4-8 9z" fill="currentColor" opacity="0.9"/>
      <!-- Female Hair Strands / Framing -->
      <path d="M22 22c0-6 4-11 10-11s10 5 10 11c0 5-1.5 10-3 13-1-3-1.5-6-1.5-7 0-3-2-6-5.5-6s-5.5 3-5.5 6c0 1-.5 4-1.5 7-1.5-3-3-8-3-13z" fill="currentColor" opacity="0.75"/>
      <!-- Shoulders & Blouse Silhouette -->
      <path d="M18 52c0-7.18 5.82-13 13-13h2c7.18 0 13 5.82 13 13 0 1.1-.9 2-2 2H20c-1.1 0-2-.9-2-2z" fill="currentColor" opacity="0.85"/>
    </svg>
  </div>`;
}

/**
 * Returns inline SVG for Male Silhouette
 */
export function getMaleSilhouetteSvg(
  sizeClass = 'w-10 h-10',
  shapeClass = 'rounded-full',
  customClass = ''
): string {
  return `<div class="${sizeClass} ${shapeClass} overflow-hidden bg-gradient-to-b from-indigo-50 to-slate-100 dark:from-slate-800 dark:to-slate-900 border border-indigo-200/60 dark:border-slate-700 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shadow-inner select-none ${customClass}" title="ছবি নেই (ছাত্র/স্টাফ) - No Photo Uploaded (Male)" role="img" aria-label="No Photo Uploaded - Male">
    <svg class="w-full h-full p-1" viewBox="0 0 64 64" fill="currentColor">
      <path d="M32 10c-6.627 0-12 5.373-12 12 0 4.148 2.112 7.803 5.324 9.945C19.78 34.34 16 39.81 16 46.5c0 1.933 1.567 3.5 3.5 3.5h25c1.933 0 3.5-1.567 3.5-3.5 0-6.69-3.78-12.16-9.324-14.555C41.888 29.803 44 26.148 44 22c0-6.627-5.373-12-12-12z" opacity="0.12"/>
      <!-- Head with short clean crop -->
      <circle cx="32" cy="22" r="8.5" fill="currentColor" opacity="0.9"/>
      <path d="M23.5 21c0-5 3.8-9 8.5-9s8.5 4 8.5 9c0 1.5-.5 3-1.5 4-1-3-3-5-7-5s-6 2-7 5c-1-1-1.5-2.5-1.5-4z" fill="currentColor" opacity="0.95"/>
      <!-- Neck -->
      <path d="M29 29h6v4h-6z" fill="currentColor" opacity="0.8"/>
      <!-- Shoulders with collar contour -->
      <path d="M17 52c0-7.732 6.268-14 14-14h2c7.732 0 14 6.268 14 14 0 1.1-.9 2-2 2H19c-1.1 0-2-.9-2-2z" fill="currentColor" opacity="0.85"/>
      <path d="M32 38l3 5h-6l3-5z" fill="currentColor" opacity="0.2"/>
    </svg>
  </div>`;
}

/**
 * Checks if entity has an authentic custom photo (not null, not empty, and not stock unsplash placeholder)
 */
export function hasCustomPhoto(entity: AvatarEntity | null | undefined): boolean {
  if (!entity) return false;
  const url =
    entity.photoUrl ||
    entity.avatarUrl ||
    entity.photo_url ||
    (entity.user && (entity.user.avatarUrl || entity.user.photoUrl)) ||
    null;

  if (!url || typeof url !== 'string' || url.trim() === '') {
    return false;
  }
  if (
    url.includes('images.unsplash.com') &&
    (url.includes('1535713875002-d1d0cf377fde') || url.includes('1544717305-2782549b5136'))
  ) {
    return false;
  }
  return true;
}

/**
 * Main Avatar Renderer
 */
export function renderAvatar(
  entity: AvatarEntity | null | undefined,
  options: AvatarOptions = {}
): string {
  const photoUrl = hasCustomPhoto(entity)
    ? entity?.photoUrl ||
      entity?.avatarUrl ||
      entity?.photo_url ||
      (entity?.user && (entity.user.avatarUrl || entity.user.photoUrl))
    : null;

  const rawGender =
    entity?.gender ||
    (entity?.user && entity.user.gender) ||
    options.gender ||
    'MALE';
  const isFemale = String(rawGender).toUpperCase() === 'FEMALE';

  const sz = options.size || 'md';
  const sizeClass =
    sz === 'xs' ? 'w-6 h-6' :
    sz === 'sm' ? 'w-8 h-8' :
    sz === 'md' ? 'w-10 h-10' :
    sz === 'lg' ? 'w-16 h-16' :
    sz === 'xl' ? 'w-20 h-20' :
    sz === '2xl' ? 'w-24 h-24' :
    sz === '3xl' ? 'w-32 h-32' :
    sz;

  const shapeClass =
    options.shape === 'square' ? 'rounded-xl' :
    options.shape === '2xl' ? 'rounded-2xl' :
    options.rounded || 'rounded-full';

  const customClass = options.class || options.className || '';
  const altText =
    options.alt ||
    entity?.fullName ||
    (entity?.user && entity.user.fullName) ||
    entity?.name ||
    'Avatar';

  if (photoUrl) {
    return `<img src="${photoUrl}" alt="${altText}" class="${sizeClass} ${shapeClass} object-cover border border-slate-200 dark:border-slate-700 shadow-sm ${customClass}" loading="lazy" />`;
  }

  if (isFemale) {
    return getFemaleSilhouetteSvg(sizeClass, shapeClass, customClass);
  }

  return getMaleSilhouetteSvg(sizeClass, shapeClass, customClass);
}
