'use strict';
/* Nagar: GPU programs. Colours are worked out in linear light and graded at the end. */
(function () {
const G = globalThis.G, H = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;\n';
const NOISE = `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
const LIGHT = `
uniform vec3 uEye,uSun,uSunC,uSkyC,uGndC,uFogC,uZen;uniform vec4 uFog;uniform float uTime,uNight,uExp,uWet;
vec3 fogIt(vec3 c,vec3 w){vec3 v=w-uEye;float d=length(v);v/=d;float f=1.-exp(-pow(max(d*uFog.x,1e-4),1.6));
 float g=uFog.y*exp(-max(w.y,0.)*uFog.z);f=1.-(1.-f)*exp(-g*min(d,120.)*.05);
 vec3 fc=uFogC+uSunC*.12*pow(max(dot(v,uSun),0.),6.);return mix(c,fc,clamp(f,0.,1.));}
vec3 tone(vec3 c){c*=uExp;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(.4545));}`;
const FIELD = `
uniform vec3 uCrop[3];uniform vec3 uGrass;
vec3 field(vec2 p,float px){vec2 q=vec2(p.x*.94+p.y*.34,p.y*.94-p.x*.34),g=q/vec2(6.5,4.2);g.x+=h11(floor(g.y)*7.1+3.)*.7;vec2 id=floor(g),f=fract(g);float h=h21(id);
 vec3 c=h<.36?uCrop[0]:h<.66?uCrop[1]:h<.86?uCrop[2]:uGrass;float a=h21(id+9.)>.5?q.x:q.y;
 c*=mix(1.,.84+.24*(sin(a*28.)*.5+.5),(1.-smoothstep(.015,.09,px))*step(h,.86));c*=.86+.28*ns(p*1.3)*mix(1.,.6,smoothstep(.05,.4,px));
 float e=min(min(f.x,1.-f.x)*6.5,min(f.y,1.-f.y)*4.2);return mix(mix(uGrass,vec3(.3,.22,.12),.4)*.8,c,mix(smoothstep(.02,.09,e),1.,smoothstep(.04,.5,px)*.75));}`;

const SH = G.SH = {};
SH.city = [H + `
layout(location=0)in vec4 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aC;layout(location=3)in vec2 aU;layout(location=4)in vec4 aI;
uniform mat4 uVP,uSVP;uniform vec3 uOrg;uniform float uTime,uWind;
out vec3 vW,vN,vC,vS;out vec2 vU;out float vB;flat out ivec4 vI;flat out int vM;
void main(){vec3 p=aP.xyz/1024.+uOrg;if(aN.w>0.){float h=p.x*1.7+p.z*1.3;p.x+=sin(uTime*1.7+h)*.016*aN.w*uWind;p.z+=cos(uTime*1.3+h*1.4)*.012*aN.w*uWind;}
 vW=p;vN=aN.xyz;vC=aC.rgb*aC.rgb;vM=int(aC.a*255.+.5);vU=aU/256.;vI=ivec4(aI+.5);vB=p.y-aP.w/1024.;vS=(uSVP*vec4(p+aN.xyz*.02,1.)).xyz*.5+.5;gl_Position=uVP*vec4(p,1.);}`,
H + NOISE + LIGHT + FIELD + `
in vec3 vW,vN,vC,vS;in vec2 vU;in float vB;flat in ivec4 vI;flat in int vM;out vec4 o;
uniform sampler2DShadow uShadow;uniform sampler2D uLight,uAO,uTile,uOverT,uMask;
uniform float uShOn,uLit,uShops,uOver,uZoneV,uHour,uLevel,uDetail,uHaze;uniform int uFest;uniform vec4 uSel,uGhost;uniform vec2 uBloom;uniform vec3 uLeafT;uniform float uShPx;
float shade(){if(uShOn<.5)return 1.;vec3 s=vS;if(s.x<.0||s.y<.0||s.x>1.||s.y>1.||s.z>1.)return 1.;s.z-=.0012;
 float a=texture(uShadow,s);if(uShOn>1.5){a+=texture(uShadow,s+vec3(uShPx,uShPx*.4,0.))+texture(uShadow,s+vec3(-uShPx*.4,uShPx,0.))+texture(uShadow,s+vec3(-uShPx,-uShPx*.4,0.));a*=.25;}
 float e=max(abs(s.x-.5),abs(s.y-.5));return mix(a,1.,smoothstep(.44,.5,e));}
vec3 em=vec3(0);float spec=0.;
const vec3 WARM=vec3(1.,.62,.26),TUBE=vec3(.72,.88,1.);
vec3 lamp(float h){return h<.56?WARM:h<.9?TUBE:vec3(1.,.45,.5);}
float box(vec2 f,vec2 a,vec2 b,vec2 w){vec2 s=smoothstep(a-w,a+w,f)*smoothstep(b+w,b-w,f);return s.x*s.y;}
/* rows of windows. k: 0 homes, 1 balconies, 2 arches, 3 glass towers */
vec3 windows(vec3 c,int k,float on){vec2 u=vU,id=floor(u),f=fract(u),w=fwidth(u)*.7+.001;float far=smoothstep(.3,.8,max(w.x,w.y)*1.4),sd=float(vI.z),h=h21(id+sd*vec2(1.37,2.71)),h2=fract(h*57.31),h3=fract(h*191.7);
 vec3 sky=mix(uSkyC,uFogC,.4),gl=mix(vec3(.02,.03,.04),sky*.55,.25+.5*f.y*h3);float m,avg;
 if(k==3){m=box(f,vec2(.05,.09),vec2(.95,.97),w);avg=.8;gl=mix(vec3(.02,.05,.07),sky*(.5+.45*h3),.35+.35*smoothstep(0.,14.,u.y))*mix(vec3(1),vC*1.6,.6);spec=max(spec,m*.8);}
 else if(k==1){float d=box(f,vec2(.12,.34),vec2(.88,.9),w);m=d;avg=.42;float r=step(f.y,.32)*step(.06,f.x)*step(f.x,.94);c*=mix(1.,.8,far*.4);c=mix(c,c*vec3(1.12,1.1,1.06),r*(1.-far));c=mix(c,c*.45,box(f,vec2(.08,.3),vec2(.92,.36),w)*(1.-far));gl*=.75;}
 else if(k==2){vec2 q=f-vec2(.5,.52);q.x*=1.05;float a=q.y>0.?length(vec2(q.x*1.12,q.y*.9)):abs(q.x);m=(1.-smoothstep(.22-w.x,.22+w.x,a))*smoothstep(.16,.18,f.y);float fr=(1.-smoothstep(.3-w.x,.3+w.x,a))*smoothstep(.1,.12,f.y);avg=.3;c=mix(c,vec3(.78,.7,.56),(fr-m)*.75*(1.-far));}
 else{float bl=step(.86,h3);m=box(f,vec2(.27,.32),vec2(.73,.78),w)*(1.-bl);avg=.22;float ch=box(f,vec2(.2,.79),vec2(.8,.86),w)*(1.-bl);c=mix(c,c*1.18+.02,ch*(1.-far));c*=1.-.35*box(f,vec2(.2,.7),vec2(.8,.79),w)*(1.-far)*(1.-bl);float fr=box(f,vec2(.23,.28),vec2(.77,.82),w)*(1.-bl);c=mix(c,mix(vec3(.75),vec3(.2,.32,.36),step(.5,h2)),(fr-m)*.6*(1.-far));}
 if(k!=3&&h2>.62&&m>.01){vec3 cu=mix(vec3(.5,.16,.14),vec3(.18,.3,.42),step(.8,h2));gl=mix(gl,cu*.4,.5*step(f.x,.5));}
 float lit=on*step(h2,uLit)*(vU.y<0.?0.:1.);vec3 l=k==3?mix(TUBE,WARM,step(.7,h3)):lamp(h3);
 em+=mix(m*lit*l*(.55+.5*h)*(1.-.4*f.y),avg*uLit*on*mix(TUBE,WARM,.6)*.62,far)*uNight*(k==3?.62:1.4);
 return mix(mix(c,gl,m),mix(c,gl,avg),far);}
vec3 shopfront(vec3 c,float on){if(vU.y>1.02)return windows(c,0,on);vec2 u=vU,f=vec2(fract(u.x),u.y),w=fwidth(u)*.7+.001;float id=floor(u.x),sd=float(vI.z),h=h21(vec2(id,sd)),far=smoothstep(.3,.8,w.x*2.);
 float m=box(f,vec2(.05,-.1),vec2(.95,.74),w);float shut=step(1.-uShops,fract(h*13.7)*.98+.01);
 vec2 g=floor(vec2(f.x*7.,f.y*6.));float q=h21(g+vec2(id*7.,sd));vec3 goods=mix(vec3(.05,.035,.025),vec3(.2+.6*fract(q*7.),.15+.45*fract(q*13.),.1+.4*fract(q*29.)),step(.35,q)*step(f.y,.6));goods*=.45+.4*f.y;
 vec3 sh=vec3(.24,.27,.28)*(.8+.25*sin(f.y*70.));vec3 s=mix(goods,sh,shut);em+=m*(1.-shut)*on*mix(TUBE,WARM,step(.5,h))*(goods*3.+.12)*max(uNight,.12)*1.3*mix(1.,.8,far);return mix(c*.92,s,m);}
/* painted signboards: a head-line with strokes hanging from it */
vec3 signs(vec3 c,float on){float sd=float(vI.z);vec2 u=vU,w=fwidth(u);float id=floor(u.x),h=h21(vec2(id,sd)),x=fract(u.x),y=u.y,far=smoothstep(.4,1.2,w.x*2.);
 vec3 bg=c,ink=dot(c,vec3(.3,.6,.1))>.32?vec3(.05,.05,.12):h11(sd)>.5?vec3(.95,.9,.75):vec3(.98,.78,.12);float t=step(.66,y)*step(y,.76)*step(.06,fract((id+x)/4.7+h11(sd+3.)));
 float h5=fract(h*37.7),h6=fract(h*91.3),h7=fract(h*13.9);float a=step(abs(x-(h5<.3?.3:.74)),.075)*step(h6<.2?.4:.18,y)*step(y,.7),b=step(abs(length(vec2((x-.4)*1.15,y-(h7<.4?.38:.48)))-.15),.052)*step(.35,h5)*(h6<.4?step(x,.46):1.),d=step(abs(y-.44-(h7-.5)*.9*(x-.4)),.045)*step(.14,x)*step(x,.72)*step(h6,.6);d=max(d,step(abs(x-.42),.06)*step(.78,y)*step(y,.93)*step(.8,h7));
 float m=clamp(t+(a+b+d)*step(.1,h),0.,1.)*step(.12,h+t);m*=1.-far;float e=step(.06,y)*step(y,.94);bg=mix(ink*.8,bg,e);vec3 r=mix(bg,ink,m);r=mix(r,mix(bg,ink,.3),far);
 em+=r*on*uNight*uShops*(h11(sd+id*0.)>.3?1.5:.6);return r;}
void main(){
 vec3 N=normalize(vN),c=vC;vec4 T=texelFetch(uTile,vI.xy,0);float on=step(.5,T.r),ao=1.;int fl=vI.w;vec2 P=vW.xz;float px=fwidth(P.x)+fwidth(P.y);bool ground=false;
 if(vM==1)c=windows(c,0,on);
 else if(vM==14)c=windows(c,1,on);
 else if(vM==24)c=windows(c,2,on);
 else if(vM==4)c=windows(c,3,on);
 else if(vM==5){float s=abs(N.x)>.5?P.y:P.x,k=1.-smoothstep(.004,.016,px);float r=floor(vW.y*44.);vec2 b=vec2(s*20.+mod(r,2.)*.5,vW.y*44.);vec2 bf=fract(b);float g=max(step(bf.x,.08),step(bf.y,.14));c*=mix(1.,mix(.86+.28*h21(floor(b)),.62,g),k)*(.9+.2*ns(vec2(s,vW.y)*3.));if(vU.x>.01||vU.y>.01)c=windows(c,0,on);}
 else if(vM==2)c=shopfront(c,on);
 else if(vM==3)c=signs(c,on);
 else if(vM==6){c*=mix(1.,.86+.2*(sin((vU.x)*120.)*.5+.5),1.-smoothstep(.01,.04,px));c=mix(c,vec3(.2,.075,.03),smoothstep(.58,.8,ns(P*5.+vW.y*7.))*.5);spec=.12;}
 else if(vM==7){float k=vU.x,n=ns(P*13.+vW.y*17.);c*=uLeafT*(.72+.56*n);if(k>1.5&&k<2.5)c=mix(c,vec3(.72,.07,.02),uBloom.x*smoothstep(.36,.6,n));if(k>2.5)c=mix(c,vec3(.85,.55,.02),uBloom.y*smoothstep(.3,.56,n));}
 else if(vM==8){float u=vU.x,v=vU.y,a=abs(u),w=fwidth(u)*.8+.0006;int k=fl&3;bool j=(fl&8)!=0&&(fl&32)==0,jt=(fl&32)!=0;ground=true;c*=.86+.22*ns(P*7.)+.05*ns(P*31.);c*=1.-.1*smoothstep(.05,.0,abs(fract(a*5.)-.5));float ln=0.;vec3 lc=vec3(.72);
  if(k==1){vec2 q=P*9.;q.x+=mod(floor(q.y),2.)*.5;vec2 qf=fract(q);c=mix(c*(.88+.2*h21(floor(q))),c*.7,max(step(qf.x,.07),step(qf.y,.07))*(1.-smoothstep(.02,.07,px)));}
  if(k==2){float d=step(fract(v*4.),.55);ln=(1.-smoothstep(.007-w,.007+w,a))*d*(j?step(v,.32):1.);}
  if(k==3){ln=(1.-smoothstep(.006,.006+w*2.,abs(a-.385)))+(1.-smoothstep(.006,.006+w*2.,abs(a-.21)))*step(fract(v*4.),.5)*(j?step(v,.3):1.);float y=(fl&64)!=0?0.:1.-smoothstep(.006,.006+w*2.,abs(a-.035));if(y>ln){ln=y;lc=vec3(.8,.55,.04);}if(j&&v>.3)ln*=step(a,.3)*0.;}
  if(j&&k>1){float z=step(.05,v)*step(v,.16)*step(fract(u*15.),.5);ln=max(ln,z*.9);float st=step(.18,v)*step(v,.2);ln=max(ln,st*step(0.,u)*.8);if(v>.4)ln=0.;}
  if(jt)ln*=(k==3&&a<.06&&(fl&64)==0)?1.:0.;
  c=mix(c,lc,clamp(ln,0.,1.)*.82*(1.-smoothstep(.05,.2,px)));spec=uWet*.9+.04;}
 else if(vM==15){float a=abs(vU.x),v=vU.y;ground=true;c*=.75+.5*ns(P*26.);float s=step(fract(v*10.),.38)*step(a,.15);if((fl&1)==0)c=mix(c,vec3(.34,.31,.27),s*(1.-smoothstep(.03,.12,px)));else c=vec3(.13,.13,.135);float r=1.-smoothstep(.011,.018+px*.5,abs(a-.088));c=mix(c,vec3(.42,.44,.46),r);spec=r*.7;}
 else if(vM==9){ground=true;vec2 q=abs(fract(P*8.)-.5);c*=mix(1.,.8,step(.46,max(q.x,q.y))*(1.-smoothstep(.02,.08,px)))*(.88+.24*ns(P*4.));spec=uWet*.4;}
 else if(vM==10){ground=true;c=field(P,px);float n=ns(P*2.3)*.5+ns(P*7.)*.25,mk=texture(uMask,P/128.).r;vec3 du=vec3(.47,.36,.215)*(.8+.42*ns(P*3.3)*ns(P*11.+4.)+.12*ns(P*.8));du=mix(du,uGrass*1.05,smoothstep(.55,.8,ns(P*1.7+7.))*.5);
  c=mix(c,du,smoothstep(.34,.6,mk+(n-.37)*.34));vec3 sa=vec3(.58,.46,.29)*(.84+.3*ns(P*2.1));c=mix(sa,c,smoothstep(1.7,3.6,vU.x+(n-.37)*2.4));spec=uWet*.14;c*=mix(.5,1.,smoothstep(uLevel-.01,uLevel+.07,vW.y));}
 else if(vM==18){ground=true;c*=.82+.32*ns(P*3.3)*ns(P*11.+4.)+.1*ns(P*.8);c=mix(c,uGrass*1.1,smoothstep(.56,.78,ns(P*1.7+7.))*.5*step(.02,vW.y));c*=mix(.45,1.,smoothstep(uLevel-.01,uLevel+.07,vW.y));spec=uWet*.3;}
 else if(vM==19){ground=true;c*=mix(vec3(1),uLeafT,.6)*(.8+.36*ns(P*6.))*(1.+.07*sign(sin(P.x*24.)));}
 else if(vM==20){ground=true;float n=h21(floor(P*46.));c=mix(vec3(.07,.17,.03),mix(c,c.brg,step(.7,n)*.4),step(.4,n));}
 else if(vM==21){float s=vU.x;ground=true;if(fl==2){float q=s*7.5,f=fract(q),w=fwidth(q);float r=1.-smoothstep(.22,.22+w,f);c=mix(c*(.94+.14*h11(floor(q))),c*.5,r*(1.-smoothstep(.4,1.,w)));c=mix(c,vec3(.72,.62,.5),step(f,.32)*step(.22,f)*.5*(1.-smoothstep(.4,1.,w)));c*=.9+.2*ns(P*8.);
   vec2 g=P*7.,gi=floor(g);float hh=h21(gi);if(hh<.42&&s<.95&&vW.y>uLevel){float d=length(fract(g)-.5-.25*(vec2(h21(gi+3.),h21(gi+7.))-.5));em+=vec3(1.,.5,.12)*(smoothstep(.16,.0,d)*2.6+smoothstep(.5,.0,d)*.5)*uNight*(.8+.2*sin(uTime*7.+hh*90.));}}
  else{vec2 q=fract(vec2(s*5.,(P.x-P.y)*3.));c*=mix(1.,.72,max(step(q.x,.08),step(q.y,.06)))*(.85+.3*ns(P*7.));}
  c*=mix(.4,1.,smoothstep(uLevel-.01,uLevel+.06,vW.y));}
 else if(vM==22){float n=ns(P*9.+uTime*.35)+ns(P*17.-uTime*.5);c=c*(.55+.3*n)+uSkyC*.18;spec=.9;ground=true;}
 else if(vM==11){em+=c*(uNight*on*2.6+.04);}
 else if(vM==23){em+=mix(c,c.gbr,.5+.5*sin(uTime*.7+vU.x*1.6))*uNight*on*2.4;c*=.7;}
 else if(vM==12){vec2 q=abs(fract(vU*vec2(4.,5.))-.5);c=mix(vec3(.012,.03,.075),vec3(.25,.3,.36),step(.46,max(q.x,q.y))*(1.-smoothstep(.02,.06,px)));spec=.8;}
 else if(vM==13){if(uFest>0&&on>.5){float x=vU.x*(uFest==1?15.:12.),i=floor(x),far=smoothstep(.02,.07,px);float d=length(vec2(fract(x)-.5,(vU.y-.5)*.8));vec3 l=uFest==1?vec3(1.,.5,.13):uFest==4?(mod(i,3.)<.5?vec3(1.,.4,.06):mod(i,3.)<1.5?vec3(.9,.9,.85):vec3(.1,.75,.2)):uFest==5?(mod(i,2.)<.5?vec3(.1,.8,.3):vec3(1.,.75,.3)):(mod(i,3.)<.5?vec3(1.,.15,.12):mod(i,3.)<1.5?vec3(.2,.8,.25):vec3(1.,.7,.2));float fk=uFest==1?.8+.2*sin(uTime*8.+i*5.):.55+.45*step(0.,sin(uTime*2.+i*2.1));em+=l*uNight*mix(smoothstep(.45,.05,d)*3.2*fk,1.,far);}}
 else if(vM==16){vec2 p=vec2(fract(vU.x),fract(vU.y/1.3334))-.5;float r=length(p);vec3 d=mix(vec3(.9,.86,.76),vec3(.12),step(.36,r)*step(r,.42));float an=atan(p.x,p.y);d=mix(d,vec3(.1),step(.27,r)*step(r,.34)*step(abs(fract(an/.5236+.5)-.5),.12));float a1=uHour/12.*6.2832,a2=fract(uHour)*6.2832;vec2 e1=vec2(sin(a1),cos(a1)),e2=vec2(sin(a2),cos(a2));
  float h1=step(abs(dot(p,vec2(e1.y,-e1.x))),.035)*step(0.,dot(p,e1))*step(r,.19),h2=step(abs(dot(p,vec2(e2.y,-e2.x))),.022)*step(0.,dot(p,e2))*step(r,.3);d=mix(d,vec3(.05),max(h1,h2));c=mix(c,d,step(r,.42));em+=c*step(r,.42)*uNight*on*.9;}
 else if(vM==17){c=mix(c,vec3(.86,.83,.76),step(.5,fract(vU.x*.5)));c*=.9+.1*vU.y;}
 if((fl&1)==1&&vM!=8&&vM!=15&&vM!=21&&!ground){float g=dot(c,vec3(.33));c=mix(c,vec3(g)*vec3(.8,.78,.7),.55)*(.55+.4*ns(P*4.+vW.y*3.));em*=.0;}
 if((fl&2)==2&&!ground&&vM!=21){c*=.2+.2*ns(P*6.+vW.y*4.);em*=.1;}
 if(ground){ao=texture(uAO,P/128.).r;float z=T.g*255.;if(vM==18||vM==10){ivec2 ti=ivec2(P);vec4 t2=texelFetch(uTile,ti,0);z=floor(t2.g*255.+.5);if(z>.5&&z<3.5){vec3 zc=z<1.5?vec3(.1,.42,.36):z<2.5?vec3(.86,.44,.05):vec3(.45,.13,.08);vec2 q=fract(P);float bd=1.-box(q,vec2(.06),vec2(.94),vec2(px*.6));float hs=step(.5,fract((P.x+P.y)*3.));c=mix(c,zc,mix(.16+bd*.42,.42+.16*hs+bd*.4,uZoneV));}}}
 else ao=mix(1.,texture(uAO,P/128.).r,.35*exp(-max(vB,0.)*3.));
 c*=1.-uWet*.28*(ground?1.:.4);
 if(uOver>0.){vec2 oq=ground?P:vec2(vI.xy)+.5;vec4 ov=texture(uOverT,vec2(oq.x/128.,(clamp(oq.y,.5,127.5)+((fl&128)!=0?128.:0.))/256.));float g=dot(c,vec3(.3,.55,.15));c=mix(c,vec3(g*.5+.17),uOver*.9);c=mix(c,ov.rgb*ov.rgb*(.55+g*.6),uOver*ov.a);em*=1.-uOver*.8;}
 float ndl=max(dot(N,uSun),0.),s=ndl>0.?shade():0.;if(vM==7){ndl=ndl*.75+.22;s=max(s,.25);}
 vec3 amb=mix(uGndC,uSkyC,N.y*.5+.5)*ao;vec3 L=amb+uSunC*ndl*s*mix(1.,ao,.35);
 vec3 lm=texture(uLight,(P+N.xz*.6)/128.).rgb;lm*=lm;L+=lm*1.5*uNight*exp(-max(vB,0.)*1.3)*(N.y*.2+.8);
 vec3 r=c*L+em;
 if(spec>0.){vec3 V=normalize(uEye-vW),HV=normalize(V+uSun),RN=N;if(ground&&uWet>.02)RN=normalize(N+vec3(ns(P*9.+uTime)-.5,0.,ns(P*9.-uTime)-.5)*.12);float fr=.04+.5*pow(clamp(1.-dot(RN,V),0.,1.),4.);r+=spec*(uSunC*s*pow(max(dot(RN,HV),0.),70.)*.9+mix(uFogC,uZen,.5)*fr);if(ground)r+=lm*uNight*spec*uWet*1.2*(.6+.8*ns(P*5.));}
 if(uSel.z>0.){vec2 a=uSel.xy,b=a+uSel.zw;bool me=ground?(P.x>a.x-.04&&P.y>a.y-.04&&P.x<b.x+.04&&P.y<b.y+.04):(float(vI.x)==a.x&&float(vI.y)==a.y);if(me){float k=.5+.5*sin(uTime*4.);r=mix(r,r*1.25+vec3(.32,.24,.04),.35+.3*k);}}
 r=fogIt(r,vW);r=tone(r);
 if(uGhost.a>0.){o=vec4(mix(r,uGhost.rgb,.42),uGhost.a);return;}o=vec4(r,1.);}`];

SH.depth = [H + `layout(location=0)in vec4 aP;layout(location=1)in vec4 aN;uniform mat4 uVP;uniform vec3 uOrg;uniform float uTime,uWind;void main(){vec3 p=aP.xyz/1024.+uOrg;if(aN.w>0.){float h=p.x*1.7+p.z*1.3;p.x+=sin(uTime*1.7+h)*.016*aN.w*uWind;}gl_Position=uVP*vec4(p,1.);}`, H + `void main(){}`];

/* Moving things: vehicles, people, animals */
SH.inst = [H + `
layout(location=0)in vec4 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aC;layout(location=5)in vec4 iP;layout(location=6)in vec4 iC;
uniform mat4 uVP,uSVP;uniform float uTime;uniform float uTilt;out vec3 vW,vN,vC,vS;flat out int vM;out float vK;
void main(){vec3 p=aP.xyz/1024.,n=aN.xyz;int m=int(aC.a*255.+.5);float ph=iC.a*6.2832;
 if(m==4){float s=sin(uTime*9.+ph)*aN.w;p.z+=s*.05*(p.x>0.?1.:-1.);}if(m==5){float s=sin(uTime*5.+ph);p.y+=abs(p.x)*s*.7;}
 float c=cos(iP.w),q=sin(iP.w);p=vec3(p.x*c+p.z*q,p.y,-p.x*q+p.z*c);n=vec3(n.x*c+n.z*q,n.y,-n.x*q+n.z*c);p+=iP.xyz;vW=p;vN=n;vec3 k=aC.rgb*aC.rgb;vC=m==1||m==4&&aC.r>.9?k*iC.rgb*iC.rgb*1.15:k;vM=m;vK=aC.a;vS=(uSVP*vec4(p+n*.01,1.)).xyz*.5+.5;gl_Position=uVP*vec4(p,1.);}`,
H + NOISE + LIGHT + `in vec3 vW,vN,vC,vS;flat in int vM;in float vK;out vec4 o;uniform sampler2DShadow uShadow;uniform sampler2D uLight;uniform float uShOn;
void main(){vec3 N=normalize(vN);float s=1.;if(uShOn>.5&&vS.x>0.&&vS.y>0.&&vS.x<1.&&vS.y<1.)s=texture(uShadow,vS-vec3(0,0,.0015));vec3 lm=texture(uLight,vW.xz/128.).rgb;lm*=lm;
 vec3 c=vC*(mix(uGndC,uSkyC,N.y*.5+.5)+uSunC*max(dot(N,uSun),0.)*s+lm*2.*uNight);if(vM==2)c+=vC*(.25+uNight*4.);if(vM==3)c+=vC*(.2+uNight*2.4);if(vM==6)c+=vC*uNight*1.1;
 vec3 V=normalize(uEye-vW);c+=uSunC*s*pow(max(dot(N,normalize(V+uSun)),0.),40.)*.12;o=vec4(tone(fogIt(c,vW)),1.);}`];
SH.instD = [H + `layout(location=0)in vec4 aP;layout(location=5)in vec4 iP;uniform mat4 uVP;void main(){vec3 p=aP.xyz/1024.;float c=cos(iP.w),q=sin(iP.w);p=vec3(p.x*c+p.z*q,p.y,-p.x*q+p.z*c)+iP.xyz;gl_Position=uVP*vec4(p,1.);}`, H + `void main(){}`];

/* The Ganga, the lake, and flood water */
SH.water = [H + `layout(location=0)in vec4 aP;uniform mat4 uVP;uniform float uLevel,uLake;out vec3 vW;out float vD;flat out int vL;void main(){float y=aP.w>.5?uLake:uLevel;vL=aP.w>.5?1:0;vW=vec3(aP.x,y,aP.z);vD=y-aP.y;gl_Position=uVP*vec4(vW,1.);}`,
H + NOISE + LIGHT + `in vec3 vW;in float vD;flat in int vL;out vec4 o;uniform sampler2D uLight,uTile;uniform float uHealth,uOver;uniform vec2 uFlow;uniform float uRain;
void main(){if(vD<.0)discard;vec2 P=vW.xz;ivec2 ti=ivec2(clamp(P,vec2(0),vec2(127.9)));float land=vL==1?0.:step(.5,texelFetch(uTile,ti,0).a);float fd=texture(uTile,P/128.).b;float a=smoothstep(.0,.05,vD);if(land>.5){a*=smoothstep(.3,.8,fd);if(a<.02)discard;}
 vec2 fl=vL==1?vec2(.05,.03):uFlow;float t=uTime*.16;vec2 q=P*vec2(1.)-fl*uTime*.22;float n1=ns(q*2.1),n2=ns(q*5.3+vec2(t,-t)),n3=ns(P*13.-fl*uTime*.9),px=fwidth(P.x)+fwidth(P.y);
 float k=1.-smoothstep(.05,.35,px);vec3 N=normalize(vec3((n1-.5)*.08+(n2-.5)*.16*k+(n3-.5)*.18*k,1.,(ns(q*2.3+9.)-.5)*.08+(ns(q*5.1+5.)-.5)*.16*k+(ns(P*12.+3.-fl*uTime*.8)-.5)*.14*k));
 float h=vL==1?.72:uHealth;vec3 bad=vec3(.034,.027,.016),mid=vec3(.115,.105,.05),good=vec3(.02,.125,.13);vec3 c=h<.5?mix(bad,mid,smoothstep(.08,.5,h)):mix(mid,good,smoothstep(.5,.86,h));
 float shal=exp(-vD*mix(9.,4.5,h));c=mix(c,mix(vec3(.12,.09,.05),vec3(.26,.28,.17),h),shal*.75);c=mix(c,vec3(.17,.12,.062),.72*(1.-float(vL))*smoothstep(.12,.95,texture(uTile,P/128.).a));
 float sc=smoothstep(.4,.05,h)*(1.-float(vL));vec2 al=vec2(dot(q,uFlow)*.42,dot(q,vec2(-uFlow.y,uFlow.x))*1.5);float f1=ns(al*1.5+ns(al*2.6)*1.1);c=mix(c,vec3(.20,.19,.15),smoothstep(.6,.86,f1)*sc*.55);c=mix(c,vec3(.018,.026,.012),smoothstep(.5,.8,ns(al*.6+20.))*sc*.7);c=mix(c,c*1.35,smoothstep(.45,.8,ns(al*.8+uTime*.01))*(1.-sc)*.5);
 vec3 V=normalize(uEye-vW);float fr=.03+.62*pow(clamp(1.-dot(N,V),0.,1.),4.);vec3 L=uSkyC*.9+uSunC*.5*max(uSun.y,0.);vec3 r=c*L;vec3 R=reflect(-V,N);r=mix(r,mix(uFogC,uZen,smoothstep(0.,.6,R.y)),fr*mix(.45,1.,h));
 float gl=pow(max(dot(R,uSun),0.),mix(60.,260.,k));r+=uSunC*min(gl,.8)*(.3+.5*h)*smoothstep(.45,.62,n3)*mix(.55,1.,1.-k);
 vec3 lm=vec3(0);for(int i=1;i<5;i++){vec3 s=texture(uLight,(P+N.xz*5.+normalize(vec2(vW.x-uEye.x,vW.z-uEye.z)+.001)*float(i)*1.1)/128.).rgb;lm+=s*s;}r+=lm*.34*uNight*(.5+n2);
 float foam=smoothstep(.035,.0,vD-.012*n2)*.35;r+=foam*(uSkyC+uSunC*.4)*.5;if(uRain>.05){vec2 rp=P*15.,ri=floor(rp);float rh=h21(ri+floor(uTime*7.)*3.1),rl=length(fract(rp)-.5);r+=step(.94,rh)*smoothstep(.09,.0,abs(rl-fract(uTime*7.)*.42))*uSkyC*.28*uRain*k;}
 if(uOver>0.)r=mix(r,vec3(dot(r,vec3(.33)))*.6+.05,uOver*.7);o=vec4(tone(fogIt(r,vW)),a*mix(.97,.86,h*shal));}`];

/* Countryside beyond the map */
SH.far = [H + `layout(location=0)in vec2 aP;uniform mat4 uVP;out vec3 vW;void main(){vW=vec3(aP.x,-.03,aP.y);gl_Position=uVP*vec4(vW,1.);}`,
H + NOISE + LIGHT + FIELD + `in vec3 vW;out vec4 o;uniform sampler2D uRiv;uniform vec4 uRay[4];uniform float uHealth,uOver;uniform vec2 uFlow;
void main(){vec2 P=vW.xz;if(P.x>.0&&P.y>.0&&P.x<128.&&P.y<128.)discard;float px=fwidth(P.x)+fwidth(P.y);vec3 c=field(P,px);
 float tn=ns(P*.45+3.)*.6+ns(P*1.7)*.4;c=mix(c,vec3(.035,.075,.02),smoothstep(.62,.7,tn)*.8);
 float vl=ns(P*.21+40.);if(vl>.74){vec2 g=floor(P*1.6);float h=h21(g);vec2 f=fract(P*1.6);if(h>.45)c=mix(c,mix(vec3(.5,.4,.28),vec3(.6,.5,.42),h),step(.2,f.x)*step(.2,f.y)*step(f.x,.8)*step(f.y,.8)*(1.-smoothstep(.3,1.2,px)));}
 for(int i=0;i<4;i++){vec4 r=uRay[i];if(r.z==0.&&r.w==0.)continue;vec2 d=P-r.xy;float s=dot(d,r.zw),l=abs(d.x*r.w-d.y*r.z);if(s>0.){bool rd=i<2;float w=rd?.42:.2;c=mix(c,rd?vec3(.09):vec3(.27,.24,.2),1.-smoothstep(w,w+px,l));}}
 vec2 u=(P+128.)/384.;float sd=99.;if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.)sd=texture(uRiv,u).r*32.-8.;vec3 L=uSkyC+uSunC*max(uSun.y,0.)*.9;c*=L;
 if(sd<4.){vec3 s=vec3(.62,.51,.33)*L;c=mix(s,c,smoothstep(.8,3.5,sd));float h=uHealth;vec3 w=h<.5?mix(vec3(.034,.027,.016),vec3(.115,.105,.05),smoothstep(.08,.5,h)):mix(vec3(.115,.105,.05),vec3(.02,.125,.13),smoothstep(.5,.86,h));vec3 V=normalize(uEye-vW);w=w*L+mix(uFogC,uZen,.3)*(.05+.5*pow(clamp(1.-V.y,0.,1.),4.));c=mix(w,c,smoothstep(-.1,.15+px*.3,sd));}
 if(uOver>0.)c=mix(c,vec3(dot(c,vec3(.33)))*.8,uOver*.8);c*=mix(.82,1.,smoothstep(0.,2.,max(max(-P.x,P.x-128.),max(-P.y,P.y-128.))));o=vec4(tone(fogIt(c,vW)),1.);}`];

SH.sky = [H + `out vec2 vP;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;vP=p;gl_Position=vec4(p,1.,1.);}`,
H + NOISE + LIGHT + `in vec2 vP;out vec4 o;uniform mat4 uIVP;uniform float uCloud;
void main(){vec4 a=uIVP*vec4(vP,1.,1.);vec3 d=normalize(a.xyz/a.w-uEye);float y=max(d.y,0.);vec3 c=mix(uFogC,uZen,1.-exp(-y*3.4));float s=max(dot(d,uSun),0.);c+=uSunC*(pow(s,7.)*.13+pow(s,900.)*4.*(1.-uNight));
 if(y>.01){vec2 p=d.xz/(d.y+.12)*2.2+uTime*.006;float n=ns(p)*.55+ns(p*2.3)*.3+ns(p*5.1)*.15;float k=smoothstep(.62-uCloud*.42,.86-uCloud*.2,n)*smoothstep(.01,.2,y);c=mix(c,(uSkyC*1.1+uSunC*.34)*mix(1.,.55,uCloud),k*.8);
  vec2 g=floor(d.xz/(d.y+.3)*130.);float st=step(.9972,h21(g))*uNight*(1.-k)*smoothstep(.02,.3,y);c+=st*(.5+.5*sin(uTime*2.+g.x))*.7;}o=vec4(tone(c),1.);}`];

/* Soft glows, smoke, sparks, headlight pools */
SH.puff = [H + `layout(location=0)in vec2 aP;layout(location=5)in vec4 iP;layout(location=6)in vec4 iC;layout(location=7)in vec4 iS;uniform mat4 uVP;uniform vec3 uR,uU;out vec2 vQ;out vec4 vC;out vec3 vW;flat out float vT;
void main(){vQ=aP;vC=iC;vT=iS.w;vec3 p=iP.xyz;if(iS.z>.5){float c=cos(iS.y),s=sin(iS.y);vec2 q=vec2(aP.x*.55,aP.y+.75)*iP.w;p+=vec3(q.x*c+q.y*s,.0,-q.x*s+q.y*c);}else{float k=iS.x==0.?1.:iS.x;p+=(uR*aP.x+uU*aP.y*k)*iP.w;}vW=p;gl_Position=uVP*vec4(p,1.);}`,
H + LIGHT + `in vec2 vQ;in vec4 vC;in vec3 vW;flat in float vT;out vec4 o;uniform float uAdd;
void main(){float d=length(vQ);if(vT>.5){vec2 q=vQ;float k=abs(q.x)+abs(q.y);if(vT<1.5){if(k>1.)discard;vec3 c=vC.rgb*(q.x*q.y>0.?1.:.72);float t=step(abs(q.x),.04);c=mix(c,vec3(.9),t*.6);vec3 L=uSkyC+uSunC*.7;o=vec4(tone(fogIt(c*c*L,vW)),vC.a);return;}}
 if(d>1.)discard;float a=vC.a*(1.-d)*(1.-d);if(uAdd>.5)o=vec4(vC.rgb*a,0.);else o=vec4(tone(fogIt(vC.rgb*(uSkyC+uSunC*.55),vW)),min(1.,a*1.7));}`];

SH.rain = [H + `uniform mat4 uVP;uniform vec3 uC,uR;uniform float uTime,uS;out float vA;
float h(float n){return fract(sin(n*91.345)*47453.5453);}
void main(){int i=gl_InstanceID,k=gl_VertexID;float f=float(i);vec3 p=vec3(h(f),h(f+.37),h(f+.71));p.y=fract(p.y-uTime*(.9+.3*h(f+.5)));p.xz=fract(p.xz-uC.xz/uS+vec2(p.y*.08,0.));vec3 w=vec3((p.x-.5)*uS+uC.x,uC.y+p.y*uS*.62,(p.z-.5)*uS+uC.z);float t=float(k>>1),s=float(k&1)-.5;w+=vec3(-.03,1.,0.)*t*uS*.022+uR*s*uS*.0007;vA=.5-t*.35;gl_Position=uVP*vec4(w,1.);}`,
H + `in float vA;out vec4 o;uniform vec3 uCol;void main(){o=vec4(uCol,vA);}`];

/* Tile previews drawn over the ground */
SH.tile = [H + `layout(location=0)in vec3 aP;layout(location=1)in vec4 aC;uniform mat4 uVP;out vec4 vC;void main(){vC=aC;gl_Position=uVP*vec4(aP,1.);}`, H + `in vec4 vC;out vec4 o;void main(){o=vec4(vC.rgb*vC.a,vC.a);}`];
})();
