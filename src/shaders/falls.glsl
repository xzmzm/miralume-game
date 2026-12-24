varying vec3 world;
varying vec2 st;
varying float weight;
varying vec3 params;
void main(){
  if(reflection>.5&&world.y<0.)discard;
  float u=st.x,h=st.y;
  vec3 eye=normalize(cameraPosition-world);
  float t=params.x+time;
  float pos=params.y;
  float x=(u-.5)*params.z;
  float wind=sin(h*.31+t*.74)*.125+noise2(vec2(x*.93,h*.49-t*1.6))*.17;
  float sweep=sqrt(h+1.5)*3.6-5.7*t;
  float l=noise2(vec2(x*3.21+wind,sweep*.23));
  float small=noise2(vec2(x*19.+wind*3.,sweep*1.6));
  float m=noise2(vec2(x*8.+wind*.6,sweep*.47+34.1));
  float mist=smoothstep(.53,.99,pos);
  float edge=1.-smoothstep(.18,.5,abs(u-.5)+.08*l);
  float thread=noise2(vec2(x*11.+wind*.93,params.x+pos*2.+.27*sin(t*1.78)));
  float col=(.34*l+.24*m+.42*thread)*(.53+.83*small);
  float sheen=smoothstep(.12,.72,col);
  float alpha=(.022+.92*sheen)*edge*weight*(1.-.27*mist);
  vec3 n=normalize(vec3(.4*sin(x*9.),.32,.81));
  float lit=sunShadow(world,n);
  vec3 c=vec3(.48,.718,.91)*skylight*(.24+.68*col+.23*mist)+sunlight*(.026+.18*lit)*(.24+.76*small+.28*thread);
  gl_FragColor=vec4(air(c,world,eye),alpha);
}
