import { If, float, mix, normalWorld, positionView, reference, renderGroup, shadowPositionWorld, smoothstep, uniform, vec4 } from 'three/tsl';
import { SunLightNode } from 'three/addons/lights/SunLightNode.js';
import { SunShadowNode } from 'three/addons/lights/SunShadowNode.js';

// js/sun-shadow.js
// The sun's cascaded shadow with its uniforms made once. three.js' own makes eight anew in every shader it builds (the
// cascades' matrices and depths, the bias, the intensity), and by those eight no two shaders could share their group
// of a render's uniforms (camera, sun, haze: ~32 values): ~290 groups of the same content, compared value by value and
// written one by one in every frame, ~3 of the 12 ms of JavaScript. With one set of nodes they fall together into a few
// (Bindings.getSharedBindGroup keys a group by its nodes). The shader's code and its picture are the same.

class SharedSunShadowNode extends SunShadowNode {
  static get type() { return 'SharedSunShadowNode'; }

  /** The uniforms every shader reads, made with the first */
  sharedUniforms() {
    if (this._shared) return this._shared;
    const { shadow } = this;
    const own = (name) => reference(name, 'float', shadow).setGroup(renderGroup);
    shadow.biasNode ??= own('bias'); // (ShadowNode.setupShadowCoord takes it instead of a new one a cascade)
    const cascades = [];
    for (let i = 0; i < shadow.getViewportCount(); i++) cascades.push({
      matrix: uniform('mat4').setGroup(renderGroup).onRenderUpdate(() => shadow.getMatrix(i)),
      depths: uniform('vec4').setGroup(renderGroup).onRenderUpdate(() => shadow._cascadeData[i]) // (begin, end, fade start)
    });
    return (this._shared = { intensity: own('intensity'), normalBias: own('normalBias'), cascades });
  }

  // (three.js' SunShadowNode._setupCascades, r187, but for where the uniforms come from)
  _setupCascades(builder, filterFn) {
    builder.observer.hasNode = true;
    const { shadowMap } = this, { depthTexture } = shadowMap;
    const { intensity, normalBias, cascades } = this.sharedUniforms();
    const shadowPosition = vec4(shadowPositionWorld.add(normalWorld.mul(normalBias)), 1).toVar();
    const viewDepth = positionView.z.negate().toVar();
    const shadowValue = float(1).toVar('shadowValue');
    for (let i = cascades.length - 1; i >= 0; i--) {
      const { matrix, depths } = cascades[i];
      If(viewDepth.greaterThanEqual(depths.x).and(viewDepth.lessThan(depths.y)), () => {
        const cascadeShadow = this.setupShadowFilter(builder, {
          filterFn, depthTexture, shadowTexture: shadowMap.texture,
          shadowCoord: this.setupShadowCoord(builder, matrix.mul(shadowPosition)),
          shadow: this._filterShadow, depthLayer: this.depthLayer
        });
        shadowValue.assign(mix(cascadeShadow, shadowValue, smoothstep(depths.z, depths.y, viewDepth)));
      });
    }
    return mix(1, shadowValue, intensity);
  }
}

/** The sun light's node with it: SunLight.registerNode(SharedSunLightNode) (js/lighting.js) */
export class SharedSunLightNode extends SunLightNode {
  static get type() { return 'SharedSunLightNode'; }
  setupShadowNode() { return new SharedSunShadowNode(this.light); }
}
