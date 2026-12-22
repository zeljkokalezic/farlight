// Shared GLSL: integer-hash gradient noise and friends (WebGL2 only).
export const NOISE = /* glsl */`
uvec3 pcg3(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 hash33(ivec3 p){ return vec3(pcg3(uvec3(p+ivec3(32768))))*(1.0/4294967295.0); }
float hash13(ivec3 p){ return hash33(p).x; }
// 3D gradient noise, about [-1,1]
float gnoise(vec3 x){
  ivec3 i=ivec3(floor(x)); vec3 f=fract(x); vec3 u=f*f*f*(f*(f*6.0-15.0)+10.0);
  #define G(o) dot(hash33(i+ivec3 o)*2.0-1.0, f-vec3 o)
  return 1.35*mix(mix(mix(G((0,0,0)),G((1,0,0)),u.x),mix(G((0,1,0)),G((1,1,0)),u.x),u.y),
             mix(mix(G((0,0,1)),G((1,0,1)),u.x),mix(G((0,1,1)),G((1,1,1)),u.x),u.y),u.z);
  #undef G
}
float fbm(vec3 p,int oct){ float a=0.5,s=0.0; for(int i=0;i<oct;i++){ s+=a*gnoise(p); p=p*2.03+vec3(17.1,9.2,5.7); a*=0.5; } return s; }
float fbmG(vec3 p,int oct,float gain){ float a=0.5,s=0.0; for(int i=0;i<oct;i++){ s+=a*gnoise(p); p=p*2.03+vec3(17.1,9.2,5.7); a*=gain; } return s; }
float ridged(vec3 p,int oct){ float a=0.5,s=0.0,w=1.0; for(int i=0;i<oct;i++){ float n=1.0-abs(gnoise(p)); n*=n; n*=w; w=clamp(n*2.0,0.0,1.0); s+=a*n; p=p*2.07+vec3(3.1,7.7,1.3); a*=0.5; } return s; }
vec2 worley(vec3 x){ ivec3 b=ivec3(floor(x)); vec3 f=fract(x); vec2 r=vec2(8.0);
  for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ ivec3 g=ivec3(i,j,k); vec3 d=vec3(g)+hash33(b+g)-f; float q=dot(d,d); if(q<r.x){r.y=r.x;r.x=q;}else if(q<r.y)r.y=q; }
  return sqrt(r); }
vec3 vfbm(vec3 p,int o){ return vec3(fbm(p,o),fbm(p+vec3(31.4,-11.7,5.1),o),fbm(p+vec3(-7.7,19.3,-23.9),o)); }
vec3 curl(vec3 p){ const float e=0.05; vec3 dx=vec3(e,0,0),dy=vec3(0,e,0),dz=vec3(0,0,e);
  #define P(q) vec3(gnoise(q),gnoise((q)+vec3(41.2,7.3,-9.1)),gnoise((q)+vec3(-13.1,27.9,55.5)))
  vec3 x0=P(p-dx),x1=P(p+dx),y0=P(p-dy),y1=P(p+dy),z0=P(p-dz),z1=P(p+dz);
  #undef P
  return vec3((y1.z-y0.z)-(z1.y-z0.y),(z1.x-z0.x)-(x1.z-x0.z),(x1.y-x0.y)-(y1.x-y0.x))/(2.0*e); }
mat3 rotY(float a){ float c=cos(a),s=sin(a); return mat3(c,0,-s,0,1,0,s,0,c); }
float sat(float x){ return clamp(x,0.0,1.0); }
`;
// Tileable 2D noise for material textures
export const PNOISE = /* glsl */`
uint ph(uvec2 v){ v=v*1664525u+1013904223u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; return v.x; }
float ph1(ivec2 p,ivec2 per,int s){ p=ivec2(mod(vec2(p),vec2(per))); return float(ph(uvec2(p+ivec2(s*131,s*57+7))))/4294967295.0; }
float pvn(vec2 x,vec2 per,int s){ ivec2 P=ivec2(per),i=ivec2(floor(x)); vec2 f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(ph1(i,P,s),ph1(i+ivec2(1,0),P,s),f.x),mix(ph1(i+ivec2(0,1),P,s),ph1(i+ivec2(1,1),P,s),f.x),f.y); }
float pfbm(vec2 uv,vec2 per,int oct,int s){ float a=0.5,r=0.0,t=0.0; for(int i=0;i<oct;i++){ r+=a*pvn(uv*per,per,s+i); t+=a; per*=2.0; a*=0.55; } return r/t; }
`;
