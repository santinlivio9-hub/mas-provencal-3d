// Chargeur KTX2 partagé (textures compressées GPU, transcodeur Basis depuis jsdelivr) ; ?ktx2=0 force les WebP
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

export const KTX = { loader: null, on: new URLSearchParams(location.search).get('ktx2') !== '0', used: 0, fallback: 0 };
export function initKTX(renderer) {
  if (KTX.loader) return KTX.loader;   // créé même avec ?ktx2=0 : les modèles récents n'existent qu'en KTX2
  try {
    KTX.loader = new KTX2Loader().setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/basis/').detectSupport(renderer);
  } catch (e) { console.warn('KTX2 indisponible', e); KTX.on = false; }
  return KTX.loader;
}
