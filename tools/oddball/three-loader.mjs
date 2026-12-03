// Lets node import src/*.js (they import the bare specifier 'three'): maps it to vendor/three. Use: import './three-loader.mjs' first (registers the hook), then dynamic-import the src module.
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){ if(s==='three') return {url:${JSON.stringify(new URL('../../vendor/three/build/three.module.js', import.meta.url).href)},shortCircuit:true}; return n(s,c); }`));
