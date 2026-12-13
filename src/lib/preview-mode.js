// Explicit development-only switch. Production builds can never enable this mode.
export const isLocalPreview = import.meta.env.DEV && import.meta.env.VITE_LOCAL_PREVIEW === 'true';
