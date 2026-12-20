// Rendu « propre » : désaturation par matériau et maquette blanche (argile) commune à tous les matériaux.
// Deux uniformes ajoutés à tous les shaders standard :
//   uDesat (par matériau, 0 = couleurs d'origine, 1 = gris) : calme les textures photo trop vives (enduit rosé, sapin jaune…)
//   uClay  (global, 0 = matières, 1 = maquette blanche)     : passe toute la maison en plâtre mat, pour l'intro
// Les matériaux qui ne sont pas « accrochés » gardent 0 pour les deux (valeur par défaut d'un uniforme non fourni).
import * as THREE from 'three';

export const LOOK = { clay: { value: 0 } };
export const CLAY_BG = new THREE.Color(0xeeebe6);

const C = THREE.ShaderChunk;
C.common += '\nuniform float uClay;\nuniform float uDesat;\n';
C.color_fragment += `
diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), uDesat );
diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.80, 0.785, 0.76 ), uClay );`;
C.roughnessmap_fragment += '\nroughnessFactor = mix( roughnessFactor, 0.92, uClay );';
C.metalnessmap_fragment += '\nmetalnessFactor *= 1.0 - uClay;';
C.emissivemap_fragment += '\ntotalEmissiveRadiance *= 1.0 - uClay;';

const done = new WeakSet();
const proto = THREE.Material.prototype;
// accroche un matériau (une seule fois) ; desat : 0..1
export function hook(m, desat) {
  if (!m || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) return;
  if (done.has(m)) { if (desat !== undefined) m.userData.desatU.value = desat; return; }
  done.add(m);
  const u = { value: desat || 0 };
  m.userData.desatU = u;
  const prev = m.onBeforeCompile;
  const own = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey : null;
  m.onBeforeCompile = (sh, r) => { if (prev !== proto.onBeforeCompile) prev.call(m, sh, r); sh.uniforms.uClay = LOOK.clay; sh.uniforms.uDesat = u; };
  m.customProgramCacheKey = () => (own ? own.call(m) : '') + '|look';
  m.needsUpdate = true;
}
export function hookTree(root) {
  root.traverse(o => { if (!o.material) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) hook(m); });
}
