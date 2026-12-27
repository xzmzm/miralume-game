uniform sampler2D image;
uniform sampler2D depths;
uniform sampler2D bloom;
uniform vec2 pixel;
uniform float fovScale;
uniform vec2 planes;
uniform float exposure;
uniform float detail;
uniform float fade;
uniform float time;
uniform float dusk;
uniform highp sampler2DShadow sunDepth;
uniform mat4 sunView;
uniform mat4 eyeFrame;
uniform vec3 scatter;
uniform vec3 toSun;
varying vec2 tex;
float hash(vec2 x){return fract(52.982*fract(dot(x,vec2(.06711056,.00583715))));}
float linearDepth(vec2 u) { return planes.x*planes.y/(planes.y-(planes.y-planes.x)*texture2D(depths,u).r); }
vec3 point(vec2 u, float z){return vec3((u-.5)*z*2.*fovScale*vec2(pixel.y/pixel.x,1.),z);}
vec3 tangent(vec3 p,vec2 dp){
  vec3 a=point(tex+dp,linearDepth(tex+dp))-p;
  vec3 b=p-point(tex-dp,linearDepth(tex-dp));
  return abs(a.z)<abs(b.z)?a:b;
}
float occlusion(float seed) {
  float z=linearDepth(tex);
  if(z>110.||detail<.5)return 1.;
  vec3 p=point(tex,z);
  vec3 a=tangent(p,vec2(pixel.x,0.)),b=tangent(p,vec2(0.,pixel.y));
  vec3 n=normalize(cross(b,a));
  float rad=min(.35+.038*z,1.33);
  vec2 size=vec2(pixel.x/pixel.y,1.)*min(.105,rad/(2.*fovScale*z));
  vec2 dir=vec2(cos(6.2831853*seed),sin(6.2831853*seed));
  float ao=0.;
  for(int i=0;i<10;i++){
    float t=(float(i)+.45+.55*seed)*.1;
    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
    vec2 uv=tex+dir*size*t;
    vec3 diff=point(uv,linearDepth(uv))-p;
    float d=length(diff);
    float cosA=dot(diff,n)/max(.001,d);
    ao+=max(0.,cosA-.115)*max(0.,1.-d/rad);
  }
  return 1.-min(.49,ao*.244)*(1.-smoothstep(63.,108.,z));
}
// Integrate light scattered by moisture between the eye and the first
// opaque surface. The shadow pass already contains the terraces and trees.
vec3 sunbeams(float seed){
  if(detail<.5 && eyeFrame[3].y>-.25)return vec3(0.);
  float z=linearDepth(tex);
  vec3 ray=point(tex,z);
  ray=mat3(eyeFrame)*vec3(ray.xy,-z);
  float path=length(ray);
  float d=min(68.,path);
  vec3 dir=ray/path;
  if(eyeFrame[3].y<-.25){
    // Converging shafts break up as the surface ripples. Keep the dry
    // walk itself clear and let the light build up through open water.
    float rays=0.;
    float dist=min(25.,path);
    for(int i=0;i<9;i++){
      float travel=dist*(float(i)+seed)/9.;
      vec3 sampleAt=eyeFrame[3].xyz+dir*travel;
      vec2 p=sampleAt.xz-sampleAt.y*vec2(.4,.21);
      float beam=sin(p.x*1.89+p.y*.9+sin(p.y+time*.33)*.46);
      float slits=cos(p.y*1.37+.4*p.x+time*.21);
      rays+=smoothstep(.81,1.71,beam+slits)*smoothstep(1.7,6.,travel)*smoothstep(-12.,-3.,sampleAt.y);
    }
    return vec3(.064,.31,.36)*rays*(dist/99.)*(1.-.73*dusk);
  }
  float phase=max(0.,dot(dir,toSun));
  float strength=.000205+.00081*phase*phase+.0045*pow(phase,10.);
  vec3 start=(sunView*eyeFrame[3]).xyz*.5+.5;
  vec3 end=mat3(sunView)*dir*(d*.5);
  float sum=0.;
  for(int i=0;i<12;i++){
    float u=(float(i)+seed)/12.;
    vec3 uv=start+end*u;
    float visibility=texture(sunDepth,uv);
    sum+=visibility*(1.-.62*u*d/68.);
  }
  return scatter*strength*(d/12.)*sum;
}
vec3 film(vec3 c){
  c=max(vec3(0.),c*exposure);
  vec3 s=c*(2.04*c+.17)/(c*(1.95*c+.78)+.22);
  s=pow(max(s,vec3(0.)),vec3(.49));
  float l=dot(s,vec3(.25,.63,.12));
  return mix(vec3(l),s,1.072)+vec3(-.003,.012,.017)*(1.-l)+vec3(.017,.006,-.012)*l;
}
void main(){
  float noise=hash(gl_FragCoord.xy);
  vec3 c=texture2D(image,tex).rgb;
  c*=occlusion(noise);
  c+=sunbeams(noise);
  c+=max(texture2D(bloom,tex).rgb-.09,0.)*.117;
  vec3 color=film(c);
  vec2 uv=(tex-.5);
  float r=dot(uv,uv);
  color*=1.-.52*r*r;
  color+=(noise-.5)*.009;
  gl_FragColor=vec4(color*fade,1.);
}
