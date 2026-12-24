varying vec3 dir;
void main(){
  vec3 d=normalize(dir);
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
