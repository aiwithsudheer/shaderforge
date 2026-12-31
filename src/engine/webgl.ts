import { VERTEX_SHADER_SOURCE } from './presets';
import { CompileResult, EngineTelemetry, ShaderUniforms } from './types';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0');
  const num = parseInt(full, 16);
  return [
    ((num >> 16) & 255) / 255,
    ((num >> 8) & 255) / 255,
    (num & 255) / 255,
  ];
}

export class WebGL2ShaderEngine {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private uniformLocations = new Map<string, WebGLUniformLocation | null>();

  private rafId: number | null = null;
  private startTime = performance.now();
  private paused = false;
  private elapsedBeforePause = 0;

  // Damped spring mouse state
  private targetMouse: [number, number] = [0.5, 0.5];
  private smoothMouse: [number, number] = [0.5, 0.5];
  private mouseVel: [number, number] = [0, 0];
  private clickPos: [number, number] = [0.5, 0.5];
  private clickTimestamp = -10;

  // Audio reactivity
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private audioStream: MediaStream | null = null;
  private audioData: Uint8Array<ArrayBuffer> | null = null;
  private audioLevel = 0;

  // Telemetry
  private frames = 0;
  private lastTelemetryTime = performance.now();
  private lastFrameTime = performance.now();
  private smoothedFrameMs = 16.6;
  private onTelemetry?: (t: EngineTelemetry) => void;

  private uniforms: ShaderUniforms;

  constructor(
    canvas: HTMLCanvasElement,
    initialUniforms: ShaderUniforms,
    onTelemetry?: (t: EngineTelemetry) => void
  ) {
    this.canvas = canvas;
    this.uniforms = { ...initialUniforms };
    this.onTelemetry = onTelemetry;

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });

    if (!gl) {
      throw new Error('WebGL2 is not supported in this browser.');
    }

    this.gl = gl;
    this.vao = gl.createVertexArray();
    this.resize();
  }

  public compileFragment(fragmentSource: string): CompileResult {
    const gl = this.gl;
    const vs = this.compileShader(gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    if (typeof vs === 'string') {
      return { ok: false, error: `Vertex shader error: ${vs}`, errorLine: null };
    }

    const fs = this.compileShader(gl.FRAGMENT_SHADER, fragmentSource);
    if (typeof fs === 'string') {
      gl.deleteShader(vs);
      const lineMatch = fs.match(/ERROR:\s*\d+:(\d+):/i);
      return {
        ok: false,
        error: fs,
        errorLine: lineMatch ? parseInt(lineMatch[1], 10) : null,
      };
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return { ok: false, error: 'Failed to allocate WebGL2 program.', errorLine: null };
    }

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(program) || 'Unknown link error';
      gl.deleteProgram(program);
      return { ok: false, error: info, errorLine: null };
    }

    if (this.program) {
      gl.deleteProgram(this.program);
    }

    this.program = program;
    this.cacheUniformLocations();
    return { ok: true, error: null, errorLine: null };
  }

  private compileShader(type: number, source: string): WebGLShader | string {
    const gl = this.gl;
    const shader = gl.createShader(type);
    if (!shader) return 'Failed to allocate shader';
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader) || 'Unknown GLSL error';
      gl.deleteShader(shader);
      return log;
    }
    return shader;
  }

  private cacheUniformLocations() {
    this.uniformLocations.clear();
    if (!this.program) return;
    const names = [
      'u_resolution',
      'u_time',
      'u_mouse',
      'u_mouseVel',
      'u_click',
      'u_clickAge',
      'u_audio',
      'u_speed',
      'u_scale',
      'u_distortion',
      'u_mouseStrength',
      'u_grain',
      'u_glow',
      'u_colorA',
      'u_colorB',
      'u_colorC',
      'u_bg',
    ];
    for (const name of names) {
      this.uniformLocations.set(name, this.gl.getUniformLocation(this.program, name));
    }
  }

  public setUniforms(uniforms: ShaderUniforms) {
    this.uniforms = { ...uniforms };
  }

  public setPointer(normX: number, normY: number) {
    this.targetMouse = [normX, 1.0 - normY];
  }

  public triggerClick(normX: number, normY: number) {
    this.clickPos = [normX, 1.0 - normY];
    this.clickTimestamp = this.getElapsedSeconds();
  }

  public setPaused(paused: boolean) {
    if (this.paused === paused) return;
    if (paused) {
      this.elapsedBeforePause = this.getElapsedSeconds();
      this.paused = true;
    } else {
      this.startTime = performance.now() - this.elapsedBeforePause * 1000;
      this.paused = false;
    }
  }

  public async enableAudioReactivity(): Promise<boolean> {
    if (this.audioCtx) return true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      source.connect(analyser);
      this.audioStream = stream;
      this.audioCtx = ctx;
      this.analyser = analyser;
      this.audioData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      return true;
    } catch {
      return false;
    }
  }

  public disableAudioReactivity() {
    this.audioStream?.getTracks().forEach((t) => t.stop());
    this.audioCtx?.close();
    this.audioStream = null;
    this.audioCtx = null;
    this.analyser = null;
    this.audioData = null;
    this.audioLevel = 0;
  }

  public resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width * dpr));
    const height = Math.max(1, Math.floor(rect.height * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.gl.viewport(0, 0, width, height);
    }
  }

  private getElapsedSeconds(): number {
    if (this.paused) return this.elapsedBeforePause;
    return (performance.now() - this.startTime) / 1000;
  }

  public start() {
    if (this.rafId !== null) return;
    const render = (now: number) => {
      this.rafId = requestAnimationFrame(render);
      this.renderFrame(now);
    };
    this.rafId = requestAnimationFrame(render);
  }

  public stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private renderFrame(now: number) {
    const gl = this.gl;
    if (!this.program) return;

    const dt = now - this.lastFrameTime;
    this.lastFrameTime = now;
    this.smoothedFrameMs = this.smoothedFrameMs * 0.9 + dt * 0.1;

    // Smooth damped mouse tracking
    const prevX = this.smoothMouse[0];
    const prevY = this.smoothMouse[1];
    this.smoothMouse[0] += (this.targetMouse[0] - this.smoothMouse[0]) * 0.1;
    this.smoothMouse[1] += (this.targetMouse[1] - this.smoothMouse[1]) * 0.1;
    this.mouseVel[0] = this.mouseVel[0] * 0.82 + (this.smoothMouse[0] - prevX) * 2.5;
    this.mouseVel[1] = this.mouseVel[1] * 0.82 + (this.smoothMouse[1] - prevY) * 2.5;

    // Sample audio bass+mid energy if enabled
    if (this.analyser && this.audioData) {
      this.analyser.getByteFrequencyData(this.audioData);
      let sum = 0;
      const bins = Math.min(32, this.audioData.length);
      for (let i = 0; i < bins; i++) sum += this.audioData[i];
      const raw = sum / (bins * 255);
      this.audioLevel = this.audioLevel * 0.78 + raw * 0.22;
    }

    const elapsed = this.getElapsedSeconds();
    const clickAge = Math.max(0, elapsed - this.clickTimestamp);

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    const loc = (n: string) => this.uniformLocations.get(n) ?? null;
    gl.uniform2f(loc('u_resolution'), this.canvas.width, this.canvas.height);
    gl.uniform1f(loc('u_time'), elapsed);
    gl.uniform2f(loc('u_mouse'), this.smoothMouse[0], this.smoothMouse[1]);
    gl.uniform2f(loc('u_mouseVel'), this.mouseVel[0], this.mouseVel[1]);
    gl.uniform2f(loc('u_click'), this.clickPos[0], this.clickPos[1]);
    gl.uniform1f(loc('u_clickAge'), clickAge);
    gl.uniform1f(loc('u_audio'), this.audioLevel);

    gl.uniform1f(loc('u_speed'), this.uniforms.speed);
    gl.uniform1f(loc('u_scale'), this.uniforms.scale);
    gl.uniform1f(loc('u_distortion'), this.uniforms.distortion);
    gl.uniform1f(loc('u_mouseStrength'), this.uniforms.mouseStrength);
    gl.uniform1f(loc('u_grain'), this.uniforms.grain);
    gl.uniform1f(loc('u_glow'), this.uniforms.glow);

    const [ar, ag, ab] = hexToRgb(this.uniforms.colorA);
    const [br, bg, bb] = hexToRgb(this.uniforms.colorB);
    const [cr, cg, cb] = hexToRgb(this.uniforms.colorC);
    const [kr, kg, kb] = hexToRgb(this.uniforms.bgColor);

    gl.uniform3f(loc('u_colorA'), ar, ag, ab);
    gl.uniform3f(loc('u_colorB'), br, bg, bb);
    gl.uniform3f(loc('u_colorC'), cr, cg, cb);
    gl.uniform3f(loc('u_bg'), kr, kg, kb);

    gl.drawArrays(gl.TRIANGLES, 0, 3);

    this.frames++;
    if (now - this.lastTelemetryTime >= 400) {
      const fps = Math.round((this.frames * 1000) / (now - this.lastTelemetryTime));
      this.frames = 0;
      this.lastTelemetryTime = now;
      this.onTelemetry?.({
        fps,
        frameMs: Number(this.smoothedFrameMs.toFixed(1)),
        width: this.canvas.width,
        height: this.canvas.height,
        dpr: Math.min(window.devicePixelRatio || 1, 2),
        audioLevel: this.audioLevel,
      });
    }
  }

  public capturePng(): string {
    return this.canvas.toDataURL('image/png');
  }

  public recordWebM(durationMs = 4000): Promise<Blob> {
    return new Promise((resolve, reject) => {
      try {
        const stream = this.canvas.captureStream(60);
        const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
          ? 'video/webm;codecs=vp9'
          : 'video/webm';
        const recorder = new MediaRecorder(stream, {
          mimeType: mime,
          videoBitsPerSecond: 6_000_000,
        });
        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: mime }));
        };
        recorder.onerror = () => reject(new Error('Canvas recording failed'));
        recorder.start();
        setTimeout(() => {
          if (recorder.state !== 'inactive') recorder.stop();
        }, durationMs);
      } catch (err) {
        reject(err);
      }
    });
  }

  public destroy() {
    this.stop();
    this.disableAudioReactivity();
    if (this.program) this.gl.deleteProgram(this.program);
    if (this.vao) this.gl.deleteVertexArray(this.vao);
  }
}
