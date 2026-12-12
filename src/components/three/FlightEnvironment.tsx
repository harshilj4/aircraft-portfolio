"use client";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, useTexture } from "@react-three/drei";
import { useAppStore } from "@/stores/useAppStore";
import type { PerfProfile } from "@/lib/device";

export default function FlightEnvironment({profile}:{profile:PerfProfile}) {
  const time=useAppStore(s=>s.timeOfDay);
  const {gl}=useThree();
  const night=time==="midnight", sunset=time==="evening";
  const sunLight = useRef<THREE.DirectionalLight>(null!);
  const fillLight = useRef<THREE.HemisphereLight>(null!);
  const palette = useMemo(()=>({
    midnight: { sun:new THREE.Color("#b0c7e8"), sky:new THREE.Color("#8299bb"), ground:new THREE.Color("#050710"), key:2.2, fill:.65 },
    evening: { sun:new THREE.Color("#ffd2a0"), sky:new THREE.Color("#f4c9b5"), ground:new THREE.Color("#506574"), key:2, fill:.45 },
    morning: { sun:new THREE.Color("#fff4e5"), sky:new THREE.Color("#d6eafa"), ground:new THREE.Color("#506574"), key:2.4, fill:.65 },
  }),[]);
  const start = useRef(useAppStore.getState().timeOfDay);
  useFrame((_,dt)=>{
    const blend = useAppStore.getState().reducedMotion ? 1 : 1-Math.exp(-2.8*Math.min(dt,.05));
    const target = palette[time];
    sunLight.current.color.lerp(target.sun,blend);
    sunLight.current.intensity = THREE.MathUtils.lerp(sunLight.current.intensity,target.key,blend);
    fillLight.current.color.lerp(target.sky,blend);
    fillLight.current.groundColor.lerp(target.ground,blend);
    fillLight.current.intensity = THREE.MathUtils.lerp(fillLight.current.intensity,target.fill,blend);
  });
  useEffect(()=>{
    const mapping=gl.toneMapping,exposure=gl.toneMappingExposure;
    gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=night?1:sunset?1:1.05;
    return()=>{gl.toneMapping=mapping;gl.toneMappingExposure=exposure;};
  },[gl,night,sunset]);
  return <>
    <color attach="background" args={[night?"#010207":sunset?"#b37467":"#86b0cd"]}/>
    <Suspense fallback={null}>
      <Environment files={sunset?"/environments/sunset-sky.hdr":"/environments/cruise-sky.hdr"}
        background={false} environmentRotation={[0,sunset?2.1:.6,0]}
        backgroundIntensity={.75} environmentIntensity={night?.55:profile.tier==="low"?.7:.9}/>
    </Suspense>
    <Suspense fallback={null}><AtmosphereBackdrop /></Suspense>
    <directionalLight ref={sunLight} position={[-70,110,65]} intensity={palette[start.current].key} color={palette[start.current].sun}/>
    <hemisphereLight ref={fillLight} color={palette[start.current].sky} groundColor={palette[start.current].ground} intensity={palette[start.current].fill}/>
  </>;
}

function StarField({ radius }: { radius: number }) {
  const field = useRef<THREE.Points<THREE.BufferGeometry,THREE.PointsMaterial>>(null!);
  const initialOpacity = useRef(useAppStore.getState().timeOfDay === "midnight" ? .92 : 0);
  const stars = useMemo(() => {
    const geometry = new THREE.BufferGeometry(), position: number[] = [], colors: number[] = [];
    let seed = 179;
    const random = () => { seed = seed*16807 % 2147483647; return seed/2147483647; };
    for (let i=0; i<780; i++) {
      const angle = random()*Math.PI*2, y = -.94+random()*1.88, span = Math.sqrt(1-y*y);
      position.push(Math.cos(angle)*span*radius,y*radius,Math.sin(angle)*span*radius);
      const brightness = .3+Math.pow(random(),3)*.7, warm = random()>.83;
      colors.push(brightness*(warm?1:.7),brightness*.83,brightness*(warm?.72:1));
    }
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(position,3));
    geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
    return geometry;
  }, [radius]);
  useEffect(() => () => stars.dispose(), [stars]);
  useFrame((_,dt) => {
    const state = useAppStore.getState();
    const blend = state.reducedMotion ? 1 : 1-Math.exp(-2.8*Math.min(dt,.05));
    const material = field.current.material;
    material.opacity = THREE.MathUtils.lerp(material.opacity,state.timeOfDay==="midnight"?.92:0,blend);
    field.current.visible = material.opacity > .006;
  });
  return <points ref={field} geometry={stars} visible={initialOpacity.current > 0}>
    <pointsMaterial size={1.7} vertexColors sizeAttenuation={false} transparent opacity={initialOpacity.current} depthWrite={false} toneMapped={false}/>
  </points>;
}

// Two samples of the existing cloud mask; moon and atmosphere share this draw.
export function AtmosphereBackdrop({ radius = 1400, cloudDeck = false }: { radius?: number; cloudDeck?: boolean }) {
  const clouds=useTexture("/textures/sky/cloud-mask.png");
  const time = useAppStore(s=>s.timeOfDay);
  const material=useRef<THREE.ShaderMaterial>(null!);
  const uniforms=useMemo(()=>{
    const initial=useAppStore.getState().timeOfDay;
    return {
      cloudMap:{value:clouds}, nightMode:{value:initial==="midnight"?1:0},
      dayMode:{value:initial==="morning"?1:0}, drift:{value:0},
    };
  },[clouds]);
  useFrame((_,dt)=>{
    if(!material.current)return;
    const activeUniforms = material.current.uniforms;
    const reduce = useAppStore.getState().reducedMotion;
    const weight = reduce ? 1 : 1 - Math.exp(-2.8*Math.min(dt,.05));
    activeUniforms.nightMode.value += ((time==="midnight"?1:0)-activeUniforms.nightMode.value)*weight;
    activeUniforms.dayMode.value += ((time==="morning"?1:0)-activeUniforms.dayMode.value)*weight;
    if(!reduce) activeUniforms.drift.value=(activeUniforms.drift.value+Math.min(dt,.05)*.0003)%1;
  });
  return <>
  <mesh renderOrder={cloudDeck ? 170 : -10} frustumCulled={false}>
    <sphereGeometry args={[radius,24,12]}/>
    {/* Composite haze over the entire opaque airport before drawing the jet.
        A fixed depth plane would slice through buildings as the camera banked. */}
    <shaderMaterial ref={material} uniforms={uniforms} side={THREE.BackSide} depthWrite={false} toneMapped={false}
      depthTest={!cloudDeck} blending={cloudDeck ? THREE.CustomBlending : THREE.NoBlending}
      blendSrc={THREE.SrcAlphaFactor} blendDst={THREE.OneMinusSrcAlphaFactor}
      vertexShader={`varying vec3 vSky; varying vec3 ray; void main(){vSky=position;ray=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
      fragmentShader={`uniform sampler2D cloudMap; uniform float nightMode; uniform float dayMode; uniform float drift; varying vec3 vSky;
      varying vec3 ray;
      float hash2(vec2 p){
        vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float puff(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),
                   mix(hash2(i+vec2(0,1)),hash2(i+1.),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(vSky); float h=d.y+.08;
        vec3 q=vec3(d.x,d.y*.928-d.z*.372,d.y*.372+d.z*.928);
        vec2 uv=vec2(fract(atan(q.z,q.x)*.15915494+.6+drift),asin(clamp(q.y,-1.,1.))*.31830989+.5);
        float nearCloud=texture2D(cloudMap,uv).a;
        float farCloud=texture2D(cloudMap,vec2(fract(uv.x+.19),clamp(uv.y-.075,0.,1.))).a;
        float cloud=max(nearCloud,farCloud*.72);
        vec3 c=vec3(0.);
        if(nightMode>.001){
          float haze=exp(-pow((d.y+.32)*5.,2.));
          vec3 night=mix(vec3(.0005,.001,.003),vec3(.006,.011,.023),haze);
          vec3 moonDir=normalize(vec3(.5,-.065,-1.));
          float alignment=max(0.,dot(d,moonDir));
          night+=vec3(.008,.014,.025)*pow(alignment,65.);
          vec3 right=normalize(cross(moonDir,vec3(0.,1.,0.)));
          vec3 up=cross(right,moonDir);
          vec2 m=vec2(dot(d,right),dot(d,up));
          float disc=1.-smoothstep(.018,.0195,length(m));
          float shade=1.-smoothstep(.017,.019,length(m-vec2(.009,.004)));
          float moon=disc*(1.-shade)*step(.99,alignment);
          night=mix(night,vec3(.51,.60,.72),moon);
          vec3 cloudShade=mix(vec3(.004,.007,.013),vec3(.018,.027,.043),pow(alignment,7.));
          c+=mix(night,cloudShade,cloud*.55)*nightMode;
        }
        if(nightMode<.999){
          // A narrow amber horizon between blue hour above and a cool cloud sea.
          vec3 lower=vec3(.025,.035,.075),horizon=vec3(.85,.27,.075),upper=vec3(.025,.045,.14);
          vec3 dusk=mix(lower,horizon,smoothstep(-.38,-.08,h));
          dusk=mix(dusk,upper,smoothstep(-.045,.25,h));
          float sun=max(0.,dot(d,normalize(vec3(.31,.115,-1.))));
          float glow=pow(sun,32.);
          dusk+=vec3(.34,.125,.035)*glow;
          float density=smoothstep(.035,.72,cloud);
          vec3 cloudColor=mix(vec3(.07,.055,.105),vec3(.68,.27,.11),pow(sun,7.));
          float edge=clamp((farCloud-nearCloud)*4.,0.,1.)*pow(sun,10.);
          cloudColor+=vec3(.38,.21,.075)*edge;
          dusk=mix(dusk,cloudColor,density*.92);
          // The thinner distant layer catches the last light below the aircraft.
          float veil=farCloud*(1.-smoothstep(-.32,.1,h));
          dusk=mix(dusk,vec3(.18,.12,.16)+vec3(.28,.095,.025)*glow,veil*.25);
          dusk=mix(dusk,vec3(1.,.83,.51),smoothstep(.99935,.99965,sun)*(1.-density*.9));
          // Sunlit haze near the tarmac, cooler overhead, cloud shadows at altitude.
          vec3 day=mix(vec3(.97,.73,.48),vec3(.27,.55,.80),smoothstep(-.02,.28,h));
          day=mix(day,vec3(.042,.19,.39),smoothstep(.21,.77,h));
          float sunbeam=pow(sun,22.);
          float vapour=smoothstep(.012,.9,cloud);
          vec3 lit=mix(vec3(.63,.71,.81),vec3(1.,.94,.82),nearCloud);
          day=mix(day,lit,(.82-.33*sunbeam)*vapour*smoothstep(.04,.21,h));
          day+=vec3(.48,.31,.13)*sunbeam+vec3(.72,.52,.26)*pow(sun,210.);
          day=mix(day,vec3(1.,.985,.87),smoothstep(.99963,.99982,sun));
          vec3 lowerCloud=mix(vec3(.39,.55,.72),vec3(.97,.91,.82),smoothstep(.05,.75,farCloud+.2*nearCloud));
          day=mix(day,lowerCloud,1.-smoothstep(-.35,.06,h));
          float daylight = min(dayMode,1.-nightMode);
          c+=day*daylight+dusk*(1.-daylight-nightMode);
        }
        float alpha=1.;
        ${cloudDeck ? `
          // Project each view ray through two world-space cloud heights.
          // The leading edge crosses the city block by block as we fly west.
          vec3 r=normalize(ray);
          float altitude=cameraPosition.y;
          float drop=max(.045,-r.y);
          vec2 p=cameraPosition.xz+r.xz*max(0.,altitude-26.)/drop;
          vec2 upperPoint=cameraPosition.xz+r.xz*max(0.,altitude-38.)/drop;
          float billow=.55*puff(p*.043)+.29*puff(p*.107)+.16*puff(p*.245);
          float detail=.65*puff(upperPoint*.061)+.35*puff(upperPoint*.176);
          float edge=max(-p.x-166.,-p.y-145.)+67.*(billow-.5);
          float bank=smoothstep(-12.,10.,edge)*smoothstep(26.,39.,altitude);
          float top=smoothstep(-16.,11.,max(-upperPoint.x-188.,-upperPoint.y-167.)+54.*(detail-.5))
                    *smoothstep(38.,53.,altitude);
          float distanceMist=smoothstep(-.20,.0,r.y)*smoothstep(12.,29.,altitude);
          alpha=max(distanceMist,1.-(1.-bank)*(1.-top));
          float light=smoothstep(.18,.77,billow*.7+detail*.3)+.13*top;
          vec3 shade=mix(vec3(.31,.43,.6),vec3(.99,.95,.87),light);
          shade*=mix(vec3(1.,.63,.43),vec3(1.),dayMode);
          shade=mix(shade,vec3(.013,.024,.055)*(.5+light),nightMode);
          c=mix(c,shade,.91*smoothstep(.08,.46,-r.y));
        ` : "" }
        gl_FragColor=vec4(c,alpha);
        #include <colorspace_fragment>
      }`}/>
  </mesh>
  {!cloudDeck && <StarField radius={radius*.65} />}
  </>;
}

