varying vec3 vColor;
varying vec3 world;
varying vec3 wn;
varying vec2 vUv;
uniform float time;
void main() {
  vec4 p=modelMatrix*vec4(position,1.);
  vUv=uv;vColor=color;
  wn=mat3(modelMatrix)*normal;
  #if defined(LEAF)
    float flutter=sin(dot(p.xyz,vec3(1.6,.84,.68))+time*1.75);
    p.x+=.016*flutter+.013*sin(p.z*3.9+time*2.45);
    p.z+=.019*flutter;
  #endif
  world=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
}
