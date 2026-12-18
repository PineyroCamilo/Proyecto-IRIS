import base from './playwright.pixelfit.config';

// Like PixelFit, Ábaco only exists in a build without a domain.
export default { ...base, testMatch: 'abaco.spec.ts' };
