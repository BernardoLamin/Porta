// Empacota source.mjs -> porta-api.mjs (o arquivo que a Function do Neon carrega). Uso: npm i && node build.mjs [entrada] [saida]
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const AQUI = dirname(fileURLToPath(import.meta.url)), [, , entrada = join(AQUI, 'source.mjs'), saida = join(AQUI, 'porta-api.mjs')] = process.argv;
// o cliente de tempo real só é usado pelo navegador: fica fora do pacote do servidor
const semCliente = { name: 'sem-cliente', setup(b) { b.onResolve({ filter: /client\/realtime-client\.js$/ }, () => ({ path: 'vazio', namespace: 'vazio' })); b.onLoad({ filter: /.*/, namespace: 'vazio' }, () => ({ contents: 'export {}' })) } };
await build({
  entryPoints: [entrada], outfile: saida, bundle: true, platform: 'node', target: 'node24', format: 'esm', minify: true, charset: 'utf8', legalComments: 'none', logLevel: 'error',
  nodePaths: [join(AQUI, 'node_modules')], plugins: [semCliente],
  banner: { js: "import{createRequire as ___cr}from'module';import{fileURLToPath as ___f}from'url';import{dirname as ___d}from'path';const require=___cr(import.meta.url);const __filename=___f(import.meta.url);const __dirname=___d(__filename);" },
});
