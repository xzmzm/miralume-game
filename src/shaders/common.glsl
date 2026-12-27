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
// Refracted bands from two moving sets of ripples. Sampling in world
// space keeps the caustics continuous across the sand, fish and the glass.
float causticNet(vec3 world) {
  vec2 q=world.xz+world.y*vec2(.49,.35);
  float t=time*.61;
  q += .57*vec2(sin(q.y*1.7+t*.73), sin(q.x*1.23-t*.54));
  vec2 flow=q*2.09+vec2(.6*t,-.37*t);
  float a=sin(flow.x+sin(flow.y*1.33+t))+cos(flow.y+sin(flow.x*.92-t));
  float b=sin(flow.x*.77-flow.y*.59+t)+sin(flow.y*1.25+cos(flow.x+t*.67));
  float d=abs(a*b);
  return (.15/(.16+6.*d))*(.32+.68*noise2(q*.68+t*.13));
}
vec3 deepWater(vec3 rgb,vec3 world,vec3 eye) {
  float d=length(cameraPosition-world);
  float up=.5-.5*eye.y;
  float light=1.-.53*dusk;
  vec3 fog=mix(vec3(.002,.038,.091),vec3(.012,.39,.48),up*up);
  fog+=vec3(.01,.073,.082)*smoothstep(-10.,-1.,world.y);
  vec3 through=exp(-max(0.,d-1.5)*vec3(.099,.051,.047));
  return rgb*through+fog*(1.-through)*light;
}
vec3 air(vec3 rgb,vec3 world,vec3 eye) {
  if(cameraPosition.y<-.25 && reflection<.5) {
    return deepWater(rgb,world,eye);
  }
  float d=distance(world,cameraPosition);
  float haze=1.-exp(-.00061*d-.000011*d*d);
  float forward=pow(sat(dot(-eye,sunDir)),5.);
  vec3 fogCol=horizon*(.76+.27*smoothstep(1.,67.,world.y))+sunlight*forward*.102;
  return mix(rgb,fogCol,haze);
}
