export const shellVertex = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const shellFragment = /* glsl */ `
uniform samplerCube uEnv;
uniform float uIntensity;
uniform vec3 uColor;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec2 vUv;
void main() {
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorld);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.05);
  float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  float rim = 1.0 - smoothstep(0.0, 0.045, edge);
  float inner = smoothstep(0.04, 0.055, edge) * (1.0 - smoothstep(0.055, 0.09, edge));
  vec3 R = reflect(-V, N);
  vec3 env = textureCube(uEnv, R).rgb;
  float glow = clamp(rim * 1.15 + inner * 0.45 + fres * 0.8, 0.0, 1.0);
  float sheen = pow(max(dot(R, normalize(vec3(0.15, 0.9, 0.25))), 0.0), 18.0);
  vec3 col = uColor * glow * 1.25 + env * (fres * 0.55 + rim * 0.25) + vec3(0.75, 0.95, 1.0) * sheen * 0.28;
  col *= uIntensity;
  float alpha = clamp(glow * 0.92 + sheen * 0.2, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
}
`;

export const coreVertex = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormalW;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const coreFragment = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uPhase;
varying vec3 vWorld;
varying vec3 vNormalW;
void main() {
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorld);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float rim = pow(1.0 - ndv, 1.45);
  float pulse = 0.84 + 0.16 * sin(uTime * 1.6 + uPhase);
  vec3 hot = vec3(1.0, 0.8, 0.52);
  vec3 cool = vec3(0.28, 0.78, 1.0);
  vec3 col = mix(hot, cool, rim);
  col += vec3(0.85, 0.96, 1.0) * pow(ndv, 3.0) * 0.35;
  gl_FragColor = vec4(col * uIntensity * pulse, 0.95);
}
`;

export const circuitVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const circuitFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uTime;
uniform float uIntensity;
uniform float uPhase;
varying vec2 vUv;
void main() {
  vec4 tex = texture2D(uMap, vUv);
  float flow = smoothstep(0.48, 0.0, abs(fract(vUv.x * 2.0 + vUv.y * 5.0 - uTime * 0.22 + uPhase) - 0.5));
  vec3 col = tex.rgb * uIntensity * (0.62 + flow * 0.9);
  float alpha = tex.a * (0.78 + flow * 0.22);
  if (alpha < 0.05) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

export const floorVertex = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const floorFragment = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
uniform float uEnergy;
varying vec3 vWorld;
float distToInt(float v) {
  float f = fract(v);
  return min(f, 1.0 - f);
}
void main() {
  vec2 p = vWorld.xz;
  float dx = distToInt(p.x);
  float dz = distToInt(p.y);
  float line = 1.0 - smoothstep(0.0, 0.02, min(dx, dz));
  float major = 1.0 - smoothstep(0.0, 0.03, min(distToInt(p.x * 0.25), distToInt(p.y * 0.25)));
  float dist = length(p);
  float fade = smoothstep(26.0, 8.0, dist);
  float glow = smoothstep(8.0, 0.0, dist) * (0.06 + uEnergy * 0.28);
  float pulse = smoothstep(0.8, 0.0, abs(dist - mod(uTime * 0.85, 24.0))) * uEnergy * 0.18;
  vec3 col = vec3(0.28, 0.78, 1.0) * (line * 0.55 + major * 0.35 + glow + pulse);
  float alpha = (line * 0.12 + major * 0.07 + glow + pulse) * fade * uOpacity;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
}
`;

export const portalVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const portalFragment = /* glsl */ `
uniform float uTime;
uniform float uOpen;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * vec2(1.05, 1.28);
  vec2 q = p + vec2(0.0, 0.16);
  float radius = 0.38;
  float dist = abs(length(q) - radius);
  float upper = smoothstep(0.18, -0.02, q.y);
  float arch = (1.0 - smoothstep(0.0, 0.018, dist)) * upper;
  float pillars = (1.0 - smoothstep(0.0, 0.016, abs(abs(p.x) - radius))) * smoothstep(0.22, -0.62, p.y);
  float beam = (1.0 - smoothstep(0.0, 0.0035, abs(p.x))) * smoothstep(0.62, 0.0, abs(p.y));
  float open = smoothstep(0.28, 1.0, uOpen);
  float structure = mix(beam, max(arch, pillars * 0.95), open);
  float traces = 0.0;
  float row = abs(fract(p.y * 22.0 + uTime * 0.15) - 0.5);
  traces = (1.0 - smoothstep(0.46, 0.5, 1.0 - row)) * smoothstep(0.2, 0.8, uOpen) * smoothstep(0.48, 0.12, abs(p.x)) * 0.22;
  float twinkle = 0.9 + 0.1 * sin(uTime * 2.2 + p.y * 18.0);
  vec3 col = vec3(0.25, 0.72, 1.0) * (structure * 0.55 + traces) * twinkle;
  float alpha = clamp((structure + traces) * twinkle, 0.0, 1.0);
  if (alpha < 0.025) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

export const particleVertex = /* glsl */ `
attribute float aSize;
attribute float aPhase;
attribute float aSeed;
uniform float uTime;
uniform float uPixelRatio;
uniform float uRush;
uniform float uConverge;
uniform float uKeep;
uniform float uOpacity;
varying float vAlpha;
void main() {
  if (aSeed > uKeep) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vAlpha = 0.0;
  } else {
    vec3 p = position;
    float drift = uTime * (0.12 + aPhase * 0.28) * (0.2 + uRush * 3.2);
    p.z = mod(p.z - drift + 22.0, 36.0) - 20.0;
    p.y += sin(uTime * 0.18 + aPhase * 6.2831) * 0.32;
    p.x += cos(uTime * 0.13 + aPhase * 4.0) * 0.18;
    vec3 focus = vec3(0.0, 0.85, 0.0);
    p = mix(p, focus, uConverge * (0.25 + 0.75 * aSeed));
    vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(aSize * uPixelRatio * (36.0 / max(3.0, -mv.z)), 1.0, 8.0);
    vAlpha = uOpacity * (0.28 + 0.72 * fract(aPhase * 3.7));
  }
}
`;

export const particleFragment = /* glsl */ `
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float d = length(c);
  float alpha = smoothstep(0.5, 0.05, d) * vAlpha;
  if (alpha < 0.02) discard;
  vec3 col = mix(vec3(0.2, 0.62, 1.0), vec3(0.72, 0.92, 1.0), smoothstep(0.4, 0.0, d));
  gl_FragColor = vec4(col, alpha);
}
`;

export const haloVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const haloFragment = /* glsl */ `
uniform float uIntensity;
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  float d = length(vUv - vec2(0.5));
  float alpha = smoothstep(0.5, 0.05, d);
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(uColor * uIntensity, alpha * 0.85);
}
`;
