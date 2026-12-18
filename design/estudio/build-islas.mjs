// From the repository root, run node design/estudio/build-islas.mjs
// Package the geometry and renderer together so the review runs from disk, offline.
import fs from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {rolldown} from 'rolldown'
const path = name=>fileURLToPath(new URL(name, import.meta.url))
const heart = gunzipSync(fs.readFileSync(path('../../public/data/heart/occluder.bin')))
const bundle = await rolldown({
  input:path('islas.mjs'), transform:{define:{HEART_MESH:JSON.stringify(heart.toString('base64'))}}
})
await bundle.write({file:path('islas.js'),format:'iife',minify:true, banner:'/* Three.js, MIT. See three-LICENSE.txt. Heart mesh adapted from Rodero et al. (2021), doi:10.5281/zenodo.4593739, CC BY 4.0. */'})
await bundle.close()
fs.copyFileSync(path('../../node_modules/three/LICENSE'), path('three-LICENSE.txt'))
