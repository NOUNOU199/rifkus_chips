// Daylight that spreads over the town. The sky's disc of day grows out of the rising pack, and every
// surface turns from its night colours to its day colours as the edge of that disc passes over it.
import * as THREE from 'three';

export const dawnUniforms = () => ({ uR: { value: 0 }, uEdge: { value: .28 }, uC: { value: new THREE.Vector2() }, uFogN: { value: new THREE.Color() }, uFogD: { value: new THREE.Color() } });

// uC and uR are the disc's middle and radius, measured the way the sky measures them: how far across and up for each step ahead
const VERT = `#include <fog_vertex>
  { vec4 w=vec4(transformed,1.);
  #ifdef USE_INSTANCING
    w=instanceMatrix*w;
  #endif
  vDawn=(modelMatrix*w).xyz; }`;
const HEAD = `#include <common>
  varying vec3 vDawn; uniform vec3 uN,uD,uFogN,uFogD; uniform vec2 uC; uniform float uR,uEdge;
  float dawn(){ vec3 v=vDawn-cameraPosition; float r=length(v.xy/max(.05,-v.z)-uC); return 1.-smoothstep(uR-uEdge,uR,r); }`;

export function dawn(mat, u, night, day, windows = false) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uN: { value: night }, uD: { value: day } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vDawn;${windows ? ' attribute vec3 aDay; varying vec3 vDay;' : ''}`).replace('#include <fog_vertex>', VERT + (windows ? '\n vDay=aDay;' : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', HEAD + (windows ? '\n varying vec3 vDay;' : '')).replace('#include <color_fragment>', windows ? 'float dk=dawn(); diffuseColor.rgb=mix(vColor.rgb,vDay,dk);' : '#include <color_fragment>\n float dk=dawn(); diffuseColor.rgb*=mix(uN,uD,dk);')
      .replace('#include <fog_fragment>', '#ifdef USE_FOG\n gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(uFogN,uFogD,dk),smoothstep(fogNear,fogFar,vFogDepth));\n#endif');
  };
  mat.customProgramCacheKey = () => `dawn${windows}`; return mat;
}
