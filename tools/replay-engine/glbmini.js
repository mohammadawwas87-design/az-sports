// قارئ GLB بسيط (شبكة واحدة + خامات مضمّنة) — بديل GLTFLoader
import * as THREE from 'three';
export async function loadGLB(url){
  const ab=await (await fetch(url)).arrayBuffer(), dv=new DataView(ab);
  const jl=dv.getUint32(12,true), j=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,20,jl)));
  const binOff=20+jl+8;
  const view=i=>{const v=j.bufferViews[i];return {off:binOff+(v.byteOffset||0),len:v.byteLength}};
  const acc=i=>{const a=j.accessors[i],v=view(a.bufferView),n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
    const T={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[a.componentType];
    return new THREE.BufferAttribute(new T(ab.slice(v.off+(a.byteOffset||0),v.off+(a.byteOffset||0)+a.count*n*T.BYTES_PER_ELEMENT)),n)};
  const tex=async(ti,srgb)=>{const im=j.images[j.textures[ti].source],v=view(im.bufferView);
    const bmp=await createImageBitmap(new Blob([new Uint8Array(ab,v.off,v.len)],{type:im.mimeType}),{imageOrientation:'none'});
    const t=new THREE.Texture(bmp);t.flipY=false;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.needsUpdate=true;return t};
  const p=j.meshes[0].primitives[0],g=new THREE.BufferGeometry();
  g.setAttribute('position',acc(p.attributes.POSITION));g.setAttribute('normal',acc(p.attributes.NORMAL));
  g.setAttribute('uv',acc(p.attributes.TEXCOORD_0));g.setIndex(acc(p.indices));
  const m=j.materials[p.material],pb=m.pbrMetallicRoughness;
  const mat=new THREE.MeshStandardMaterial({map:await tex(pb.baseColorTexture.index,true),
    metalnessMap:await tex(pb.metallicRoughnessTexture.index),roughnessMap:await tex(pb.metallicRoughnessTexture.index),
    normalMap:await tex(m.normalTexture.index),metalness:1,roughness:1});
  return new THREE.Mesh(g,mat);
}
