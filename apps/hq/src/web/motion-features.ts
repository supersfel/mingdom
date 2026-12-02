// Loaded lazily so animation code does not block the first paint.
// domMax (not domAnimation) because the tab bar and filters use shared layout (layoutId).
export { domMax as default } from 'motion/react';
