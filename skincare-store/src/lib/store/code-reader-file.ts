/** The code reader's program file, served by this app itself. */
export const CODE_READER = { locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? new URL("zxing-wasm/reader/zxing_reader.wasm", import.meta.url).href : prefix + path) };
