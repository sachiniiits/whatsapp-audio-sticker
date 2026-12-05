// Stubs for Node-only modules Baileys imports but never calls in our browser flow
// (we do media encryption/upload ourselves and never touch the filesystem).
const unsupported = (name) => () => {
  throw new Error(`${name} is not available in the browser`);
};
export const createReadStream = unsupported('fs.createReadStream');
export const createWriteStream = unsupported('fs.createWriteStream');
export class WriteStream {}
export const promises = new Proxy({}, { get: (_, k) => unsupported(`fs.promises.${String(k)}`) });
export const mkdir = unsupported('fs.mkdir');
export const readFile = unsupported('fs.readFile');
export const stat = unsupported('fs.stat');
export const unlink = unsupported('fs.unlink');
export const writeFile = unsupported('fs.writeFile');
export const exec = unsupported('child_process.exec');
export class BlockList {
  addSubnet() {}
  addAddress() {}
  check() {
    return false;
  }
}
export const isIP = () => 0;
export const tmpdir = () => '/tmp';
export const platform = () => 'browser';
export const release = () => '';
const http = { Agent: class {}, request: unsupported('http.request'), get: unsupported('http.get') };
export default http;
export const pipeline = async () => {
  throw new Error('stream/promises.pipeline is not available in the browser');
};
