import { MercatorCoordinate, type CustomLayerInterface, type CustomRenderMethodInput } from "maplibre-gl";

import { toUnitRgb, type MapPalette } from "./map-palette";
import { CONE_HALF_ANGLE_DEGREES } from "./unit-geometry";

/**
 * View cones on the 2D map, drawn so a tower in front never hides them
 * (docs/DECISIONS.md, ADR-014 update 2026-11-19).
 *
 * A fill-extrusion is depth-tested like any building, so a cone behind a
 * neighbouring tower simply disappears. This custom WebGL layer shares the
 * map's depth buffer and draws each cone twice:
 *
 * 1. where a building is in front (depth test GREATER): fainter and hatched,
 *    so the cone reads as "behind that tower";
 * 2. where nothing is in front (depth test LEQUAL): full colour.
 *
 * Towers keep their normal look. Each cone is a flat fan at window height
 * with crisp, screen-constant edges. Once an apartment is focused its cone is
 * sand with a white rim and the others step back to a trace.
 */

export interface ViewConeLayer extends CustomLayerInterface {
  setData(cones: GeoJSON.FeatureCollection<GeoJSON.Polygon>): void;
}

const VERTEX_SHADER = `#version 300 es
uniform mat4 u_matrix;
in vec3 a_pos;
in vec2 a_data;
in vec4 a_frame;
in vec3 a_color;
out float v_along;
out float v_focused;
out vec2 v_offset;
flat out vec2 v_direction;
flat out vec3 v_color;
void main() {
  v_color = a_color;
  v_along = a_data.x;
  v_focused = a_data.y;
  v_offset = a_frame.xy;
  v_direction = a_frame.zw;
  gl_Position = u_matrix * vec4(a_pos, 1.0);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform vec3 u_focus_color;
uniform vec3 u_focus_edge_color;
// x: fill, y: edge; for other cones and for the focused one.
uniform vec2 u_opacity;
uniform vec2 u_focus_opacity;
uniform float u_half_angle;
uniform float u_hatch;
in float v_along;
in float v_focused;
in vec2 v_offset;
flat in vec2 v_direction;
flat in vec3 v_color;
out vec4 fragColor;

// 1 within about 'px' screen pixels of where 'value' reaches 1.
float rim(float value, float px) {
  float width = max(fwidth(value) * px, 1e-4);
  return 1.0 - smoothstep(0.0, width, 1.0 - value);
}

void main() {
  if (u_hatch > 0.5 && mod(gl_FragCoord.x + gl_FragCoord.y, 8.0) < 4.0) discard;

  float side = abs(atan(
    v_direction.x * v_offset.y - v_direction.y * v_offset.x,
    dot(v_direction, v_offset)
  )) / u_half_angle;
  float edge = max(rim(side, 2.5), rim(v_along, 2.5));

  vec2 opacity = mix(u_opacity, u_focus_opacity, v_focused);
  vec3 fill = mix(v_color, u_focus_color, v_focused);
  vec3 line = mix(v_color, u_focus_edge_color, v_focused);

  float fillAlpha = opacity.x * (1.0 - 0.5 * v_along);
  float alpha = mix(fillAlpha, opacity.y, edge);
  fragColor = vec4(mix(fill, line, edge) * alpha, alpha);
}`;

interface PassOpacity {
  /** [fill, edge] of other cones, with and without a focused apartment. */
  cone: [number, number];
  dimmedCone: [number, number];
  focused: [number, number];
}

const OPACITY: Record<"visible" | "hidden", PassOpacity> = {
  visible: { cone: [0.32, 0.85], dimmedCone: [0.05, 0.3], focused: [0.5, 1] },
  hidden: { cone: [0.16, 0.45], dimmedCone: [0, 0], focused: [0.3, 0.7] },
};

/** Floats per vertex: position (3), along + focused (2), offset from apex + direction (4), colour (3). */
const STRIDE = 12;

interface Geometry {
  vertices: Float32Array;
  count: number;
  /** Mercator origin, and mercator units per metre there. */
  origin: [number, number];
  scale: number;
  hasFocus: boolean;
}

/** A cone is drawn in its own `color` property (what a side sees), else in `defaultColor`. */
function buildGeometry(
  cones: GeoJSON.FeatureCollection<GeoJSON.Polygon>,
  defaultColor: [number, number, number],
): Geometry | null {
  const first = cones.features[0]?.geometry.coordinates[0]?.[0];
  if (!first) return null;

  const originCoordinate = MercatorCoordinate.fromLngLat([first[0], first[1]]);
  const origin: [number, number] = [originCoordinate.x, originCoordinate.y];
  const scale = originCoordinate.meterInMercatorCoordinateUnits();

  // The focused cone goes last, so it is blended over the others.
  const features = [...cones.features].sort(
    (a, b) => Number(a.properties?.focused === true) - Number(b.properties?.focused === true),
  );
  const out: number[] = [];
  let hasFocus = false;

  for (const feature of features) {
    // Closed ring: apex, arc points…, apex.
    const ring = feature.geometry.coordinates[0].slice(0, -1);
    if (ring.length < 3) continue;
    const altitude = Number(feature.properties?.base ?? 0);
    const focused = feature.properties?.focused === true ? 1 : 0;
    hasFocus ||= focused === 1;
    const own: unknown = feature.properties?.color;
    const color = typeof own === "string" ? toUnitRgb(own) : defaultColor;

    const local = ring.map(([lng, lat]) => {
      const point = MercatorCoordinate.fromLngLat([lng, lat]);
      return [(point.x - origin[0]) / scale, (point.y - origin[1]) / scale];
    });
    const [apex, ...arc] = local;
    const middle = arc[Math.floor(arc.length / 2)];
    const length = Math.hypot(middle[0] - apex[0], middle[1] - apex[1]) || 1;
    const direction = [(middle[0] - apex[0]) / length, (middle[1] - apex[1]) / length];

    const vertex = ([x, y]: number[], along: number) =>
      out.push(x, y, altitude, along, focused, x - apex[0], y - apex[1], direction[0], direction[1], ...color);

    for (let i = 0; i < arc.length - 1; i++) {
      vertex(apex, 0);
      vertex(arc[i], 1);
      vertex(arc[i + 1], 1);
    }
  }

  return { vertices: new Float32Array(out), count: out.length / STRIDE, origin, scale, hasFocus };
}

/** `projection × translate(origin) × scale(s)`, in double precision. */
function modelMatrix(projection: ArrayLike<number>, [ox, oy]: [number, number], s: number): Float32Array {
  const out = new Float32Array(16);
  for (let row = 0; row < 4; row++) {
    out[row] = projection[row] * s;
    out[4 + row] = projection[4 + row] * s;
    out[8 + row] = projection[8 + row] * s;
    out[12 + row] = projection[row] * ox + projection[4 + row] * oy + projection[12 + row];
  }
  return out;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("view cones: cannot create shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(`view cones: ${gl.getShaderInfoLog(shader) ?? "shader failed"}`);
  }
  return shader;
}

const UNIFORMS = [
  "u_matrix",
  "u_focus_color",
  "u_focus_edge_color",
  "u_opacity",
  "u_focus_opacity",
  "u_half_angle",
  "u_hatch",
] as const;

export function createViewConeLayer(id: string, palette: MapPalette): ViewConeLayer {
  const colors = {
    u_focus_color: toUnitRgb(palette.highlight),
    // White rim: reads on sand-coloured desert and on water alike.
    u_focus_edge_color: toUnitRgb(palette.label),
  };

  const defaultColor = toUnitRgb(palette.signal);

  let map: { triggerRepaint(): void } | null = null;
  let program: WebGLProgram | null = null;
  let buffer: WebGLBuffer | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let uniforms = {} as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  let geometry: Geometry | null = null;
  let uploaded = false;

  return {
    id,
    type: "custom",
    // Shares the depth buffer with the extruded buildings.
    renderingMode: "3d",

    onAdd(targetMap, context) {
      const gl = context as WebGL2RenderingContext;
      map = targetMap;
      const vertexShader = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
      const fragmentShader = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      const linked = gl.createProgram();
      gl.attachShader(linked, vertexShader);
      gl.attachShader(linked, fragmentShader);
      gl.linkProgram(linked);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      program = linked;
      uniforms = Object.fromEntries(
        UNIFORMS.map((name) => [name, gl.getUniformLocation(linked, name)]),
      ) as typeof uniforms;

      buffer = gl.createBuffer();
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      const attribute = (name: string, size: number, offset: number) => {
        const location = gl.getAttribLocation(linked, name);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, STRIDE * 4, offset * 4);
      };
      attribute("a_pos", 3, 0);
      attribute("a_data", 2, 3);
      attribute("a_frame", 4, 5);
      attribute("a_color", 3, 9);
      gl.bindVertexArray(null);
      uploaded = false;
    },

    onRemove(_map, context) {
      const gl = context as WebGL2RenderingContext;
      if (program) gl.deleteProgram(program);
      if (buffer) gl.deleteBuffer(buffer);
      if (vao) gl.deleteVertexArray(vao);
      program = buffer = vao = null;
      map = null;
    },

    setData(cones) {
      geometry = buildGeometry(cones, defaultColor);
      uploaded = false;
      map?.triggerRepaint();
    },

    render(gl: WebGL2RenderingContext, options: CustomRenderMethodInput) {
      if (!program || !vao || !buffer || !geometry || geometry.count === 0) return;
      if (!uploaded) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, geometry.vertices, gl.DYNAMIC_DRAW);
        uploaded = true;
      }

      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniformMatrix4fv(
        uniforms.u_matrix,
        false,
        modelMatrix(options.defaultProjectionData.mainMatrix, geometry.origin, geometry.scale),
      );
      for (const [name, value] of Object.entries(colors)) {
        gl.uniform3fv(uniforms[name as keyof typeof colors], value);
      }
      gl.uniform1f(uniforms.u_half_angle, (CONE_HALF_ANGLE_DEGREES * Math.PI) / 180);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);

      const passes = [
        { depth: gl.GREATER, hatch: 1, opacity: OPACITY.hidden },
        { depth: gl.LEQUAL, hatch: 0, opacity: OPACITY.visible },
      ];
      for (const pass of passes) {
        gl.depthFunc(pass.depth);
        gl.uniform1f(uniforms.u_hatch, pass.hatch);
        gl.uniform2fv(uniforms.u_opacity, geometry.hasFocus ? pass.opacity.dimmedCone : pass.opacity.cone);
        gl.uniform2fv(uniforms.u_focus_opacity, pass.opacity.focused);
        gl.drawArrays(gl.TRIANGLES, 0, geometry.count);
      }

      gl.bindVertexArray(null);
    },
  };
}
