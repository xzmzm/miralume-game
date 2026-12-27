varying vec3 dir;
uniform float scope;
float stars(vec2 p,float seed){
  vec2 box=floor(p),uv=fract(p)-.5;
  float a=rand(box+seed),b=rand(box-seed*1.63);
  uv-=(vec2(a,b)-.5)*.68;
  float f=rand(box+vec2(seed*2.,1.23));
  float glow=exp(-dot(uv,uv)*mix(205.,19.,f*f));
  return glow*pow(f,14.)*(.57+.21*sin(time*1.87+a*46.));
}
void main(){
  vec3 d=normalize(dir);
  if(cameraPosition.y<-.25 && reflection<.5) {
    gl_FragColor=vec4(deepWater(vec3(0.),cameraPosition+d*120.,-d),1.);
    return;
  }
  if(scope>.5 && reflection<.5){
    vec2 p=d.xz*4.+scope*6.11+time*.00065;
    float dust=fbm(1.55*p+fbm(3.6*p)*.88);
    float nebula=pow(smoothstep(.3,.92,dust),2.);
    vec3 hue=scope<1.5?vec3(.032,.28,.39):scope<2.5?vec3(.29,.078,.36):vec3(.08,.18,.46);
    vec3 glow=vec3(.003,.009,.039)+hue*nebula+vec3(.041,.026,.071)*fbm(p*5.);
    glow+=vec3(.76,.86,1.)*stars(57.*p,1.)+vec3(.79,.94,1.19)*stars(p*22.,2.)*1.56;
    gl_FragColor=vec4(glow,1.);
    return;
  }
  float h=sat(d.y);
  vec3 blue=mix(vec3(.067,.334,.822),vec3(.032,.14,.38),dusk);
  vec3 sky=mix(horizon*1.107,blue,pow(h,.46));
  float sun=sat(dot(d,sunDir));
  vec2 pos=d.xz/max(.05,d.y+.11)*2.85+vec2(time*.002,0.);
  float cloud=fbm(pos+fbm(pos*2.3)*.56)+fbm(pos*4.5)*.14;
  cloud=smoothstep(.551,.751,cloud+.026-.149*h)*smoothstep(-.01,.16,h);
  sky=mix(sky,skylight*1.91,cloud*.91);
  sky+=sunlight*(.25*pow(sun,6.)+.48*pow(sun,32.)+2.3*pow(sun,580.)+24.*smoothstep(.99977,.99991,sun));
  gl_FragColor=vec4(sky,1.);
}
