import '@testing-library/jest-dom/vitest';

// jsdom não implementa estas APIs.
window.scrollTo = () => undefined;
Element.prototype.scrollIntoView = () => undefined;
