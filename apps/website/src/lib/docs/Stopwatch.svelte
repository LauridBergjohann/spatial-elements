<svg viewBox="0 0 360 294" aria-hidden="true" focusable="false">
	<defs>
		<linearGradient id="rim" x1="0" x2="0.9" y1="0" y2="0.8">
			<stop stop-color="#6cf5c5" /><stop offset=".32" stop-color="#00b48d" />
			<stop offset=".67" stop-color="#00765f" /><stop offset="1" stop-color="#003831" />
		</linearGradient>
		<linearGradient id="chrome">
			<stop stop-color="#254349" /><stop offset=".32" stop-color="#eafffb" />
			<stop offset=".6" stop-color="#aacac1" /><stop offset="1" stop-color="#416364" />
		</linearGradient>
		<radialGradient id="dial" cx=".35" cy=".2" r=".85">
			<stop stop-color="white" /><stop offset=".81" stop-color="#eff9f7" /><stop
				offset="1"
				stop-color="#cfebe4"
			/>
		</radialGradient>
		<radialGradient id="shadow">
			<stop stop-color="#002c25" stop-opacity=".32" /><stop
				offset="1"
				stop-color="#002c25"
				stop-opacity="0"
			/>
		</radialGradient>
	</defs>
	<ellipse cx="176" cy="275" rx="120" ry="15" fill="url(#shadow)" />
	<g transform="translate(176 158) rotate(12)">
		<g fill="url(#chrome)" stroke="#345850">
			<rect x="-12" y="-130" width="24" height="32" rx="4" />
			<rect transform="rotate(43)" x="-11" y="-130" width="22" height="29" rx="5" />
			<rect
				transform="rotate(43)"
				x="-16"
				y="-135"
				width="32"
				height="12"
				rx="4"
				fill="url(#rim)"
			/>
			<rect x="-24" y="-148" width="48" height="23" rx="6" />
		</g>
		{#each Array(11) as _, i}
			<path d="M{i * 4 - 20} -145v17" stroke="#092e2d" stroke-opacity=".38" stroke-width="1.5" />
		{/each}
		<circle cx="4" cy="7" r="112" fill="#003b36" />
		<circle r="113" fill="url(#rim)" stroke="#006a56" stroke-width="1" />
		<circle r="104" fill="#122f32" stroke="#82e6c6" />
		<circle r="98" fill="url(#dial)" />
		<path d="M0 0V-97A97 97 0 0 1 48.5 -84Z" fill="#55dfaf" />
		{#each Array(60) as _, i}
			<path
				transform="rotate({i * 6})"
				d="M0 -91v{i % 5 ? 5 : 12}"
				stroke={i % 5 ? '#759491' : '#093b36'}
				stroke-width={i % 5 ? 1.5 : 3.5}
				stroke-linecap="round"
			/>
		{/each}
		<g transform="rotate(30)">
			<path d="M-1 -81 L-4 18 Q0 25 4 18 L1 -81Z" fill="#00896e" />
			<circle r="9" fill="#073b36" /><circle r="4" fill="#66e9c0" />
		</g>
		<text
			transform="rotate(-12)"
			y="55"
			font-size="29"
			letter-spacing="-1"
			font-weight="800"
			text-anchor="middle"
			fill="#123836"
		>
			5 min
		</text>
	</g>
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		max-width: 21rem;
		margin: auto;
	}
</style>
