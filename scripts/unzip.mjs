// Reads selected files from a ZIP archive. Used for the official Noto font releases.
import { inflateRawSync } from "node:zlib";

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;

function findEnd(buffer) {
  for (let at = buffer.length - 22; at >= 0; at -= 1) {
    if (buffer.readUInt32LE(at) === END) {
      return at;
    }
  }
  throw new Error("The ZIP archive is missing its directory.");
}

/** Returns a map of file name to Buffer for every file in the archive. */
export function readZip(buffer) {
  const end = findEnd(buffer);
  const count = buffer.readUInt16LE(end + 10);
  let at = buffer.readUInt32LE(end + 16);
  const files = new Map();
  for (let i = 0; i < count; i += 1) {
    if (buffer.readUInt32LE(at) !== CENTRAL) {
      throw new Error("The ZIP directory is damaged.");
    }
    const method = buffer.readUInt16LE(at + 10);
    const packedSize = buffer.readUInt32LE(at + 20);
    const nameSize = buffer.readUInt16LE(at + 28);
    const extraSize = buffer.readUInt16LE(at + 30);
    const commentSize = buffer.readUInt16LE(at + 32);
    const localAt = buffer.readUInt32LE(at + 42);
    const name = buffer.subarray(at + 46, at + 46 + nameSize).toString("utf8");
    at += 46 + nameSize + extraSize + commentSize;
    if (name.endsWith("/")) {
      continue;
    }
    if (buffer.readUInt32LE(localAt) !== LOCAL) {
      throw new Error(`The ZIP entry ${name} is damaged.`);
    }
    const localName = buffer.readUInt16LE(localAt + 26);
    const localExtra = buffer.readUInt16LE(localAt + 28);
    const dataAt = localAt + 30 + localName + localExtra;
    const packed = buffer.subarray(dataAt, dataAt + packedSize);
    if (method === 0) {
      files.set(name, Buffer.from(packed));
    } else if (method === 8) {
      files.set(name, inflateRawSync(packed));
    } else {
      throw new Error(`The ZIP entry ${name} uses an unsupported compression method.`);
    }
  }
  return files;
}

export function zipFile(files, path) {
  const content = files.get(path);
  if (!content) {
    throw new Error(`The ZIP archive has no ${path}.`);
  }
  return content;
}
