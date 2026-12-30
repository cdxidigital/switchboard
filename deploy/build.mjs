import {build} from 'esbuild'
await build({entryPoints:['deploy/client.jsx'],bundle:true,minify:true,jsx:'automatic',outfile:'dist/client.js'})
await build({entryPoints:['deploy/server.mjs'],bundle:true,platform:'node',format:'esm',target:'node24',outfile:'dist/server.mjs'})
