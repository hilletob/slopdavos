import * as THREE from 'three/webgpu';
import { winter } from './season.js';

// A restrained pair of low beams: soft cones that lay an even carpet of light onto the road
// instead of two hard spots before the bumper (0.14 rad at 700 cd). The low decay stands in for the reflector, which
// sends most of the light far down the road.
// Keep these ordinary, unshadowed spots so they stay in the clustered lighting path.
const HEADLIGHTS = {
  color: 0xfff8ec,
  intensity: 66,
  busIntensity: 82,
  distance: 46,
  angle: 0.17,
  penumbra: 1,
  decay: 1.1,
  pitch: 0.176,
  toeOut: 0.005,
  noseOffset: 0.08
};

/** Snow throws back many times the light asphalt does: the beams on it turned down, or the road before a car is a white hole */
const beamOnSnow = (loss = 0.62) => 1 - loss * winter.value;

function createVehicleHeadlight() {
  return new THREE.SpotLight(HEADLIGHTS.color, 0, HEADLIGHTS.distance, HEADLIGHTS.angle, HEADLIGHTS.penumbra, HEADLIGHTS.decay);
}

function placeVehicleHeadlight(spot, spec, side, matrix = null) {
  const x = side * spec.headlight[0];
  const y = spec.headlight[1];
  const z = spec.zFront + HEADLIGHTS.noseOffset;
  const aim = 10;
  spot.position.set(x, y, z);
  // The upper cone edge stays just below the vehicle's horizon. A soft circular cone approximates a low beam;
  // it is not a projector cutoff. Aim relative to the chassis so bumps, banking and highway slopes carry the beam.
  spot.target.position.set(x + side * aim * HEADLIGHTS.toeOut, y - aim * Math.tan(HEADLIGHTS.pitch), z + aim);
  if (matrix) {
    spot.position.applyMatrix4(matrix);
    spot.target.position.applyMatrix4(matrix);
  }
}

export { HEADLIGHTS, beamOnSnow, createVehicleHeadlight, placeVehicleHeadlight };
