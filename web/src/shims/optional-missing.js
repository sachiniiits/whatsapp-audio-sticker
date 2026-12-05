// Optional Node-only libraries Baileys loads on demand (thumbnails, link previews, audio
// metadata). The browser app never needs them; importing this makes those features no-ops.
const missing = () => {
  throw new Error('This optional library is not available in the browser build');
};
export default missing;
export const parseBuffer = missing;
export const parseStream = missing;
export const getLinkPreview = missing;
export const Jimp = missing;
