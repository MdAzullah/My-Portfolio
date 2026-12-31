import { loadVideo } from './loadVideo';

/** Plays a video whose upper half is the picture and lower half its transparency, joined on the graphics card. Works in every browser, unlike transparent video files. */
export type AlphaVideo = { video: HTMLVideoElement; ready: Promise<void>; draw: () => void; dispose: () => void };

const VERT = 'attribute vec2 p; varying vec2 v; void main(){ v = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }';
const FRAG = `precision mediump float; varying vec2 v; uniform sampler2D t;
void main(){
  float a = texture2D(t, vec2(v.x, v.y * 0.5)).r;
  a = clamp((a - 0.02) / 0.96, 0.0, 1.0);
  vec3 c = texture2D(t, vec2(v.x, 0.5 + v.y * 0.5)).rgb;
  gl_FragColor = vec4(min(c, vec3(a)), a);
}`;

export function alphaVideo(canvas: HTMLCanvasElement, from: string | Promise<Blob>, signal: AbortSignal): AlphaVideo {
  const video = document.createElement('video');
  // the WebGL context is made only once the video has arrived, in an idle slot: creating it costs time the first page load should not pay
  let gl: WebGLRenderingContext | null = null;
  let texture: WebGLTexture | null = null;
  let shownAt = -1;
  let disposed = false;
  const draw = () => {
    if (!gl || video.readyState < 2) return;
    // the screen refreshes faster than the video changes: upload a picture only once
    if (video.currentTime === shownAt) return;
    shownAt = video.currentTime;
    if (canvas.width !== video.videoWidth) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight / 2;
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const start = async () => {
    await loadVideo(video, from, signal);
    await new Promise<void>((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 500 }) : setTimeout(r, 0)));
    /** Lets the page draw and scroll between the slow steps; stops if the flight was skipped meanwhile. */
    const pause = async () => {
      await new Promise((r) => setTimeout(r, 0));
      if (signal.aborted || disposed) throw new Error('aborted');
    };
    await pause();
    gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
    if (!gl) throw new Error('no WebGL');
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    await pause();
    const program = gl.createProgram()!;
    for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, code);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    do await pause(); while (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)); // the graphics card compiles meanwhile
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    await pause();
    draw(); // the first, costly upload happens before the flight, not during it
  };
  return {
    video,
    ready: start(),
    draw,
    dispose() {
      disposed = true;
      video.pause();
      video.removeAttribute('src');
      if (gl && texture) gl.deleteTexture(texture);
      texture = null;
    },
  };
}
