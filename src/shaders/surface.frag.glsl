varying vec3 vColor;
varying vec3 world;
varying vec3 wn;
varying vec2 vUv;
uniform sampler2D albedo;
uniform sampler2D normals;
uniform sampler2D moss;
uniform sampler2D stone;
uniform sampler2D floorLight;
uniform vec4 inn[5];
uniform vec4 traveler;

vec3 perturb(vec3 N,vec3 p,vec2 uv,vec3 bump,float strength) {
  vec3 q0=dFdx(p),q1=dFdy(p);
  vec2 s0=dFdx(uv),s1=dFdy(uv);
  vec3 q1p=cross(q1,N), q0p=cross(N,q0);
  vec3 S=q1p*s0.x+q0p*s1.x,T=q1p*s0.y+q0p*s1.y;
  float det=max(dot(S,S),dot(T,T));
  float f=det==0.?0.:inversesqrt(det);
  return normalize((bump.z+.04)*N+strength*f*(S*bump.x+T*bump.y));
}
vec2 planar(vec3 p,vec3 n){
  vec3 a=abs(n);
  if(a.y>max(a.x,a.z))return p.xz;
  if(a.x>a.z)return vec2(-p.z,p.y);
  return p.xy;
}
void main() {
  if(reflection>.5 && world.y<-.1)discard;
  // Near foliage can sweep between the shoulder camera and its subject.
  // A narrow dithered cutout protects the view without snapping the
  // camera forward every time it passes beneath a tree.
  #if defined(LEAF) || defined(BARK) || defined(PRINT) || defined(OAK) || defined(GOLD) || defined(LIGHT)
    if(reflection<.5){
      vec3 delta=world-cameraPosition;
      float d2=dot(delta,delta);
      if(d2<69.){
        float keep=1.;
        #if defined(OAK) || defined(PRINT)
          keep=smoothstep(.08,.44,d2);
        #elif defined(LEAF) || defined(BARK)
          keep=smoothstep(.32,1.45,d2);
        #endif
        if(traveler.w>.5){
          vec3 ray=traveler.xyz-cameraPosition;
          float len=length(ray);
          ray/=max(len,.01);
          float z=dot(delta,ray);
          vec3 off=delta-z*ray;
          off.y*=.63;
          float edge=smoothstep(.34,.61,length(off));
          keep*=max(edge,smoothstep(len-.88,len-.56,z));
        }
        if(keep<1.&&rand(gl_FragCoord.xy)>=keep)discard;
      }
    }
  #endif
  vec3 eye=normalize(cameraPosition-world);
  vec3 n=normalize(wn+vec3(.000001));
  if(dot(n,eye)<0.)n=-n;
  vec3 base=vColor;
  float specular=.035;
  float shine=30.;
  float ao=1.;
  float facing=sat(dot(n,eye));
  vec3 emission=vec3(0.);
  float alpha=1.;
  #if defined(CLIFF) || defined(MOSS)
    vec3 p=world*.091;
    vec2 coord=vUv;
    vec3 tex=texture2D(albedo,coord).rgb;
    vec2 secondary=abs(n.y)>abs(n.z)?p.xz:p.xy;
    tex=mix(texture2D(albedo,secondary).rgb,tex,smoothstep(.08,.64,abs(n.x)));
    vec3 grime=texture2D(moss,coord*1.31+vec2(.23,.6)).rgb;
    float lichen=fbm(world.yz*.22+world.x*.15);
    float plants=smoothstep(.49,.72,lichen+n.y*.25);
    float humid=1.-smoothstep(-.1,3.,world.y+grime.r*1.4);
    #ifdef CLIFF
      base*=mix(tex*vec3(1.,1.06,1.1),grime*vec3(.7,.93,.57),plants);
      base*=mix(vec3(1.),vec3(.54,.64,.57),humid);
      base*=.78+texture2D(stone,coord*.28).r*.41;
    #else
      base*=mix(tex*vec3(1.1,1.13,1.12),tex*vec3(.64,.92,.54),plants);
    #endif
    n=perturb(n,world,coord,texture2D(normals,coord).xyz*2.-1.,.84);
    specular=.018+humid*.13;
    ao*=.68+.32*smoothstep(0.,.6,tex.r);
  #elif defined(PAVING)
    vec2 coord=vUv;
    vec3 paving=texture2D(albedo,coord).rgb;
    base*=paving*vec3(1.44,1.48,1.53)*(.85+.34*texture2D(stone,world.xz*.15).r);
    n=perturb(n,world,coord,texture2D(normals,coord).xyz*2.-1.,.82);
    specular=.026;
  #elif defined(STONE)
    vec2 coord=planar(world,n)*.36;
    base*=.68+.68*texture2D(albedo,coord).rgb;
    base*=.86+.32*texture2D(albedo,coord*.233).r;
    specular=.02;
  #elif defined(WALL)
    vec2 coord=planar(world,n)*.237;
    base*=texture2D(albedo,coord).rgb*vec3(1.51,1.65,1.86);
    n=perturb(n,world,coord,texture2D(normals,coord).xyz*2.-1.,.7);
  #elif defined(OAK)
    vec2 coord=planar(world,n)*.19;
    base*=.42+texture2D(albedo,coord).rgb*vec3(1.22,1.33,1.44);
    specular=.055;
  #elif defined(BARK)
    base*=texture2D(albedo,vUv*vec2(1.,1.5)).rgb*1.38;
    specular=.01;
  #elif defined(GOLD)
    specular=.44;shine=52.;
    emission+=base*base*pow(1.-facing,3.)*.25;
  #elif defined(SKIN)
    emission=base*base*vec3(.135,.063,.04);
    shine=13.;
  #elif defined(CLOTH)
    base*=.9+.19*texture2D(grainMap,vUv*vec2(.45,.9)).r;
    specular=.008;
  #elif defined(LEAF)
    vec4 leaf=texture2D(albedo,vUv);
    if(leaf.a<.42)discard;
    base*=leaf.rgb*1.05;
    n=normalize(mix(n,vec3(0.,1.,0.),.61));
    specular=.034;
  #elif defined(PRINT)
    vec4 label=texture2D(albedo,vUv);
    base*=label.rgb;
    emission=base*base*(.5+label.r*label.r*lampStrength);
    specular=.016;
  #elif defined(INK)
    emission=base*base*.5;
  #elif defined(PANE) || defined(WINDOW)
    #ifdef PANE
      if(world.y<-.1){
        // The glass reflects the curved roof and the warm handrail lights
        // at glancing angles, remaining clear when looking straight out.
        vec3 ray=reflect(-eye,n);
        float f=pow(1.-facing,3.);
        float stripe=pow(.5+.5*sin(24.*ray.y+1.4*ray.x+sin(world.z*.55)),20.);
        vec3 tint=mix(vec3(.008,.16,.23),vec3(.3,.87,.94),.45+.42*ray.y);
        float gleam=pow(max(0.,dot(ray,normalize(vec3(.42,1.,-.24)))),28.);
        vec2 edge=min(vUv,1.-vUv);
        float seam=1.-smoothstep(.0007,.003,min(edge.x,edge.y));
        vec3 glow=tint*(.48+stripe*.47)+vec3(.6,1.,1.)*(gleam+seam*.38);
        gl_FragColor=vec4(glow*(1.-.37*dusk),.046+.26*f+.091*stripe+.14*seam+.13*gleam);
        return;
      }
    #endif
    vec3 ref=reflect(-eye,n);
    float f=pow(1.-facing,2.);
    float reflectedLight=.21+.61*smoothstep(-.2,.8,ref.y)+.28*noise2(ref.xy*6.);
    // The glass reflects the opposite bank. Separate the blue sky, canopy
    // and ribbons of water as the viewer moves along the curved facade.
    vec3 hit=world+ref*min(68.,32./max(.4,abs(ref.x)));
    vec2 coord=vec2(hit.z+hit.x*.35,hit.y);
    float grove=fbm(coord*.074);
    float grain=fbm(coord*vec2(.32,.15)+grove*.7);
    float cliff=1.-smoothstep(35.,63.,hit.y+17.*grove+6.*grain);
    float beam=smoothstep(.42,.69,mix(grove,grain,.56));
    vec3 hills=mix(vec3(.024,.06,.063),vec3(.21,.36,.13),beam);
    hills=mix(hills,vec3(.06,.39,.43),1.-smoothstep(-.7,.12,hit.y));
    vec3 refl=mix(vec3(.38,.69,.87),hills,cliff);
    emission+=refl*skylight*(.112+.5*f)*(.45+.71*reflectedLight);
    #ifdef WINDOW
      float lit=smoothstep(.13,.41,vColor.r-vColor.b);
      base*=mix(vec3(.81,.84,.78),vec3(.88,.77,.72),lit);
      emission+=base*base*lit*.39*lampStrength;
    #endif
    #ifdef PANE
      alpha=.25+.54*f;
    #endif
    specular=.46;
    shine=105.;
  #elif defined(LIGHT)
    gl_FragColor=vec4(air(base*base*(1.84+lampStrength*lampStrength*1.46),world,eye),1.);
    return;
  #endif

  float light=sunShadow(world,n);
  float ld=max(0.,dot(n,sunDir));
  float sky=.5+.5*n.y;
  vec3 skyLit=mix(vec3(.19,.17,.14),vec3(.45,.56,.7),sky*sky)*skylight;
  skyLit+=vec3(.006,.115,.113)*(1.-sky)*skylight*(1.-smoothstep(.5,13.,world.y));
  vec3 halfv=normalize(eye+sunDir);
  float spec=pow(sat(dot(n,halfv)),shine)*specular;
  vec3 direct=sunlight*light;
  vec3 ambient=skyLit*mix(.82,1.,light);
  #ifdef LEAF
    ld=.31+.65*ld;
    ambient*=vec3(.87,1.07,.85);
    emission+=base*base*vec3(1.35,1.05,.46)*light*pow(sat(dot(-eye,sunDir)),3.);
  #endif
  #if defined(CLOTH) || defined(SKIN) || defined(FLAT)
    float rim=pow(1.-facing,3.)*(.15+.81*max(0.,dot(n,sunDir)));
    emission+=sunlight*rim*(.036+.074*light)*(.22+base);
    ambient+=skylight*vec3(.071,.056,.043);
  #endif
  #if !defined(CLIFF) && !defined(MOSS) && !defined(BARK)
    // Warm pockets of bounced light under the shop vaults.
    for(int i=0;i<5;i++) {
      vec3 diff=world-inn[i].xyz;
      float falloff=sat(1.-dot(diff*vec3(.93,1.85,1.),diff*vec3(.93,1.85,1.))*inn[i].w);
      ambient+=vec3(1.16,.62,.27)*falloff*falloff*(.77+lampStrength*.23);
    }
  #endif
  // Bounced light from the mill's lanterns and the miniature sun.
  if (world.y>59.8 && world.y<64.) {
    vec3 delta=world-(world.x<0.?vec3(-43.5,61.8,-47.28):vec3(43.35,61.8,-39.4));
    float radius=world.x<0.?3.49:4.27;
    float room=1.-smoothstep(radius-.59,radius,length(delta.xz));
    ambient+=room*(world.x<0.?vec3(.9,.52,.29):vec3(.29,.43,.68));
    ambient+=vec3(.9,.57,.17)*room*max(0.,1.-length(delta)/2.76);
  }
  vec2 lampUV=(vec2(world.x,-world.z)*14.+vec2(512.,476.))/vec2(1024.,1792.);
  #if !defined(CLIFF) && !defined(MOSS) && !defined(BARK)
    if(world.z < -54. && world.y > 11. && world.y < 32.){
      float glow=texture2D(floorLight,lampUV).b;
      ambient+=vec3(1.12,.54,.185)*glow*(.76+.24*lampStrength)*(1.-.51*smoothstep(23.,28.,world.y));
    }
  #endif
  #if defined(PAVING) || defined(OAK)
    if(abs(n.y)>.63 && world.y < 26.7 && world.y>0. && abs(world.x)<27.5) {
      vec2 lightTex=texture2D(floorLight,lampUV).rg;
      ao*=.265+.735*lightTex.g;
      ambient+=lightTex.r*vec3(.59,.22,.056)*(.06+.33*dusk);
      direct*=.68+.32*lightTex.g;
    }
  #endif
  if(world.y<.18 && reflection<.5 && cameraPosition.y<2.){
    float f=smoothstep(-.12,2.,-world.y);
    float water=causticNet(world);
    float top=.55+.45*n.y;
    vec3 diffuse=vec3(.17,.37,.46)+top*vec3(.42,.49,.46);
    float outside=1.-smoothstep(20.,24.,abs(world.x));
    ambient=mix(ambient,diffuse*(1.-dusk*.38),f);
    direct=mix(direct,vec3(.21,.78,.89)*(.45+2.63*water)*outside*(1.-dusk*.67),f);
    emission+=f*outside*(vec3(.058,.54,.64)*water*(.17+.54*top))*(.34+base*base);
  }
  // Indirect light from the lanterns in the sloped, tiled entry halls.
  if (abs(world.x)>19. && world.y<11. && world.z<9. && world.z>-31.5) {
    float inside=smoothstep(19.,23.,abs(world.x));
    ambient+=inside*vec3(.47,.27,.105)*(.5+.33*sin(world.z*1.47+world.x*.94)+.19*lampStrength);
  }
  vec3 rgb=base*base*(ambient*ao+direct*ld)+spec*direct+emission;
  gl_FragColor=vec4(air(rgb,world,eye),alpha);
}
