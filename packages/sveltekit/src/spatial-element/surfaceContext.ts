import type { SpatialSurfaceBinding } from '@spatial-elements/core/spatial-element/spatialHero';

export const surfaceContext = Symbol('spatial-surfaces');
export type RegisterSurface = (binding: SpatialSurfaceBinding) => () => void;
