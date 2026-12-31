export interface ShaderUniforms {
  speed: number;
  scale: number;
  distortion: number;
  mouseStrength: number;
  grain: number;
  glow: number;
  colorA: string;
  colorB: string;
  colorC: string;
  bgColor: string;
}

export interface ShaderPreset {
  id: string;
  name: string;
  tagline: string;
  category: 'Fluid' | 'Glass' | 'Mesh' | 'Energy' | 'Topo' | 'Cosmic';
  defaults: ShaderUniforms;
  fragmentSource: string;
}

export interface PalettePreset {
  name: string;
  colorA: string;
  colorB: string;
  colorC: string;
  bgColor: string;
}

export interface CompileResult {
  ok: boolean;
  error: string | null;
  errorLine: number | null;
}

export interface EngineTelemetry {
  fps: number;
  frameMs: number;
  width: number;
  height: number;
  dpr: number;
  audioLevel: number;
}
