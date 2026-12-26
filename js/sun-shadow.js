import { If, float, mix, normalWorld, positionView, reference, renderGroup, shadowPositionWorld, smoothstep, uniform, vec4 } from 'three/tsl';
import { Vector3 } from 'three/webgpu';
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

const _to = new Vector3(), _x = new Vector3(), _y = new Vector3(), _z = new Vector3();
/**
 * Holds the shadow maps' texels still on the ground while the light turns. three.js counts them from the world's origin, which is
 * enough for a light that stands: kilometres away from it, a turn of a few thousandths of a degree a frame shifts them by an
 * arbitrary part of a texel each time, and every shadow's edge flickers. Counted from where each cascade lay the frame before, they
 * turn about the view instead. (Up to a texel past three.js' own fit: the cascades are wider than what they show by as much.)
 */
export function steadyShadow(shadow) {
  const fit = shadow.updateMatrices, last = [];
  shadow.updateMatrices = function (light, viewCamera) {
    fit.call(this, light, viewCamera);
    if (viewCamera === undefined) return;
    for (let i = 0; i < this.getViewportCount(); i++) {
      const camera = this.getCamera(i), view = this._viewports[i], at = camera.position;
      const was = last[i] ??= at.clone();
      const across = (camera.right - camera.left) / (this.mapSize.x * view.z), up = (camera.top - camera.bottom) / (this.mapSize.y * view.w);
      _x.setFromMatrixColumn(camera.matrixWorld, 0); _y.setFromMatrixColumn(camera.matrixWorld, 1); _z.setFromMatrixColumn(camera.matrixWorld, 2);
      _to.subVectors(was, at);
      const dx = _to.dot(_x), dy = _to.dot(_y);
      at.addScaledVector(_x, dx - Math.round(dx / across) * across).addScaledVector(_y, dy - Math.round(dy / up) * up);
      camera.updateMatrixWorld();
      this._updateMatrix(camera, this._matrices[i], this._frustums[i], view);
      // (at the viewer's depth: the camera itself stands hundreds of metres towards the sun, and a turn about it swings the ground)
      was.copy(at).addScaledVector(_z, _to.setFromMatrixPosition(viewCamera.matrixWorld).sub(at).dot(_z));
    }
  };
}
