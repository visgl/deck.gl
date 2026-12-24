// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import type {AggregationShaderContext} from '../common/aggregator/aggregator';
import {
  DeckAggregationInputsOperation,
  deckAggregationInputsLowering,
  getAggregationAttributeBuffers,
  type DeckAggregationInputs
} from '../common/aggregator/deck-graph/deck-aggregation-inputs-operation';
import {Buffer, type Device, type CommandEncoder} from '@luma.gl/core';
import {Computation} from '@luma.gl/engine';
import type {ShaderModule} from '@luma.gl/shaders';
import {
  GPUGraph,
  GPUGraphCompiler,
  GPUVector,
  type CompiledGPUCommandGraph,
  type GPUGraphOperationLowering
} from '@luma.gl/graph/api';
import {GPUGroupAggregation} from '@luma.gl/graph/gpu-primitives';

const assignmentSource = (binning: string, filtering: boolean) => `
@group(0) @binding(auto) var<storage, read> positions: array<f32>;
@group(0) @binding(auto) var<storage, read> positionsLow: array<f32>;
@group(0) @binding(auto) var<storage, read> weights: array<f32>;
@group(0) @binding(auto) var<storage, read_write> keys: array<u32>;
@group(0) @binding(auto) var<storage, read_write> contributions: array<f32>;
${filtering ? '@group(0) @binding(auto) var<storage, read_write> selection: array<u32>;' : ''}
struct BinAssignment { id: vec2i, valid: bool };
${binning}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let index = id.x + id.y * aggregation.dispatchWidth;
  if (index >= aggregation.counts.x) { return; }
  ${filtering ? 'selection[index] = 0u;' : ''}
  let p = aggregation.positionLayout.x + index * aggregation.positionLayout.y;
  var position = vec3f(positions[p], positions[p + 1u], 0.0);
  if (aggregation.positionLayout.z == 3u) { position.z = positions[p + 2u]; }
  let l = aggregation.lowLayout.x + index * aggregation.lowLayout.y;
  var low = vec3f(positionsLow[l], positionsLow[l + 1u], 0.0);
  if (aggregation.lowLayout.z == 3u) { low.z = positionsLow[l + 2u]; }
  let bin = getBin(position, low);
  keys[index] = 0xffffffffu;
  if (!bin.valid || any(bin.id < aggregation.binRange.xz) ||
      any(bin.id >= aggregation.binRange.yw)) { return; }
  let cell = vec2u(bin.id - aggregation.binRange.xz);
  keys[index] = cell.y * aggregation.counts.z + cell.x;
  contributions[index] = weights[aggregation.weightLayout0.x + index * aggregation.weightLayout0.y];
}`;

const packSource = `
struct Bin { count: u32, value: u32 };
@group(0) @binding(auto) var<storage, read> counts: array<u32>;
@group(0) @binding(auto) var<storage, read> statistics: array<f32>;
@group(0) @binding(auto) var<storage, read_write> bins: array<Bin>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let index = id.x + id.y * aggregation.dispatchWidth;
  if (index >= aggregation.counts.y) { return; }
  let value = statistics[index];
  bins[index] = Bin(counts[index], bitcast<u32>(value));
}`;

/** ScreenGrid's projection/packing adapter around generic graph reductions. @internal */
export class ScreenGridGraph {
  /** Projection and bin-assignment computation. */
  private assign: Computation;
  /** Packs counts and values for the rendering adapter. */
  private readonly pack: Computation;
  /** Executable graph for the current shape and input bindings. */
  private compiled?: CompiledGPUCommandGraph;
  /** Borrowed layer shader configuration. */
  private shaderContext?: AggregationShaderContext;
  /** Latest uniforms forwarded by the owning layer. */
  private shaderModuleProps: Record<string, any> = {};
  /** Extension input bindings for the current executable. */
  private extensionInputs?: DeckAggregationInputs;
  /** Borrowed attribute buffers used by the current executable. */
  private attributeBuffers: Buffer[] = [];
  /** Input layout identity used to detect graph rebuilds. */
  private layoutSignature = '';
  /** Point count, bin count and operation of the current executable. */
  private shape = '';
  /** Scratch buffers owned by the current executable. */
  private buffers: Record<string, Buffer> = {};

  /** Create the projection and output packing computations. */
  constructor(
    private readonly device: Device,
    private readonly binning: string,
    private readonly modules: [ShaderModule, ShaderModule, ShaderModule]
  ) {
    this.assign = this.createAssignment(false);
    this.pack = new Computation(device, {
      id: 'aggregation-pack',
      source: packSource,
      modules: [modules[1]]
    });
  }

  /** Replace extension shaders and invalidate the executable graph. */
  setShaderContext(context: AggregationShaderContext): void {
    const wasFiltering = Boolean(this.shaderContext?.shaders.plugins?.length);
    const filtering = Boolean(context.shaders.plugins?.length);
    this.destroyGraph();
    this.shaderContext = context;
    if (wasFiltering !== filtering) {
      this.assign.destroy();
      this.assign = this.createAssignment(filtering);
      this.setShaderModuleProps(this.shaderModuleProps);
    }
  }

  /** Create the bin-assignment computation with optional extension selection. */
  private createAssignment(filtering: boolean): Computation {
    return new Computation(this.device, {
      id: 'aggregation-assign',
      source: assignmentSource(this.binning, filtering),
      modules: this.modules
    });
  }

  /** Forward current projection and binning uniforms. */
  setShaderModuleProps(props: Record<string, any>): void {
    Object.assign(this.shaderModuleProps, props);
    if (props.project) this.assign.shaderInputs.setProps({project: props.project});
    if (props.binOptions) this.assign.shaderInputs.setProps({binOptions: props.binOptions});
  }

  /** Encode assignment, extension input evaluation, reduction and output packing. */
  encode(
    encoder: CommandEncoder,
    settings: Record<string, any>,
    bindings: {positions: Buffer; positionsLow: Buffer; weights: Buffer; bins: Buffer}
  ): void {
    const [pointCount, binCount] = settings.counts;
    const operation = settings.operations[0];
    const shape = `${pointCount}/${binCount}/${operation}`;
    const context = this.shaderContext?.shaders.plugins?.length ? this.shaderContext : undefined;
    const attributes = context?.getAttributeBindings();
    const buffers = attributes ? getAggregationAttributeBuffers(attributes.attributes) : [];
    const layoutSignature = JSON.stringify(attributes?.bufferLayouts);
    if (
      shape !== this.shape ||
      layoutSignature !== this.layoutSignature ||
      buffers.length !== this.attributeBuffers.length ||
      buffers.some((buffer, i) => buffer !== this.attributeBuffers[i])
    ) {
      this.destroyGraph();
      const program = new GPUGraph({id: 'screen-grid-aggregation'});
      for (const [name, format, length] of [
        ['keys', 'uint32', pointCount],
        ['contributions', 'float32', pointCount],
        ['counts', 'uint32', binCount],
        ['statistics', 'float32', binCount],
        ...(context ? [['selection', 'uint32', pointCount] as const] : [])
      ] as const) {
        const buffer = this.device.createBuffer({
          byteLength: Math.max(4, length * 4),
          usage: Buffer.STORAGE | Buffer.COPY_DST
        });
        this.buffers[name] = buffer;
        if (
          name === 'keys' ||
          ((name === 'contributions' || name === 'selection') && (!context || !pointCount))
        )
          program.addInput(name, {type: 'vector', format, length});
        else if (name === 'counts' || name === 'statistics')
          program.compiler.vector(name, format, {length, external: true});
        else program.addState(name, {type: 'vector', format, length});
      }
      if (context && attributes && pointCount) {
        this.extensionInputs = {
          ...attributes,
          context,
          shaderModuleProps: this.shaderModuleProps,
          settings
        };
        program.add(new DeckAggregationInputsOperation(this.extensionInputs));
      }
      program.add({type: 'screen-grid-reductions', id: 'screen-grid-reductions'});
      /** Lowers the ScreenGrid reduction step to luma.gl group aggregation primitives. */
      const reductions: GPUGraphOperationLowering = {
        type: 'screen-grid-reductions',
        /** Counts selected rows and emits the requested statistic for non-count modes. */
        lower(_step, {graph, resolveVector}) {
          /** Dense bin indices assigned to each input row. */
          const keys = resolveVector<'uint32'>('keys');
          /** Row selection written by the active filtering extensions, when present. */
          const mask = context ? resolveVector<'uint32'>('selection') : undefined;
          graph.add(
            new GPUGroupAggregation({
              id: 'screen-grid-counts',
              keys,
              output: resolveVector<'uint32'>('counts').data[0],
              operation: 'count',
              mask
            })
          );
          if (operation !== 4) {
            graph.add(
              new GPUGroupAggregation({
                id: 'screen-grid-statistics',
                keys,
                values: resolveVector<'float32'>('contributions'),
                output: resolveVector<'float32'>('statistics').data[0],
                // Reuse the shared row counts and finalizer for MEAN.
                operation: (['sum', 'sum', 'min', 'max'] as const)[operation],
                mask
              })
            );
          }
        }
      };
      const vectors = Object.fromEntries(
        Object.entries(this.buffers).map(([name, buffer]) => [
          name,
          new GPUVector({
            type: 'buffer',
            ownsBuffer: false,
            name,
            buffer,
            format:
              name === 'keys' || name === 'counts' || name === 'selection'
                ? ('uint32' as const)
                : ('float32' as const),
            length:
              name === 'keys' || name === 'contributions' || name === 'selection'
                ? pointCount
                : binCount
          })
        ])
      );
      const compilation = new GPUGraphCompiler(this.device, [
        deckAggregationInputsLowering,
        reductions
      ]).compile(program, {vectors});
      this.compiled = compilation.graph.compile();
      this.shape = shape;
      this.attributeBuffers = buffers;
      this.layoutSignature = layoutSignature;
    }
    if (this.extensionInputs && attributes)
      Object.assign(this.extensionInputs, attributes, {settings});
    this.assign.setBindings({
      positions: bindings.positions,
      positionsLow: bindings.positionsLow,
      weights: bindings.weights,
      keys: this.buffers.keys,
      contributions: this.buffers.contributions,
      ...(context ? {selection: this.buffers.selection} : {})
    });
    this.dispatch(this.assign, encoder, settings, pointCount);
    this.compiled!.encode(encoder, {parameters: undefined});
    this.pack.setBindings({
      counts: this.buffers.counts,
      statistics: this.buffers.statistics,
      bins: bindings.bins
    });
    this.dispatch(this.pack, encoder, settings, binCount);
  }

  /** Dispatch a bounded two-dimensional compute grid for the requested rows. */
  private dispatch(
    computation: Computation,
    encoder: CommandEncoder,
    settings: Record<string, any>,
    count: number
  ): void {
    if (!count) return;
    const groups = Math.ceil(count / 64);
    const width = Math.min(groups, this.device.limits.maxComputeWorkgroupsPerDimension);
    computation.shaderInputs.setProps({aggregation: {...settings, dispatchWidth: width * 64}});
    computation.predraw(encoder);
    const pass = encoder.beginComputePass();
    computation.dispatch(pass, width, Math.ceil(groups / width));
    pass.end();
  }

  /** Release graph-owned scratch storage and reset borrowed binding identities. */
  private destroyGraph(): void {
    this.compiled?.destroy();
    this.compiled = undefined;
    for (const buffer of Object.values(this.buffers)) buffer.destroy();
    this.buffers = {};
    this.shape = '';
    this.extensionInputs = undefined;
    this.attributeBuffers = [];
    this.layoutSignature = '';
  }

  /** Release all computations and graph-owned storage. */
  destroy(): void {
    this.destroyGraph();
    this.assign.destroy();
    this.pack.destroy();
  }
}
