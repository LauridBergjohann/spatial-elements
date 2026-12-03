import type { SpatialSectionView } from '@spatial-elements/sveltekit';

// Post-rotation world bounds: head at -X, handle at +X. The mesh is a fixed assembly.
// Edit these six views together; focus is a bounding-box fraction, zoom is a fit multiplier.
export const zyklopSplitSections = [
	{
		id: 'zyklop-kugelarretierung',
		title: 'Kugelarretierung',
		description:
			'Die Kugelarretierung sorgt für sicheren Sitz der Nüsse und des Zubehörs und damit auch für verlässliche Sicherheit während des Verschraubens. Ein kurzer Druck auf den Auslöseknopf und der Wechsel ist in allen definierten Stellungen garantiert.',
		image: '/assets/showcase/zyklop-speed/features/zyklop_kugelarretierung.avif',
		width: 832,
		height: 832,
		view: {
			azimuth: 25,
			elevation: 55,
			focus: [0.13, 0.5, 0.5],
			zoom: 2.5
		}
	},
	{
		id: 'zyklop-schnelldreher',
		title: 'Schnelldreher',
		description:
			'Die Zyklop Speed-Knarren sind echte Schnelldreher: Die Schwungmassen-Konstruktion sorgt für die Beschleunigung des Schraubprozesses. Der rotationssymmetrische Aufbau des Kraftform-Griffs und die Freilaufhülse unterstützen das rasante Zwirbeln. Insbesondere dann, wenn durch ein zu leichtgängiges Gewinde die Knarre noch nicht greift.',
		image: '/assets/showcase/zyklop-speed/features/zyklop_schnelldreher.avif',
		width: 832,
		height: 832,
		view: {
			azimuth: 15,
			elevation: 25,
			focus: [0.67, 0.5, 0.5],
			zoom: 1.55
		}
	},
	{
		id: 'zyklop-schraubendreher',
		title: 'Schraubendreher',
		description:
			'In der 0°-Position sind die Knarren mit Adapter und Bit wie ein herkömmlicher Schraubendreher einsetzbar.',
		image: '/assets/showcase/zyklop-speed/features/zyklop_schraubendreher.webp',
		width: 416,
		height: 416,
		view: {
			azimuth: 65,
			elevation: 25,
			focus: [0.45, 0.5, 0.5],
			zoom: 1.15
		}
	},
	{
		id: 'zyklop-frei-schwenkbar',
		title: 'Frei schwenkbar',
		description:
			'Der Knarrenkopf ist frei schwenkbar und kann durch den beidseitig angebrachten Schiebeschalter in jeder Fixierungsposition verriegelt werden. Problemloses Arbeiten mit großem Handfreiraum ist selbst in sehr engen oder schwer zu erreichenden Einbausituationen möglich. Die definierte Fixierung bei 0°, 15° und 90° nach links und rechts garantiert sicheres Arbeiten ohne Verrutschen des Knarrenkopfes.',
		image: '/assets/showcase/zyklop-speed/features/zyklop_frei_schwenkbar.avif',
		width: 832,
		height: 832,
		view: {
			azimuth: -25,
			elevation: 35,
			focus: [0.2, 0.5, 0.5],
			zoom: 2.1
		}
	},
	{
		id: 'zyklop-umschaltbar',
		title: 'Umschaltbar',
		description:
			'Alle Zyklop Speed-Knarren sind über das Rändelrad in jeder Position schnell und leicht für Rechts-/Linksgang umschaltbar. Keine umständliche Handhabung, kein Zeitverlust!',
		image: '/assets/showcase/zyklop-speed/features/zyklop_umschaltbar.avif',
		width: 832,
		height: 832,
		view: {
			azimuth: 10,
			elevation: 70,
			focus: [0.12, 0.5, 0.5],
			zoom: 3
		}
	},
	{
		id: 'zyklop-niedriger-rueckschwenkwinkel',
		title: 'Niedriger Rückschwenkwinkel',
		description:
			'Die mit 72 Zähnen feinverzahnten Umschaltknarren haben einen niedrigen Rückschwenkwinkel von nur 5°. Der kleine Hub ermöglicht schnelles und präzises Arbeiten in allen Einbaulagen.',
		image: '/assets/showcase/zyklop-speed/features/zyklop_niedriger_rueckschwenkwinkel.avif',
		width: 832,
		height: 832,
		view: {
			azimuth: -40,
			elevation: 50,
			focus: [0.14, 0.5, 0.5],
			zoom: 2.3
		}
	}
] satisfies {
	id: string;
	title: string;
	description: string;
	image: string;
	width: number;
	height: number;
	view: SpatialSectionView;
}[];
