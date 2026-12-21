<script lang="ts">
	import { documentTitle } from '#lib/catalog.ts';
	import { Section, SpatialElementPage } from '@spatial-elements/sveltekit';
	import { spatialElements } from '#lib/forms.ts';
	const element = {
		...spatialElements[0],
		title: documentTitle('/docs/examples/media/'),
		media: [
			{ id: 'model', kind: 'minimap' as const, label: '3D view' },
			{
				id: 'image',
				kind: 'image' as const,
				label: 'Form illustration',
				src: '/assets/demo/cube.svg',
				alt: 'A blue cube illustration'
			},
			{
				id: 'video',
				kind: 'video' as const,
				label: 'Silent motion study',
				src: '/assets/demo/media-study.webm',
				poster: '/assets/demo/cube.svg',
				captions: [
					{ src: '/assets/demo/media-study.vtt', language: 'en', label: 'English', default: true }
				]
			},
			{
				id: 'youtube',
				kind: 'youtube' as const,
				label: 'YouTube player demonstration',
				videoId: 'M7lc1UVf-VE'
			},
			...Array.from({ length: 5 }, (_, i) => ({
				id: `extra-${i}`,
				kind: 'image' as const,
				label: `Additional illustration ${i + 1}`,
				src: '/assets/demo/orb.svg',
				alt: 'A blue sphere illustration'
			}))
		]
	};
</script>

<SpatialElementPage spatialElement={element}>
	<Section section={{ id: 'features', title: 'Switch views', headline: 'Switch views' }}>
		<p>
			Select a model, illustration or video. Start the video, then switch to an image. Playback
			stops when you leave the video.
		</p>
		<p><a href="/docs/sections/playground/">Return to the collection</a></p>
		<p><a href="/docs/detail-pages/media/">Add media to your model</a></p>
	</Section>
</SpatialElementPage>
