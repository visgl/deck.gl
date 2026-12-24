// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {CompositeLayer} from '@deck.gl/core';
import {LineLayer, type LineLayerProps} from '@deck.gl/layers';
import {Buffer, Texture} from '@luma.gl/core';
import {Computation} from '@luma.gl/engine';
import {GPUVector, type GPUVectorFormat} from '@luma.gl/graph/api';
import type {DefaultProps, GlobeViewport} from '@deck.gl/core';
import type {ComputeShaderLayout} from '@luma.gl/core';

/** Line segments in each particle's trail. */
const TRAIL_LENGTH = 8;
/** Seconds of movement that one segment covers. */
const SEGMENT_DURATION = 0.03;
/** Radius of the globe in GlobeView's common space. */
const GLOBE_RADIUS = 256;
/** Particles updated by each run of the compute shader. */
const WORKGROUP_SIZE = 64;

/**
 * Moves every particle once and rewrites its trail. Positions are unit vectors in GlobeView's common
 * space, where z is the polar axis, so particles cross the poles and the 180th meridian freely.
 */
const SHADER = /* wgsl */ `
struct Settings {
  // The visible part of the globe: the direction of its center and the cosine of its radius
  center: vec3<f32>, minCosine: f32,
  // The camera, in globe radii, and radians moved per second for each m/s of wind
  camera: vec3<f32>, speedScale: f32,
  time: f32, elapsed: f32, frame: f32, slot: f32,
  startSegment: f32, windRange: f32, opacity: f32,
};

@group(0) @binding(0) var<uniform> settings: Settings;
@group(0) @binding(1) var windTexture: texture_2d_array<f32>;
@group(0) @binding(2) var windTextureSampler: sampler;
// xyz is the position and w the seconds left to live
@group(0) @binding(3) var<storage, read_write> particles: array<vec4<f32>>;
// LineLayer's columns: longitude and latitude at both ends of each segment, and its color
@group(0) @binding(4) var<storage, read_write> sourcePositions: array<vec2<f32>>;
@group(0) @binding(5) var<storage, read_write> targetPositions: array<vec2<f32>>;
@group(0) @binding(6) var<storage, read_write> colors: array<u32>;

const TRAIL_LENGTH = ${TRAIL_LENGTH}u;
const PI = 3.14159265;

// A pseudo-random number from 0 to 1
fn random(seed: u32) -> f32 {
  var x = seed * 0x9e3779b9u;
  x = (x ^ (x >> 16u)) * 0x7feb352du;
  x = (x ^ (x >> 15u)) * 0x846ca68bu;
  return f32(x ^ (x >> 16u)) / 4294967295.0;
}

fn toLngLat(position: vec3<f32>) -> vec2<f32> {
  return degrees(vec2<f32>(atan2(position.x, -position.y), asin(clamp(position.z, -1.0, 1.0))));
}

// Eastward and northward wind in m/s of one time step. The sampler filters between grid points.
fn getWindAtStep(lngLat: vec2<f32>, step: i32) -> vec2<f32> {
  let size = vec2<f32>(textureDimensions(windTexture));
  let rows = size.y / 2.0;
  // The first row is the north pole and the last row the south pole
  let row = 0.5 + (90.0 - lngLat.y) / 180.0 * (rows - 1.0);
  let u = lngLat.x / 360.0 + 0.5 / size.x;
  // The upper half of each image holds the eastward wind and the lower half the northward wind
  let eastward = textureSampleLevel(windTexture, windTextureSampler, vec2<f32>(u, row / size.y), step, 0.0).r;
  let northward = textureSampleLevel(windTexture, windTextureSampler, vec2<f32>(u, (row + rows) / size.y), step, 0.0).r;
  return (vec2<f32>(eastward, northward) * 2.0 - 1.0) * settings.windRange;
}

fn getWind(position: vec3<f32>) -> vec2<f32> {
  let lngLat = toLngLat(position);
  let step = i32(settings.time);
  let nextStep = min(step + 1, i32(textureNumLayers(windTexture)) - 1);
  return mix(getWindAtStep(lngLat, step), getWindAtStep(lngLat, nextStep), fract(settings.time));
}

fn advect(position: vec3<f32>, wind: vec2<f32>, seconds: f32) -> vec3<f32> {
  let east = normalize(vec3<f32>(-position.y, position.x, 0.0));
  let north = cross(position, east);
  return normalize(position + (east * wind.x + north * wind.y) * settings.speedScale * seconds);
}

// A random point, evenly spread out in the visible part of the globe
fn spawn(seed: u32) -> vec3<f32> {
  let cosine = mix(settings.minCosine, 1.0, random(seed));
  let angle = 2.0 * PI * random(seed + 1u);
  let axis = select(vec3<f32>(0.0, 0.0, 1.0), vec3<f32>(1.0, 0.0, 0.0), abs(settings.center.z) > 0.9);
  let side = normalize(cross(settings.center, axis));
  let offset = side * cos(angle) + cross(settings.center, side) * sin(angle);
  return normalize(settings.center * cosine + offset * sqrt(1.0 - cosine * cosine));
}

// Blue for light wind, teal from 12 m/s and amber from 25 m/s, a storm
fn getColor(speed: f32, alpha: f32) -> u32 {
  let light = vec3<f32>(0.20, 0.36, 0.85);
  let strong = vec3<f32>(0.27, 0.87, 0.84);
  let hurricane = vec3<f32>(1.0, 0.70, 0.34);
  let color = mix(mix(light, strong, smoothstep(2.0, 12.0, speed)), hurricane, smoothstep(14.0, 25.0, speed));
  return pack4x8unorm(vec4<f32>(color, alpha));
}

@compute @workgroup_size(${WORKGROUP_SIZE})
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let index = id.x;
  if (index >= arrayLength(&particles)) { return; }
  let firstSegment = index * TRAIL_LENGTH;
  let slot = u32(settings.slot);

  // Short lives keep particles from piling up where winds meet
  let lifetime = 1.2 + 1.2 * random(index);
  var position = particles[index].xyz;
  var life = particles[index].w - settings.elapsed;
  if (life <= 0.0 || dot(position, settings.center) < settings.minCosine) {
    position = spawn((index * 2u + 1u) ^ (u32(settings.frame) * 7919u));
    life = lifetime;
    // Collapse the trail onto the new point
    for (var i = 0u; i < TRAIL_LENGTH; i++) {
      sourcePositions[firstSegment + i] = toLngLat(position);
      targetPositions[firstSegment + i] = toLngLat(position);
    }
  } else {
    if (settings.startSegment > 0.0) {
      sourcePositions[firstSegment + slot] = toLngLat(position);
    }
    // Midpoint integration
    let middle = advect(position, getWind(position), settings.elapsed / 2.0);
    position = advect(position, getWind(middle), settings.elapsed);
    targetPositions[firstSegment + slot] = toLngLat(position);
  }
  particles[index] = vec4<f32>(position, life);

  // Fade at the start and end of a life, and toward the horizon, where trails crowd together
  let toCamera = normalize(settings.camera - position);
  let fade = smoothstep(0.0, 0.3, lifetime - life) * smoothstep(0.0, 0.4, life)
    * smoothstep(0.0, 0.4, dot(position, toCamera));
  let speed = length(getWind(position));
  for (var age = 0u; age < TRAIL_LENGTH; age++) {
    let segment = firstSegment + (slot + TRAIL_LENGTH - age) % TRAIL_LENGTH;
    let alpha = fade * (1.0 - f32(age) / f32(TRAIL_LENGTH)) * settings.opacity;
    colors[segment] = getColor(speed, alpha);
  }
}
`;

/** Bindings of the compute shader. */
const SHADER_LAYOUT: ComputeShaderLayout = {
  bindings: [
    {name: 'settings', type: 'uniform', group: 0, location: 0},
    {name: 'windTexture', type: 'texture', group: 0, location: 1, viewDimension: '2d-array'},
    {name: 'windTextureSampler', type: 'sampler', group: 0, location: 2},
    {name: 'particles', type: 'storage', group: 0, location: 3},
    {name: 'sourcePositions', type: 'storage', group: 0, location: 4},
    {name: 'targetPositions', type: 'storage', group: 0, location: 5},
    {name: 'colors', type: 'storage', group: 0, location: 6}
  ]
};

/** Properties of WindLayer. */
export type WindLayerProps = {
  /**
   * URL of a file with one gray WebP image per time step, one after the other. Each image has the
   * eastward wind above the northward wind, from 90°N and 0°E. Read once, when the layer is created.
   */
  images: string;
  /** Speed in m/s that white stands for. Black is the same speed the other way. */
  windRange: number;
  /** Time to show, as a fractional index into the images. */
  time?: number;
  /** Number of particles. Read once, when the layer is created. */
  particleCount?: number;
  /** Pixels a particle moves each second for each m/s of wind. */
  pixelsPerSecond?: number;
  /** Called when every image is on the GPU. */
  onImagesLoad?: () => void;
};

/** Default values of the props. */
const defaultProps: DefaultProps<WindLayerProps> = {
  images: '',
  windRange: {type: 'number', value: 64},
  time: {type: 'number', value: 0},
  particleCount: {type: 'number', value: 100000},
  pixelsPerSecond: {type: 'number', value: 7},
  onImagesLoad: {type: 'function', value: () => {}}
};

/**
 * Draws wind as moving particles on GlobeView. A compute shader moves the particles before each frame
 * and writes their trails into GPU buffers, which LineLayer draws without a copy to the CPU.
 * Requires WebGPU.
 */
export default class WindLayer extends CompositeLayer<Required<WindLayerProps>> {
  /** Name of the layer in logs. */
  static layerName = 'WindLayer';
  /** Default values that deck.gl merges into the props. */
  static defaultProps = defaultProps;

  /** The layer's GPU resources and animation. */
  declare state: {
    /** The compute shader that moves the particles. */
    computation: Computation;
    /** The shader's settings, the particles and their trails. */
    buffers: Record<
      'settings' | 'particles' | 'sourcePositions' | 'targetPositions' | 'colors',
      Buffer
    >;
    /** The same buffers, as columns that LineLayer borrows. */
    columns: Pick<LineLayerProps, 'sourcePositions' | 'targetPositions' | 'colors'>;
    /** The wind, with one layer per image. Created with the first image. */
    windTexture?: Texture;
    /** Whether every image is in the texture. */
    isLoaded?: boolean;
    /** The next frame of the animation. */
    animationFrame?: number;
    /** Whether the layer was removed, which can happen while images load. */
    isRemoved?: boolean;
    /** Times in ms and seconds, and counters that the shader reads. */
    clock: {lastTime: number; frame: number; slot: number; segmentAge: number};
  };

  /** Creates the GPU buffers and starts loading the wind. */
  initializeState() {
    const {device} = this.context;
    const {particleCount} = this.props;
    const segmentCount = particleCount * TRAIL_LENGTH;
    const usage = Buffer.STORAGE | Buffer.VERTEX;
    const buffers = {
      settings: device.createBuffer({usage: Buffer.UNIFORM | Buffer.COPY_DST, byteLength: 64}),
      particles: device.createBuffer({usage, byteLength: particleCount * 16}),
      sourcePositions: device.createBuffer({usage, byteLength: segmentCount * 8}),
      targetPositions: device.createBuffer({usage, byteLength: segmentCount * 8}),
      colors: device.createBuffer({usage, byteLength: segmentCount * 4})
    };
    const makeColumn = <T extends GPUVectorFormat>(name: keyof typeof buffers, format: T) =>
      new GPUVector({type: 'buffer', name, buffer: buffers[name], format, length: segmentCount});
    this.setState({
      computation: new Computation(device, {source: SHADER, shaderLayout: SHADER_LAYOUT}),
      buffers,
      columns: {
        sourcePositions: makeColumn('sourcePositions', 'float32x2'),
        targetPositions: makeColumn('targetPositions', 'float32x2'),
        colors: makeColumn('colors', 'unorm8x4')
      },
      clock: {lastTime: 0, frame: 0, slot: 0, segmentAge: 0}
    });
    this._loadWind().catch(error => {
      if (!this.state.isRemoved) {
        this.raiseError(error, 'loading wind');
      }
    });
  }

  /** Destroys everything that `initializeState` created. */
  finalizeState(context: this['context']) {
    super.finalizeState(context);
    this.state.isRemoved = true;
    const {computation, buffers, windTexture, animationFrame} = this.state;
    cancelAnimationFrame(animationFrame!);
    computation.destroy();
    windTexture?.destroy();
    Object.values(buffers).forEach(buffer => buffer.destroy());
  }

  /** Loads the wind, then starts the animation. */
  private async _loadWind() {
    const response = await fetch(this.props.images);
    if (!response.ok) {
      throw new Error(`HTTP status ${response.status}`);
    }
    const images = splitImages(await response.arrayBuffer());
    for (let z = 0; z < images.length; z++) {
      // The pixels are speeds, so the browser must not adjust them as colors
      const image = await createImageBitmap(images[z], {colorSpaceConversion: 'none'});
      try {
        if (this.state.isRemoved) {
          return;
        }
        this._copyImage(image, z, images.length);
      } finally {
        image.close();
      }
    }
    this.setState({isLoaded: true});
    this.props.onImagesLoad();
    this._animate();
  }

  /** Copies an image into layer `z` of the texture. The first image creates the texture. */
  private _copyImage(image: ImageBitmap, z: number, depth: number) {
    const {width, height} = image;
    // In the state from the start, so that `finalizeState` destroys it even if a later image fails
    this.state.windTexture ??= this.context.device.createTexture({
      dimension: '2d-array',
      format: 'r8unorm',
      width,
      height,
      depth,
      sampler: {minFilter: 'linear', magFilter: 'linear', addressModeU: 'repeat'}
    });
    this.state.windTexture.copyExternalImage({image, width, height, z});
  }

  /** Moves the particles once per frame and asks deck.gl to draw them. */
  private _animate = () => {
    // The layer that has the latest props
    const layer = this.getCurrentLayer() as WindLayer;
    layer._moveParticles(layer.state.windTexture!);
    layer.setNeedsRedraw();
    this.state.animationFrame = requestAnimationFrame(this._animate);
  };

  /** Runs the compute shader for the time since the last frame. */
  private _moveParticles(windTexture: Texture) {
    const {device} = this.context;
    const {windRange, time, particleCount, pixelsPerSecond, opacity} = this.props;
    const {computation, buffers, clock} = this.state;
    const viewport = this.context.viewport as GlobeViewport;

    const now = performance.now();
    // After a pause, such as a hidden tab, continue from where the particles were
    const elapsed = Math.min((now - clock.lastTime) / 1000, 0.05);
    clock.lastTime = now;
    clock.frame = (clock.frame + 1) % 65536;
    clock.segmentAge += elapsed;
    const startSegment = clock.segmentAge >= SEGMENT_DURATION;
    if (startSegment) {
      clock.segmentAge = 0;
      clock.slot = (clock.slot + 1) % TRAIL_LENGTH;
    }

    const {center, minCosine} = getVisibleCap(viewport);
    const pixelsPerRadian = GLOBE_RADIUS * viewport.scale;
    // Dim the trails as they get denser, so that a distant globe stays readable
    const visiblePixels = 2 * Math.PI * (1 - minCosine) * pixelsPerRadian ** 2;
    const alpha = Math.min(1, opacity * (visiblePixels / particleCount / 10) ** 0.7);

    // In the order of the shader's Settings struct
    buffers.settings.write(
      new Float32Array([
        ...[...center, minCosine],
        ...viewport.cameraPosition.map(value => value / GLOBE_RADIUS),
        pixelsPerSecond / pixelsPerRadian,
        ...[time, elapsed, clock.frame, clock.slot],
        ...[Number(startSegment), windRange, alpha]
      ])
    );
    // luma.gl binds the texture's sampler to `windTextureSampler`
    computation.setBindings({...buffers, windTexture});
    const commandEncoder = device.createCommandEncoder();
    const computePass = commandEncoder.beginComputePass();
    computation.dispatch(computePass, Math.ceil(particleCount / WORKGROUP_SIZE));
    computePass.end();
    device.submit(commandEncoder.finish());
  }

  /** Draws the trails straight from the buffers that the compute shader wrote. */
  renderLayers() {
    const {isLoaded, columns} = this.state;
    if (!isLoaded) {
      return null;
    }
    return new LineLayer({
      ...this.getSubLayerProps({id: 'trails'}),
      ...columns,
      // The shader applies the opacity
      opacity: 1,
      getWidth: 1.2,
      parameters: {depthWriteEnabled: false}
    });
  }
}

/** Splits a file of WebP images, which each start with 'RIFF' and the number of bytes that follow. */
function splitImages(file: ArrayBuffer): Blob[] {
  const view = new DataView(file);
  const images: Blob[] = [];
  let start = 0;
  while (start < file.byteLength) {
    const end = start + 8 + view.getUint32(start + 4, true);
    images.push(new Blob([file.slice(start, end)], {type: 'image/webp'}));
    start = end;
  }
  return images;
}

/**
 * The part of the globe to fill with particles, as the direction of its center and the cosine of its
 * radius: the area around the screen, or everything up to the horizon when that is in view.
 */
function getVisibleCap(viewport: GlobeViewport): {center: number[]; minCosine: number} {
  const {width, height, cameraPosition} = viewport;
  /** The unit vector from the center of the globe to a longitude and latitude. */
  const getDirection = (lngLat: number[]) =>
    viewport.projectPosition(lngLat).map(value => value / GLOBE_RADIUS);

  const center = getDirection(viewport.unproject([width / 2, height / 2]));
  let minCosine = 1;
  for (const [x, y] of [
    [0, 0],
    [width, 0],
    [0, height],
    [width, height]
  ]) {
    const lngLat = viewport.unproject([x, y]);
    const [projectedX, projectedY] = viewport.project(lngLat);
    if (Math.hypot(projectedX - x, projectedY - y) > 1) {
      // This corner shows space: `unproject` returned the nearest point on the globe
      const distance = Math.hypot(...cameraPosition);
      return {
        center: cameraPosition.map(value => value / distance),
        minCosine: GLOBE_RADIUS / distance
      };
    }
    const cosine = getDirection(lngLat).reduce((sum, value, i) => sum + value * center[i], 0);
    minCosine = Math.min(minCosine, cosine);
  }
  return {center, minCosine};
}
