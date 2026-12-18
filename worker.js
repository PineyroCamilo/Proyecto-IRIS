export default {
 async fetch(request,env) {
  const url=new URL(request.url);
  if(/^\/_astro\/[\w.-]+\.js$/.test(url.pathname) && ['GET','HEAD'].includes(request.method)){
    url.pathname+='.bin';
    const asset=await env.ASSETS.fetch(url.toString());
    if(asset.ok){
      return new Response(request.method==='HEAD'?null:asset.body.pipeThrough(new DecompressionStream('gzip')),{
        headers:{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'}
      });
    }
  }
  return env.ASSETS.fetch(request);
 }
};
