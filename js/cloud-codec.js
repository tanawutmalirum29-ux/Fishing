// Cloud saves remain opaque strings for both storage providers. The local
// snapshot and revision comparisons always use the original JSON.
export const CLOUD_LIMIT = 900000;
const prefix = "cc-gzip-1:";
const encoder = new TextEncoder();
export const byteLength = data => encoder.encode(data).length;
const maxDecoded = 16 * 1024 * 1024;

export async function packCloud(json) {
  const bytes = encoder.encode(json);
  if (bytes.length < 65536 || bytes.length > maxDecoded ||
      !globalThis.CompressionStream || !globalThis.DecompressionStream) return json;
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));
  const packed = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = "";
  for (let i=0;i<packed.length;i+=16384) binary += String.fromCharCode(...packed.subarray(i,i+16384));
  const result = prefix + btoa(binary);
  return result.length < bytes.length ? result : json;
}

export async function unpackCloud(data) {
  if (typeof data !== "string" || byteLength(data) > CLOUD_LIMIT) throw new Error("Invalid cloud payload");
  if (!data.startsWith(prefix)) return data;
  const bytes = Uint8Array.from(atob(data.slice(prefix.length)), c => c.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const decoder = new TextDecoder("utf-8",{fatal:true});
  let total = 0, json = "";
  while (true) {
    const {done,value} = await reader.read();
    if (done) return json + decoder.decode();
    total += value.length;
    if (total > maxDecoded) {
      await reader.cancel();
      throw new Error("Cloud payload too large");
    }
    json += decoder.decode(value,{stream:true});
  }
}
