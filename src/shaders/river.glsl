varying vec3 world;
varying vec4 rp;
uniform sampler2D mirror;
uniform sampler2D banks;
uniform vec3 splashes[9];
uniform vec4 boats[4];
float hashwave(vec2 p) {
  vec2 i=floor(p);
  vec2 f=fract(p);
  f=f*f*(3.-2.*f);
  return texture2D(grainMap,(i+f+.5)/256.).b;
}
float wave(vec2 p,float t) {
  vec2 s=vec2(.28,-.69)*t;
  float n=hashwave(p*vec2(1.14,4.75)+s);
  n+=.42*hashwave(vec2(p.x*.81+p.y*.33,p.y)*vec2(4.1,12.4)-s*1.46);
  n+=.5*hashwave((p*.7+vec2(-p.y,p.x)*.3)*vec2(.5,1.85)+s*.34);
  n+=.17*hashwave(vec2(p.x*.85-p.y*.28,p.y*.88+p.x*.22)*vec2(8.,22.)+s*2.);
  return n;
}
void main() {
  // The plane extends far under the cliffs. Stop it before the dry
  // stairwells that descend outside the river channel.
  if(abs(world.x)>24. && world.z<10. && world.z>-34.)discard;
  vec3 eye=normalize(cameraPosition-world);
  float t=time;
  vec2 p=world.xz;
  float d=distance(world,cameraPosition);
  float eps=.028+d*.0005;
  float h=wave(p,t);
  vec2 disp=vec2(wave(p+vec2(eps,0.),t),wave(p+vec2(0.,eps),t))-h;
  vec3 n=normalize(vec3(disp.x,.94,disp.y*.82));
  float sun=sunShadow(world,vec3(0.,1.,0.));
  float fres=pow(1.-max(.02,dot(n,eye)),3.6);
  vec2 uv=rp.xy/rp.w*.5+.5;
  vec2 jitter=disp*vec2(.083,.18)+vec2(.006,.013)*sin(vec2(p.x*.8+p.y*3.,p.y*1.5+t*.68)+h*4.);
  uv+=jitter*(.4+min(1.,29./d));
  vec3 reflected=texture2D(mirror,clamp(uv,.002,.998)).rgb;
  float caustic=fbm(p*.26+.17*h+vec2(t*-.008,.02*t));
  float shoal=fbm(p*.089+caustic)-.5;
  vec2 edges=texture2D(banks,vec2(.5,clamp((p.y+180.)/360.,.001,.999))).rg*82.-41.;
  float nearbank=min(p.x-edges.x,edges.y-p.x);
  float shallow=1.-smoothstep(-.1,6.,nearbank+.85*caustic);
  vec3 deep=vec3(.002,.088,.119);
  vec3 bright=vec3(.003,.575,.54);
  vec3 turquoise=mix(deep,bright,clamp(.51+shoal*1.25+.32*shallow,.02,.99));
  vec3 sky=mix(.65*skylight,vec3(.18)+sunlight*.61,sun);
  vec3 base=turquoise*sky*(.63+.52*caustic+.13*h);
  base+=vec3(.028,.082,.036)*shallow;
  float glint=pow(max(dot(n,normalize(sunDir+eye)),0.),308.);
  float glimmer=smoothstep(.91,1.21,h*.44+.72*max(0.,disp.y)+caustic*.53);
  float highlight=glint*.9+pow(glimmer,4.)*.54;
  float foam=0.;
  for (int i=0;i<9;i++) {
    vec2 q=p-splashes[i].xy;
    float dist=length(q);
    float scale=splashes[i].z;
    float shake=dist+caustic*.44+h*.16;
    foam+=(1.-smoothstep(.18,scale*1.1+1.4,shake))*(.37+.83*caustic+.17*h);
    foam+=max(0.,sin(shake*7.-time*3.4+h*4.)-.41)*caustic*(1.-smoothstep(1.,scale*2.5+2.,dist));
  }
  for(int i=0;i<4;i++) {
    vec2 q=p-boats[i].xy;
    float c=cos(boats[i].z),s=sin(boats[i].z);
    q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);
    float len=length(q*vec2(1.,.45));
    base*=.48+.52*smoothstep(.78,2.54,len);
    float distanceToWake=abs(abs(q.x)-(.74-q.y*.24+disp.y*.42));
    float trail=(1.-smoothstep(.0,.39,distanceToWake))*smoothstep(-9.,-2.,q.y)*(1.-smoothstep(-1.,.65,q.y));
    foam+=trail*(.19+.46*noise2(q*4.-vec2(0.,time*2.)))*boats[i].w;
    foam+=max(0.,1.-abs(len-1.1+h*.06)*3.8)*(.19+.24*disp.y);

  }
  foam+=max(0.,1.-abs(nearbank-.06+h*.29)*1.76)*.53;
  float sparkle=pow(max(.0,dot(n,normalize(eye+normalize(vec3(-.2,.51,-.9))))),165.);
  float reflectedAmt=clamp(.16+fres*.83+.2*(1.-sun),.06,.91);
  vec3 water=mix(base,reflected*vec3(.72,1.,.99),reflectedAmt);
  water+=sunlight*(highlight+sparkle*.9)*(.21+.79*sun);
  water=mix(water,vec3(.91,1.,.97)*sky,sat(foam*(.43+.5*h)));
  gl_FragColor=vec4(air(water,world,eye),1.);
}
