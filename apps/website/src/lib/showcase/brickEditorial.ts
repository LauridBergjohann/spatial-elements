import type { RichTextContentData } from '@page-sections/core';

export interface BrickImage {
	src: string;
	alt: string;
	width: number;
	height: number;
}

interface BrickEditorial {
	headline: string;
	panorama?: BrickImage;
	paragraphs?: [string, string];
	features: { id: string; headline: string; image: BrickImage; text: string }[];
	included: { image: BrickImage; content: RichTextContentData };
}

export const brickEditorial: Record<string, BrickEditorial> = {
	'brick-police-micro': {
		headline: 'A narrow trail to follow',
		features: [
			{
				id: 'trail',
				headline: 'Between the boulders',
				image: {
					src: '/assets/playground/brick-police-micro/forest-trail.webp',
					alt: 'Small police pickup between rocks on a sunlit woodland trail, with tree reflections in the windscreen.',
					width: 1448,
					height: 1086
				},
				text: 'The trail leaves the road and narrows between two boulders. Steer the smallest pickup through the gap and let its chunky tyres climb over the loose stones.'
			},
			{
				id: 'bed',
				headline: 'One box, one doughnut',
				image: {
					src: '/assets/playground/brick-police-micro/small-police-pickup-side.webp',
					alt: 'Rear view of the small pickup with the white box in the bed, handcuffs on the side and a tow hitch.',
					width: 1600,
					height: 1200
				},
				text: 'Lift the roof to put the officer behind the wheel. Clip the radio and handcuffs to the sides, then tuck the little white box into the back. Who gets the doughnut?'
			}
		],
		included: {
			image: {
				src: '/assets/playground/brick-police-micro/small-police-pickup-utensils.webp',
				alt: 'Small pickup with its roof removed, an open white box, a pink doughnut, a radio and handcuffs.',
				width: 1600,
				height: 1200
			},
			content: {
				blocks: [
					{
						type: 'itemList',
						items: [
							{
								id: 'pickup',
								quantity: 1,
								title: 'Small police pickup with removable roof'
							},
							{
								id: 'radio',
								quantity: 1,
								title: 'Radio'
							},
							{
								id: 'cuffs',
								quantity: 1,
								title: 'Pair of handcuffs'
							},
							{
								id: 'box',
								quantity: 1,
								title: 'Storage box'
							},
							{
								id: 'doughnut',
								quantity: 1,
								title: 'Doughnut'
							}
						]
					}
				]
			}
		}
	},
	'brick-police-medi': {
		headline: 'The missing doughnuts',
		features: [
			{
				id: 'bakery',
				headline: 'A lead at the bakery',
				image: {
					src: '/assets/playground/brick-police-medi/bakery-patrol.webp',
					alt: 'Dark blue police pickup on wet asphalt outside a bakery, with warm reflections and a pink doughnut sign.',
					width: 1448,
					height: 1086
				},
				text: 'The newspaper reports a doughnut thief on the loose. Lift off the roof, put the officer in the cab and radio the station. The bakery is the first stop.'
			},
			{
				id: 'evidence',
				headline: 'Secure the evidence',
				image: {
					src: '/assets/playground/brick-police-medi/police-pickup-side.webp',
					alt: 'Police pickup with the cab door open, a spare wheel behind the seat and a white box in the back.',
					width: 1600,
					height: 1200
				},
				text: 'Lower the tailgate to load the white box. The spare wheel rides behind the cab, leaving space for the evidence and two doughnuts. Check the silver key before you head back.'
			}
		],
		included: {
			image: {
				src: '/assets/playground/brick-police-medi/police-pickup-utensils.webp',
				alt: 'Pickup with the roof and spare wheel removed, an open box with a silver key, newspaper, radio and handcuffs.',
				width: 1600,
				height: 1200
			},
			content: {
				blocks: [
					{
						type: 'itemList',
						items: [
							{
								id: 'pickup',
								quantity: 1,
								title: 'Police pickup',
								description: 'With removable roof and spare wheel'
							},
							{
								id: 'radio',
								quantity: 1,
								title: 'Radio'
							},
							{
								id: 'cuffs',
								quantity: 1,
								title: 'Pair of handcuffs'
							},
							{
								id: 'box',
								quantity: 1,
								title: 'Storage box with silver key'
							},
							{
								id: 'paper',
								quantity: 1,
								title: 'Newspaper'
							},
							{
								id: 'doughnuts',
								quantity: 2,
								title: 'Doughnuts'
							},
							{
								id: 'drink',
								quantity: 1,
								title: 'Drink'
							}
						]
					}
				]
			}
		}
	},
	'brick-police-maxi': {
		headline: 'Two officers on the mountain pass',
		panorama: {
			src: '/assets/playground/brick-police-maxi/alpine-pass.webp',
			alt: 'Large two-seat police pickup on a sunlit gravel pass above an alpine valley.',
			width: 1962,
			height: 801
		},
		paragraphs: [
			'The last sighting came from a mountain road. One officer takes the wheel while the other radios ahead. From the next bend they can see right across the valley.',
			'The trail turns rough beyond the lookout. There’s a spare wheel behind the cab and a tow hitch at the back in case the crew needs to bring a trailer home.'
		],
		features: [
			{
				id: 'cab',
				headline: 'Side by side',
				image: {
					src: '/assets/playground/brick-police-maxi/big-police-pickup-front.webp',
					alt: 'Wide front of the pickup with four round roof lights, a blue and red light bar and a protective grille.',
					width: 1600,
					height: 1200
				},
				text: 'Lift off the roof and seat both officers behind the wide windscreen. Four spotlights sit above the blue and red light bar.'
			},
			{
				id: 'key',
				headline: 'Keep the key safe',
				image: {
					src: '/assets/playground/brick-police-maxi/big-police-pickup-side.webp',
					alt: 'Rear three-quarter view showing the load bed, white storage box and upright spare wheel.',
					width: 1600,
					height: 1200
				},
				text: 'Lower the tailgate and slide the white box into the load bed. The golden key goes inside, while the spare wheel stays within reach behind the cab.'
			}
		],
		included: {
			image: {
				src: '/assets/playground/brick-police-maxi/big-police-pickup-utensils.webp',
				alt: 'Two-seat pickup with detached roof and spare wheel, two radios, handcuffs, newspaper and a box with a golden key.',
				width: 1600,
				height: 1200
			},
			content: {
				blocks: [
					{
						type: 'itemList',
						items: [
							{
								id: 'pickup',
								quantity: 1,
								title: 'Two-seat police pickup',
								description: 'With removable roof and spare wheel'
							},
							{
								id: 'radio',
								quantity: 2,
								title: 'Radios'
							},
							{
								id: 'cuffs',
								quantity: 1,
								title: 'Pair of handcuffs'
							},
							{
								id: 'box',
								quantity: 1,
								title: 'Storage box with golden key'
							},
							{
								id: 'paper',
								quantity: 1,
								title: 'Newspaper'
							},
							{
								id: 'doughnuts',
								quantity: 2,
								title: 'Doughnuts'
							},
							{
								id: 'drink',
								quantity: 1,
								title: 'Drink'
							}
						]
					}
				]
			}
		}
	},
	'brick-volcano-atv': {
		headline: 'Across the ash field',
		panorama: {
			src: '/assets/playground/brick-volcano-atv/ash-field.webp',
			alt: 'Lime-green ATV on a ridge of volcanic rock, with glowing lava in the valley beyond.',
			width: 1962,
			height: 801
		},
		paragraphs: [
			'The track ends here. Take two explorers out across the ash field, switch on the spotlights in the haze and use the tall antenna to radio your position back to the mobile lab.',
			'Stop at a fresh rockfall. One explorer can shovel samples into the open bed while the other picks a route back over the rocks.'
		],
		features: [],
		included: {
			image: {
				src: '/assets/playground/brick-volcano-atv/volcano-all-terrain-vehicle-utensils.webp',
				alt: 'Two-seat ATV with its antenna behind the seats and a grey shovel alongside.',
				width: 1600,
				height: 1200
			},
			content: {
				blocks: [
					{
						type: 'itemList',
						items: [
							{
								id: 'vehicle',
								quantity: 1,
								title: 'Two-seat all-terrain vehicle'
							},
							{
								id: 'radio',
								quantity: 1,
								title: 'Long-range radio with whip antenna'
							},
							{
								id: 'shovel',
								quantity: 1,
								title: 'Shovel'
							}
						]
					}
				]
			}
		}
	},
	'brick-firestation': {
		headline: 'From the control room to the street',
		panorama: {
			src: '/assets/playground/brick-firestation/city-station.webp',
			alt: 'Red and grey fire station on its green base in dappled sunlight, with two closed garage doors beside a city street.',
			width: 1962,
			height: 801
		},
		paragraphs: [
			'A call comes in upstairs. Check the screens, send the crew down the pole and roll up the garage doors. There’s room for two vehicles to head out together.',
			'Inspired by LEGO City set 60414, this station has four walls and uses no stickers. Swing the wall open to follow the crew inside, or lift the roof to reach the controls.'
		],
		features: [
			{
				id: 'dispatch',
				headline: 'Take the call',
				image: {
					src: '/assets/playground/brick-firestation/fire-station-command-center.webp',
					alt: 'Overhead view of the corner desk with screens, a keyboard and a blue chair.',
					width: 1600,
					height: 1200
				},
				text: 'Lift the roof to reach the corner desk. Turn the blue chair towards the screens and decide which crew to send.'
			},
			{
				id: 'pole',
				headline: 'Slide down the pole',
				image: {
					src: '/assets/playground/brick-firestation/fire-station-open-slide.webp',
					alt: 'Station opened at the side to reveal the vertical fire pole and sliding grip.',
					width: 1600,
					height: 1200
				},
				text: 'Swing the wall aside. The pole stays upright, so you can clip a firefighter to the sliding grip and send them down to the garage.'
			},
			{
				id: 'gates',
				headline: 'Open both bays',
				image: {
					src: '/assets/playground/brick-firestation/fire-station-open-gates.webp',
					alt: 'The two open garage bays beneath the upper floor and its tilted solar panels.',
					width: 1600,
					height: 1200
				},
				text: 'Roll up the two doors to clear the way. When the crew returns, park the vehicles side by side and close the station for the night.'
			},
			{
				id: 'roof',
				headline: 'Clear the landing pad',
				image: {
					src: '/assets/playground/brick-firestation/fire-station-heliport.webp',
					alt: 'Roof seen from above with a white H, roof panels, an antenna and a dish.',
					width: 1600,
					height: 1200
				},
				text: 'Put the roof back in place to complete the landing pad. The large white H gives a pilot a clear target beside the control room.'
			}
		],
		included: {
			image: {
				src: '/assets/playground/brick-firestation/fire-station-with-heliport.webp',
				alt: 'Complete four-sided station with its base, roller doors, upstairs control room and rooftop landing pad.',
				width: 1600,
				height: 1200
			},
			content: {
				blocks: [
					{
						type: 'itemList',
						items: [
							{
								id: 'building',
								quantity: 1,
								title: 'Fire station with rooftop landing pad',
								description:
									'Includes the control room, two garage bays and a fire pole with sliding grip.'
							}
						]
					},
					{
						type: 'paragraph',
						variant: 'muted',
						text: 'Vehicles, helicopter and figures are separate builds or accessories.'
					}
				]
			}
		}
	},
	'brick-volcano-truck': {
		headline: 'A field lab on the move',
		panorama: {
			src: '/assets/playground/brick-volcano-truck/field-base.webp',
			alt: 'Lime-green tractor and mobile laboratory trailer on volcanic gravel with a distant eruption to the left.',
			width: 1962,
			height: 801
		},
		paragraphs: [
			'A new fissure has opened overnight. Take the laboratory to the edge of the ash field, unload the supplies and decide where to set up camp.',
			'The lab can stay on the trailer or stand on its own. Open the side to reach the instruments, then send the little tipper out through the back to collect a sample.'
		],
		features: [
			{
				id: 'crane',
				headline: 'Unload with the crane',
				image: {
					src: '/assets/playground/brick-volcano-truck/volcano-explorer-truck-truck.webp',
					alt: 'The six-wheel tractor lifting a crate of cylinders with its yellow crane.',
					width: 1600,
					height: 1200
				},
				text: 'Swing the crane out from behind the cab and lower the cylinders beside the truck. Lift the roof to seat two drivers, with a sleeper cab just behind them.'
			},
			{
				id: 'trailer',
				headline: 'Pack the trailer',
				image: {
					src: '/assets/playground/brick-volcano-truck/volcano-explorer-truck-trailer.webp',
					alt: 'Empty three-axle trailer beside its cargo, including cylinders and an orange rock.',
					width: 1600,
					height: 1200
				},
				text: 'The three-axle trailer carries the laboratory. Arrange the three loads on the raised deck so the crew can reach the cylinders and supplies first.'
			},
			{
				id: 'module',
				headline: 'Set up camp',
				image: {
					src: '/assets/playground/brick-volcano-truck/volcano-explorer-truck-container2.webp',
					alt: 'Detached laboratory module with the rear ramp lowered and the side wall closed.',
					width: 1600,
					height: 1200
				},
				text: 'The lab locks onto the trailer with studs. Lift the module off to leave a field station behind while the tractor heads back for supplies.'
			},
			{
				id: 'control',
				headline: 'Open the lab',
				image: {
					src: '/assets/playground/brick-volcano-truck/volcano-explorer-truck-container1.webp',
					alt: 'Open side of the lab with two yellow chairs, two desks and six screens.',
					width: 1600,
					height: 1200
				},
				text: 'Fold the long wall up and over to reach both workstations. Watch the seismic readings and temperature while the next shift rests in the two bunks at the front.'
			},
			{
				id: 'garage',
				headline: 'Lower the ramp',
				image: {
					src: '/assets/playground/brick-volcano-truck/volcano-explorer-truck-garage.webp',
					alt: 'The open rear garage with the small research vehicle ready to drive down the ramp.',
					width: 1600,
					height: 1200
				},
				text: 'Drop the rear door to make a ramp. The research vehicle can roll out whether the laboratory is on the trailer or standing on the ground.'
			},
			{
				id: 'sample',
				headline: 'Tip out the sample',
				image: {
					src: '/assets/playground/brick-volcano-truck/volcano-explorer-truck-car.webp',
					alt: 'Small research vehicle carrying a translucent orange volcanic boulder in its grey tipping bed.',
					width: 1600,
					height: 1200
				},
				text: 'Take the small vehicle between the rocks where the truck cannot follow. Load a volcanic boulder, drive back to the lab and tip the bed to unload it.'
			}
		],
		included: {
			image: {
				src: '/assets/playground/brick-volcano-truck/volcano-explorer-truck-utensils.webp',
				alt: 'Tractor, trailer, open laboratory, cargo and small research vehicle arranged side by side.',
				width: 1600,
				height: 1200
			},
			content: {
				blocks: [
					{
						type: 'itemList',
						items: [
							{
								id: 'tractor',
								quantity: 1,
								title: '6×6 tractor',
								description: 'With a crane and sleeper cab'
							},
							{
								id: 'trailer',
								quantity: 1,
								title: 'Three-axle trailer'
							},
							{
								id: 'lab',
								quantity: 1,
								title: 'Detachable laboratory',
								description: 'With two bunks and a rear garage'
							},
							{
								id: 'tipper',
								quantity: 1,
								title: 'Research vehicle with tipping bed'
							},
							{
								id: 'cargo',
								quantity: 3,
								title: 'Cargo units',
								description: 'Cylinders, supplies and a volcanic rock'
							},
							{
								id: 'radios',
								quantity: 3,
								title: 'Radios'
							},
							{
								id: 'tools',
								title: 'Metal detector, jackhammer and hand tools'
							}
						]
					}
				]
			}
		}
	}
};
