uniform highp sampler2DShadow sunMap;
uniform highp sampler2DShadow peopleMap;
uniform sampler2D grainMap;
uniform mat4 sunMatrix;
uniform mat4 peopleMatrix;
uniform vec3 sunDir;
uniform vec3 sunlight;
uniform vec3 skylight;
uniform vec3 horizon;
uniform float time;
uniform float dusk;
uniform float reflection;
uniform float sunTexel;
uniform float lampStrength;
#define sat(x) clamp(x,0.,1.)
float sq(float x) {return x*x;}
float rand(vec2 x) {return fract(52.982*fract(dot(x,vec2(.06711056,.00583715))));}
float noise2(vec2 p) {
  vec2 f=fract(p);
  return texture2D(grainMap,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
}
float fbm(vec2 p){
  float a=noise2(p);
  a+=.48*noise2(p*2.04+74.);
  a+=.23*noise2(p*4.15+33.);
  a+=.11*noise2(p*8.4+11.);
  return a*.552;
}
float sunShadow(vec3 world,vec3 n) {
  vec4 pr=sunMatrix*vec4(world+n*.035+sunDir*.017,1.);
  vec3 uv=pr.xyz*.5+.5;
  float border=max(abs(pr.x),abs(pr.y));
  if(border>1.)return .82;
  float light=0.;
  if(reflection>.5) {
    light=texture(sunMap,uv);
  } else {
    vec2 offset=vec2(.55,.25)*sunTexel;
    light=.25*(texture(sunMap,uv+vec3(offset,0.))+texture(sunMap,uv-vec3(offset,0.))+
      texture(sunMap,uv+vec3(-offset.y,offset.x,0.))+texture(sunMap,uv+vec3(offset.y,-offset.x,0.)));
    vec3 puv=(peopleMatrix*vec4(world+n*.012+sunDir*.008,1.)).xyz*.5+.5;
    if(max(abs(puv.x-.5),abs(puv.y-.5))<.498) light*=texture(peopleMap,puv);
  }
  return mix(light,.8,smoothstep(.91,1.,border));
}
vec3 air(vec3 rgb,vec3 world,vec3 eye) {
  float d=distance(world,cameraPosition);
  float haze=1.-exp(-.00061*d-.000011*d*d);
  float forward=pow(sat(dot(-eye,sunDir)),5.);
  vec3 fogCol=horizon*(.76+.27*smoothstep(1.,67.,world.y))+sunlight*forward*.102;
  return mix(rgb,fogCol,haze);
}
