import * as THREE from 'three';
import { Mesher } from './vehicles-view.js';

// All three mirrors are coplanar. They share a single low-resolution view of the reflected room.
export function blackwaterMirrors(x,centres,width,bottom,top) {
  const geometry=new Mesher();
  for (const z of centres) {
    geometry.quad([x,bottom,z-width/2],[x,top,z-width/2],[x,top,z+width/2],[x,bottom,z+width/2],[1,1,1],[1,0,0]);
  }
  // three.js compiles every material again for a target that holds linear colour: some thirty programs, on the frame
  // the player walks in. This target takes the canvas's own encoding, so the reflected room uses the programs the
  // room has already; the mirror's shader decodes it. (The flag's only other effects are on tone mapping and
  // multisampled buffers, and neither is used here.)
  const target=new THREE.WebGLRenderTarget(480,336,{type:THREE.HalfFloatType,colorSpace:THREE.SRGBColorSpace});
  target.isXRRenderTarget=true;
  const projection=new THREE.Matrix4();
  const crop=new THREE.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1);
  const material=new THREE.ShaderMaterial({
    uniforms:{image:{value:target.texture},projection:{value:projection}},
    vertexShader:`
      uniform mat4 projection;
      varying vec4 imageUV;
      void main() {
        vec4 world = modelMatrix * vec4(position,1.0);
        imageUV = projection * world;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader:`
      uniform sampler2D image;
      varying vec4 imageUV;
      void main() {
        vec3 encoded = texture2DProj(image,imageUV).rgb;
        vec3 reflected = mix(pow((encoded + .055) / 1.055, vec3(2.4)), encoded / 12.92, vec3(lessThanEqual(encoded, vec3(.04045))));
        gl_FragColor = vec4(reflected * vec3(.73,.78,.81) + vec3(.021,.025,.028),1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh=new THREE.Mesh(geometry.build(),material);
  mesh.name='Blackwater three planar dining mirrors';
  mesh.userData.ownedTexture=target;

  const mirror=new THREE.PerspectiveCamera();
  const virtualEye=new THREE.Vector3(), actualEye=new THREE.Vector3(), forward=new THREE.Vector3();
  const mirrorPoint=new THREE.Vector3(), normal=new THREE.Vector3(), aim=new THREE.Vector3();
  const plane=new THREE.Plane(), clip=new THREE.Vector4(), farCorner=new THREE.Vector4();
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    camera.getWorldPosition(actualEye);
    mirrorPoint.set(x,0,0).applyMatrix4(mesh.matrixWorld);
    normal.set(1,0,0).transformDirection(mesh.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(normal,mirrorPoint);
    const distance=plane.distanceToPoint(actualEye);
    if (distance<.035 || actualEye.y>3.25 || !camera.isPerspectiveCamera) return;

    virtualEye.copy(actualEye).addScaledVector(normal,-2*distance);
    camera.getWorldDirection(forward).reflect(normal);
    mirror.up.set(0,1,0).transformDirection(camera.matrixWorld).reflect(normal);
    mirror.position.copy(virtualEye);
    mirror.lookAt(aim.copy(virtualEye).add(forward));
    mirror.updateMatrixWorld();
    mirror.far=camera.far;
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    projection.copy(crop).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);

    // Move the mirror camera's near plane to the glass so the opaque divider behind it is clipped.
    plane.applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    farCorner.set(Math.sign(clip.x),Math.sign(clip.y),1,1).applyMatrix4(mirror.projectionMatrixInverse);
    const divisor=clip.dot(farCorner);
    if (Math.abs(divisor)<1e-5) return;
    clip.multiplyScalar(2/divisor);
    const matrix=mirror.projectionMatrix.elements;
    matrix[2]=clip.x;
    matrix[6]=clip.y;
    matrix[10]=1+clip.z-.002;
    matrix[14]=clip.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();

    const previous=renderer.getRenderTarget(), xr=renderer.xr.enabled, shadow=renderer.shadowMap.autoUpdate;
    mesh.visible=false;
    try {
      renderer.xr.enabled=false;
      renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(target);
      renderer.state.buffers.depth.setMask(true);
      if (!renderer.autoClear) renderer.clear();
      renderer.render(scene,mirror);
    } finally {
      renderer.xr.enabled=xr;
      renderer.shadowMap.autoUpdate=shadow;
      renderer.setRenderTarget(previous);
      if (camera.viewport) renderer.state.viewport(camera.viewport);
      mesh.visible=true;
    }
  };
  return mesh;
}
