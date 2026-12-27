/* Lets our pages import the library file beside this one. */
import "./topojson-client.min.js";
export const { bbox, feature, merge, mergeArcs, mesh, meshArcs, neighbors, quantize, transform, untransform } = globalThis.topojson;
