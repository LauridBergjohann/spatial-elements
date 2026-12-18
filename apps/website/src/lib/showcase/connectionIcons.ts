import PlugZap from '@lucide/svelte/icons/plug-zap';
import Cable from '@lucide/svelte/icons/cable';
import ArrowRightToLine from '@lucide/svelte/icons/arrow-right-to-line';
import ArrowLeftFromLine from '@lucide/svelte/icons/arrow-left-from-line';
import Activity from '@lucide/svelte/icons/activity';
import ToggleLeft from '@lucide/svelte/icons/toggle-left';
import Thermometer from '@lucide/svelte/icons/thermometer';
import Fan from '@lucide/svelte/icons/fan';
import Heater from '@lucide/svelte/icons/heater';
import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
import Lightbulb from '@lucide/svelte/icons/lightbulb';
import Monitor from '@lucide/svelte/icons/monitor';
import BellRing from '@lucide/svelte/icons/bell-ring';
import Usb from '@lucide/svelte/icons/usb';
import Network from '@lucide/svelte/icons/network';
import CircleSlash from '@lucide/svelte/icons/circle-slash';

const icons: Record<string, typeof Cable> = {
	supply: PlugZap,
	'power-supply': PlugZap,
	'load-feed': PlugZap,
	bus: Cable,
	'bus-one': Cable,
	'bus-two': Cable,
	rs485: Cable,
	'analogue-input': ArrowRightToLine,
	'control-input': ArrowRightToLine,
	control: ArrowRightToLine,
	'analogue-output': ArrowLeftFromLine,
	'control-outputs': ArrowLeftFromLine,
	'output-four': ArrowLeftFromLine,
	'operation-feedback': Activity,
	superheat: Activity,
	'digital-input': ToggleLeft,
	'service-input': ToggleLeft,
	'day-input': ToggleLeft,
	temperature: Thermometer,
	fan: Fan,
	defrost: Heater,
	'defrost-one': Heater,
	'defrost-two': Heater,
	eev: SlidersHorizontal,
	'dc-valve': SlidersHorizontal,
	'ac-valve': SlidersHorizontal,
	lighting: Lightbulb,
	display: Monitor,
	'display-one': Monitor,
	'display-two': Monitor,
	'alarm-one': BellRing,
	'alarm-two': BellRing,
	'alarm-three': BellRing,
	'usb-device': Usb,
	'usb-host': Usb,
	lan: Network,
	'reserved-rj45': Network,
	'unused-terminal': CircleSlash
};
export const connectionIcon = (id: string) => icons[id] ?? Cable;
