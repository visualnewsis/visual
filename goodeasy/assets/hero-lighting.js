// Studio rig for the first interactive view. Study views keep their own light.
const lighting = {
  watch: {
    exposure: 1.13, environment: 1.26,
    key: [0xffe3b9, 2.55, [-4, 8, 4]],
    rim: [0x91b9ff, 3.0, [5, 4, -5]],
    fill: [0xffba69, .58, [1, 2, 6]],
    sky: .82, shadow: .18
  },
  'sewing-machine': {
    exposure: 1.10, environment: 1.05,
    key: [0xffe8cc, 2.35, [-4, 7, 5]],
    rim: [0x8de7dd, 1.8, [4, 4, -5]],
    fill: [0xfff0d5, .48, [2, 3, 6]],
    sky: .90, shadow: .23
  },
  'espresso-machine': {
    exposure: 1.17, environment: 1.36,
    key: [0xffe5ce, 2.65, [-5, 7, 3]],
    rim: [0xffa472, 2.6, [4, 4, -5]],
    fill: [0xbbdbff, .60, [3, 4, 5]],
    sky: .86, shadow: .19
  }
};

export function lightHero(stage, T, kind) {
  const {exposure, environment, key, rim, fill, sky, shadow} = lighting[kind];
  stage.renderer.toneMappingExposure = exposure;
  stage.scene.environmentIntensity = environment;
  const direct = stage.scene.children.filter(object => object.isDirectionalLight);
  const bounce = new T.DirectionalLight();
  stage.scene.add(bounce);
  [key, rim, fill].forEach(([color, intensity, position], index) => {
    const light = index === 2 ? bounce : direct[index];
    light.color.setHex(color);
    light.intensity = intensity;
    light.position.set(...position);
  });
  direct[0].shadow.radius = 5;
  for (const object of stage.scene.children) {
    if (object.isHemisphereLight) object.intensity = sky;
    if (object.material?.isShadowMaterial) object.material.opacity = shadow;
  }
}

// A fine uncoloured grain gives the model's metal a directional finish
// across the full viewport without a separate texture download.
export function brushedGrain(T, {turning = false} = {}) {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const row = turning ? Math.round(Math.hypot(x-size/2, y-size/2)*2) : y;
      const seed = (Math.imul(row + 1, 2654435761) >>> 24) / 255;
      const grain = 220 + 24*seed + 5*Math.cos(x/size*4*Math.PI + seed*3);
      const at = (y * size + x) * 4;
      data[at] = data[at+1] = data[at+2] = grain;
      data[at+3] = 255;
    }
  }
  const texture = new T.DataTexture(data,size,size);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
