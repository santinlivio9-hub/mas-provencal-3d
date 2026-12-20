// Décode les textures WebP d'un GLB en PNG (pour que toktx puisse les encoder en KTX2)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
const [,, inp, out] = process.argv;
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(inp);
for (const t of doc.getRoot().listTextures()) {
  if (t.getMimeType() !== 'image/webp') continue;
  t.setImage(new Uint8Array(await sharp(Buffer.from(t.getImage())).png().toBuffer())).setMimeType('image/png');
  t.setURI(t.getURI().replace(/\.webp$/, '.png'));
}
doc.getRoot().listExtensionsUsed().filter(e => e.extensionName === 'EXT_texture_webp').forEach(e => e.dispose());
await io.write(out, doc);
