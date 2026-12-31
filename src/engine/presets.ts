import { PalettePreset, ShaderPreset } from './types';

export const VERTEX_SHADER_SOURCE = `#version 300 es
precision highp float;

const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);

out vec2 v_uv;

void main() {
  vec2 pos = POS[gl_VertexID];
  v_uv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

export const PALETTE_PRESETS: PalettePreset[] = [
  { name: 'Hyper Cobalt', colorA: '#6366f1', colorB: '#22d3ee', colorC: '#e879f9', bgColor: '#05070f' },
  { name: 'Molten Gold', colorA: '#f59e0b', colorB: '#ef4444', colorC: '#fde047', bgColor: '#090605' },
  { name: 'Cyber Mint', colorA: '#10b981', colorB: '#06b6d4', colorC: '#a3e635', bgColor: '#030b0a' },
  { name: 'Obsidian Rose', colorA: '#f43f5e', colorB: '#8b5cf6', colorC: '#fb923c', bgColor: '#09050a' },
  { name: 'Liquid Chrome', colorA: '#e2e8f0', colorB: '#64748b', colorC: '#38bdf8', bgColor: '#05070c' },
  { name: 'Ultraviolet', colorA: '#7c3aed', colorB: '#ec4899', colorC: '#3b82f6', bgColor: '#060312' },
];

const COMMON_GLSL_HEADER = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_mouse;
uniform vec2 u_mouseVel;
uniform vec2 u_click;
uniform float u_clickAge;
uniform float u_audio;
uniform float u_speed;
uniform float u_scale;
uniform float u_distortion;
uniform float u_mouseStrength;
uniform float u_grain;
uniform float u_glow;
uniform vec3 u_colorA;
uniform vec3 u_colorB;
uniform vec3 u_colorC;
uniform vec3 u_bg;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.02 + vec2(17.3, 9.2);
    a *= 0.5;
  }
  return v;
}

vec3 applyFilmGrain(vec3 col, vec2 uv) {
  float g = (hash21(uv * u_resolution + fract(u_time) * 100.0) - 0.5) * u_grain * 0.16;
  return clamp(col + g, 0.0, 1.0);
}
`;

export const SHADER_PRESETS: ShaderPreset[] = [
  {
    id: 'liquid-mercury',
    name: 'Liquid Mercury',
    tagline: 'Domain-warped metallic specular fluid with cursor gravity & click shockwaves',
    category: 'Fluid',
    defaults: {
      speed: 0.75,
      scale: 1.5,
      distortion: 1.25,
      mouseStrength: 0.85,
      grain: 0.25,
      glow: 0.7,
      colorA: '#6366f1',
      colorB: '#22d3ee',
      colorC: '#e879f9',
      bgColor: '#05070f',
    },
    fragmentSource: `${COMMON_GLSL_HEADER}
void main() {
  vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
  vec2 p = (v_uv - 0.5) * aspect * u_scale;
  vec2 m = (u_mouse - 0.5) * aspect * u_scale;
  vec2 c = (u_click - 0.5) * aspect * u_scale;

  float t = u_time * u_speed * 0.45;
  float audioBoost = 1.0 + u_audio * 0.8;

  // Interactive cursor fluid pull
  vec2 dm = p - m;
  float dMouse = length(dm);
  p -= normalize(dm + 1e-4) * exp(-dMouse * 2.4) * 0.35 * u_mouseStrength;
  p += u_mouseVel * exp(-dMouse * 2.2) * 0.65 * u_mouseStrength;

  // Click shockwave ring
  float dc = length(p - c);
  float ring = sin((dc - u_clickAge * 1.9) * 18.0) * exp(-abs(dc - u_clickAge * 1.9) * 5.0) * exp(-u_clickAge * 1.6);
  p += normalize(p - c + 1e-4) * ring * 0.12;

  // Double domain warp
  vec2 q = vec2(
    fbm(p + vec2(t * 0.5, -t * 0.35)),
    fbm(p + vec2(-t * 0.4, t * 0.6) + vec2(5.2, 1.3))
  );
  vec2 r = vec2(
    fbm(p + u_distortion * 1.8 * q * audioBoost + vec2(1.7, 9.2) + 0.3 * t),
    fbm(p + u_distortion * 1.8 * q * audioBoost + vec2(8.3, 2.8) - 0.25 * t)
  );
  float f = fbm(p + u_distortion * 1.5 * r);

  // Pseudo surface normal for liquid metallic specular
  vec2 eps = vec2(0.015, 0.0);
  float fx = fbm(p + eps.xy + u_distortion * 1.5 * r);
  float fy = fbm(p + eps.yx + u_distortion * 1.5 * r);
  vec3 n = normalize(vec3((f - fx) * 14.0, (f - fy) * 14.0, 1.0));
  vec3 lightDir = normalize(vec3(m - p, 0.85));
  float spec = pow(max(dot(n, lightDir), 0.0), 18.0);
  float fresnel = pow(1.0 - max(n.z, 0.0), 2.5);

  vec3 col = mix(u_bg, u_colorA, smoothstep(0.15, 0.65, f));
  col = mix(col, u_colorB, smoothstep(0.35, 0.9, length(q)));
  col = mix(col, u_colorC, smoothstep(0.45, 0.95, r.x) * 0.85);
  col += (u_colorB * 0.6 + vec3(0.9)) * spec * (0.6 + u_glow * 0.9);
  col += u_colorC * fresnel * 0.45 * u_glow;
  col += vec3(0.25, 0.6, 1.0) * abs(ring) * 0.8;

  // Vignette
  float vig = 1.0 - smoothstep(0.55, 1.45, length((v_uv - 0.5) * aspect));
  col *= mix(0.65, 1.08, vig);
  fragColor = vec4(applyFilmGrain(col, v_uv), 1.0);
}
`,
  },
  {
    id: 'aurora-glass',
    name: 'Iridescent Aurora Glass',
    tagline: 'Refractive volumetric light curtains with thin-film chromatic dispersion',
    category: 'Glass',
    defaults: {
      speed: 0.65,
      scale: 1.35,
      distortion: 1.05,
      mouseStrength: 0.8,
      grain: 0.22,
      glow: 0.85,
      colorA: '#10b981',
      colorB: '#06b6d4',
      colorC: '#8b5cf6',
      bgColor: '#030812',
    },
    fragmentSource: `${COMMON_GLSL_HEADER}
void main() {
  vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
  vec2 uv = (v_uv - 0.5) * aspect;
  vec2 m = (u_mouse - 0.5) * aspect;
  float t = u_time * u_speed * 0.55;

  // Fluted architectural glass distortion
  float flutes = sin(uv.x * 42.0 * u_scale + fbm(uv * 2.5 + t * 0.3) * 3.0) * 0.014 * u_distortion;
  vec2 refracted = uv + vec2(flutes, flutes * 0.35);
  refracted -= (refracted - m) * exp(-length(refracted - m) * 2.6) * 0.24 * u_mouseStrength;

  vec3 col = u_bg;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float wave = sin(refracted.x * (2.2 + fi * 0.65) * u_scale + t * (0.7 + fi * 0.2) + fi * 1.7) * 0.22 * u_distortion;
    wave += (fbm(vec2(refracted.x * 2.0 + fi, t * 0.35 + fi * 0.7)) - 0.5) * 0.38 * (1.0 + u_audio * 0.7);
    float band = exp(-abs(refracted.y - wave + (fi - 1.5) * 0.14) * (5.2 - u_glow * 1.6));

    // Chromatic dispersion split
    float bandR = exp(-abs(refracted.y - wave + (fi - 1.5) * 0.14 + 0.018) * 6.0);
    float bandB = exp(-abs(refracted.y - wave + (fi - 1.5) * 0.14 - 0.018) * 6.0);

    vec3 tint = (i == 0) ? u_colorA : (i == 1 ? u_colorB : (i == 2 ? u_colorC : mix(u_colorA, u_colorC, 0.5)));
    col += tint * vec3(bandR, band, bandB) * (0.48 + u_glow * 0.38);
  }

  // Click refraction pulse
  float dc = length(uv - (u_click - 0.5) * aspect);
  float pulse = exp(-abs(dc - u_clickAge * 1.2) * 14.0) * exp(-u_clickAge * 2.0);
  col += mix(u_colorB, vec3(1.0), 0.5) * pulse * 0.85;

  // Specular glass sheen
  float sheen = pow(max(0.0, 1.0 - length(uv - m * 0.7) * 1.3), 3.0) * 0.28 * u_glow;
  col += mix(u_colorB, vec3(1.0), 0.4) * sheen;

  fragColor = vec4(applyFilmGrain(col, v_uv), 1.0);
}
`,
  },
  {
    id: 'quantum-mesh',
    name: 'Quantum Mesh Gradient',
    tagline: 'Stripe & Linear-grade organic multi-pole mesh gradient with tactile parallax',
    category: 'Mesh',
    defaults: {
      speed: 0.7,
      scale: 1.2,
      distortion: 0.9,
      mouseStrength: 0.9,
      grain: 0.32,
      glow: 0.65,
      colorA: '#7c3aed',
      colorB: '#ec4899',
      colorC: '#38bdf8',
      bgColor: '#060312',
    },
    fragmentSource: `${COMMON_GLSL_HEADER}
void main() {
  vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
  vec2 uv = (v_uv - 0.5) * aspect;
  vec2 m = (u_mouse - 0.5) * aspect;
  float t = u_time * u_speed * 0.6;

  // Gentle organic fold
  vec2 warp = vec2(
    sin(uv.y * 2.4 * u_scale + t) * 0.16,
    cos(uv.x * 2.1 * u_scale - t * 0.85) * 0.16
  ) * u_distortion;
  vec2 p = uv + warp;

  // Orbiting chromatic light poles + cursor-bound pole
  vec2 p1 = vec2(sin(t * 0.7) * 0.52, cos(t * 0.55) * 0.36);
  vec2 p2 = vec2(cos(t * 0.5 + 2.1) * 0.58, sin(t * 0.8 + 1.2) * 0.38);
  vec2 p3 = vec2(sin(t * 0.45 + 4.2) * 0.44, cos(t * 0.65 + 3.0) * 0.42);
  vec2 p4 = mix(vec2(0.0), m, u_mouseStrength);

  float r = 1.65 / max(u_scale, 0.35);
  float w1 = exp(-dot(p - p1, p - p1) * (2.6 / r));
  float w2 = exp(-dot(p - p2, p - p2) * (2.4 / r));
  float w3 = exp(-dot(p - p3, p - p3) * (2.8 / r));
  float w4 = exp(-dot(p - p4, p - p4) * (3.8 / r)) * (0.45 + u_mouseStrength * 0.6 + u_audio * 0.6);

  vec3 col = u_bg;
  col = mix(col, u_colorA, clamp(w1 * 1.15, 0.0, 1.0));
  col = mix(col, u_colorB, clamp(w2 * 1.05, 0.0, 1.0));
  col = mix(col, u_colorC, clamp(w3 * 1.0, 0.0, 1.0));
  col += mix(u_colorC, vec3(1.0), 0.35) * w4 * (0.35 + u_glow * 0.45);

  // Soft silky harmonic highlight
  float silk = smoothstep(0.35, 0.95, fbm(p * 2.2 * u_scale + t * 0.2));
  col += mix(u_colorA, u_colorB, 0.5) * silk * 0.16 * u_glow;

  // Click light bloom
  float dc = length(uv - (u_click - 0.5) * aspect);
  col += u_colorC * exp(-dc * 4.5) * exp(-u_clickAge * 2.5) * 0.6;

  fragColor = vec4(applyFilmGrain(col, v_uv), 1.0);
}
`,
  },
  {
    id: 'plasma-caustics',
    name: 'Cyber Plasma Caustics',
    tagline: 'Voronoi underwater light caustics fused with electric filament interference',
    category: 'Energy',
    defaults: {
      speed: 0.9,
      scale: 2.2,
      distortion: 1.15,
      mouseStrength: 0.95,
      grain: 0.18,
      glow: 0.95,
      colorA: '#0ea5e9',
      colorB: '#6366f1',
      colorC: '#22d3ee',
      bgColor: '#020612',
    },
    fragmentSource: `${COMMON_GLSL_HEADER}
vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float voronoiEdge(vec2 x, float t) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  float md = 8.0;
  float md2 = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash22(n + g);
      o = 0.5 + 0.45 * sin(t + 6.2831 * o);
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < md) {
        md2 = md;
        md = d;
      } else if (d < md2) {
        md2 = d;
      }
    }
  }
  return sqrt(md2) - sqrt(md);
}

void main() {
  vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
  vec2 uv = (v_uv - 0.5) * aspect;
  vec2 m = (u_mouse - 0.5) * aspect;
  float t = u_time * u_speed * 0.85;

  // Cursor lens ripple
  vec2 dm = uv - m;
  float dMouse = length(dm);
  vec2 p = uv * u_scale * 2.1;
  p += normalize(dm + 1e-4) * exp(-dMouse * 3.0) * 0.9 * u_mouseStrength;
  p += vec2(fbm(p * 0.4 + t * 0.2), fbm(p * 0.4 - t * 0.2)) * u_distortion * 0.85;

  float e1 = voronoiEdge(p, t);
  float e2 = voronoiEdge(p * 1.45 + vec2(3.1, -1.7), -t * 0.75);

  float caustic1 = exp(-e1 * (9.5 - u_glow * 3.0));
  float caustic2 = exp(-e2 * (11.0 - u_glow * 3.0));

  vec3 col = u_bg;
  col += u_colorB * smoothstep(0.55, 0.0, e1) * 0.35;
  col += u_colorA * caustic1 * (0.95 + u_audio * 0.9);
  col += u_colorC * caustic2 * (0.75 + u_glow * 0.45);
  col += vec3(0.92, 0.97, 1.0) * pow(caustic1 * caustic2, 1.35) * (1.2 + u_glow);

  // Electric cursor hotspot
  col += u_colorC * exp(-dMouse * 4.5) * 0.42 * u_mouseStrength;

  // Click shockwave
  float dc = length(uv - (u_click - 0.5) * aspect);
  float shock = exp(-abs(dc - u_clickAge * 1.5) * 16.0) * exp(-u_clickAge * 1.8);
  col += mix(u_colorC, vec3(1.0), 0.6) * shock * 1.1;

  fragColor = vec4(applyFilmGrain(col, v_uv), 1.0);
}
`,
  },
  {
    id: 'obsidian-topo',
    name: 'Obsidian Topographic Field',
    tagline: 'Precision procedural contour topography with magnetic cursor elevation waves',
    category: 'Topo',
    defaults: {
      speed: 0.55,
      scale: 1.8,
      distortion: 1.1,
      mouseStrength: 0.9,
      grain: 0.16,
      glow: 0.8,
      colorA: '#10b981',
      colorB: '#38bdf8',
      colorC: '#f59e0b',
      bgColor: '#04060a',
    },
    fragmentSource: `${COMMON_GLSL_HEADER}
void main() {
  vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
  vec2 uv = (v_uv - 0.5) * aspect;
  vec2 m = (u_mouse - 0.5) * aspect;
  float t = u_time * u_speed * 0.35;

  vec2 p = uv * u_scale * 1.65;
  float dMouse = length(uv - m);
  float mousePeak = exp(-dMouse * dMouse * 11.0) * 0.65 * u_mouseStrength;

  float h = fbm(p + vec2(t * 0.6, -t * 0.4));
  h += 0.38 * fbm(p * 2.1 - vec2(t * 0.3, t * 0.5)) * u_distortion;
  h += mousePeak + u_audio * 0.25;

  // Click elevation crater wave
  float dc = length(uv - (u_click - 0.5) * aspect);
  h += sin((dc - u_clickAge * 1.3) * 20.0) * exp(-abs(dc - u_clickAge * 1.3) * 5.0) * exp(-u_clickAge * 1.5) * 0.14;

  // Crisp anti-aliased contour lines
  float freq = 14.0;
  float v = h * freq;
  float lineDist = abs(fract(v - 0.5) - 0.5) / max(fwidth(v), 0.001);
  float contour = 1.0 - smoothstep(0.0, 1.55, lineDist);

  // Major index contours every 4th level
  float vMajor = h * (freq * 0.25);
  float majorDist = abs(fract(vMajor - 0.5) - 0.5) / max(fwidth(vMajor), 0.001);
  float majorContour = 1.0 - smoothstep(0.0, 2.2, majorDist);

  vec3 elevCol = mix(u_colorA, u_colorB, smoothstep(0.25, 0.78, h));
  elevCol = mix(elevCol, u_colorC, smoothstep(0.72, 1.15, h));

  vec3 col = u_bg + elevCol * smoothstep(0.2, 1.1, h) * 0.16;
  col += elevCol * contour * (0.55 + u_glow * 0.45);
  col += mix(elevCol, vec3(1.0), 0.35) * majorContour * (0.65 + u_glow * 0.55);

  // Subtle precision tactical grid
  vec2 grid = abs(fract(uv * 16.0 - 0.5) - 0.5) / max(fwidth(uv * 16.0), 0.001);
  float gLine = 1.0 - min(min(grid.x, grid.y), 1.0);
  col += vec3(0.2, 0.35, 0.45) * gLine * 0.08;

  fragColor = vec4(applyFilmGrain(col, v_uv), 1.0);
}
`,
  },
  {
    id: 'solar-singularity',
    name: 'Solar Warp Singularity',
    tagline: 'Gravitational lensing accretion vortex with swirling relativistic plasma rings',
    category: 'Cosmic',
    defaults: {
      speed: 0.85,
      scale: 1.4,
      distortion: 1.2,
      mouseStrength: 0.85,
      grain: 0.22,
      glow: 0.9,
      colorA: '#f59e0b',
      colorB: '#ef4444',
      colorC: '#fde047',
      bgColor: '#050408',
    },
    fragmentSource: `${COMMON_GLSL_HEADER}
void main() {
  vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
  vec2 uv = (v_uv - 0.5) * aspect;
  vec2 m = (u_mouse - 0.5) * aspect;
  float t = u_time * u_speed * 0.85;

  // Singularity center subtly follows mouse
  vec2 center = m * 0.32 * u_mouseStrength;
  vec2 p = (uv - center) * u_scale;

  float r = length(p);
  float angle = atan(p.y, p.x);

  // Relativistic swirl twist
  float swirl = angle + (1.45 * u_distortion) / (r + 0.24) - t * 0.9;
  vec2 warped = vec2(cos(swirl), sin(swirl)) * r;

  float plasma = fbm(warped * 3.8 + vec2(t * 0.5, -t * 0.35));
  float filaments = fbm(vec2(swirl * 2.0, r * 7.0 - t * 1.4));

  // Event horizon & photon ring
  float horizon = smoothstep(0.14, 0.21, r);
  float photonRing = exp(-pow((r - 0.23) * 14.0, 2.0)) * (1.2 + u_glow * 0.8 + u_audio * 0.9);
  float disk = exp(-abs(r - 0.36) * 3.6) * (0.45 + plasma * 0.85 + filaments * 0.55);
  float outerHalo = exp(-r * 2.1) * plasma * 0.65;

  vec3 col = u_bg;
  col += u_colorB * outerHalo * 0.9;
  col += mix(u_colorB, u_colorA, smoothstep(0.25, 0.75, filaments)) * disk * (1.0 + u_glow * 0.5);
  col += mix(u_colorA, u_colorC, 0.7) * photonRing;
  col += vec3(1.0, 0.97, 0.9) * pow(photonRing, 2.2) * 0.65;

  // Black hole core cutout
  col *= horizon;

  // Click gravitational wave
  float dc = length(uv - (u_click - 0.5) * aspect);
  float wave = exp(-abs(dc - u_clickAge * 1.6) * 15.0) * exp(-u_clickAge * 1.8);
  col += u_colorC * wave * 0.9;

  fragColor = vec4(applyFilmGrain(col, v_uv), 1.0);
}
`,
  },
];
