// IRIS · Worker de la web pública.
// Dominios:
//   iris.pineyroautos.com           → web corporativa. Lo que no existe acá era de IRIS Dealer
//                                     y redirige a dealer.pineyroautos.com (mismo camino).
//   <producto>.pineyroautos.com     → la app en la raíz: / y /<idioma>/ abren /<idioma>/apps/<producto>/.
//   *.workers.dev                   → vista previa completa, sin redirecciones.
const ZONE='pineyroautos.com';
const CORP='iris.'+ZONE;
const DEALER='dealer.'+ZONE;
const APPS=['abaco','pixelfit','monetra','strata','industrial-empire'];
const LANGS=['es','en','zh-hans','hi','ar'];

function lang(request){
  const al=(request.headers.get('accept-language')||'').toLowerCase();
  for(const part of al.split(',')){
    const tag=part.split(';')[0].trim();
    if(tag.startsWith('zh'))return 'zh-hans';
    const base=tag.split('-')[0];
    if(LANGS.includes(base))return base;
  }
  return 'es';
}
const isPage=path=>!/\.[a-z0-9]+$/i.test(path.split('/').pop()||'');
const redirect=(to,status=301)=>new Response(null,{status,headers:{Location:to,'Cache-Control':'no-store'}});

async function asset(request,env,url){
  // Los JS de Astro se guardan comprimidos (.bin) para entrar en el límite de assets.
  if(/^\/_astro\/[\w.-]+\.js$/.test(url.pathname)&&['GET','HEAD'].includes(request.method)){
    const bin=new URL(url);bin.pathname+='.bin';
    const res=await env.ASSETS.fetch(new Request(bin,request));
    if(res.ok){
      return new Response(request.method==='HEAD'?null:res.body.pipeThrough(new DecompressionStream('gzip')),{
        headers:{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'}
      });
    }
  }
  return env.ASSETS.fetch(new Request(url,request));
}

export default {
  async fetch(request,env){
    const url=new URL(request.url);
    const host=url.hostname.toLowerCase();
    const path=url.pathname;

    // Subdominio de producto.
    const app=host.endsWith('.'+ZONE)?host.slice(0,-(ZONE.length+1)):null;
    if(app&&APPS.includes(app)){
      const seg=path.split('/').filter(Boolean);
      // Algunas apps existen en menos idiomas (STRATA solo en español): si falta, se abre en español.
      const home=async l=>{url.pathname=`/${l}/apps/${app}/`;const res=await asset(request,env,url);if(res.status!==404||l==='es')return res;url.pathname=`/es/apps/${app}/`;return asset(request,env,url);};
      if(seg.length===0)return home(lang(request));
      if(seg.length===1&&LANGS.includes(seg[0]))return home(seg[0]);
      if(LANGS.includes(seg[0])&&seg[1]==='apps'&&seg[2]){
        if(seg[2]===app)return asset(request,env,url);
        if(APPS.includes(seg[2]))return redirect(`https://${seg[2]}.${ZONE}${path}${url.search}`,302);
      }
      // Otras páginas (marcas, productos, privacidad…) viven en la web corporativa.
      if(isPage(path))return redirect(`https://${CORP}${path}${url.search}`,302);
      return asset(request,env,url);
    }

    // Web corporativa.
    if(host===CORP){
      const m=path.match(/^\/([a-z-]+)\/apps\/([a-z-]+)\/?$/);
      if(m&&LANGS.includes(m[1])&&APPS.includes(m[2]))return redirect(`https://${m[2]}.${ZONE}/${m[1]}/${url.search}`,302);
      const res=await asset(request,env,url);
      if(res.status!==404)return res;
      // Caminos de IRIS Dealer (ecosistema, acceso, registro, precios, API…): mismo camino en su dominio nuevo.
      return redirect(`https://${DEALER}${path}${url.search}`,308);
    }

    return asset(request,env,url);
  }
};
