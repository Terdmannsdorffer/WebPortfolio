// The files of the old island tour. The underscore keeps them out of the build; to publish the tour again,
// drop it and run node design/estudio/build-islas.mjs before building.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { APIRoute } from 'astro';

export function getStaticPaths() {
  return ['interiores.css','recorrido.css','cielo.css','cuaderno.css','datos.js','islas.js','pruebas.js','recorrido.js','alegreya.woff2','alegreya-OFL.txt',
    'three-LICENSE.txt','img/grano.svg'].map(file => ({ params: { file }, props: { file } }));
}

const types: Record<string, string> = {
  css: 'text/css', js: 'text/javascript', woff2: 'font/woff2', svg: 'image/svg+xml', txt: 'text/plain'
};
export const GET: APIRoute = async ({ props }) => {
  const file = props.file as string;
  const bytes = await readFile(resolve('design/estudio', file));
  const type = types[file.split('.').pop()!];
  const content = file === 'recorrido.css' ? bytes.toString().replaceAll('../../public/', '/') : new Uint8Array(bytes);
  return new Response(content, { headers: { 'Content-Type': type } });
};
