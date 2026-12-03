import '@testing-library/jest-dom/vitest';

// jsdom has no vibration; most phones do (tests that need an iPhone remove it).
navigator.vibrate = () => true;
