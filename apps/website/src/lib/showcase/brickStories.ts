export interface BrickStory {
	designer: string;
	age: number;
	series?: string;
	description: string;
	related: string[];
	collections: { title: string; introduction: string; cardSize?: 's' | 'm'; ids: string[] }[];
}

const small = 'small-police-pickup-truck';
const patrol = 'police-pickup-truck';
const large = 'big-police-pickup-truck';
const atv = 'volcano-all-terrain-vehicle';
const truck = 'volcano-explorer-truck';
const station = 'firestation-with-heliport';
const backup = (last = '60393') => ({
	title: 'Need backup?',
	introduction:
		'Pair this pickup with one of these LEGO City sets to send another patrol or a rescue crew to the scene.',
	ids: ['60535', '60534', '60532', '60479', '60412', '60319', last]
});
const crew = {
	title: 'Meet the expedition crew',
	introduction:
		'Choose a scientist to study the rocks or a field crew to collect them. (available on bricklink.com)',
	cardSize: 's' as const,
	ids: ['cty0693', 'cty0681', 'cty0690', 'cty0685', 'cty0695', 'cty0694']
};
const expedition = {
	title: 'Expand the expedition',
	introduction:
		'Combine this build with one of these LEGO City Volcano Explorer sets to take the search for crystals further.',
	ids: ['60124', '60121', '60125', '60122', '60161']
};

export const brickStories: Record<string, BrickStory> = {
	[small]: {
		designer: 'Louis Bergjohann',
		age: 4,
		description: 'A nimble one-seat pickup for narrow streets and rocky shortcuts.',
		related: [patrol, large, atv],
		collections: [backup()]
	},
	[patrol]: {
		designer: 'Louis Bergjohann',
		age: 5,
		description:
			'An off-road patrol truck with opening doors, a folding tailgate and a spare wheel.',
		related: [small, large, atv],
		collections: [backup()]
	},
	[large]: {
		designer: 'Laurid Bergjohann',
		age: 6,
		description:
			'A two-officer patrol truck with room for equipment, a spare wheel and a little evidence.',
		related: [small, patrol, atv],
		collections: [backup('60374')]
	},
	[station]: {
		designer: 'Laurid Bergjohann',
		age: 6,
		description:
			'A fully enclosed fire station with a working fire pole, opening garages and a rooftop landing pad.',
		related: [small, patrol, large],
		collections: [
			{
				title: 'Helicopters for the landing pad',
				introduction:
					'The large landing pad on the roof has room for a rescue helicopter. Here are a few that can land there.',
				ids: ['60411', '60318', '60108', '60281', '60010']
			},
			{
				title: 'Vehicles for the garages',
				introduction:
					'Fill the two empty bays with vehicles from these sets so the crew is ready for its next call.',
				ids: ['60412', '60319', '60374', '60393']
			},
			{
				title: 'The inspiration',
				introduction:
					'We took inspiration from this LEGO City fire station and built our own version with four walls and a roof that opens.',
				ids: ['60414']
			}
		]
	},
	[atv]: {
		designer: 'Laurid Bergjohann',
		age: 4,
		series: 'Volcano Explorer',
		description: 'A two-seat scout with a long-range radio and space for volcanic rock samples.',
		related: [truck, patrol, large],
		collections: [crew, expedition]
	},
	[truck]: {
		designer: 'Laurid Bergjohann',
		age: 8,
		series: 'Volcano Explorer',
		description:
			'Take a mobile laboratory, a crane and a miniature tipper right to the edge of a volcano.',
		related: [atv, large, station],
		collections: [
			crew,
			{
				title: 'Optional sticker sheets',
				introduction:
					'Even though the set is a real eye-catcher even without stickers, you can spice it up a bit with the following stickers. (available on bricklink.com)',
				ids: ['60124stk01b', '60122stk01', '60125stk01', '60121stk01']
			},
			expedition
		]
	}
};
