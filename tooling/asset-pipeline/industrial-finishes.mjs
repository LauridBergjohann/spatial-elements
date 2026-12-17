import { Color } from 'three';

// Satin anodising. The hall and studio HDRs supply the specular highlights.
export const aluminium = { hex: 'b7bbbf', metalness: 0.78, roughness: 0.315 };
export function anodise(material, vertexColour = false) {
	return material
		.setMetallicFactor(aluminium.metalness)
		.setRoughnessFactor(aluminium.roughness)
		.setBaseColorFactor([
			...new Color(vertexColour ? '#ffffff' : '#' + aluminium.hex).toArray(),
			1
		]);
}
