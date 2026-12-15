import * as THREE from 'three';
export async function loadGLBScene(url){
  const ab=await (await fetch(url)).arrayBuffer(),dv=new DataView(ab);const jl=dv.getUint32(12,true);
  const j=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,20,jl)));const bo=20+jl+8;
  const view=i=>{const v=j.bufferViews[i];return {off:bo+(v.byteOffset||0),len:v.byteLength}};
  const acc=i=>{const a=j.accessors[i],v=view(a.bufferView),n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];const T={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}[a.componentType];const o=v.off+(a.byteOffset||0);return new THREE.BufferAttribute(new T(ab.slice(o,o+a.count*n*T.BYTES_PER_ELEMENT)),n)};
  const texs=[];for(const t of (j.textures||[])){const im=j.images[t.source],v=view(im.bufferView);const bmp=await createImageBitmap(new Blob([new Uint8Array(ab,v.off,v.len)],{type:im.mimeType}));const tx=new THREE.Texture(bmp);tx.flipY=false;tx.colorSpace=THREE.SRGBColorSpace;tx.needsUpdate=true;texs.push(tx)}
  const mats=(j.materials||[]).map(m=>{const p=m.pbrMetallicRoughness||{};const c=p.baseColorFactor||[1,1,1,1];const mt=new THREE.MeshStandardMaterial({color:new THREE.Color(c[0],c[1],c[2]),metalness:p.metallicFactor??1,roughness:p.roughnessFactor??1,side:THREE.DoubleSide});
    if(p.baseColorTexture)mt.map=texs[p.baseColorTexture.index];if(m.emissiveFactor){mt.emissive=new THREE.Color(...m.emissiveFactor);mt.emissiveIntensity=2.2}return mt});
  const g=new THREE.Group();
  j.meshes.forEach((me,mi)=>{for(const pr of me.primitives){const geo=new THREE.BufferGeometry();geo.setAttribute('position',acc(pr.attributes.POSITION));if(pr.attributes.NORMAL!=null)geo.setAttribute('normal',acc(pr.attributes.NORMAL));else geo.computeVertexNormals();if(pr.attributes.TEXCOORD_0!=null)geo.setAttribute('uv',acc(pr.attributes.TEXCOORD_0));if(pr.indices!=null)geo.setIndex(acc(pr.indices));
    const ms=new THREE.Mesh(geo,mats[pr.material]||new THREE.MeshStandardMaterial());ms.name=me.name;g.add(ms)}});
  return {group:g,json:j};
}
