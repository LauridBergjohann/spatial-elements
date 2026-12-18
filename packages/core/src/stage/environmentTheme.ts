import type { SpatialEnvironment } from '../spatial-element/spatialHero.js';

/** Resolve once per mode per world. Assets, camera and placement identity never change. */
export function resolveEnvironmentTheme(base: SpatialEnvironment, dark: boolean) {
	const theme = base.themes?.[dark ? 'dark' : 'light'];
	const legacy = dark && !theme;
	const light = legacy ? base.darkLightIntensity ?? 1 : 1;
	const support = legacy ? base.darkBackgroundIntensity ?? 1 : 1;
	const surface = base.surface, override = theme?.surface;
	// The blurred room is dimmed at composition time. Capture it at full strength.
	const roomLights = theme?.lights ?? base.lights ?? [];
	const roomIntensity = theme?.intensity ?? base.intensity ?? 1;
	return {
		roomLights,
		roomIntensity,
		intensity: roomIntensity * light,
		exposure: theme?.exposure ?? base.exposure ?? 1,
		backgroundIntensity: (theme?.backgroundIntensity ?? base.backgroundIntensity ?? 1) * support,
		support,
		lights: roomLights.map(l => ({
			...l, intensity: (l.intensity ?? 2) * light
		})),
		roomMaterials: { ...base.roomMaterials, ...theme?.roomMaterials },
		taskLights: theme?.taskLights ?? base.taskLights ?? false,
		outlineKeyline: theme?.outlineKeyline ?? base.outlineKeyline ?? false,
		color: override?.color ?? surface?.color ?? '#ffffff',
		roughness: override?.roughness ?? surface?.roughness ?? 0.65,
		reflectionIntensity: surface?.panoramaIntensity ?? override?.reflectionIntensity ?? surface?.reflectionIntensity,
		bakedLight: surface?.bakedLight && { ...surface.bakedLight, ...override?.bakedLight }
	};
}

export type EnvironmentLighting = ReturnType<typeof resolveEnvironmentTheme>;
