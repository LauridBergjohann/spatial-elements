// The same diagrams serve as navigation and as synchronised input guides.
const defs = `<defs>
<linearGradient id="metal" x2="0.9" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#b5c5ce"/></linearGradient>
<linearGradient id="case" x2="0.16" y2="1"><stop stop-color="#415262"/><stop offset="1" stop-color="#101c29"/></linearGradient>
<linearGradient id="cap"><stop stop-color="#0b121c"/><stop offset=".24" stop-color="#485464"/><stop offset=".61" stop-color="#29333f"/><stop offset="1" stop-color="#080d16"/></linearGradient>
<linearGradient id="finger"><stop stop-color="#cc8563"/><stop offset=".35" stop-color="#f8c49c"/><stop offset=".78" stop-color="#f2ae83"/><stop offset="1" stop-color="#b66a49"/></linearGradient>
</defs>`;
export function finger(x, y, angle, size = 1) {
	return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">
<circle r="26" fill="#00d6ad" fill-opacity=".38" stroke="#faffff" stroke-width="2.5"/>
<path d="M-19 87L-18 17C-18 -9 18 -9 18 17L21 87Q0 100 -19 87" stroke="#955636" stroke-width="1.5" fill="url(#finger)"/>
<rect x="-12" y="6" width="24" height="28" rx="9" fill="#ffd7c2" stroke="#e09a7a"/><path d="M-11 53Q0 57 11 53M-9 58Q0 61 10 58" stroke="#c38060" fill="none"/></g>`;
}
export const touches = (points) =>
	defs + points.map((p, i) => finger(p.x, p.y, i ? -28 : -54, 1.58)).join('');
function puck(offset = 0) {
	return `<ellipse cy="39" rx="68" ry="33" fill="#101620"/>
<path d="M-67 29v12a67 30 0 0 0 134 0V29" fill="url(#metal)"/>
<ellipse cy="30" rx="67" ry="30" fill="url(#case)" stroke="#708696" stroke-width="1.8"/>
<ellipse cy="28" rx="47" ry="22" fill="#39bcff"/>
<g transform="translate(0 ${offset})">
<path d="M-43 -27 Q-37 -2 -43 25 A43 20 0 0 0 43 25 Q37 -2 43 -27" fill="url(#cap)" stroke="#0b141f" stroke-width="2"/>
<ellipse cy="-27" rx="44" ry="22" fill="url(#case)" stroke="#667987" stroke-width="2"/>
<ellipse cy="-27" rx="36" ry="16" stroke="#a3aeba" stroke-width="1.5" fill="#1e2732"/>
<path d="M-13 -23l14 -9 12 4 -14 9z" fill="#b9c9d2"/></g>`;
}
function deck(pro) {
	const keys = Array.from(
		{ length: pro ? 6 : 4 },
		(_, i) =>
			`<rect x="${pro ? -87 + 30 * i : -57 + 30 * i}" y="-57" width="25" height="15" rx="4" fill="#15222f" stroke="#738697"/>`
	).join('');
	return `<path d="M-115 40L-100 -48 Q-96 -70 -67 -70H67Q96 -70 100 -48L115 40Q119 80 75 82H-75Q-119 80 -115 40Z" fill="url(#case)" stroke="#72828e" stroke-width="2"/>
${pro ? '<rect x="-82" y="-109" width="164" height="46" rx="6" fill="#14202c" stroke="#657384" stroke-width="4"/><path d="M-65 -86H60" stroke="#398baf" stroke-width="13" stroke-dasharray="14 5"/>' : ''}
${keys}
${[-1, 1].map((s) => `<g transform="scale(${s} 1)"><path d="M60 -27H91L98 21H59Z" fill="#0c141d" stroke="#798696"/><path d="M65 -18h22m-21 14h23m-23 14h26" stroke="#879cab" stroke-width="3"/></g>`).join('')}
<g transform="translate(0 -10) scale(.8)">${puck()}</g>`;
}
export function family() {
	return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="268" viewBox="0 0 800 268">${defs}<rect width="800" height="268" fill="#eaf0f3" rx="18"/>
<g transform="translate(112 122)">${puck()}</g><g transform="translate(355 122)">${deck(false)}</g><g transform="translate(642 122)">${deck(true)}</g><g text-anchor="middle" fill="#1a3444" font-family="Arial,sans-serif" font-size="24" font-weight="600"><text x="112" y="243">Compact</text><text x="355" y="243">Pro</text><text x="642" y="243">Enterprise</text></g></svg>`;
}
export function device(type, t = 0.4, dir = 1) {
	let art;
	if (type === 'controller')
		art = `<g transform="translate(144 104) scale(1.25)">${puck(-dir * 14)}</g>
<g transform="translate(246 112) scale(1 ${dir || 1})" stroke="#047360" stroke-width="7" stroke-linecap="round" fill="none" opacity="${dir ? 1 : 0}"><path d="M0 26V-26m-13 13L0 -26 13 -13"/></g>`;
	else if (type === 'wheel')
		art = `<g transform="translate(204 106)">
<rect x="-50" y="-87" width="100" height="174" rx="49" fill="url(#case)" stroke="#0b1620" stroke-width="3"/>
<path d="M0 -87V-6M-49 -7Q0 3 49 -7" stroke="#080f18" fill="none" stroke-width="3"/>
<rect x="-12" y="-64" width="24" height="52" rx="11" fill="#041018"/><path d="M0 -57V-18" stroke="#76edd9" stroke-width="14" stroke-dasharray="4 4" stroke-dashoffset="${t * 112}"/>
<g transform="translate(71 -38) scale(1 ${dir || 1})" stroke="#047360" stroke-width="6" stroke-linecap="round" fill="none" opacity="${dir ? 1 : 0}"><path d="M0 24V-24m-11 12L0 -24 11 -12"/></g></g>
<rect x="29" y="80" rx="12" width="98" height="66" fill="#163343"/><rect x="29" y="${dir ? 77 : 70}" width="98" height="65" rx="12" fill="${dir ? '#057663' : '#445465'}" stroke="#fff" stroke-width="2"/><text x="78" y="${dir ? 120 : 113}" text-anchor="middle" font-family="Arial" font-weight="600" font-size="32" fill="#fff">Ctrl</text>`;
	else {
		const pad = type === 'trackpad';
		art = pad
			? `<rect x="10" y="15" width="300" height="176" rx="16" fill="url(#metal)" stroke="#718493" stroke-width="2"/><path d="M26 26H294" stroke="#425062" stroke-width="13" stroke-dasharray="24 4"/><rect x="53" y="45" width="214" height="132" rx="7" fill="#c2d0da" stroke="#8495a4" stroke-width="2"/>`
			: `<rect x="29" y="28" width="262" height="146" rx="22" fill="#172933"/><rect x="37" y="36" width="246" height="130" rx="15" fill="#6ba6a2"/><rect x="44" y="81" width="8" height="36" rx="4" fill="#182734"/>`;
		art +=
			finger(133 - 46 * t, 110 + 22 * t, -35, 0.82) + finger(187 + 46 * t, 88 - 24 * t, -16, 0.98);
	}
	return defs + `<rect width="320" height="210" rx="22" fill="#ebf2f5" fill-opacity=".97"/>` + art;
}
