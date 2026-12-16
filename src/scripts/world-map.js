const activeCountries = new Set(["US", "DE", "GB", "NL", "IE", "KR", "UA", "RU", "CY", "TH", "UZ", "AZ"]);
const mutedCountries = new Set(["CN", "FR", "LT", "PL", "AR", "BY", "KZ", "IR"]);

const cities = [
	{ title: "Санкт-Петербург", latitude: 59.9343, longitude: 30.3351 },
	{ title: "Москва", latitude: 55.7558, longitude: 37.6176 },
	{ title: "Талдом", latitude: 56.7308, longitude: 37.5276 },
	{ title: "Рязань", latitude: 54.6292, longitude: 39.7364 },
	{ title: "Курчатов", latitude: 51.6604, longitude: 35.6521 },
	{ title: "Чебоксары", latitude: 56.1439, longitude: 47.2489 },
	{ title: "Самара", latitude: 53.1959, longitude: 50.1002 },
	{ title: "Луганск", latitude: 48.574, longitude: 39.3078 },
	{ title: "Гудермес", latitude: 43.3533, longitude: 46.1078 },
	{ title: "Оренбург", latitude: 51.7682, longitude: 55.0969 },
	{ title: "Екатеринбург", latitude: 56.8389, longitude: 60.6057 },
	{ title: "Челябинск", latitude: 55.1644, longitude: 61.4368 },
	{ title: "Тюмень", latitude: 57.1522, longitude: 65.5272 },
	{ title: "Абакан", latitude: 53.7212, longitude: 91.4424 },
	{ title: "Иркутск", latitude: 52.2869, longitude: 104.305 },
	{ title: "Уссурийск", latitude: 43.8025, longitude: 132.0094 },
];

const width = 36000;
const height = 24400;
function project(longitude, latitude) {
	const phi = (Math.max(-85.051129, Math.min(85.051129, latitude)) * Math.PI) / 180;
	return [(longitude + 180) * 100, 17000 - (Math.asinh(Math.tan(phi)) * 18000) / Math.PI];
}
export function createWorldMap(host) {
	const root = document.createElement("div");
	root.style.cssText = "position:absolute;inset:0;pointer-events:none";
	const shadow = root.attachShadow({ mode: "open" });
	const style = document.createElement("style");
	style.textContent = `
    .backdrop {
        z-index:-1;
        position:absolute;
        inset:calc(-1 * var(--above)) calc(-1 * var(--side)) calc(-1 * var(--below));
        padding:var(--above) var(--side) var(--below);
        overflow:clip;
        mask-image:
            linear-gradient(to bottom,
                #0005, #0006 calc(var(--above) * .32),
                #0008 calc(var(--above) * .64), #000c calc(var(--above) * .9),
                #000e var(--above), #000 calc(var(--above) + 6%),
                #000 calc(94% - var(--below)), #000e calc(100% - var(--below)),
                #000c calc(100% - var(--below) * .9), #0008 calc(100% - var(--below) * .64),
                #0006 calc(100% - var(--below) * .32), #0005),
            linear-gradient(to right,#000a,#000e 5%,#000 12% 88%,#000e 95%,#000a);
        mask-composite:intersect;
    }
    svg { display:block;width:100%;height:100% }
    .backdrop svg { overflow:visible }
    svg[role=group] { pointer-events:auto;touch-action:none;cursor:grab;user-select:none;background:var(--map-ocean,transparent) }
    svg:active { cursor:grabbing }
    path { vector-effect:non-scaling-stroke;stroke-linejoin:round }
    .land {
        --fill:var(--map-land);
        fill:var(--tint,var(--fill));stroke:var(--map-border,#fff);stroke-width:.7;
    }
    .land.muted { --fill:color-mix(in oklab,var(--map-land),var(--map-active)) }
    .land.active { --fill:var(--map-active) }
    .tint {
        --tint:var(--map-hover);
        opacity:0;
        transition:opacity 400ms cubic-bezier(.4,0,.2,1);
    }
    .tint.highlight { opacity:.4;transition-duration:350ms }
    .land:focus-visible { outline:none }
    .point { stroke:none;outline:none }
    .marker {
        fill:var(--map-dot);
        transform-box:fill-box;
        transform-origin:center;
        scale:1;
        transition:scale 320ms cubic-bezier(.4,0,.2,1),fill 240ms ease;
    }
    .marker.highlight {
        fill:var(--map-dot-focus);
        scale:1.55;
        transition:scale 250ms cubic-bezier(.23,1,.32,1),fill 200ms ease;
    }
    aside {
        position:absolute;top:0;left:0;pointer-events:none;visibility:hidden;
        background:var(--map-dot);color:white;padding:6px 10px;border-radius:6px;
        font:500 13px/1.35 system-ui;width:max-content;max-width:80%;overflow-wrap:anywhere;
        opacity:0;scale:.97;transform-origin:bottom center;
        transition:opacity 150ms ease,scale 150ms cubic-bezier(.23,1,.32,1),visibility 0s 150ms;
    }
    aside.visible { visibility:visible;opacity:1;scale:1;transition-delay:0s }
    @media (prefers-reduced-motion:reduce) {
        .tint,.tint.highlight { transition-duration:150ms }
        .marker,.marker.highlight { scale:1;transition:fill 150ms ease }
        aside { scale:1;transition-property:opacity,visibility }
    }
  `;
	const svg = (tag, parent, attrs = {}) => {
		const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
		for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
		parent.appendChild(node);
		return node;
	};
	shadow.append(style);
	const canvas = svg("svg", shadow, { role: "group", "aria-label": "Карта мира", tabindex: 0 });
	// Keep hit testing inside the article, but paint the map only once across the page.
	const hitArea = svg("g", canvas, { opacity: 0 });
	const world = svg("g", hitArea, { id: "world" });
	const backdrop = document.createElement("div");
	backdrop.className = "backdrop";
	backdrop.setAttribute("aria-hidden", "true");
	shadow.append(backdrop);
	const land = svg("g", world, { id: "land", "fill-rule": "evenodd" });
	const markers = svg("g", world, { id: "markers" });
	const visibleWorld = svg("g", svg("svg", backdrop), { "fill-rule": "evenodd" });
	visibleWorld.style.visibility = "hidden";
	const tints = new Map();
	const tip = document.createElement("aside");
	tip.setAttribute("aria-hidden", "true");
	shadow.append(tip);
	host.prepend(root);
	let scale = 1;
	let zoom = 1;
	let x = 0;
	let y = 0;
	let w = 0;
	let h = 0;
	const points = new Map();
	const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
	let highlighted;
	let highlightedTint;
	let cursor;
	let pendingTip;
	function hideTip() {
		pendingTip = null;
		points.get(highlighted)?.classList.remove("highlight");
		highlighted = null;
		highlightedTint?.classList.remove("highlight");
		highlightedTint = null;
		tip.classList.remove("visible");
	}
	function showTip(node, clientX, clientY) {
		if (entranceObserver || entrances.get(node)?.effect.getComputedTiming().progress === 0) {
			hideTip();
			pendingTip = node;
			return;
		}
		pendingTip = null;
		if (highlighted !== node) {
			// A city changes the label without interrupting the country highlight.
			const country = node.matches(".land")
				? node
				: shadow.elementsFromPoint(clientX, clientY).find((el) => el.matches(".land"));
			const tint = tints.get(country);
			if (tint !== highlightedTint) {
				highlightedTint?.classList.remove("highlight");
				highlightedTint = tint;
				tint?.classList.add("highlight");
			}
			points.get(highlighted)?.classList.remove("highlight");
			highlighted = node;
			points.get(node)?.classList.add("highlight");
			tip.textContent = node.getAttribute("aria-label");
		}
		const frame = root.getBoundingClientRect();
		const left = clientX - frame.left - tip.offsetWidth / 2;
		const above = clientY - tip.offsetHeight - 14;
		const below = above < Math.max(0, frame.top);
		const top = (below ? clientY + 18 : above) - frame.top;
		tip.style.translate = `${Math.max(0, Math.min(w - tip.offsetWidth, left))}px ${Math.max(0, Math.min(h - tip.offsetHeight, top))}px`;
		tip.style.transformOrigin = below ? "top center" : "bottom center";
		tip.classList.add("visible");
	}
	function limitPan(value, extent) {
		return Math.max(-extent / 2, Math.min(extent / 2, value));
	}
	function render() {
		scale = Math.min(w / width, h / height) * zoom || 1;
		x = limitPan(x, width * scale);
		y = limitPan(y, height * scale);
		const transform = `translate(${w / 2 + x} ${h / 2 + y}) scale(${scale}) translate(-18000 -12200)`;
		world.setAttribute("transform", transform);
		visibleWorld.setAttribute("transform", transform);
		// Keep nearby cities distinct at small scales and cap the radius when zooming in.
		const radius = Math.min(135, 4.5 / scale);
		for (const node of points.keys()) {
			node.setAttribute("r", String(radius));
		}
	}
	// Damped motion keeps its velocity when another click or wheel event changes the target.
	let target;
	let frameId;
	let lastTime;
	const velocity = { x: 0, y: 0, zoom: 0 };
	function stopZoom() {
		cancelAnimationFrame(frameId);
		target = null;
		velocity.x = velocity.y = velocity.zoom = 0;
	}
	function animate(time) {
		const dt = Math.max(0, time - lastTime) / 1000;
		lastTime = time;
		const rate = 20;
		const decay = Math.exp(-rate * dt);
		function step(key, current) {
			const offset = current - target[key];
			const delta = (velocity[key] + rate * offset) * dt;
			velocity[key] = (velocity[key] - rate * delta) * decay;
			return target[key] + (offset + delta) * decay;
		}
		x = step("x", x);
		y = step("y", y);
		zoom = step("zoom", zoom);
		if (
			Math.max(Math.abs(target.x - x), Math.abs(target.y - y), w * Math.abs(target.zoom - zoom)) <
			0.1
		) {
			({ x, y, zoom } = target);
			stopZoom();
		} else {
			frameId = requestAnimationFrame(animate);
		}
		render();
		if (!target && cursor) {
			const node = shadow.elementFromPoint(cursor.x, cursor.y);
			if (node?.matches(".land,.point")) showTip(node, cursor.x, cursor.y);
		}
	}
	function moveTo(next, smooth) {
		finishEntrance();
		hideTip();
		if (!smooth || reducedMotion.matches) {
			stopZoom();
			({ x, y, zoom } = next);
			render();
			return;
		}
		if (!target) {
			lastTime = performance.now();
			frameId = requestAnimationFrame(animate);
		}
		// The spring must be able to reach its target even at the edge of the map.
		const nextScale = Math.min(w / width, h / height) * next.zoom;
		target = {
			x: limitPan(next.x, width * nextScale),
			y: limitPan(next.y, height * nextScale),
			zoom: next.zoom,
		};
	}
	function magnify(factor, cx = w / 2, cy = h / 2, smooth = true) {
		const from = target ?? { x, y, zoom };
		const next = Math.max(0.5, Math.min(32, from.zoom * factor));
		if (smooth && from.zoom > 1 && next <= 1) {
			moveTo({ x: 0, y: 0, zoom: 1 }, smooth);
			return;
		}
		moveTo(
			{
				x: ((from.x + w / 2 - cx) * next) / from.zoom + cx - w / 2,
				y: ((from.y + h / 2 - cy) * next) / from.zoom + cy - h / 2,
				zoom: next,
			},
			smooth,
		);
	}
	function describe(node, label) {
		node.setAttribute("aria-label", label);
		node.tabIndex = node.previousElementSibling ? -1 : 0;
		node.onfocus = () => {
			if (!node.matches(":focus-visible") || pointers.size) return;
			finishEntrance();
			cursor = null;
			stopZoom();
			const box = node.getBoundingClientRect();
			const frame = root.getBoundingClientRect();
			const dx = (box.left + box.right) / 2 - frame.left - w / 2;
			const dy = (box.top + box.bottom) / 2 - frame.top - h / 2;
			if (Math.abs(dx) > w / 2 || Math.abs(dy) > h / 2) {
				x -= dx;
				y -= dy;
				render();
			}
			const anchor = node.getBoundingClientRect();
			showTip(
				node,
				anchor.left + anchor.width / 2,
				anchor.top + (node.matches(".point") ? anchor.height / 2 : 0),
			);
		};
		node.onblur = () => {
			if (highlighted === node) hideTip();
		};
		node.onkeydown = (event) => {
			const step = ["ArrowLeft", "ArrowUp"].includes(event.key)
				? -1
				: ["ArrowRight", "ArrowDown"].includes(event.key)
					? 1
					: 0;
			if (!step) return;
			event.preventDefault();
			const parent = node.parentNode;
			const next =
				step > 0
					? node.nextElementSibling || parent.firstElementChild
					: node.previousElementSibling || parent.lastElementChild;
			node.tabIndex = -1;
			next.tabIndex = 0;
			next.focus({ preventScroll: true });
		};
	}
	for (const [code, name, d] of countries) {
		const path = svg("path", land, { d, class: "land", "data-country": code, role: "img" });
		path.id = `country-${code}`;
		const country = svg("g", visibleWorld);
		svg("use", country, { href: `#${path.id}` });
		// Keep the hover tint with the moving country. Transitions inside <use> can snap in Firefox.
		tints.set(path, svg("use", country, { href: `#${path.id}`, class: "tint" }));
		describe(path, name);
		if (activeCountries.has(code)) path.classList.add("active");
		if (mutedCountries.has(code)) path.classList.add("muted");
	}
	const visibleMarkers = svg("g", visibleWorld);
	for (const { longitude, latitude, title } of cities) {
		const [cx, cy] = project(longitude, latitude);
		const point = svg("circle", markers, { cx, cy, class: "point", role: "img" });
		point.id = `city-${points.size}`;
		// Scale only the visible dot so nearby cities keep their original hit areas.
		points.set(point, svg("use", visibleMarkers, { href: `#${point.id}`, class: "marker" }));
		describe(point, title);
	}
	const entrances = new Map();
	let entranceObserver = new IntersectionObserver(([entry]) => {
		if (!entry.isIntersecting || !entranceObserver) return;
		entranceObserver.disconnect();
		entranceObserver = null;
		visibleWorld.style.visibility = "";
		if (reducedMotion.matches) {
			visibleWorld.animate({ opacity: [0, 1] }, 150);
			return;
		}

		// Start at the visible southern edge, even when the map extends below the fold.
		const frame = entry.boundingClientRect;
		const south = Math.min(0.88, (entry.intersectionRect.bottom - frame.top) / frame.height);
		const north = Math.min(0.21, south - 0.2);
		const delays = Array.from(tints.keys(), (path, i) => {
			const bounds = path.getBBox();
			const center = (bounds.y + bounds.height / 2) / height;
			const progress = (south - center) / (south - north);
			// A small, repeatable offset keeps neighbours from landing in rows.
			return Math.max(0, Math.min(1200, progress * 1200 + (i * 29) % 61 - 30));
		});
		const easing = "cubic-bezier(.33,0,.25,1)";
		const drop = (source, node, delay, distance, duration) => {
			const animation = node.animate(
				{
					transform: [`translateY(${-distance / scale}px)`, "translateY(0px)"],
					opacity: [0, 1],
				},
				{ delay, duration, easing, fill: "backwards" },
			);
			entrances.set(source, animation);
			animation.onfinish = () => {
				entrances.delete(source);
				if (cursor && pendingTip === source) {
					showTip(source, cursor.x, cursor.y);
				}
			};
		};
		let index = 0;
		for (const [path, tint] of tints) {
			drop(path, tint.parentNode, delays[index++], 14, 1200);
		}
		let cityIndex = 0;
		for (const [point, marker] of points) {
			const delay = 1300 + (cityIndex++ * 37) % 110;
			drop(point, marker, delay, 6, 1000);
		}
	});
	function finishEntrance() {
		if (!entranceObserver && !entrances.size) return;
		entranceObserver?.disconnect();
		entranceObserver = null;
		visibleWorld.style.visibility = "";
		for (const animation of entrances.values()) animation.cancel();
		entrances.clear();
	}
	entranceObserver.observe(host);
	let moved = false;
	const box = svg("rect", canvas, {
		fill: "var(--color-link)",
		"fill-opacity": 0.17,
		stroke: "var(--color-link)",
		visibility: "hidden",
		"pointer-events": "none",
	});
	const pointers = new Map();
	let startX = 0;
	let startY = 0;
	let selecting = false;
	function gesture() {
		const [a, b = a] = [...pointers.values()];
		return {
			cx: (a[0] + b[0]) / 2,
			cy: (a[1] + b[1]) / 2,
			distance: Math.hypot(a[0] - b[0], a[1] - b[1]),
		};
	}
	canvas.onpointerdown = (e) => {
		if (e.button !== 0) return;
		finishEntrance();
		cursor = null;
		stopZoom();
		hideTip();
		const frame = canvas.getBoundingClientRect();
		startX = e.clientX - frame.left;
		startY = e.clientY - frame.top;
		pointers.set(e.pointerId, [startX, startY]);
		moved = pointers.size > 1;
		selecting = !moved && e.shiftKey;
		e.target.setPointerCapture(e.pointerId);
	};
	canvas.onpointerleave = (e) => {
		cursor = null;
		if (e.pointerType !== "touch") hideTip();
	};
	canvas.onpointermove = (e) => {
		if (!pointers.has(e.pointerId)) {
			if (e.pointerType === "touch" || e.buttons) return;
			cursor = { x: e.clientX, y: e.clientY };
			if (!target && e.target.matches(".land,.point")) showTip(e.target, cursor.x, cursor.y);
			else if (highlighted || pendingTip) hideTip();
			return;
		}
		const frame = canvas.getBoundingClientRect();
		const a = e.clientX - frame.left;
		const b = e.clientY - frame.top;
		if (!moved && Math.hypot(a - startX, b - startY) < 4) return;
		moved = true;
		const old = gesture();
		pointers.set(e.pointerId, [a, b]);
		const next = gesture();
		if (selecting) {
			box.setAttribute("visibility", "visible");
			box.setAttribute("x", String(Math.min(startX, a)));
			box.setAttribute("y", String(Math.min(startY, b)));
			box.setAttribute("width", String(Math.abs(startX - a)));
			box.setAttribute("height", String(Math.abs(startY - b)));
			return;
		}
		x += next.cx - old.cx;
		y += next.cy - old.cy;
		magnify(
			old.distance && next.distance ? next.distance / old.distance : 1,
			next.cx,
			next.cy,
			false,
		);
	};
	canvas.onpointerup = canvas.onpointercancel = (e) => {
		pointers.delete(e.pointerId);
		if (!moved && e.type === "pointerup" && e.target.matches(".land,.point"))
			showTip(e.target, e.clientX, e.clientY);
		if (selecting && moved && e.type === "pointerup") {
			const area = box.getBBox();
			if (area.width > 5 && area.height > 5) {
				const factor = Math.min(w / area.width, h / area.height, 32 / zoom);
				moveTo(
					{
						x: (x + w / 2 - area.x - area.width / 2) * factor,
						y: (y + h / 2 - area.y - area.height / 2) * factor,
						zoom: zoom * factor,
					},
					true,
				);
			}
		}
		selecting = false;
		box.setAttribute("visibility", "hidden");
	};
	canvas.addEventListener(
		"wheel",
		(e) => {
			if (!e.ctrlKey && !e.metaKey) return;
			e.preventDefault();
			const frame = canvas.getBoundingClientRect();
			magnify(Math.exp(-e.deltaY * 0.004), e.clientX - frame.left, e.clientY - frame.top);
		},
		{ passive: false },
	);
	canvas.onkeydown = (e) => {
		if (e.key === "+" || e.key === "=") magnify(1.5, w / 2, h / 2, false);
		else if (e.key === "-") magnify(1 / 1.5, w / 2, h / 2, false);
		else if (e.key === "Home") moveTo({ x: 0, y: 0, zoom: 1 }, false);
		else if (e.key === "Escape") hideTip();
		else return;
		e.preventDefault();
	};
	const zoomIn = host.querySelector('[data-zoom="in"]');
	const zoomOut = host.querySelector('[data-zoom="out"]');
	zoomIn.onclick = () => magnify(1.5);
	zoomOut.onclick = () => magnify(1 / 1.5);

	const observer = new ResizeObserver(() => {
		// Extend the drawing surface to the page edges without changing the map's origin.
		const frame = root.getBoundingClientRect();
		const page = document.body.getBoundingClientRect();
		backdrop.style.setProperty("--above", `${frame.top - page.top}px`);
		backdrop.style.setProperty("--below", `${page.bottom - frame.bottom}px`);
		backdrop.style.setProperty("--side", `${frame.left}px`);
		stopZoom();
		hideTip();
		const ratio = (Math.min(root.clientWidth / width, root.clientHeight / height) * zoom) / scale;
		w = root.clientWidth;
		h = root.clientHeight;
		x *= ratio;
		y *= ratio;
		render();
	});
	function onScroll() {
		if (!cursor) return;
		cursor = null;
		hideTip();
	}
	window.addEventListener("scroll", onScroll, { passive: true });
	observer.observe(root);
	observer.observe(document.body);
	return () => {
		finishEntrance();
		stopZoom();
		window.removeEventListener("scroll", onScroll);
		observer.disconnect();
		root.remove();
	};
}

const countries = [
	["AD", "Андорра", "M18171,12296 18145,12305 18143,12283Z"],
	[
		"AE",
		"Объединённые Арабские Эмираты",
		"M23630,14345 23639,14419 23606,14445 23600,14422 23582,14426 23576,14500 23599,14520 23547,14533 23519,14668 23256,14643 23157,14495 23212,14530 23265,14510 23415,14508 23608,14299ZM23333,14498 23319,14495 23341,14482Z",
	],
	[
		"AF",
		"Афганистан",
		"M24652,12969 24776,12991 24807,13019 24891,12970 24930,12998 24949,12943 25019,12939 25021,12896 25088,12828 25126,12847 25128,12897 25158,12898 25143,12996 25167,13050 25338,12954 25372,12960 25365,12982 25435,12960 25489,12983 25437,12993 25454,13010 25404,13034 25225,13045 25123,13122 25162,13237 25097,13317 25105,13375 24989,13380 25026,13466 24950,13498 24924,13568 24928,13627 24887,13662 24816,13643 24758,13677 24774,13696 24745,13709 24683,13706 24640,13747 24618,13872 24410,13923 24248,13921 24084,13869 24181,13747 24166,13692 24082,13679 24056,13494 24092,13440 24051,13424 24049,13369 24089,13342 24073,13318 24108,13277 24126,13184 24198,13205 24231,13239 24269,13228 24306,13205 24313,13156 24404,13134 24451,13094 24482,12996 24555,12981 24577,12941Z",
	],
	[
		"AG",
		"Антигуа и Барбуда",
		"M11828,15271 11825,15275 11814,15273 11812,15268 11811,15264 11818,15257 11826,15260 11829,15264 11831,15264 11831,15267 11831,15269ZM11825,15214 11824,15217 11816,15212 11813,15203 11813,15201 11815,15200 11818,15201 11822,15202 11825,15205Z",
	],
	["AI", "Ангилья", "M11700,15146 11684,15152 11685,15149 11697,15141 11702,15142Z"],
	[
		"AL",
		"Албания",
		"M19934,12381 19928,12341 19965,12279 19979,12299 20006,12290 20049,12334 20057,12381 20049,12461 20096,12517 20103,12547 20066,12614 20031,12632 20025,12671 20000,12667 19985,12623 19932,12576 19946,12576 19934,12542 19958,12412Z",
	],
	[
		"AM",
		"Армения",
		"M22477,12667 22440,12629 22367,12612 22372,12534 22344,12483 22500,12459 22519,12478 22507,12487 22559,12518 22545,12559 22596,12598 22589,12626 22558,12632 22648,12687 22649,12770 22611,12774 22578,12688ZM22502,12494 22503,12490 22502,12487 22499,12486 22496,12487 22496,12490 22497,12494 22500,12495ZM22555,12548 22551,12550 22548,12549 22548,12544 22550,12542 22553,12542 22556,12544Z",
	],
	[
		"AO",
		"Ангола",
		"M19307,17464 19245,17508 19250,17571 19221,17577 19202,17501 19280,17443ZM20397,18094 20396,18310 20198,18311 20204,18649 20215,18683 20338,18793 20075,18832 19896,18810 19840,18767 19399,18768 19310,18722 19255,18748 19174,18752 19175,18604 19202,18571 19255,18356 19360,18238 19379,18190 19383,18100 19300,17909 19336,17872 19338,17840 19228,17614 19307,17588 19643,17591 19670,17618 19698,17728 19758,17813 19934,17799 19953,17716 19988,17700 20059,17694 20061,17730 20178,17733 20181,17951 20227,18031 20223,18119Z",
	],
	[
		"AR",
		"Аргентина",
		"M12239,20169 12213,20216 12180,20436 12147,20655 12172,20702 12283,20785 12266,20867 12325,20906 12333,20969 12245,21125 12182,21169 11889,21241 11767,21216 11770,21273 11795,21290 11760,21397 11775,21460 11760,21488 11638,21524 11513,21468 11487,21487 11501,21650 11558,21695 11590,21690 11577,21666 11620,21652 11638,21730 11597,21756 11551,21706 11503,21726 11497,21739 11568,21768 11475,21850 11471,21960 11435,22002 11436,22051 11381,22045 11306,22086 11244,22188 11249,22257 11322,22339 11415,22361 11419,22432 11377,22460 11419,22477 11253,22629 11209,22788 11174,22807 11133,22752 11134,22781 11102,22791 11140,22792 11158,22815 11106,22851 11064,22952 11086,22963 11094,23035 11053,23041 11108,23062 11156,23167 11004,23110 10803,23103 10759,23034 10766,22898 10749,22886 10685,22907 10642,22726 10654,22685 10686,22683 10697,22639 10739,22605 10739,22564 10771,22520 10748,22467 10765,22410 10810,22367 10806,22313 10830,22287 10812,22216 10837,22186 10825,22132 10865,22083 10794,22018 10864,22020 10884,21988 10879,21971 10818,21963 10832,21900 10810,21819 10825,21804 10785,21770 10786,21714 10789,21670 10825,21642 10806,21475 10830,21415 10828,21324 10846,21319 10860,21233 10914,21191 10883,21084 10881,20968 10894,20928 10960,20871 10944,20771 11015,20646 11018,20533 10992,20523 10975,20376 10941,20330 10948,20281 10969,20266 10983,20192 11016,20168 10997,20070 11034,19966 11083,19910 11115,19823 11168,19803 11141,19747 11159,19711 11140,19637 11162,19593 11144,19555 11175,19516 11264,19477 11299,19365 11281,19345 11378,19235 11423,19267 11539,19281 11567,19346 11608,19259 11717,19256 11735,19281 11897,19447 12011,19484 12236,19620 12243,19642 12189,19714 12140,19841 12356,19868 12393,19840 12429,19853 12524,19754 12538,19647 12611,19657 12633,19719 12616,19819 12427,19942 12431,19962 12411,19961ZM11135,23588 11137,23215 11176,23287 11157,23282 11151,23316 11186,23326 11271,23450 11376,23532 11482,23557 11453,23598 11349,23619ZM11545,23564 11618,23566 11536,23596 11524,23583ZM11812,21264 11813,21272 11808,21271 11796,21263 11792,21256 11791,21253 11803,21256 11809,21259Z",
	],
	[
		"AS",
		"Американское Самоа",
		"M927,18450 923,18451 918,18446 928,18443 931,18441 943,18442 936,18443Z",
	],
	[
		"AT",
		"Австрия",
		"M18953,11622 18952,11585 18997,11588 19018,11621 19044,11581 19104,11604 19221,11556 19301,11592 19276,11498 19337,11460 19347,11428 19372,11433 19381,11399 19405,11424 19469,11424 19499,11363 19606,11400 19654,11394 19695,11424 19687,11456 19715,11513 19707,11558 19642,11563 19668,11583 19644,11603 19645,11661 19609,11682 19596,11709 19489,11720 19455,11750 19370,11732 19239,11706 19217,11650 19124,11666 19099,11695 19045,11682 19035,11664 19013,11684 18958,11654Z",
	],
	[
		"AU",
		"Австралия",
		"M32318,18204 32311,18240 32340,18274 32376,18450 32396,18462 32447,18438 32529,18512 32543,18664 32591,18716 32613,18792 32603,18859 32633,18889 32638,18933 32742,18976 32774,19017 32876,19073 32888,19093 32868,19104 32945,19211 32970,19304 33001,19313 33002,19274 33054,19317 33067,19301 33084,19414 33190,19495 33316,19690 33312,19828 33362,19995 33294,20314 33247,20433 33181,20487 33129,20569 33081,20740 33020,20843 32993,21054 32948,21085 32788,21105 32686,21198 32622,21207 32647,21221 32640,21260 32616,21224 32594,21229 32540,21182 32548,21145 32496,21178 32472,21157 32512,21125 32489,21101 32440,21131 32467,21140 32354,21219 32246,21163 32142,21160 32039,21101 31978,21019 31973,20909 31897,20812 31929,20815 31928,20786 31818,20816 31851,20743 31809,20640 31769,20758 31688,20770 31701,20730 31739,20730 31749,20639 31793,20568 31778,20449 31724,20575 31643,20623 31589,20699 31597,20738 31565,20733 31512,20690 31545,20689 31522,20614 31472,20530 31417,20497 31423,20446 31367,20405 31276,20375 31221,20381 31114,20321 30895,20346 30732,20412 30592,20416 30424,20501 30351,20609 30215,20618 30141,20598 29985,20616 29945,20664 29890,20677 29786,20747 29652,20739 29501,20650 29499,20561 29536,20576 29568,20522 29570,20345 29508,20212 29486,20049 29417,19928 29403,19845 29318,19714 29336,19703 29358,19756 29384,19750 29345,19650 29372,19709 29388,19697 29399,19730 29422,19726 29421,19678 29341,19501 29376,19410 29368,19325 29402,19243 29414,19308 29471,19237 29671,19112 29741,19119 29910,19041 29959,19046 30100,19000 30183,18881 30235,18842 30215,18783 30226,18740 30297,18667 30356,18780 30359,18729 30383,18738 30387,18717 30349,18672 30361,18645 30477,18663 30440,18652 30465,18608 30450,18618 30438,18596 30444,18569 30469,18546 30506,18563 30484,18534 30504,18518 30536,18530 30518,18488 30563,18441 30566,18469 30602,18465 30605,18412 30657,18431 30690,18388 30746,18417 30820,18492 30807,18552 30848,18495 30906,18505 30922,18534 30938,18507 30963,18532 30964,18502 30985,18500 30938,18455 30984,18370 31026,18342 31017,18307 31062,18275 31062,18253 31087,18266 31129,18216 31144,18237 31241,18239 31271,18221 31267,18173 31182,18138 31196,18125 31503,18229 31592,18191 31570,18230 31601,18228 31608,18252 31626,18253 31627,18222 31654,18205 31695,18245 31654,18289 31646,18334 31593,18343 31599,18395 31545,18509 31825,18696 31901,18715 31925,18760 32004,18799 32051,18791 32083,18769 32141,18628 32163,18523 32147,18393 32161,18305 32193,18285 32169,18245 32196,18214 32217,18101 32246,18077 32278,18119 32287,18191ZM33308,19666 33304,19605 33326,19553 33335,19590ZM31951,18681 31916,18699 31929,18670 31959,18662 31970,18675ZM31671,18394 31691,18396 31675,18426 31693,18440 31636,18438 31642,18400 31666,18381ZM31046,18176 31061,18190 31004,18187 31029,18141ZM31062,18145 31127,18126 31154,18151 31095,18201 31051,18170 31038,18126ZM31760,20831 31812,20845 31745,20873 31654,20850 31733,20813ZM32628,18855 32630,18881 32610,18857ZM31634,18168 31618,18176 31648,18154ZM32504,21474 32632,21524 32685,21525 32692,21505 32797,21474 32822,21483 32834,21665 32821,21632 32792,21714 32795,21797 32770,21789 32780,21762 32757,21751 32745,21776 32730,21743 32725,21801 32700,21793 32687,21856 32604,21847 32599,21823 32621,21815 32587,21812 32549,21762 32520,21667 32547,21703 32552,21684 32523,21663 32478,21558 32472,21459ZM32393,21386 32400,21317 32414,21365ZM32800,21340 32830,21369 32811,21405 32777,21354ZM32736,21826 32731,21841 32710,21831 32728,21810ZM32833,21411 32840,21435 32802,21424ZM27684,18227 27683,18224 27683,18224Z",
	],
	[
		"AW",
		"Аруба",
		"M11010,15745 11010,15748 11006,15746 11000,15740 10993,15735 10995,15730 10996,15728 11003,15733 11009,15742Z",
	],
	[
		"AX",
		"Аландские острова",
		"M19999,9384 20026,9402 19980,9438 19969,9401 19985,9410 19982,9376ZM19966,9417 19954,9425 19955,9405ZM20061,9446 20060,9451 20052,9452 20049,9448 20041,9448 20040,9446 20043,9442 20049,9439 20057,9440Z",
	],
	[
		"AZ",
		"Азербайджан",
		"M22482,12674 22477,12667 22578,12688 22611,12774 22548,12758ZM22887,12831 22859,12834 22802,12782 22828,12759 22810,12727 22832,12707 22800,12670 22649,12770 22648,12687 22558,12632 22589,12626 22596,12598 22545,12559 22559,12518 22506,12486 22519,12478 22500,12459 22528,12438 22653,12486 22667,12459 22618,12410 22643,12378 22675,12389 22732,12460 22779,12471 22857,12385 22946,12524 23037,12592 22955,12603 22936,12713 22885,12779ZM22555,12548 22556,12544 22553,12542 22550,12542 22548,12544 22548,12549 22551,12550ZM22502,12494 22500,12495 22497,12494 22496,12490 22496,12487 22499,12486 22502,12487 22503,12490Z",
	],
	[
		"BA",
		"Босния и Герцеговина",
		"M19935,11967 19912,12040 19958,12089 19925,12095 19950,12140 19919,12155 19895,12156 19903,12188 19885,12181 19846,12228 19844,12288 19767,12242 19759,12237 19725,12164 19630,12073 19574,11983 19579,11925 19629,11949 19692,11911 19781,11939 19866,11939 19901,11969Z",
	],
	[
		"BB",
		"Барбадос",
		"M12051,15680 12048,15682 12039,15678 12036,15673 12035,15658 12041,15656 12051,15668 12057,15673Z",
	],
	[
		"BD",
		"Бангладеш",
		"M26905,14734 26893,14615 26872,14608 26857,14562 26872,14496 26802,14458 26846,14396 26895,14388 26808,14318 26842,14242 26883,14278 26902,14260 26937,14305 26967,14282 26983,14384 27205,14398 27247,14423 27223,14430 27188,14505 27137,14516 27116,14564 27132,14624 27140,14612 27162,14638 27193,14561 27225,14561 27257,14746 27263,14819 27233,14804 27218,14820 27232,14874 27206,14833 27186,14706 27148,14648 27095,14679 27063,14625 27060,14571 27056,14590 27027,14586 27059,14607 27044,14663 27062,14705 27023,14762 27007,14756 27021,14727 26995,14741 26999,14693 26957,14769 26948,14714 26935,14774ZM27115,14725 27104,14733 27108,14688ZM27078,14734 27052,14737 27060,14650 27087,14691Z",
	],
	[
		"BE",
		"Бельгия",
		"M18423,10990 18503,10977 18521,11008 18580,11028 18564,11077 18599,11092 18634,11139 18612,11190 18598,11183 18574,11222 18579,11281 18551,11285 18487,11242 18482,11185 18455,11215 18415,11214 18417,11171 18369,11161 18311,11087 18276,11092 18252,11037 18335,10992 18343,11013 18390,11019Z",
	],
	[
		"BF",
		"Буркина-Фасо",
		"M18090,15894 17993,15881 17937,15901 17717,15893 17730,16048 17678,16005 17537,16024 17448,15952 17471,15809 17557,15757 17552,15722 17577,15710 17567,15676 17585,15657 17653,15669 17675,15621 17705,15622 17741,15562 17794,15566 17803,15539 17924,15478 18022,15492 18016,15535 18043,15589 18120,15652 18099,15651 18099,15684 18156,15726 18210,15719 18223,15743 18207,15759 18239,15802 18198,15851 18140,15849Z",
	],
	[
		"BG",
		"Болгария",
		"M20801,12368 20753,12374 20724,12351 20658,12371 20632,12402 20611,12401 20614,12446 20592,12456 20525,12465 20449,12423 20292,12453 20299,12396 20234,12321 20253,12299 20247,12250 20298,12202 20237,12121 20271,12057 20303,12079 20292,12113 20550,12136 20622,12089 20709,12067 20859,12126 20847,12175 20813,12174 20789,12262 20748,12301Z",
	],
	[
		"BH",
		"Бахрейн",
		"M23061,14319 23057,14327 23054,14324 23047,14310 23049,14299 23045,14285 23047,14280 23056,14278 23059,14279 23056,14284 23061,14292 23062,14306Z",
	],
	[
		"BI",
		"Бурунди",
		"M21055,17240 21043,17288 21078,17299 21079,17328 20995,17431 20940,17445 20901,17272 20970,17280 20993,17234Z",
	],
	[
		"BJ",
		"Бенин",
		"M18162,16377 18178,16369 18153,16299 18160,16091 18133,15995 18076,15956 18090,15894 18140,15849 18198,15851 18239,15802 18237,15768 18281,15752 18360,15822 18349,15853 18383,15933 18304,16088 18277,16091 18271,16362Z",
	],
	[
		"BL",
		"Сен-Бартелеми",
		"M11717,15183 11715,15183 11714,15182 11713,15180 11712,15179 11713,15178 11720,15179 11719,15180 11718,15182Z",
	],
	[
		"BM",
		"Бермудские Острова",
		"M11527,13585 11518,13589 11515,13588 11514,13587 11523,13583 11531,13574 11533,13574Z",
	],
	[
		"BN",
		"Бруней",
		"M29514,16509 29525,16565 29503,16509ZM29503,16509 29475,16528 29484,16560 29465,16596 29406,16540Z",
	],
	[
		"BO",
		"Боливия",
		"M11049,18778 11038,18746 11116,18656 11078,18637 11058,18580 11083,18542 11064,18496 11113,18432 11093,18381 11102,18299 11131,18260 11042,18102 11138,18118 11342,17995 11460,17976 11461,18132 11501,18206 11558,18254 11693,18277 11821,18365 11892,18362 11949,18392 11973,18527 11942,18528 11976,18567 11982,18649 12165,18651 12160,18750 12217,18779 12250,18853 12187,19015 12214,19040 12184,19059 12182,19023 12091,18966 11824,19004 11772,19102 11735,19281 11717,19256 11608,19259 11567,19346 11539,19281 11423,19267 11378,19235 11281,19345 11212,19345 11180,19181 11124,19086 11144,19038 11130,19012 11154,18982 11103,18932 11091,18836Z",
	],
	[
		"BR",
		"Бразилия",
		"M11312,16878 11370,16925 11432,16902 11453,16931 11497,16884 11579,16847 11599,16807 11657,16784 11661,16759 11595,16750 11578,16641 11521,16572 11598,16607 11666,16605 11714,16640 11729,16598 11900,16546 11940,16504 11926,16479 11986,16475 12001,16491 11985,16546 12030,16561 12045,16606 12015,16641 12001,16731 12024,16810 12077,16862 12118,16880 12268,16804 12352,16806 12407,16811 12386,16774 12402,16748 12502,16740 12538,16767 12587,16788 12623,16764 12710,16779 12835,16594 12854,16568 12878,16590 12929,16787 13004,16834 13010,16884 12872,17009 12802,17137 12734,17155 12805,17159 12911,17094 12931,17176 12960,17202 13069,17173 13036,17266 13079,17192 13129,17149 13165,17148 13155,17115 13188,17074 13258,17077 13260,17063 13454,17136 13467,17172 13492,17147 13535,17175 13546,17205 13524,17227 13556,17217 13562,17237 13528,17321 13577,17247 13581,17281 13662,17238 13852,17292 14004,17286 14152,17372 14283,17492 14461,17526 14517,17704 14517,17800 14466,17927 14264,18148 14264,18133 14198,18269 14160,18308 14131,18273 14115,18290 14091,18372 14112,18607 14085,18799 14035,18857 14022,18996 13905,19174 13900,19256 13829,19290 13796,19359 13704,19361 13691,19334 13678,19363 13536,19370 13538,19399 13454,19452 13403,19451 13313,19499 13201,19587 13180,19629 13160,19613 13152,19632 13127,19624 13160,19649 13125,19724 13145,19828 13120,19984 13025,20074 12908,20294 12796,20394 12794,20361 12873,20319 12942,20198 12944,20177 12898,20190 12870,20151 12872,20234 12803,20308 12735,20516 12663,20588 12647,20520 12687,20468 12624,20387 12475,20290 12440,20246 12400,20273 12396,20237 12317,20160 12279,20180 12239,20169 12411,19961 12431,19962 12427,19942 12616,19819 12633,19719 12611,19657 12538,19647 12576,19479 12537,19453 12458,19468 12415,19289 12355,19264 12316,19285 12204,19268 12217,19148 12184,19059 12214,19040 12187,19015 12250,18853 12217,18779 12160,18750 12165,18651 11982,18649 11976,18567 11942,18528 11973,18527 11949,18392 11892,18362 11821,18365 11693,18277 11558,18254 11501,18206 11461,18132 11460,17976 11342,17995 11138,18118 11042,18102 10936,18108 10946,17948 10876,18002 10786,18006 10762,17955 10679,17945 10703,17903 10600,17758 10628,17733 10624,17692 10686,17648 10676,17611 10711,17513 10920,17418 11003,17424 11060,17120 11037,17051 10993,17014 10995,16942 11085,16934 11069,16895 11015,16894 11015,16829 11182,16828 11181,16801 11212,16824 11260,16788 11292,16881ZM13037,17023 13161,17030 13117,17139 13083,17141 13077,17160 13049,17151 13019,17179 12949,17179 12924,17124 12942,17110 12920,17091 12935,17027 12975,17012ZM13474,19461 13455,19462 13470,19444ZM13550,17294 13540,17304 13552,17272ZM13026,16973 13016,16999 12966,16996 12973,16977ZM12970,16806 12954,16809 12951,16787ZM13056,17011 13017,17009 13050,16992ZM12957,16986 12938,16995 12963,16941ZM12985,16961 12972,16948 12994,16936ZM12817,17143 12845,17065 12875,17054 12872,17102Z",
	],
	[
		"BS",
		"Багамские Острова",
		"M10234,14499 10243,14555 10223,14554 10200,14502ZM10277,14317 10260,14303 10276,14243 10249,14211 10206,14205 10247,14205 10293,14247ZM10697,14831 10684,14854 10632,14854 10648,14831ZM10226,14449 10225,14476 10196,14495 10163,14467 10179,14396ZM10151,14225 10208,14229 10126,14250 10101,14229 10120,14241ZM10335,14363 10387,14401 10383,14455 10368,14437 10384,14404 10322,14369ZM10516,14647 10478,14618 10468,14563ZM10469,14505 10450,14511 10427,14451Z",
	],
	[
		"BT",
		"Бутан",
		"M27163,14109 27159,14131 27208,14161 27200,14210 27035,14206 26961,14226 26886,14198 26874,14174 26889,14159 26948,14075 26998,14046 27035,14054 27035,14072 27131,14074 27164,14090Z",
	],
	[
		"BW",
		"Ботсвана",
		"M20526,18809 20617,18993 20718,19053 20728,19093 20770,19098 20767,19156 20801,19208 20903,19234 20904,19258 20936,19277 20821,19331 20715,19421 20684,19500 20591,19555 20552,19657 20475,19674 20339,19616 20302,19619 20260,19709 20165,19790 20069,19786 20079,19685 20035,19587 19998,19559 19998,19256 20098,19252 20097,18864 20322,18830 20360,18879 20424,18833Z",
	],
	[
		"BY",
		"Беларусь",
		"M21176,10875 21108,10879 21076,10908 21054,11010 21016,10976 20935,10991 20910,10952 20873,10983 20818,10955 20770,10976 20714,10932 20579,10904 20436,10913 20361,10969 20365,10885 20318,10845 20392,10765 20348,10569 20432,10577 20546,10509 20551,10532 20575,10532 20555,10502 20586,10401 20678,10339 20646,10327 20659,10269 20705,10240 20758,10246 20815,10185 20879,10220 20909,10206 20938,10221 20948,10266 21023,10238 21091,10287 21081,10338 21098,10378 21080,10424 21115,10452 21107,10475 21140,10526 21183,10554 21175,10591 21245,10611 21271,10657 21214,10712 21142,10694 21126,10724 21156,10767Z",
	],
	[
		"BZ",
		"Белиз",
		"M9084,15189 9170,15120 9191,15146 9169,15313 9111,15390 9076,15390ZM9205,15178 9200,15179 9204,15173 9205,15170 9210,15153 9214,15153 9215,15155ZM9215,15230 9207,15245 9207,15241 9210,15230 9214,15226 9217,15222 9217,15217 9221,15220 9220,15224Z",
	],
	[
		"CA",
		"Канада",
		"M4734,10537 4770,10542 4783,10567 4754,10618 4783,10609 4787,10553 4833,10535 4804,10676 4765,10696 4725,10675 4757,10669 4715,10642 4692,10587 4695,10532ZM4825,10694 4837,10740 4803,10747 4854,10776 4841,10797 4886,10844 4878,10866 4783,10763 4786,10727 4745,10704ZM5280,11109 5452,11160 5517,11282 5615,11345 5669,11452 5608,11456 5488,11400 5519,11331 5507,11361 5451,11373 5417,11349 5436,11335 5405,11325 5406,11302 5348,11302 5344,11274 5387,11260 5310,11218 5289,11228 5275,11188 5214,11189 5209,11140 5251,11146 5253,11118 5194,11131 5165,11093 5208,11074ZM4997,10230 4990,10191 4818,10104 4813,10067 4790,10055 4797,10024 4766,10014 4777,9992 4660,9765 4509,9599 4495,9538 4452,9496 4368,9533 4342,9622 4256,9670 4241,9607 4081,9438 4092,9385 4032,9388 4003,9418 3900,9394 3900,7158 4002,7166 4082,7197 4213,7316 4328,7373 4388,7375 4474,7430 4457,7386 4412,7366 4408,7344 4442,7335 4409,7311 4431,7255 4471,7256 4486,7210 4554,7208 4559,7149 4612,7199 4583,7271 4684,7220 4708,7164 4760,7156 4746,7136 4784,7142 4856,7081 4886,7084 4933,7020 5006,7030 5032,7000 5035,7057 4917,7158 4806,7191 4767,7256 4731,7269 4662,7374 4680,7415 4670,7385 4742,7385 4728,7320 4808,7261 4821,7221 4866,7220 4868,7241 4894,7215 4903,7284 4988,7138 5110,7067 5084,7115 5095,7144 5115,7129 5172,7025 5232,6980 5203,6971 5183,6933 5201,6887 5277,6970 5375,7188 5448,7244 5483,7222 5465,7155 5521,7066 5501,7049 5544,7012 5559,7124 5588,7147 5552,7223 5566,7240 5647,7233 5697,7112 5793,7110 5904,7155 5986,7235 6113,7270 6277,7367 6394,7388 6376,7350 6419,7346 6501,7384 6604,7508 6590,7544 6523,7543 6487,7580 6457,7641 6487,7663 6750,7700 6901,7671 6993,7617 7037,7686 7092,7692 7115,7768 7139,7722 7201,7811 7201,7852 7150,7853 7274,8029 7229,7943 7227,7881 7284,7907 7204,7664 7220,7605 7358,7562 7360,7529 7407,7496 7425,7455 7407,7443 7376,7459 7339,7519 7238,7526 7227,7569 7168,7574 7128,7535 7169,7450 7384,7365 7431,7390 7462,7504 7535,7554 7551,7598 7653,7585 7768,7685 7845,7697 7979,7658 8108,7688 8159,7667 8130,7624 8137,7596 8207,7692 8255,7717 8281,7696 8279,7654 8226,7621 8181,7636 8135,7517 8178,7530 8221,7511 8207,7474 8259,7481 8302,7547 8357,7532 8328,7605 8403,7548 8363,7745 8386,7807 8428,7795 8422,7829 8447,7823 8458,7873 8423,7885 8358,7867 8421,7974 8395,7896 8460,7890 8474,7809 8435,7685 8457,7603 8526,7596 8655,7448 8636,7444 8615,7342 8594,7402 8552,7414 8540,7397 8592,7308 8574,7300 8575,7254 8638,7225 8625,7279 8657,7237 8647,7207 8573,7214 8537,7158 8518,7179 8404,7114 8345,6995 8370,6905 8412,6894 8411,6850 8374,6866 8345,6816 8355,6683 8394,6629 8444,6653 8459,6604 8417,6593 8416,6571 8480,6473 8527,6447 8544,6449 8569,6518 8625,6525 8624,6558 8702,6664 8704,6807 8764,6868 8795,6967 8818,6956 8844,7004 8814,7018 8768,6988 8749,7026 8802,7045 8711,7153 8769,7152 8809,7192 8880,7160 8856,7194 8955,7208 8911,7267 8876,7262 8952,7375 8943,7487 8980,7546 9010,7483 9033,7338 9072,7271 9094,7268 9178,7366 9219,7522 9211,7549 9176,7524 9165,7538 9169,7629 9264,7831 9344,7752 9360,7668 9405,7596 9431,7434 9448,7406 9513,7405 9489,7386 9514,7322 9461,7277 9449,7102 9568,7102 9633,7144 9763,7161 9725,7203 9769,7227 9777,7273 9827,7270 9868,7304 9804,7375 9862,7384 9872,7437 9809,7492 9745,7489 9778,7576 9799,7563 9802,7652 9871,7748 9853,7859 9659,8036 9600,7946 9515,7869 9489,7905 9526,7894 9578,7957 9613,8075 9571,8055 9554,8082 9537,8076 9440,7986 9329,7998 9331,8038 9404,8098 9271,8284 9203,8286 9126,8206 9025,8143 9006,8144 9011,8160 8859,8137 8896,8169 8902,8147 9008,8181 9103,8286 9297,8322 9200,8545 9135,8599 9080,8575 9087,8608 9038,8594 9019,8560 8996,8569 9014,8611 8983,8606 8999,8645 8985,8671 8919,8696 8802,8641 8745,8640 8630,8567 8644,8632 8673,8637 8662,8613 8784,8671 8753,8702 8816,8670 8929,8758 8913,8837 8855,8868 8789,8855 8761,8869 8806,8918 8745,8924 8723,8967 8747,9006 8679,8963 8709,8996 8693,9029 8665,9035 8667,9056 8642,9054 8669,9091 8609,9151 8549,9332 8524,9354 8521,9599 8504,9638 8571,9706 8567,9786 8588,9702 8682,9704 8757,9970 8720,10043 8889,9985 8941,9988 9117,10063 9252,10206 9432,10281 9478,10326 9463,10373 9494,10337 9609,10332 9761,10375 9778,10419 9758,10517 9786,10590 9771,10722 9840,10821 9817,10855 9853,10858 9934,10930 9956,10990 9915,11032 9963,10999 9990,11007 10065,11090 10027,11028 10031,10997 10070,10952 10110,11020 10127,10973 10102,10928 10155,10849 10090,10617 10099,10555 10029,10444 10222,10336 10324,10211 10347,10120 10343,9996 10311,9888 10245,9797 10148,9713 10224,9577 10227,9519 10265,9538 10251,9517 10271,9450 10241,9437 10255,9425 10232,9368 10250,9345 10221,9325 10240,9287 10182,9288 10249,9136 10198,9077 10187,8981 10263,8919 10418,8974 10421,9003 10466,8975 10537,9017 10535,8997 10629,8940 10733,9017 10723,9076 10749,9058 10777,9077 10796,9109 10778,9129 10813,9108 10836,9123 10815,9160 10858,9218 10972,9237 11001,9281 11050,9243 11060,9283 11024,9366 11033,9439 10935,9449 11027,9471 11032,9585 11066,9592 11047,9677 11032,9684 11022,9660 10985,9698 11021,9711 11083,9671 11130,9670 11159,9693 11169,9800 11096,9861 11159,9833 11198,9751 11211,9787 11194,9817 11224,9766 11232,9845 11243,9802 11328,9750 11364,9692 11400,9761 11396,9686 11430,9645 11462,9640 11430,9610 11459,9590 11452,9559 11496,9576 11459,9546 11457,9499 11495,9504 11483,9473 11529,9387 11558,9420 11523,9452 11572,9442 11577,9506 11594,9490 11625,9551 11605,9577 11622,9597 11646,9586 11658,9614 11603,9641 11678,9640 11672,9677 11695,9675 11713,9715 11646,9780 11679,9754 11741,9753 11719,9805 11674,9840 11751,9814 11810,9869 11803,9916 11750,9939 11808,9951 11802,9983 11867,10027 11863,10087 11750,10065 11826,10115 11799,10129 11857,10145 11829,10158 11864,10171 11855,10211 11891,10234 11926,10221 11944,10259 11966,10249 11981,10302 11938,10376 12024,10333 12056,10356 12016,10419 12074,10352 12100,10361 12122,10415 12160,10426 12204,10408 12260,10458 12137,10551 12018,10587 11986,10627 11960,10618 11990,10646 11967,10683 12135,10563 12206,10543 12168,10539 12181,10520 12258,10531 12287,10594 12247,10627 12267,10649 12316,10603 12354,10599 12420,10692 12420,10786 12368,10802 12425,10814 12422,10832 12399,10827 12430,10869 12298,10981 12149,11005 12011,11160 11828,11193 11728,11162 11350,11176 11306,11210 11263,11310 11172,11333 11045,11477 10898,11446 11013,11488 11001,11553 10873,11692 10702,11777 10652,11845 10596,11879 10568,11875 10603,11901 10529,11950 10482,11964 10385,12048 10318,12142 10128,12142 10083,12164 10108,12237 10096,12255 9731,12407 9697,12386 9685,12345 9745,12279 9786,12150 9745,11901 9641,11834 9653,11808 9638,11791 9602,11795 9585,11729 9544,11741 9512,11677 9162,11469 9054,11515 8908,11483 8848,11505 8783,11463 8759,11473 8700,11422 8629,11435 8538,11402 8515,11317 8484,11307 8484,11364 5721,11364 5692,11366 5680,11341 5677,11323 5712,11302 5672,11311 5681,11259 5649,11302 5597,11271 5601,11250 5618,11273 5642,11259 5613,11250 5612,11182 5602,11229 5572,11245 5522,11206 5494,11144 5514,11072 5494,11129 5449,11130 5446,11108 5436,11136 5403,11133 5355,11123 5410,11099 5349,11103 5363,11078 5348,11043 5337,11065 5294,11073 5229,11028 5258,10955 5331,10939 5266,10939 5236,10976 5215,10944 5220,10860 5256,10833 5276,10827 5329,10881 5279,10810 5305,10768 5298,10753 5293,10785 5221,10844 5190,10926 5164,10865 5206,10802 5173,10832 5195,10742 5163,10756 5148,10704 5083,10638 5115,10609 5109,10634 5207,10681 5179,10646 5132,10634 5125,10596 5147,10583 5104,10586 5044,10685 4966,10606 4996,10536 5037,10520 4992,10528 4957,10487 5044,10306 5020,10288 4995,10377ZM7018,3771 7064,3850 7052,3938 6958,3949 6883,3904 6848,3959 6787,3914 6678,3947 6672,3920 6714,3863 6829,3809 6912,3728 6959,3717ZM6954,4043 7038,4056 7023,4113 6913,4172 6928,4197 6985,4205 6980,4317 6805,4400 6763,4391 6684,4314 6678,4139 6879,4050ZM6445,4391 6449,4423 6367,4493 6419,4582 6375,4598 6402,4692 6378,4725 6300,4759 6285,4859 6251,4869 6201,4813 6212,4641 6170,4671 6153,4753 6121,4767 6136,4843 6092,4932 6042,4847 6026,4934 6046,4991 6009,5041 5959,5055 5915,4907 5879,4990 5809,4969 5747,5003 5741,4916 5710,4927 5748,4835 5844,4793 6091,4417 6199,4383 6258,4412 6285,4392 6316,4402 6330,4383 6296,4344 6349,4306ZM7171,4960 7215,4959 7228,4985 7198,5063 7246,5024 7278,5028 7309,5114 7311,5072 7331,5061 7315,5003 7347,4961 7410,4980 7440,5012 7452,5105 7414,5308 7391,5348 7294,5410 7218,5383 7153,5403 7117,5358 7050,5428 6961,5454 6906,5521 6827,5572 6698,5609 6616,5577 6573,5534 6569,5492 6716,5392 6833,5375 6892,5307 6891,5283 6779,5331 6740,5300 6705,5341 6629,5356 6611,5301 6653,5220 6612,5236 6598,5213 6583,5290 6549,5275 6555,5349 6498,5392 6459,5338 6427,5395 6352,5316 6300,5322 6243,5292 6274,5203 6392,5189 6486,5115 6357,5152 6284,5128 6320,5077 6501,5026 6366,5032 6334,5001 6341,4943 6379,4902 6522,4911 6418,4871 6442,4800 6500,4774 6581,4794 6618,4897 6683,4876 6730,4899 6813,5008 6794,5051 6845,5056 6895,5167 7091,5184 7106,5106 7020,5040 7013,5012 7055,4974 7057,4938 6980,4862 6969,4817 7066,4660 7117,4634 7153,4670 7137,4736 7188,4886 7159,4948ZM6548,6247 6642,6227 6671,6126 6725,6114 6873,6206 6864,6254 6810,6326 6832,6344 6869,6293 6886,6323 6979,6224 6934,6106 6999,6115 7125,6261 7181,6531 7219,6562 7269,6476 7230,6393 7176,6058 7206,6035 7197,5989 7289,6043 7305,6014 7352,6042 7419,6106 7458,6181 7512,6448 7561,6577 7549,6737 7642,6870 7692,6906 7695,6862 7801,6973 7836,6979 7844,7017 7896,7024 7902,7150 7866,7141 7852,7100 7835,7144 7782,7102 7740,7139 7738,7187 7664,7148 7654,7160 7695,7209 7688,7285 7755,7208 7795,7211 7795,7270 7821,7292 7814,7336 7710,7391 7489,7365 7498,7320 7386,7297 7364,7235 7334,7218 7256,7342 7164,7361 7053,7432 6714,7487 6677,7471 6645,7407 6631,7288 6438,7263 6349,7223 6288,7108 6286,7027 6541,6965 6736,6991 6837,6966 6624,6851 6401,6883 6241,6870 6162,6767 6219,6708 6411,6639 6402,6611 6470,6604 6441,6587 6206,6636 6177,6612 6226,6551 6113,6542 6104,6451 6179,6356 6152,6302 6187,6234 6274,6138 6536,5980 6579,6007 6595,6085 6589,6157ZM6026,5716 6053,5684 6079,5685 6088,5751 6137,5672 6249,5672 6437,5877 6459,5948 6092,6231 6049,6343 5982,6373 5938,6600 5853,6636 5825,6619 5784,6675 5690,6728 5599,6545 5470,6451 5415,6449 5437,6359 5501,6249 5503,6163 5544,6128 5520,6066 5620,5841 5581,5793 5530,5629 5850,5556 6044,5672ZM11051,977 11159,986 11189,1022 11358,1050 11316,1138 11153,1268 11260,1256 11427,1118 11470,1152 11502,1070 11550,1169 11602,1129 11636,1142 11653,1175 11636,1221 11691,1336 11675,1425 11752,1372 11830,1395 11861,1431 11879,1507 11838,1624 11782,1726 11641,1868 11543,1946 11477,1939 11430,2007 11337,2027 11309,2116 11131,2244 11146,2274 11426,2110 11522,2111 11452,2250 11137,2637 11045,2816 10986,2808 10929,2722 10974,2905 10794,2970 10838,3000 10912,2970 10943,2987 10924,3042 10864,3092 10889,3128 10861,3177 10756,3215 10655,3140 10561,3113 10534,3136 10546,3147 10653,3180 10680,3269 10664,3320 10450,3369 10310,3316 10440,3464 10491,3483 10552,3469 10547,3563 10477,3572 10409,3528 10260,3560 10142,3551 10212,3621 10318,3581 10374,3587 10420,3648 10490,3664 10557,3733 10512,3824 10358,3841 10481,3933 10403,4096 10303,4127 10199,4118 10192,4319 10151,4388 10009,4420 9943,4413 9834,4316 9872,4390 9848,4415 9794,4421 9816,4459 9888,4434 9933,4445 9978,4489 10050,4467 10078,4583 10121,4606 10171,4564 10202,4663 10172,4742 10049,4853 9920,4911 9900,4894 9917,4829 9903,4786 9883,4767 9828,4775 9747,4676 9777,4787 9611,4793 9578,4697 9572,4834 9486,4856 9388,4801 9355,4736 9332,4825 9265,4795 9251,4736 9250,4821 9160,4813 9150,4655 9145,4807 9043,4776 9050,4631 9144,4522 9319,4472 9282,4405 9241,4376 9206,4282 9191,4226 9224,4171 9298,4144 9361,4184 9441,4346 9526,4392 9639,4355 9734,4146 9740,4096 9622,4313 9551,4299 9514,4328 9471,4301 9471,4205 9445,4127 9538,3997 9578,4007 9545,3970 9509,3976 9522,3833 9498,3940 9441,4039 9378,4053 9408,3925 9309,4031 9245,4007 9251,3888 9319,3708 9500,3636 9673,3710 9701,3672 9785,3661 9825,3603 9756,3641 9559,3592 9543,3553 9562,3528 9642,3562 9580,3471 9473,3232 9397,3199 9358,3130 9339,2970 9350,2891 9369,2854 9594,2888 9732,3045 9831,3220 9933,3267 9973,3248 9988,3229 9929,3226 9882,3193 9732,2940 9701,2853 9995,2729 10037,2656 10161,2571 10314,2521 10128,2466 10171,2327 10311,2153 10203,2219 10127,2338 10080,2359 10024,2535 9899,2651 9763,2709 9712,2699 9778,2579 9660,2615 9578,2723 9485,2733 9427,2697 9375,2706 9347,2682 9356,2606 9475,2443 9665,2368 9671,2340 9422,2412 9267,2642 9200,2639 9094,2543 9083,2472 9159,2435 9261,2442 9352,2412 9506,2249 9460,2250 9338,2356 9272,2383 9038,2414 9002,2355 9005,2323 9079,2273 9036,2239 9057,2182 9138,2105 9240,2089 9152,2062 8958,2170 8945,2130 9018,2014 8937,2000 8871,2058 8832,2014 8835,1980 8906,1880 8951,1845 9062,1817 9143,1714 9194,1688 9260,1718 9298,1787 9337,1721 9435,1791 9496,1770 9338,1598 9421,1544 9510,1425 9563,1482 9641,1518 9737,1702 9764,1710 9767,1691 9725,1615 9746,1577 9985,1774 10053,1864 9987,1737 9853,1618 9755,1467 9773,1414 9832,1372 9788,1287 9842,1276 9914,1332 9882,1196 9899,1169 9992,1226 10125,1248 10017,1139 9985,1063 10011,1041 10082,1045 10148,1079 10203,1067 10252,1085 10358,1254 10399,1360 10443,1303 10436,1276 10309,1056 10288,983 10426,951 10559,980 10673,1175 10734,1214 10656,1068 10667,991 10719,923 10802,906 10906,1070 10858,973 10892,922 11003,894ZM8452,4192 8477,4210 8670,4216 8687,4254 8646,4343 8401,4335 8376,4248ZM8646,5372 8643,5509 8547,5521 8471,5462 8413,5448 8391,5409 8344,5386 8340,5360 8405,5209 8512,5134 8557,5149 8609,5217 8650,5330ZM8000,5777 8084,5854 8242,5798 8278,5813 8299,5863 8291,5895 8237,5935 8265,5942 8273,5976 8220,6011 8156,6109 8163,6132 8206,6097 8252,6112 8292,6190 8287,6235 8346,6211 8353,6300 8320,6337 8341,6375 8323,6427 8339,6495 8242,6561 8182,6550 8168,6490 8154,6515 8180,6620 8134,6664 8078,6637 7941,6392 7879,6338 7828,6339 7729,6189 7745,6117 7780,6083 7808,6090 7873,6204 7952,6186 7960,6117 7987,6141 7982,6090 7946,6041 7966,6018 8017,6036 7963,5985 7911,6014 7848,5934 7902,5901 7948,5954 7901,5842 7952,5814 8001,5831 8009,5812 7977,5797ZM9508,8307 9550,8259 9592,8317 9651,8337 9680,8378 9795,8452 9832,8552 9811,8597 9917,8580 9970,8655 9895,8723 9762,8668 9753,8618 9697,8596 9693,8565 9670,8568 9537,8757 9461,8799 9423,8669 9282,8693 9307,8623 9375,8570 9363,8471 9393,8241 9445,8147 9482,8189 9476,8247ZM8230,4787 8248,4926 8240,5044 8211,5081 8259,5117 8266,5218 8235,5183 8212,5220 8233,5333 8193,5305 8205,5359 8188,5370 7977,5380 7952,5310 7985,5287 7927,5247 7929,5224 7972,5202 8024,5133 8081,5107 7741,5181 7720,5146 7786,5035 7874,5082 7903,5066 7874,5072 7859,5047 7857,4987 7828,4980 7813,4949 7847,4893 7801,4882 7790,4845 7821,4794 7858,4805 7894,4881 7989,5000 8023,5013 7989,4935 8046,4922 7959,4882 8002,4853 7918,4800 7917,4763 7961,4724 8019,4716 8083,4793 8111,4788 8098,4724 8129,4689ZM7657,3423 7709,3468 7742,3653 7761,3585 7830,3549 7896,3622 7887,3694 7956,3684 7999,3731 8042,3815 8015,3878 8025,3945 8095,4057 8083,4161 8004,4191 7973,4172 7932,4126 7893,3998 7794,3956 7733,3968 7727,3911 7632,3937 7605,3966 7568,3961 7524,3921 7501,3863 7509,3820 7527,3807 7643,3827 7641,3785 7598,3779 7663,3727 7581,3704 7612,3641 7585,3596 7510,3690 7525,3576 7446,3573 7456,3430 7629,3403ZM8811,2349 8873,2530 8932,2631 8936,2689 9014,2747 9048,2722 9076,2740 9080,2888 9114,2945 9180,2977 9135,2872 9148,2795 9187,2789 9232,2823 9237,2933 9208,2985 9280,3016 9302,3102 9270,3278 9314,3269 9335,3242 9366,3248 9399,3334 9432,3259 9494,3416 9471,3480 9328,3603 9304,3604 9238,3758 9208,3719 9217,3567 9196,3593 9175,3760 9202,3828 9185,3858 9129,3798 9139,3901 9118,4002 9090,3991 8996,3793 9047,4015 8970,3932 8935,3942 8967,4003 8939,4020 8859,4001 8765,3940 8715,3867 8813,3825 8673,3792 8638,3711 8684,3707 8585,3616 8605,3571 8732,3492 8745,3440 8870,3392 8775,3391 8752,3356 8718,3350 8607,3436 8589,3423 8606,3385 8589,3376 8490,3437 8427,3367 8434,3307 8548,3230 8560,3191 8470,3238 8414,3226 8354,3128 8323,2963 8422,3003 8535,3013 8542,2959 8574,2928 8541,2924 8459,2963 8435,2907 8410,2917 8378,2898 8361,2846 8389,2818 8445,2826 8385,2714 8387,2629 8407,2611 8477,2632 8511,2703 8607,2710 8540,2660 8521,2592 8449,2537 8473,2434 8502,2403 8548,2415 8617,2367 8671,2370 8659,2300 8581,2279 8582,2214 8697,2209 8779,2277ZM8571,4593 8619,4593 8677,4656 8647,4795 8700,4721 8869,4695 8946,4775 8938,4788 8860,4769 8858,4792 9072,4857 9059,4905 8969,4918 8859,4892 8929,4952 8975,4961 9030,5043 9072,5067 9074,5107 9035,5160 9066,5157 9108,5205 9115,5136 9136,5123 9180,5182 9227,5156 9246,5192 9274,5139 9319,5190 9405,5228 9403,5175 9540,5125 9607,5058 9676,5085 9785,5053 9873,5083 9900,5129 9968,5135 9988,5162 9974,5195 10034,5206 10049,5282 9962,5370 9986,5387 10034,5375 10060,5415 10006,5447 9965,5420 9985,5461 9974,5541 9877,5548 9819,5582 9707,5548 9690,5453 9648,5421 9666,5473 9647,5541 9557,5570 9494,5533 9487,5566 9453,5535 9419,5573 9327,5551 9323,5581 9158,5575 9144,5547 9166,5465 9147,5447 9115,5501 9106,5464 9081,5481 9080,5521 9044,5552 8945,5531 8903,5492 8912,5453 8887,5517 8845,5514 8804,5462 8792,5335 8759,5267 8792,5132 8786,5067 8691,4835 8633,4869 8473,4873 8396,4779 8435,4736 8403,4743 8310,4663 8312,4642 8341,4659 8360,4644 8323,4604 8324,4567 8415,4525ZM8380,3831 8444,3838 8508,3901 8467,3983 8507,4056 8480,4108 8301,4185 8298,4136 8234,4049 8306,4019 8218,3980 8195,3933 8168,3858 8194,3817 8167,3708 8179,3692 8262,3703 8352,3763ZM8683,5698 8778,5767 8891,5754 8954,5790 8962,5820 8875,6004 8845,6028 8854,6059 8788,6193 8761,6205 8666,6177 8579,6192 8623,6222 8646,6299 8596,6433 8499,6438 8481,6433 8475,6277 8442,6167 8435,5875 8461,5845 8530,5878 8485,5791 8503,5742 8552,5716ZM8256,7160 8276,7152 8370,7246 8425,7371 8441,7388 8463,7372 8473,7391 8360,7488 8253,7468 8176,7415 8168,7386 8130,7397 8110,7361 8068,7377 8044,7333 8054,7306 8109,7295 8150,7256 8145,7180 8196,7214 8170,7153 8192,7105 8231,7103 8259,7133ZM11889,11815 11913,11810 11894,11850 11926,11843 11970,11762 12013,11784 12016,11816 11933,11866 11872,11869 11855,11848 11859,11783 11913,11692 11959,11662 11951,11768ZM11288,11926 11263,11925 11257,11864 11220,11847 11219,11650 11176,11611 11106,11631 11076,11594 10999,11705 10970,11821 10913,11912 10867,11909 10848,11949 10529,11950 10644,11890 10684,11806 10781,11733 10948,11657 11053,11519 11176,11420 11382,11331 11516,11334 11578,11382 11549,11387 11575,11410 11565,11451 11474,11511 11407,11486 11330,11511 11415,11527 11439,11563 11500,11537 11530,11555 11468,11647 11517,11653 11509,11679 11546,11773 11613,11786 11594,11804 11671,11843 11730,11845 11725,11858 11752,11862 11804,11826 11822,11857 11865,11869 11854,11898 11897,11909 11669,12000 11640,11995 11639,12023 11600,12000 11590,12022 11571,12013 11572,12044 11452,12157 11387,12116 11381,12070 11413,12011 11391,12020 11555,11902 11586,11947 11591,11919 11663,11898 11513,11900 11569,11831 11537,11815 11522,11859 11412,11919 11389,11905 11397,11891 11356,11937ZM12454,10966 12442,10990 12397,11000 12420,11047 12327,11208 12318,11269 12382,11191 12384,11219 12450,11212 12386,11268 12413,11260 12391,11294 12462,11288 12466,11306 12477,11285 12465,11351 12550,11282 12555,11313 12604,11296 12638,11314 12643,11342 12584,11395 12615,11392 12603,11408 12629,11416 12589,11455 12694,11415 12698,11428 12639,11483 12643,11501 12613,11511 12636,11512 12616,11555 12640,11564 12708,11492 12683,11587 12722,11548 12735,11581 12683,11714 12641,11715 12640,11641 12599,11686 12583,11680 12615,11597 12581,11535 12551,11603 12553,11582 12514,11605 12475,11671 12421,11682 12408,11660 12522,11564 12463,11565 12442,11594 12387,11588 12413,11575 12414,11541 12323,11579 12166,11554 12088,11578 12068,11553 12073,11515 12167,11436 12083,11430 12116,11402 12112,11420 12131,11421 12160,11350 12201,11365 12202,11328 12179,11304 12198,11280 12221,11288 12207,11256 12296,11050 12332,10999 12397,10961ZM9341,6754 9436,6710 9491,6710 9513,6757 9530,6560 9466,6539 9409,6446 9468,6366 9572,6428 9516,6341 9538,6319 9466,6304 9435,6204 9461,6128 9573,6165 9455,6073 9498,5993 9558,5951 9622,5965 9609,5933 9627,5909 9716,5859 9780,5852 9859,5888 9885,6001 9940,6068 9941,6134 9972,6187 9877,6340 9939,6294 9906,6374 9931,6408 9908,6418 9907,6472 9982,6374 10012,6384 9989,6333 10017,6296 10042,6339 10068,6314 10100,6353 10099,6428 10141,6480 10114,6409 10130,6327 10248,6384 10171,6324 10158,6254 10225,6203 10311,6204 10381,6254 10430,6254 10488,6318 10495,6368 10408,6533 10485,6422 10531,6410 10573,6430 10568,6493 10480,6535 10530,6546 10500,6690 10551,6555 10619,6515 10629,6532 10580,6632 10629,6574 10682,6670 10672,6590 10710,6545 10812,6582 10867,6632 10881,6671 10860,6712 10806,6728 10737,6809 10769,6808 10799,6753 10826,6743 10863,6765 10917,6724 10933,6741 10924,6821 10811,6929 10827,6940 10852,6896 10868,6899 10857,7019 10902,6884 10992,6809 11071,6823 11155,6881 11152,6934 11056,6982 10994,7044 11122,6997 11099,7063 11126,7074 11177,7024 11167,7004 11188,6964 11214,6974 11268,7057 11278,7135 11198,7124 11075,7198 11149,7179 11209,7213 11276,7213 11323,7248 11332,7289 11159,7277 11096,7315 11158,7294 11217,7324 11212,7402 11066,7379 11179,7425 11206,7474 11326,7492 11297,7528 11317,7557 11308,7598 11327,7581 11334,7606 11337,7559 11379,7540 11356,7660 11406,7596 11414,7636 11449,7624 11460,7701 11458,7647 11508,7607 11498,7672 11536,7658 11615,7730 11592,7749 11599,7787 11530,7786 11564,7811 11616,7809 11641,7779 11696,7816 11630,7922 11704,7890 11762,7901 11788,7865 11870,7966 11847,7989 11810,7958 11788,7967 11842,8025 11814,8050 11745,8027 11747,8071 11801,8119 11738,8123 11762,8168 11734,8215 11683,8211 11654,8164 11658,8199 11635,8210 11666,8221 11664,8314 11639,8386 11610,8343 11585,8353 11565,8328 11573,8273 11544,8341 11533,8329 11460,8185 11555,8049 11500,8108 11417,8128 11434,8077 11394,8095 11301,7971 11292,7997 11269,7986 11277,8051 11213,8006 11230,8061 11282,8119 11265,8145 11217,8136 11154,8066 11125,8078 11178,8108 11181,8159 11213,8183 11206,8234 11243,8215 11288,8264 11266,8286 11317,8351 11330,8412 11336,8369 11378,8403 11379,8434 11406,8396 11457,8433 11473,8455 11447,8485 11493,8501 11479,8531 11442,8534 11483,8595 11532,8595 11520,8620 11542,8624 11559,8668 11544,8674 11549,8767 11534,8771 11481,8655 11493,8767 11533,8842 11484,8840 11489,8907 11378,8801 11377,8827 11359,8819 11335,8767 11330,8810 11211,8661 11224,8732 11151,8663 11109,8668 11186,8787 11232,8804 11226,8823 11336,8912 11402,8997 11394,9060 11368,9069 11256,9009 11146,8987 11087,8951 11040,8876 10976,8877 10920,8845 10889,8825 10905,8798 10865,8811 10801,8733 10839,8727 10862,8696 10816,8663 10771,8663 10783,8625 10750,8641 10655,8509 10673,8467 10613,8466 10594,8503 10587,8461 10554,8452 10532,8409 10508,8418 10531,8487 10428,8480 10423,8511 10314,8547 10221,8517 10195,8486 10190,8383 10264,8322 10267,8261 10417,8315 10455,8406 10464,8367 10420,8298 10483,8301 10601,8245 10645,8253 10625,8185 10558,8086 10697,7946 10721,7869 10778,7811 10672,7519 10636,7536 10618,7518 10618,7429 10588,7425 10601,7467 10573,7469 10530,7396 10511,7396 10526,7367 10505,7353 10528,7330 10341,7426 10344,7340 10405,7334 10435,7283 10348,7197 10377,7155 10349,7149 10326,7180 10287,7158 10313,7131 10304,7108 10241,7102 10223,6987 10172,6989 10093,6878 10059,6938 10107,6970 10118,7054 10048,7090 9933,7042 9835,7029 9908,7100 9908,7135 9844,7074 9771,7104 9685,7054 9614,7068 9457,7024 9422,7046 9364,7006 9360,6919 9330,6941 9288,6935 9294,6961 9238,6963 9216,6984 9115,6902 9054,6738 9216,6774 9286,6754 9213,6693 9092,6668 9019,6613 8997,6458 9034,6391 9014,6361 9018,6289 9064,6176 9077,6072 9183,5902 9253,5844 9405,5811 9489,5826 9505,5857 9400,6001 9334,6203 9368,6291 9378,6474 9498,6648ZM11820,11349 11696,11329 11551,11227 11691,11244 11818,11320ZM11619,11740 11632,11726 11798,11747 11747,11778 11747,11811 11698,11798 11702,11762 11679,11784 11636,11774 11561,11715 11601,11653 11591,11695ZM9800,8835 9789,8901 9743,8955 9698,8997 9630,9007 9609,8944 9662,8846ZM10045,8953 10071,8989 10068,9036 10018,9127 9973,9080 9972,9030 10007,8957ZM10432,7529 10485,7553 10494,7577 10480,7758 10422,7804 10306,7812 10269,7693 10287,7629 10340,7540ZM10046,5881 10171,5877 10279,5936 10371,6082 10382,6163 10216,6144 10068,6192 10018,6168 9982,6032 9922,5994 9915,5857 9959,5842ZM9927,10769 9796,10719 9815,10696 9886,10693ZM10106,10162 10082,10231 10082,10172 10050,10233 10024,10245 10046,10187 9999,10226 10054,10113 10046,10178 10073,10102ZM10002,10173 9999,10153 10042,10126ZM9017,4434 8977,4459 8901,4406 8881,4337 8898,4261 8983,4284 9028,4355ZM7544,4491 7478,4473 7396,4216 7441,4218 7471,4262 7504,4366 7546,4403ZM8121,3052 8105,3198 8048,3106 7994,3100 7995,2987 8027,2958 8085,2969 8111,2994ZM7471,6137 7382,6004 7308,5943 7339,5867 7468,5841 7535,5895 7542,5987ZM7777,4977 7799,5008 7742,5073 7669,5080 7696,5017 7680,5000 7623,5028 7601,5011 7620,4968 7576,4964 7565,4907 7727,4855ZM7598,4737 7628,4729 7695,4794 7669,4838 7564,4843 7541,4727 7593,4701ZM6167,5154 6118,5178 6061,5139 6137,5022 6237,4935 6237,4997ZM6617,4209 6571,4225 6502,4133 6497,4108 6567,4055 6572,4090 6638,4172ZM4907,10477 4909,10451 4924,10454ZM4976,10566 4962,10585 4929,10572 4955,10544ZM5015,10699 4948,10636 4955,10621 5006,10654ZM5145,10737 5132,10844 5125,10766 5110,10781 5082,10733 5097,10680ZM5336,11270 5307,11234 5326,11233ZM5482,11194 5474,11144 5493,11175ZM5208,10976 5185,10952 5197,10939ZM5163,10826 5156,10777 5175,10763ZM5083,10707 5067,10698 5076,10672ZM11809,11620 11823,11624 11799,11628 11808,11600 11860,11568ZM11324,11995 11310,12002 11320,11978ZM10643,11883 10604,11887 10652,11850ZM10630,11867 10614,11869 10643,11851ZM12591,11249 12602,11262 12571,11272ZM11518,8922 11553,8927 11552,8952 11510,8951ZM11177,9406 11166,9382 11202,9339 11216,9376ZM10966,8924 10923,8913 10878,8853 10956,8883ZM11517,9175 11457,9116 11521,9113ZM11497,9067 11510,9098 11476,9063ZM11084,9644 11065,9659 11070,9623ZM11559,9381 11556,9395 11526,9379 11516,9353ZM11826,9926 11836,9952 11799,9928ZM11209,7190 11178,7168 11209,7149 11225,7164ZM11732,7862 11713,7861 11758,7828ZM10094,5014 10095,5038 10036,5048 10045,5000 10099,4923 10115,4939ZM10028,9934 10019,9947 10026,9916ZM10062,10899 10036,10890 10073,10877ZM10638,7673 10543,7661 10529,7597 10651,7615 10659,7670ZM10212,8721 10247,8773 10206,8800 10146,8731ZM8547,5086 8525,5078 8510,5012 8546,4985 8570,5070ZM8322,6131 8291,6110 8314,6044 8340,6084ZM8264,5563 8234,5586 8225,5569 8258,5525ZM8173,5805 8103,5825 8058,5795 8118,5749 8230,5718 8225,5755ZM8980,7224 8967,7272 8951,7238ZM8951,7280 8923,7260 8934,7237ZM10512,7522 10460,7473 10471,7429 10502,7440ZM10147,9307 10133,9309 10176,9289ZM10102,7564 10083,7544 10105,7520 10117,7543ZM10332,8738 10264,8694 10287,8673 10335,8713ZM10057,7119 10045,7164 9995,7163 10002,7199 9921,7147 9958,7116 9988,7133ZM10197,7140 10196,7170 10115,7206 10142,7162 10180,7132ZM9688,8058 9705,8060 9699,8076 9676,8045ZM10079,7385 10059,7364 10076,7329 10110,7305 10140,7238 10167,7234 10177,7257 10122,7356ZM10300,7302 10278,7304 10262,7265 10281,7218 10333,7239ZM9309,7024 9339,7026 9344,7058 9296,7057 9268,7033 9289,7014ZM9627,8177 9677,8197 9667,8218 9621,8208 9619,8180 9588,8183 9559,8095 9621,8136ZM9340,7685 9311,7659 9304,7588 9330,7533 9358,7566 9362,7635ZM9533,8231 9490,8187 9485,8124 9506,8125 9524,8162ZM7877,4739 7839,4728 7911,4668 7973,4672ZM7700,4022 7675,4026 7674,4003 7711,3960 7721,3987ZM7831,4237 7762,4222 7755,4150 7836,4144 7881,4174 7900,4218ZM9027,4770 8984,4763 8944,4671 8986,4627 9030,4669ZM8392,5182 8354,5189 8328,5234 8308,5234 8302,5182 8363,5124 8404,5165ZM8469,5571 8415,5542 8449,5521ZM5892,5088 5878,5074 5909,5009ZM6644,4668 6629,4682 6516,4645 6558,4610 6611,4601 6648,4632ZM7588,5369 7537,5359 7511,5325 7565,5214 7615,5238 7636,5310ZM7978,7396 7960,7419 7940,7407 7943,7335 7979,7363ZM8001,7339 7998,7355 7980,7345 7985,7306ZM7969,6910 7938,6895 7936,6858 7972,6880ZM8449,7180 8450,7244 8427,7245 8424,7184 8404,7239 8412,7171ZM7883,7231 7869,7180 7900,7212ZM7815,7457 7769,7431 7799,7391 7827,7411ZM7546,7506 7495,7464 7540,7464ZM7210,7773 7205,7795 7185,7766 7195,7704ZM7191,7875 7219,7877 7206,7913ZM4096,7179 4071,7173 4093,7159 4112,7176Z",
	],
	[
		"CD",
		"Демократическая Республика Конго",
		"M21075,17822 20890,17852 20887,17882 20840,17926 20865,18061 20838,18165 20906,18245 20949,18252 20951,18232 20980,18225 20978,18356 20955,18337 20901,18349 20841,18262 20753,18229 20716,18166 20682,18205 20603,18198 20541,18176 20529,18128 20438,18149 20437,18120 20397,18094 20223,18119 20227,18031 20181,17951 20178,17733 20061,17730 20059,17694 19988,17700 19953,17716 19934,17799 19758,17813 19698,17728 19670,17618 19643,17591 19307,17588 19251,17602 19221,17577 19250,17571 19245,17508 19307,17464 19341,17484 19372,17446 19436,17430 19441,17484 19471,17489 19599,17377 19622,17218 19688,17123 19775,17055 19807,16799 19861,16652 19859,16565 19950,16487 20023,16516 20056,16553 20242,16586 20286,16527 20507,16503 20553,16468 20740,16488 20819,16565 20968,16541 21084,16651 21073,16754 21125,16795 20994,16918 20958,17139 20888,17240 20901,17272 20940,17445 20954,17633 21021,17706Z",
	],
	[
		"CF",
		"Центральноафриканская Республика",
		"M20415,16130 20429,16168 20485,16183 20525,16225 20519,16246 20636,16335 20651,16392 20714,16427 20740,16488 20553,16468 20507,16503 20286,16527 20242,16586 20056,16553 20023,16516 19950,16487 19859,16565 19861,16652 19749,16631 19667,16646 19618,16773 19606,16709 19513,16617 19506,16571 19473,16539 19462,16412 19443,16395 19548,16245 19596,16247 19655,16211 19678,16243 19765,16199 19856,16193 19911,16131 19896,16102 20034,16083 20163,15971 20177,15930 20249,15894 20286,15901 20365,16013 20354,16115Z",
	],
	[
		"CG",
		"Республика Конго",
		"M19113,17392 19150,17352 19188,17367 19193,17332 19154,17284 19161,17234 19245,17233 19243,17193 19263,17183 19299,17231 19346,17240 19373,17214 19399,17249 19438,17189 19447,17057 19386,17020 19395,16965 19443,16910 19418,16863 19319,16872 19329,16784 19458,16780 19606,16832 19618,16773 19667,16646 19749,16631 19861,16652 19807,16799 19775,17055 19688,17123 19622,17218 19599,17377 19471,17489 19441,17484 19436,17430 19372,17446 19341,17484 19307,17464 19280,17443 19202,17501Z",
	],
	[
		"CH",
		"Швейцария",
		"M18952,11585 18953,11622 18958,11654 19013,11684 19035,11664 19045,11682 19043,11728 19006,11728 19013,11773 18926,11739 18902,11830 18842,11743 18779,11819 18702,11818 18676,11747 18632,11751 18609,11786 18597,11776 18697,11595 18734,11598 18762,11575 18843,11575 18857,11548Z",
	],
	[
		"CI",
		"Кот-д’Ивуар",
		"M17691,16486 17689,16490 17675,16488ZM17201,15978 17250,15950 17298,15980 17331,15959 17332,15930 17374,15921 17380,15971 17448,15952 17537,16024 17678,16005 17730,16048 17749,16176 17676,16318 17700,16428 17725,16456 17718,16484 17698,16486 17685,16464 17665,16486 17588,16468 17472,16478 17494,16486 17409,16498 17246,16564 17255,16415 17141,16350 17170,16300 17151,16242 17177,16242 17199,16189 17176,16151 17232,16156 17205,16118 17222,16088 17210,16054 17186,16046Z",
	],
	[
		"CK",
		"Острова Кука",
		"M2026,19175 2023,19175 2019,19175 2016,19174 2016,19173 2017,19170 2019,19169 2023,19169 2026,19171 2026,19174Z",
	],
	[
		"CL",
		"Чили",
		"M10958,18867 11007,18852 11015,18799 11049,18778 11091,18836 11103,18932 11154,18982 11130,19012 11144,19038 11124,19086 11180,19181 11212,19345 11281,19345 11299,19365 11264,19477 11175,19516 11144,19555 11162,19593 11140,19637 11159,19711 11141,19747 11168,19803 11115,19823 11083,19910 11034,19966 10997,20070 11016,20168 10983,20192 10969,20266 10948,20281 10941,20330 10975,20376 10992,20523 11018,20533 11015,20646 10944,20771 10960,20871 10894,20928 10881,20968 10883,21084 10914,21191 10860,21233 10846,21319 10828,21324 10830,21415 10806,21475 10825,21642 10789,21670 10786,21714 10785,21770 10825,21804 10810,21819 10832,21900 10818,21963 10879,21971 10884,21988 10864,22020 10794,22018 10865,22083 10825,22132 10837,22186 10812,22216 10830,22287 10806,22313 10810,22367 10765,22410 10748,22467 10771,22520 10739,22564 10739,22605 10697,22639 10686,22683 10654,22685 10642,22726 10685,22907 10749,22886 10766,22898 10759,23034 10803,23103 11004,23110 11156,23167 11076,23142 11038,23185 10920,23235 10900,23404 10870,23421 10783,23379 10759,23331 10806,23312 10821,23354 10826,23312 10871,23279 10877,23242 10861,23234 10772,23295 10745,23350 10695,23314 10727,23234 10755,23242 10788,23215 10849,23208 10729,23196 10688,23285 10635,23246 10676,23224 10688,23188 10641,23221 10599,23213 10574,23126 10617,23147 10632,23121 10667,23136 10720,23100 10743,23141 10732,23171 10748,23150 10746,23061 10683,23020 10740,23076 10648,23115 10625,23076 10580,23057 10607,23047 10606,22990 10519,22958 10491,22898 10531,22894 10536,22847 10619,22938 10635,22868 10602,22921 10581,22867 10605,22871 10537,22821 10567,22787 10604,22790 10568,22757 10571,22729 10616,22730 10591,22703 10607,22640 10578,22713 10563,22698 10566,22575 10599,22557 10553,22556 10542,22486 10662,22512 10628,22435 10606,22475 10577,22481 10535,22442 10547,22422 10576,22438 10587,22425 10552,22401 10584,22365 10569,22307 10549,22321 10499,22300 10498,22266 10443,22298 10457,22328 10429,22305 10508,22216 10493,22175 10584,22159 10604,22107 10618,22113 10598,22201 10561,22224 10603,22215 10626,22166 10615,22274 10641,22178 10627,22118 10673,22099 10707,22114 10656,22084 10660,22064 10732,21993 10734,21971 10673,21933 10700,21859 10692,21816 10724,21777 10715,21727 10737,21705 10723,21671 10759,21689 10750,21634 10718,21624 10768,21569 10746,21595 10705,21571 10676,21607 10638,21606 10603,21518 10633,21366 10659,21344 10677,21270 10634,21031 10640,21011 10678,21009 10738,20812 10778,20752 10800,20639 10834,20577 10826,20511 10855,20459 10829,20235 10868,20107 10848,20024 10881,19961 10935,19731 10961,19426 10941,19392 10967,19348 10992,19187ZM11137,23215 11135,23588 11051,23589 11028,23563 10950,23580 10807,23532 10920,23497 10930,23524 10969,23532 10914,23460 10913,23421 10947,23378 10962,23439 10937,23442 10946,23464 10983,23506 11026,23493 11075,23537 11096,23511 11001,23460 10985,23422 10991,23394 11064,23342 10967,23336 10956,23287 10987,23263 10962,23232 11006,23243 11059,23188 11083,23218ZM11292,23640 11266,23664 11251,23644 11193,23652 11170,23610 11275,23609ZM10623,21819 10561,21804 10596,21609 10647,21622 10658,21662 10653,21699 10621,21715 10656,21763ZM10552,22659 10541,22792 10524,22793 10512,22748 10526,22701 10493,22768 10445,22758 10469,22712 10453,22692 10491,22678 10479,22659 10510,22596 10545,22601ZM10449,22601 10435,22574 10444,22496 10461,22489 10484,22580ZM10561,23260 10635,23285 10686,23332 10573,23286 10529,23231ZM10543,22575 10508,22580 10479,22507 10510,22462ZM10708,23353 10779,23408 10713,23463 10724,23418 10696,23413 10679,23439 10669,23395 10615,23364 10655,23341ZM10518,23049 10547,23107 10531,23154 10515,23153 10489,23074ZM11030,23599 11154,23606 11139,23640 11172,23658 11195,23726 11113,23692 11111,23655 11081,23643 11064,23666 11082,23697 11054,23688 11001,23636 11012,23593ZM10861,23447 10898,23460 10886,23505 10853,23480 10805,23492 10779,23449 10800,23421ZM10626,21965 10600,21985 10625,22088 10598,22099 10538,22000 10558,21970 10587,21968 10601,21929ZM10701,22019 10660,22018 10679,21956 10724,21986ZM10470,22897 10459,22911 10457,22866 10488,22871ZM10489,22612 10461,22661 10436,22667 10451,22649 10438,22619ZM10489,22462 10474,22451 10507,22445ZM10544,22992 10541,23010 10495,23012 10471,23048 10485,22992ZM10495,22837 10455,22844 10467,22793 10512,22808ZM10569,22148 10531,22144 10569,22074ZM10901,23590 10920,23608 10958,23597 10970,23633 10952,23644 10856,23594ZM11271,23750 11244,23741 11260,23716Z",
	],
	[
		"CM",
		"Камерун",
		"M18856,16524 18900,16407 18978,16322 19061,16292 19124,16354 19186,16287 19223,16169 19278,16115 19370,15906 19458,15839 19462,15776 19420,15752 19406,15681 19446,15686 19485,15740 19513,15929 19565,15994 19424,15997 19400,16037 19512,16141 19555,16219 19548,16245 19443,16395 19462,16412 19473,16539 19506,16571 19513,16617 19606,16709 19618,16773 19606,16832 19458,16780 19329,16784 19236,16770 19133,16783 18980,16769 18995,16692 18956,16620 18969,16594 18936,16607 18900,16590 18892,16544 18866,16532 18857,16547Z",
	],
	[
		"CN",
		"Китай",
		"M29039,14841 29050,14855 29026,14849ZM28797,14797 28666,14746 28655,14690 28678,14660 28584,14644 28528,14598 28469,14655 28414,14657 28392,14686 28362,14659 28349,14680 28330,14661 28298,14695 28247,14663 28213,14703 28174,14690 28152,14716 28180,14829 28128,14832 28114,14790 28108,14770 28021,14802 27992,14741 27919,14730 27951,14640 27886,14615 27868,14544 27884,14513 27756,14536 27771,14502 27758,14441 27782,14389 27866,14321 27874,14218 27865,14130 27830,14132 27806,14060 27760,14023 27732,14057 27628,14035 27658,13995 27644,13962 27614,13976 27636,13939 27604,13916 27535,13964 27462,13932 27376,13998 27325,14010 27255,14095 27163,14109 27164,14090 27131,14074 27035,14072 27035,14054 26998,14046 26948,14075 26889,14159 26876,14077 26811,14096 26714,14100 26669,14071 26641,14089 26614,14068 26599,14092 26568,14050 26512,14046 26516,14014 26480,14018 26423,13978 26410,13942 26358,13947 26204,13815 26142,13814 26118,13848 26101,13834 26019,13787 26015,13761 25949,13737 25911,13690 25874,13699 25874,13624 25839,13555 25870,13549 25892,13577 25922,13560 25914,13480 25880,13441 25873,13374 25897,13344 25828,13302 25804,13201 25780,13199 25677,13178 25591,13131 25577,13050 25454,13010 25437,12993 25489,12983 25512,12964 25489,12937 25481,12828 25428,12802 25380,12809 25363,12701 25391,12684 25399,12623 25483,12586 25487,12564 25556,12547 25568,12589 25632,12583 25691,12494 25812,12487 25844,12442 26024,12358 26021,12338 26020,12264 26054,12245 26037,12225 26079,12206 26036,12077 26048,11990 25987,11967 26169,11901 26194,11927 26252,11932 26261,11890 26231,11870 26303,11635 26467,11666 26479,11687 26548,11653 26566,11625 26553,11527 26575,11456 26655,11435 26675,11362 26732,11350 26781,11338 26774,11381 26806,11408 26798,11431 26905,11514 26948,11510 27033,11565 27099,11699 27100,11802 27066,11875 27088,11922 27352,11958 27471,12041 27535,12052 27533,12085 27639,12266 28150,12291 28216,12343 28371,12397 28450,12380 28450,12410 28498,12418 28677,12325 28934,12305 29040,12259 29101,12181 29193,12130 29140,12039 29190,11941 29359,11986 29464,11891 29568,11885 29620,11845 29656,11766 29733,11755 29744,11723 29774,11732 29884,11697 29933,11719 29987,11710 29971,11640 29850,11517 29777,11516 29735,11566 29676,11534 29623,11535 29590,11561 29562,11533 29553,11495 29579,11477 29582,11427 29668,11237 29787,11285 29845,11233 29926,11199 29935,11166 29916,11146 30007,10956 30075,10876 30066,10799 30004,10774 30099,10680 30361,10636 30481,10705 30508,10693 30565,10720 30634,10832 30692,11036 30731,11098 30734,11155 30759,11177 30755,11240 30800,11276 30870,11271 30907,11306 30950,11304 31020,11380 31055,11384 31096,11557 31248,11557 31314,11498 31429,11458 31467,11476 31475,11557 31417,11618 31386,11772 31319,11880 31311,11932 31294,11946 31185,11904 31098,11972 31126,12176 31107,12242 31042,12265 31053,12291 31024,12243 30990,12228 30970,12303 30931,12308 30892,12359 30805,12365 30829,12416 30815,12446 30718,12427 30690,12393 30599,12510 30489,12569 30436,12628 30303,12671 30116,12793 30111,12769 30168,12744 30182,12709 30128,12709 30127,12688 30227,12558 30183,12501 30173,12518 30117,12510 30048,12599 29939,12661 29898,12735 29778,12741 29755,12798 29766,12832 29801,12863 29894,12881 29911,12987 29976,12993 30028,12925 30075,12907 30164,12954 30267,12962 30234,13033 30193,13017 30081,13058 30090,13082 30071,13085 30064,13121 30039,13130 30018,13112 30028,13139 29943,13223 29917,13278 30027,13348 30087,13499 30085,13541 30134,13569 30186,13641 30176,13655 30097,13635 30052,13607 30004,13627 30072,13621 30166,13699 30188,13746 30082,13812 30019,13825 30049,13818 30063,13837 30126,13818 30208,13868 30151,13912 30189,13896 30197,13911 30192,13952 30172,13938 30145,13953 30168,13973 30148,14009 30161,14048 30115,14044 30075,14080 30061,14148 30009,14231 29959,14218 29988,14269 29946,14300 29914,14292 29933,14312 29962,14305 29962,14373 29918,14367 29929,14391 29898,14394 29866,14458 29784,14475 29806,14500 29737,14572 29691,14565 29647,14641 29550,14666 29520,14655 29485,14677 29465,14662 29455,14687 29427,14685 29402,14689 29352,14625 29333,14645 29355,14720 29348,14723 29315,14736 29309,14721 29295,14754 29259,14768 29236,14746 29230,14772 29194,14760 29160,14791 29102,14796 29057,14828 29041,14815 29015,14857 29052,14909 29012,14930 28988,14919 28966,14860 28993,14800 28957,14777 28915,14806 28848,14754 28850,14783ZM29089,14959 29101,14995 29007,15123 28952,15147 28870,15113 28865,15036 28926,14971 29059,14961 29065,14943Z",
	],
	[
		"CO",
		"Колумбия",
		"M10868,15805 10804,15825 10731,15910 10663,16077 10720,16085 10764,16182 10753,16245 10799,16295 10987,16303 11057,16386 11252,16381 11214,16549 11269,16658 11214,16721 11279,16761 11312,16878 11292,16881 11260,16788 11212,16824 11181,16801 11182,16828 11015,16829 11015,16894 11069,16895 11085,16934 10995,16942 10993,17014 11037,17051 11060,17120 11003,17424 10966,17382 10926,17378 10990,17266 10903,17221 10706,17239 10634,17125 10575,17097 10520,17020 10472,17011 10369,16955 10351,16976 10260,16961 10230,16916 10114,16854 10097,16838 10121,16815 10142,16823 10141,16764 10219,16728 10292,16608 10248,16578 10271,16527 10247,16445 10275,16421 10253,16381 10263,16341 10210,16275 10225,16226 10241,16244 10280,16200 10252,16147 10263,16131 10321,16204 10308,16139 10397,16059 10436,16051 10446,15974 10429,15980 10516,15882 10567,15894 10548,15907 10560,15917 10586,15860 10669,15863 10829,15748 10874,15757 10886,15786ZM10189,16746 10186,16748 10181,16744 10179,16739 10182,16735 10186,16736 10188,16740Z",
	],
	[
		"CR",
		"Коста-Рика",
		"M9744,16038 9706,16051 9706,16090 9727,16105 9697,16163 9712,16190 9671,16130 9653,16126 9671,16156 9640,16149 9626,16081 9542,16039 9497,15983 9474,15969 9511,16013 9489,16037 9432,15999 9415,15965 9433,15919 9409,15904 9426,15887 9537,15889 9608,15920 9636,15902 9665,15963Z",
	],
	[
		"CU",
		"Куба",
		"M9816,14618 10018,14648 10072,14700 10131,14704 10250,14758 10313,14816 10428,14839 10428,14882 10504,14886 10585,14940 10488,14969 10228,14973 10290,14915 10277,14889 10188,14877 10127,14788 10064,14789 9951,14731 9896,14736 9881,14715 9864,14733 9815,14721 9792,14702 9829,14690 9816,14671 9726,14669 9662,14720 9610,14725 9597,14750 9511,14759 9567,14736 9564,14703 9596,14672 9682,14637ZM9744,14790 9704,14804 9682,14784 9703,14788 9701,14750 9729,14756Z",
	],
	[
		"CV",
		"Кабо-Верде",
		"M15483,15280 15466,15265 15497,15256ZM15656,15482 15629,15487 15625,15449ZM15708,15354 15729,15374 15704,15374Z",
	],
	[
		"CW",
		"Кюрасао",
		"M11125,15785 11120,15786 11100,15777 11085,15761 11084,15752 11088,15753 11092,15756 11099,15767 11117,15775Z",
	],
	[
		"CY",
		"Кипр",
		"M21400,13252 21271,13239 21294,13212 21361,13216 21456,13178 21394,13224ZM21271,13239 21400,13252 21301,13312 21241,13287 21230,13249Z",
	],
	[
		"CZ",
		"Чехия",
		"M19883,11285 19816,11324 19776,11380 19714,11387 19695,11424 19654,11394 19606,11400 19499,11363 19469,11424 19405,11424 19381,11399 19268,11300 19239,11250 19251,11225 19209,11162 19228,11181 19255,11148 19294,11146 19437,11068 19428,11047 19481,11074 19513,11053 19539,11084 19636,11112 19621,11143 19664,11193 19699,11172 19688,11142 19742,11169 19770,11161 19763,11191 19852,11224Z",
	],
	[
		"DE",
		"Германия",
		"M18952,11585 18857,11548 18843,11575 18762,11575 18758,11505 18813,11367 18674,11339 18634,11294 18649,11240 18612,11190 18634,11139 18599,11092 18586,11047 18613,11029 18620,10980 18595,10923 18678,10901 18672,10878 18704,10829 18675,10816 18671,10790 18703,10785 18720,10680 18707,10647 18729,10613 18801,10611 18811,10649 18833,10626 18850,10661 18862,10580 18921,10583 18978,10634 18892,10565 18891,10514 18864,10509 18896,10467 18867,10404 18974,10417 19002,10443 18987,10478 19073,10505 19101,10494 19092,10560 19140,10568 19258,10479 19372,10533 19387,10584 19426,10605 19441,10694 19413,10747 19462,10805 19475,10880 19460,10919 19502,11012 19481,11074 19428,11047 19437,11068 19294,11146 19255,11148 19228,11181 19209,11162 19251,11225 19239,11250 19268,11300 19381,11399 19372,11433 19347,11428 19337,11460 19276,11498 19301,11592 19221,11556 19104,11604 19044,11581 19018,11621 18997,11588ZM19371,10494 19371,10511 19319,10503 19334,10439ZM19421,10567 19421,10581 19393,10579 19383,10537ZM18831,10424 18845,10377 18838,10404 18863,10406Z",
	],
	[
		"DJ",
		"Джибути",
		"M22325,15842 22292,15893 22180,15895 22179,15823 22238,15743 22267,15753 22312,15719 22338,15782 22252,15835Z",
	],
	[
		"DK",
		"Дания",
		"M19257,10248 19224,10292 19241,10337 19209,10354 19205,10419 19186,10426 19165,10354 19129,10351 19117,10329 19098,10260 19128,10257 19163,10218 19182,10264 19187,10216 19232,10188 19261,10204ZM18974,10417 18867,10404 18862,10313 18813,10281 18816,10101 18867,10121 18899,10070 18920,10084 18925,10027 18899,10026 18877,10079 18847,10090 18828,10056 18862,10009 18943,9997 18996,9921 19061,9892 19028,10098 19093,10130 19075,10167 19037,10165 19018,10234 18990,10238 19000,10257 18959,10300 18967,10340 18945,10380 18973,10392ZM19065,10280 19079,10363 19044,10378 18999,10358 18986,10296ZM19136,10406 19174,10420 19177,10442 19146,10451 19104,10426 19106,10397ZM19073,10430 19062,10413 19095,10359ZM19255,10393 19212,10402 19227,10376ZM19267,10282 19255,10289 19260,10267ZM19006,10407 18981,10403 18978,10375ZM19105,9982 19087,9981 19117,9969ZM19509,10383 19468,10369 19477,10335 19513,10361Z",
	],
	[
		"DM",
		"Доминика",
		"M11872,15457 11862,15459 11858,15441 11852,15428 11853,15420 11854,15417 11868,15422 11872,15428 11875,15444Z",
	],
	[
		"DO",
		"Доминиканская Республика",
		"M10823,15166 10800,15107 10826,15092 10835,15047 10822,14988 10905,14967 11004,14993 11026,15033 11077,15035 11038,15052 11132,15074 11166,15105 11131,15147 11073,15123 10897,15141 10856,15208Z",
	],
	[
		"DZ",
		"Алжир",
		"M18858,13020 18821,13072 18839,13235 18825,13292 18751,13371 18750,13401 18833,13555 18904,13611 18952,13826 18931,13839 18981,13947 18992,14106 18975,14157 18986,14244 18942,14290 19026,14462 19151,14492 19197,14579 18748,14865 18584,15013 18423,15049 18326,15063 18313,14974 18175,14923 18117,14871 18115,14840 17518,14417 17132,14162 17132,14120 17134,14000 17284,13897 17336,13902 17352,13873 17455,13858 17503,13799 17633,13741 17617,13659 17698,13639 17711,13611 17877,13607 17893,13564 17832,13463 17821,13293 17778,13247 17833,13237 17957,13154 17995,13157 18051,13104 18126,13072 18259,13062 18378,13025 18476,13025 18530,13056 18649,13002 18693,13022 18724,13016 18720,13001 18791,13030Z",
	],
	[
		"EC",
		"Эквадор",
		"M10472,17011 10437,17012 10474,17056 10443,17153 10332,17256 10214,17298 10184,17347 10165,17340 10131,17457 10097,17498 10067,17493 10036,17446 9986,17430 9952,17443 9965,17421 9951,17401 9982,17388 9968,17339 10004,17316 10027,17258 10016,17207 10007,17255 9999,17235 9972,17271 9907,17227 9924,17193 9910,17108 9972,17062 9952,17037 9995,16984 9991,16922 10110,16879 10114,16854 10230,16916 10260,16961 10351,16976 10369,16955ZM9987,17297 9975,17281 10000,17267ZM8967,17077 8947,17058 8973,17048ZM9058,17091 9039,17089 9073,17070ZM8857,17046 8835,17028 8854,17026ZM8873,16997 8920,17075 8887,17102 8850,17086 8888,17056 8840,17000Z",
	],
	[
		"EE",
		"Эстония",
		"M20735,9931 20697,9916 20646,9928 20534,9835 20432,9867 20453,9776 20411,9792 20377,9774 20351,9717 20368,9693 20343,9667 20349,9613 20408,9595 20438,9559 20544,9549 20551,9526 20697,9563 20801,9557 20815,9578 20743,9693 20750,9801 20778,9870ZM20262,9725 20332,9757 20237,9802 20200,9856 20219,9814 20188,9793 20186,9748ZM20292,9685 20254,9711 20241,9678 20206,9662 20265,9634 20291,9653ZM20334,9738 20326,9740 20306,9727 20311,9717 20317,9714 20333,9719 20336,9733Z",
	],
	[
		"EG",
		"Египет",
		"M21687,14744 21143,14744 21140,14722 21126,14744 20498,14744 20498,13947 20470,13829 20496,13774 20485,13698 20515,13660 20725,13692 20907,13756 21108,13666 21189,13673 21214,13697 21189,13680 21177,13702 21210,13726 21222,13702 21260,13729 21420,13699 21425,13712 21490,13913 21422,14108 21325,14017 21257,13856 21236,13895 21290,14017 21355,14093 21396,14233 21519,14474 21578,14533 21550,14551 21570,14641Z",
	],
	[
		"EH",
		"Западная Сахара",
		"M17118,14120 17132,14120 17132,14162 17132,14306 16798,14306 16798,14585 16688,14648 16698,14816 16304,14816 16295,14872 16300,14806 16525,14798 16578,14710 16611,14560 16669,14529 16701,14475 16757,14435 16794,14306 16828,14294 16868,14230 16861,14207 16924,14192 17018,14211 17059,14184 17121,14181Z",
	],
	[
		"ER",
		"Эритрея",
		"M21652,15559 21643,15469 21701,15268 21741,15268 21861,15169 21930,15387 21979,15470 21986,15434 22020,15481 22118,15522 22225,15628 22240,15667 22312,15719 22267,15753 22238,15743 22082,15574 22022,15541 21902,15521 21843,15542 21788,15498 21755,15571 21726,15539ZM22008,15370 22011,15380 22001,15376 22000,15374 22004,15370 22005,15368ZM22014,15410 22040,15422 21998,15419 21996,15390Z",
	],
	[
		"ES",
		"Испания",
		"M18315,12656 18346,12668 18307,12720 18237,12685 18316,12633ZM18429,12649 18385,12621 18423,12625ZM18145,12769 18122,12771 18156,12743ZM17821,12172 17859,12195 17854,12221 17941,12256 18063,12271 18070,12249 18143,12283 18145,12305 18171,12296 18203,12316 18321,12306 18325,12371 18300,12395 18071,12521 18086,12539 18060,12548 17967,12691 17980,12750 18020,12789 17948,12846 17928,12933 17836,12964 17789,13040 17563,13048 17483,13084 17437,13133 17396,13113 17362,13058 17378,13023 17360,13033 17314,12977 17259,12990 17256,12921 17304,12862 17266,12828 17300,12751 17246,12673 17302,12655 17297,12607 17319,12584 17308,12492 17379,12427 17346,12408 17338,12372 17185,12389 17173,12345 17122,12372 17127,12308 17119,12277 17097,12284 17107,12256 17076,12231 17082,12204 17230,12123 17294,12152 17415,12140 17548,12171 17640,12157 17766,12183ZM16367,14038 16334,14081 16309,14043 16388,14016ZM16628,13978 16614,13983 16621,13961 16654,13940 16652,13967ZM16580,14062 16551,14070 16614,13998 16607,14053ZM16460,14065 16456,14103 16429,14106 16432,14064ZM16211,14103 16202,14121 16184,14108ZM16217,14025 16207,13985 16226,13992Z",
	],
	[
		"ET",
		"Эфиопия",
		"M21527,16450 21471,16332 21398,16254 21300,16208 21328,16153 21407,16142 21408,16050 21434,15928 21457,15905 21493,15907 21511,15810 21567,15727 21613,15714 21652,15559 21726,15539 21755,15571 21788,15498 21843,15542 21902,15521 22022,15541 22082,15574 22238,15743 22179,15823 22180,15895 22292,15893 22266,15932 22284,15974 22402,16098 22698,16198 22798,16198 22494,16508 22354,16515 22286,16567 22188,16602 22114,16603 22077,16572 21984,16615 21954,16653 21809,16635 21691,16558 21602,16553 21576,16519 21575,16465Z",
	],
	[
		"FI",
		"Финляндия",
		"M20416,8175 20370,8065 20399,7925 20364,7843 20373,7767 20345,7758 20364,7627 20285,7516 20200,7475 20062,7332 20107,7331 20114,7273 20162,7266 20241,7420 20332,7440 20400,7398 20494,7455 20575,7345 20607,7146 20658,7078 20711,7085 20775,7038 20914,7152 20933,7209 20885,7293 20897,7336 20841,7369 20878,7394 20848,7470 20856,7521 20869,7564 20934,7599 20999,7703 20907,7904 21009,8180 21010,8205 20972,8217 20961,8313 20983,8334 20960,8376 21011,8432 21004,8499 21049,8547 21053,8583 20999,8661 21118,8779 21154,8842 21094,8972 20780,9346 20653,9371 20657,9328 20638,9369 20596,9359 20604,9386 20576,9401 20566,9387 20445,9450 20346,9457 20302,9491 20320,9450 20291,9412 20275,9443 20246,9449 20258,9378 20141,9326 20161,9128 20126,9044 20134,8982 20110,8908 20147,8818 20165,8816 20155,8780 20232,8756 20224,8728 20253,8681 20360,8592 20456,8416 20529,8402 20535,8254 20467,8208 20463,8162ZM20122,8772 20142,8781 20125,8792 20108,8764ZM20218,9380 20242,9393 20236,9421 20208,9397ZM20145,9348 20130,9358 20122,9329ZM20485,8371 20458,8374 20458,8359 20500,8359Z",
	],
	[
		"FJ",
		"Фиджи",
		"M36000,18639 35956,18688 35993,18675 35993,18699 35920,18695 35871,18723 35850,18703ZM35828,18764 35859,18794 35867,18839 35796,18858 35732,18839 35750,18782Z",
	],
	[
		"FK",
		"Фолклендские острова",
		"M12115,22991 12157,23000 12149,23025 12177,23041 12174,23015 12208,23012 12221,23050 12132,23098 12135,23125 12080,23112 12093,23137 12060,23159 12035,23121 12094,23058ZM11971,23022 12073,23016 12008,23104 11931,23139 11904,23118 11976,23072 11942,23062 11975,23050 11943,23005ZM11898,23074 11905,23100 11885,23083Z",
	],
	[
		"FM",
		"Микронезия",
		"M34298,16467 34299,16472 34293,16469 34292,16467 34296,16466ZM31814,16046 31807,16054 31806,16051 31809,16046 31812,16041 31815,16037 31819,16036 31821,16041 31818,16045ZM33165,16263 33164,16265 33158,16264 33157,16263 33158,16263 33160,16262 33161,16260 33159,16260 33161,16259 33163,16259 33164,16260 33165,16262ZM33188,16255 33186,16255 33186,16252 33187,16251 33188,16251 33191,16252 33191,16253ZM33831,16317 33826,16319 33818,16318 33816,16310 33813,16308 33813,16304 33819,16300 33829,16303 33833,16309 33831,16313Z",
	],
	[
		"FO",
		"Фарерские острова",
		"M17338,9083 17336,9091 17333,9091 17324,9081 17316,9076 17314,9071 17312,9063 17316,9062 17321,9064 17334,9071 17337,9079ZM17330,9159 17332,9165 17330,9165 17323,9157 17311,9140 17307,9126 17307,9119 17309,9120 17312,9126 17323,9130 17326,9133 17326,9140 17330,9148ZM17281,9012 17288,9032 17262,9026 17258,9012ZM17337,8993 17334,9022 17316,9016 17327,9052 17283,8981ZM17359,8986 17346,8998 17345,8965Z",
	],
	[
		"FR",
		"Франция",
		"M18948,12255 18956,12342 18919,12446 18881,12419 18857,12316 18881,12282 18929,12270 18936,12226ZM18762,11575 18734,11598 18697,11595 18597,11776 18609,11786 18632,11751 18676,11747 18702,11818 18679,11845 18715,11896 18663,11940 18699,11974 18690,12044 18737,12073 18764,12067 18749,12123 18744,12125 18738,12128 18612,12218 18506,12167 18471,12177 18391,12151 18305,12240 18321,12306 18203,12316 18171,12296 18143,12283 18070,12249 18063,12271 17941,12256 17854,12221 17859,12195 17821,12172 17852,12151 17892,11994 17875,11997 17892,11874 17945,11950 17921,11884 17880,11848 17897,11845 17885,11762 17821,11733 17794,11690 17780,11638 17826,11630 17750,11616 17757,11593 17721,11570 17569,11541 17532,11508 17567,11489 17542,11471 17576,11469 17528,11460 17528,11433 17677,11387 17731,11433 17755,11417 17800,11427 17809,11409 17862,11416 17814,11258 17874,11259 17886,11304 17984,11318 18042,11295 18013,11285 18019,11255 18125,11209 18159,11170 18167,11070 18252,11037 18276,11092 18311,11087 18369,11161 18417,11171 18415,11214 18455,11215 18482,11185 18487,11242 18551,11285 18579,11281 18634,11294 18674,11339 18813,11367 18758,11505ZM23580,19185 23536,19178 23531,19138 23566,19139ZM11917,15535 11894,15538 11879,15498ZM11867,15355 11848,15355 11853,15326 11883,15352ZM11841,15378 11825,15342 11845,15351ZM12538,16767 12580,16718 12599,16655 12552,16516 12584,16463 12615,16421 12710,16457 12794,16528 12800,16564 12817,16536 12835,16594 12710,16779 12623,16764 12587,16788Z",
	],
	[
		"GA",
		"Габон",
		"M19329,16784 19319,16872 19418,16863 19443,16910 19395,16965 19386,17020 19447,17057 19438,17189 19399,17249 19373,17214 19346,17240 19299,17231 19263,17183 19243,17193 19245,17233 19161,17234 19154,17284 19193,17332 19188,17367 19150,17352 19113,17392 18972,17247 19006,17255 18962,17237 18904,17131 18932,17163 18950,17156 18906,17130 18870,17059 18895,17069 18930,17035 18935,16966 18980,16996 19000,16981 18932,16945 18962,16942 18959,16897 19134,16900 19133,16783 19236,16770Z",
	],
	[
		"GB",
		"Великобритания",
		"M17733,10952 17644,10986 17611,10957 17577,10961 17591,10946 17561,10933 17510,10952 17474,10911 17578,10846 17602,10803 17590,10741 17532,10759 17573,10703 17657,10670 17690,10684 17694,10656 17725,10675 17694,10641 17713,10529 17683,10537 17641,10462 17696,10395 17645,10396 17604,10425 17518,10413 17509,10441 17486,10412 17532,10299 17513,10233 17542,10221 17520,10182 17477,10230 17500,10168 17459,10211 17444,10318 17423,10323 17481,10073 17435,10114 17387,10081 17427,10056 17414,10047 17444,9986 17418,9948 17442,9928 17426,9905 17439,9865 17484,9865 17459,9830 17466,9798 17499,9793 17502,9732 17557,9745 17695,9722 17679,9782 17601,9851 17614,9877 17587,9922 17660,9898 17793,9899 17822,9941 17741,10109 17669,10145 17711,10139 17733,10165 17664,10205 17621,10193 17695,10219 17740,10205 17834,10287 17877,10438 17992,10539 17979,10555 18012,10625 17934,10606 17971,10611 18027,10671 18036,10700 18005,10743 18028,10759 18056,10733 18106,10734 18172,10780 18156,10877 18123,10896 18119,10923 18075,10935 18089,10961 18042,10978 18141,10994 18140,11023 18096,11064 18021,11090 17858,11068 17848,11092 17797,11095 17796,11115 17700,11097 17660,11110 17632,11172 17581,11148 17518,11169 17488,11203 17434,11197 17581,11022 17686,11019 17757,10933ZM17580,10673 17595,10676 17563,10705 17543,10663ZM17869,9346 17895,9365 17870,9479 17868,9417 17834,9402 17863,9387 17845,9350 17864,9331ZM17694,9646 17721,9669 17667,9657 17669,9626ZM17489,10308 17467,10302 17468,10262ZM17422,10148 17369,10157 17386,10122 17369,10102 17390,10094 17424,10122ZM17387,10223 17394,10264 17369,10280 17355,10240ZM17403,10243 17393,10229 17427,10189ZM17380,9774 17345,9825 17360,9835 17299,9888 17314,9855 17291,9808 17327,9807 17322,9786 17376,9747ZM17386,9936 17386,9971 17433,9982 17405,10021 17397,9992 17368,9992 17324,9947 17369,9904ZM17279,9902 17282,9930 17249,9918ZM17378,10544 17335,10549 17299,10489 17264,10538 17215,10522 17188,10488 17278,10371 17362,10344 17396,10361 17428,10418 17412,10449 17442,10445 17453,10473 17433,10465 17439,10512 17398,10550ZM17893,11101 17875,11117 17844,11105 17869,11088Z",
	],
	[
		"GD",
		"Гренада",
		"M11828,15790 11822,15790 11824,15786 11825,15780 11829,15772 11834,15767 11839,15768 11837,15786Z",
	],
	[
		"GE",
		"Грузия",
		"M22344,12483 22275,12420 22247,12439 22151,12428 22176,12368 22149,12275 21998,12171 22015,12150 22065,12155 22158,12198 22276,12205 22378,12263 22383,12287 22451,12262 22477,12280 22487,12261 22571,12297 22564,12336 22643,12378 22618,12410 22667,12459 22653,12486 22528,12438 22500,12459Z",
	],
	["GG", "Гернси", "M17749,11287 17745,11298 17736,11294 17735,11291 17746,11286 17748,11286Z"],
	[
		"GH",
		"Гана",
		"M17993,15881 17991,15926 18038,15965 18023,16049 18053,16056 18037,16121 18069,16162 18053,16313 18119,16390 18095,16418 18026,16423 17800,16523 17689,16490 17691,16486 17698,16486 17718,16484 17725,16456 17700,16428 17676,16318 17749,16176 17730,16048 17717,15893 17937,15901Z",
	],
	[
		"GL",
		"Гренландия",
		"M15005,507 15101,560 15152,622 15297,672 15420,772 15382,806 14991,860 14801,920 14797,1004 14848,997 15004,899 15185,938 15300,935 15488,858 15553,1090 15608,1084 15631,1137 15659,1128 15748,1161 15831,1245 15838,1350 15753,1474 15688,1519 15614,1548 15042,1641 15011,1718 15019,1789 15046,1801 15216,1722 15485,1757 15541,1841 15571,1969 15650,1918 15690,1749 15744,1719 15866,1708 15887,1805 15877,2037 15828,2208 15693,2482 15680,2568 15717,2490 15807,2403 15911,2255 16037,2011 16078,2011 16085,2098 16154,2108 16254,2175 16388,1916 16455,1874 16576,1890 16757,1981 16857,2135 16687,2379 16655,2410 16555,2439 16577,2517 16550,2584 16481,2610 16446,2654 16368,2655 16324,2701 16406,2790 16351,2894 16299,2931 16193,2941 16057,2891 15985,3035 15993,3170 16065,3192 16059,3405 16085,3417 16101,3496 16028,3556 15995,3673 15938,3692 15887,3767 15904,3819 15827,4231 15842,4258 15914,4135 16051,4226 16070,4272 16053,4298 15984,4240 15932,4273 15954,4352 16070,4455 16110,4429 16156,4438 16166,4590 16139,4659 15994,4587 15906,4605 15839,4692 15781,4645 15739,4685 15762,4725 15812,4741 15851,4870 15911,4856 15990,4892 16014,4933 16004,4985 16049,5083 16063,5232 16047,5313 16020,5322 15980,5263 15952,5260 15909,5322 15835,5374 15777,5336 15830,5396 15894,5352 15907,5362 15920,5457 15896,5515 15914,5522 15958,5392 15979,5375 16002,5392 16071,5555 16063,5653 15974,5654 15977,5682 15935,5707 15887,5717 15805,5668 15824,5579 15806,5548 15803,5614 15768,5646 15766,5734 15787,5761 15898,5778 15963,5812 15949,5938 15845,5960 15765,6016 15677,5972 15624,5921 15584,5842 15532,5900 15448,5811 15521,5932 15394,6022 15273,5958 15346,6024 15327,6050 15244,6062 15265,6086 15281,6064 15325,6068 15460,6014 15494,5972 15610,5971 15796,6137 15771,6403 15593,6278 15537,6096 15334,6206 15361,6220 15519,6143 15535,6250 15480,6313 15488,6329 15543,6304 15750,6470 15763,6516 15804,6524 15750,6601 15752,6638 15758,6680 15770,6623 15804,6599 15825,6608 15848,6901 15806,6926 15762,6920 15756,6800 15731,6928 15667,6923 15603,6864 15544,6688 15411,6579 15284,6569 15289,6591 15416,6608 15426,6701 15328,6772 15160,6759 15201,6789 15193,6849 15093,6925 15146,6916 15198,6938 15338,6920 15342,6951 15244,7020 15237,7049 15262,7059 15297,6998 15447,6953 15633,7016 15772,7020 15771,7047 15691,7091 15695,7117 15613,7133 15626,7176 15570,7177 15570,7219 15481,7269 15491,7296 15352,7432 15075,7535 15004,7535 14980,7562 14928,7548 14939,7584 14902,7599 14767,7497 14784,7618 14684,7714 14590,7946 14537,8020 14481,8066 14413,8018 14437,8093 14362,8169 14347,8126 14333,8179 14307,8181 14294,8159 14225,8227 14200,8198 14271,8047 14184,8032 14225,8063 14186,8151 14148,8125 14180,8198 13983,8236 14035,8300 13975,8357 13933,8343 13892,8345 13891,8360 13903,8400 13934,8389 13982,8491 13922,8550 13842,8533 13897,8573 13938,8571 13945,8663 13922,8706 13895,8711 13861,8811 13816,8810 13783,8779 13837,8831 13809,8883 13706,8886 13785,8919 13768,9009 13789,9072 13741,9102 13768,9109 13728,9299 13696,9349 13606,9340 13679,9376 13688,9442 13668,9469 13604,9449 13634,9483 13588,9488 13593,9469 13562,9475 13555,9451 13578,9399 13539,9451 13462,9414 13463,9379 13503,9362 13524,9320 13462,9365 13395,9330 13386,9297 13413,9206 13313,9289 13220,9286 13217,9308 13176,9291 13223,9252 13161,9250 13157,9213 13108,9194 13095,9142 13071,9128 13062,9065 13117,9025 13038,9042 13045,8992 12968,8940 12970,8886 13021,8815 12961,8864 12853,8682 12845,8600 12974,8552 12951,8553 12956,8529 12842,8577 12829,8554 12877,8472 12964,8443 12999,8498 12988,8438 12948,8424 12908,8322 12922,8428 12878,8456 12886,8419 12874,8426 12817,8548 12794,8522 12774,8332 12746,8290 12838,8198 12891,8182 12828,8195 12765,8259 12724,8227 12680,8227 12689,8133 12664,8109 12878,7907 12696,8078 12646,8093 12637,8025 12658,7966 12696,7921 12761,7907 12631,7880 12612,7842 12620,7769 12749,7679 12939,7740 12883,7697 12903,7667 12823,7685 12766,7659 12626,7735 12685,7560 12840,7601 12883,7512 12854,7509 12837,7542 12780,7556 12722,7532 12662,7535 12696,7450 12740,7423 12838,7471 12905,7430 12919,7393 12875,7415 12892,7307 12970,7295 12946,7273 12892,7284 12920,7155 12965,7116 12950,7076 12971,7053 12889,7040 12850,7061 12775,7040 12698,6968 12599,6932 12550,6862 12583,6812 12720,6833 12848,6927 12905,6950 12934,6933 12868,6882 12874,6802 12825,6760 12897,6761 12862,6720 12699,6702 12688,6660 12711,6615 12823,6547 12780,6561 12734,6547 12683,6590 12656,6577 12686,6504 12667,6510 12631,6390 12619,6347 12635,6323 12607,6338 12654,6476 12622,6545 12598,6552 12604,6615 12518,6641 12466,6625 12441,6585 12433,6541 12468,6406 12516,6318 12442,6384 12436,6344 12470,6326 12440,6293 12488,6278 12521,6231 12523,6137 12493,6104 12471,6132 12433,6107 12431,6071 12464,6039 12471,5996 12455,5950 12426,5976 12390,5915 12416,5844 12377,5710 12351,5691 12277,5711 12329,5677 12328,5599 12374,5563 12143,5245 12175,5184 12148,5110 11881,4918 11726,4878 11671,4836 11616,4893 11569,4851 11463,4929 11405,4882 11353,4925 11301,4895 11295,4920 11333,4993 11168,4946 11052,4816 11114,4746 11189,4708 11075,4693 11025,4664 11011,4631 11031,4559 10956,4640 10939,4633 10885,4522 10940,4468 11034,4452 11102,4467 11141,4400 11186,4383 11306,4390 11361,4429 11369,4298 11318,4241 11231,4317 11186,4314 11138,4281 11080,4345 11002,4306 10944,4227 10989,4168 10901,4192 10794,4123 10721,4017 10743,3947 10729,3915 10760,3845 10835,3785 10909,3777 11003,3706 11101,3665 11097,3620 11162,3571 11265,3525 11392,3528 11417,3499 11471,3357 11521,3041 11582,2984 11556,2959 11419,3027 11316,2997 11280,2912 11300,2799 11363,2695 11435,2633 11548,2435 11628,2398 11697,2505 11676,2381 11701,2301 11770,2309 11836,2360 11856,2349 11890,2176 11880,1937 11957,1815 12010,1806 12072,1840 12338,2198 12074,1753 12128,1690 12228,1635 12445,1578 12466,1538 12545,1500 12601,1553 12633,1638 12644,2001 12696,1850 12698,1522 12722,1522 12911,1832 13013,1834 13046,1816 12961,1670 12906,1476 12901,1417 12996,1408 13114,1459 13264,1631 13338,1687 13471,1879 13527,1914 13547,1865 13536,1682 13545,1568 13576,1487 13567,1408 13444,1194 13493,1164 13735,1199 13812,1247 13864,1227 13863,1192 13857,1169 13524,1085 13386,1105 13352,1030 13383,938 13459,976 13534,883 13580,869 13699,769 13774,797 13818,868 13870,907 13964,711 14107,845 14184,991 14207,857 14146,774 14125,678 14146,639 14193,642 14228,567 14320,595 14339,532 14455,530 14533,502 14616,538 14702,476 14930,482ZM12727,7073 12795,7113 12810,7171 12789,7204 12642,7270 12582,7229 12634,7211 12618,7190 12527,7170 12508,7140 12521,7071 12568,7074 12517,7018 12529,6981 12563,6963 12670,6996ZM12899,7186 12880,7194 12866,7135 12865,7099 12891,7079 12932,7101ZM12646,6745 12604,6718 12642,6665ZM12498,6180 12448,6255 12379,6205 12479,6163ZM10833,4408 10763,4394 10756,4352 10791,4343 10857,4377ZM13514,1697 13493,1710 13451,1633 13325,1502 13269,1361 13273,1265 13360,1238 13459,1327 13508,1402 13525,1462ZM15457,6781 15460,6863 15378,6923 15340,6893 15196,6913 15238,6784 15338,6795 15418,6744ZM16134,1867 16123,1889 16097,1880 16063,1817 16041,1764 16051,1673 16069,1668 16093,1722ZM16239,3141 16196,3205 16134,3200 16097,3171 16086,3126 16100,3076 16202,3009 16253,3025ZM16100,4105 16087,4122 16069,3924 16099,3876ZM16142,4966 16130,4977 16091,4803 16094,4689 16112,4685ZM16200,5223 16211,5303 16224,5327 16250,5324 16261,5368 16241,5386 16133,5382 16111,5355 16114,5258 16136,5230 16155,5255ZM16205,4262 16178,4250 16219,4152 16236,4196ZM14297,8242 14276,8223 14295,8195ZM13373,9296 13362,9321 13321,9301 13379,9263ZM12832,6801 12788,6797 12789,6767Z",
	],
	[
		"GM",
		"Гамбия",
		"M16344,15628 16449,15628 16489,15605 16617,15647 16575,15664 16485,15632 16419,15655 16417,15673 16324,15682 16333,15640 16359,15661 16457,15641 16356,15652Z",
	],
	[
		"GN",
		"Гвинея",
		"M16972,16148 16929,16164 16950,16131 16932,16067 16873,15995 16757,16005 16697,16086 16671,16091 16631,16042 16631,16002 16557,15970 16541,15917 16496,15899 16532,15841 16627,15818 16605,15769 16629,15759 16627,15722 16771,15758 16861,15750 16850,15771 16869,15790 16907,15770 16932,15801 16973,15769 17025,15788 17064,15765 17063,15742 17096,15750 17118,15825 17160,15856 17133,15892 17166,15894 17201,15978 17186,16046 17210,16054 17222,16088 17205,16118 17232,16156 17176,16151 17199,16189 17177,16242 17151,16242 17134,16229 17111,16272 17088,16276 17054,16256 17048,16162 17023,16143Z",
	],
	[
		"GQ",
		"Экваториальная Гвинея",
		"M18874,16624 18895,16637 18870,16677 18847,16673ZM19133,16783 19134,16900 18959,16897 18939,16886 18981,16807 18980,16769Z",
	],
	[
		"GR",
		"Греция",
		"M20061,12837 20076,12877 20035,12863ZM20089,12911 20099,12923 20082,12929 20062,12905ZM20069,12809 20055,12812 20069,12778ZM20008,12703 19965,12659 19993,12658ZM20342,12764 20413,12804 20454,12889 20404,12837 20287,12775ZM20477,12548 20452,12544 20462,12525ZM20555,13016 20536,13003 20553,12988ZM20682,12910 20706,12923 20658,12921ZM20609,12859 20587,12852 20585,12813 20616,12817ZM20641,12716 20660,12752 20647,12762 20611,12748 20627,12733 20584,12733ZM20544,12631 20536,12654 20506,12648 20506,12629ZM20784,13145 20772,13115 20823,13083ZM20385,13194 20417,13187 20435,13216 20573,13217 20579,13245 20632,13221 20617,13257 20480,13268 20446,13240 20359,13228 20357,13194 20374,13179ZM20632,12402 20662,12444 20604,12533 20510,12498 20376,12531 20387,12574 20434,12610 20373,12586 20395,12633 20343,12594 20363,12639 20290,12576 20292,12551 20263,12564 20259,12624 20333,12736 20315,12745 20316,12725 20292,12719 20307,12754 20257,12775 20401,12857 20402,12927 20350,12882 20304,12902 20349,12957 20316,12970 20273,12944 20316,13081 20272,13038 20243,13078 20208,13009 20189,13045 20158,13002 20168,12964 20112,12900 20182,12844 20292,12892 20315,12864 20242,12830 20147,12845 20133,12824 20118,12842 20077,12775 20111,12772 20112,12755 20071,12754 20000,12667 20025,12671 20031,12632 20066,12614 20103,12547 20096,12517 20158,12515 20199,12480 20260,12479 20292,12453 20449,12423 20525,12465 20592,12456 20614,12446 20611,12401Z",
	],
	[
		"GS",
		"Южная Георгия и Южные Сандвичевы острова",
		"M15374,24240 15374,24251 15358,24241 15355,24236 15360,24230 15370,24230 15372,24233ZM14290,23452 14330,23459 14335,23486 14367,23484 14420,23572 14391,23590 14311,23499 14198,23442Z",
	],
	[
		"GT",
		"Гватемала",
		"M8776,15530 8793,15475 8781,15449 8826,15371 8955,15371 8958,15338 8859,15248 8901,15248 8901,15189 9084,15189 9076,15390 9111,15390 9177,15407 9083,15478 9064,15543 8990,15613 8862,15587Z",
	],
	["GU", "Гуам", "M32474,15662 32465,15645 32491,15627Z"],
	[
		"GW",
		"Гвинея-Бисау",
		"M16329,15755 16480,15722 16627,15722 16629,15759 16605,15773 16627,15818 16532,15841 16496,15899 16452,15851 16493,15832 16450,15819 16492,15794 16406,15813 16408,15797 16367,15786 16376,15767ZM16389,15887 16376,15882 16393,15873Z",
	],
	[
		"GY",
		"Гайана",
		"M11926,16479 11861,16405 11887,16377 11885,16329 11965,16298 11928,16244 12015,16172 11998,16142 12149,16258 12133,16360 12159,16313 12202,16320 12277,16381 12281,16444 12267,16497 12208,16517 12195,16589 12235,16660 12270,16662 12280,16715 12352,16806 12268,16804 12118,16880 12077,16862 12024,16810 12001,16731 12015,16641 12045,16606 12030,16561 11985,16546 12001,16491 11986,16475Z",
	],
	[
		"HK",
		"Гонконг",
		"M29402,14689 29427,14685 29427,14712 29390,14701ZM29423,14721 29421,14723 29414,14715 29413,14712 29419,14712 29425,14715 29424,14719ZM29400,14721 29384,14718 29404,14708Z",
	],
	["HM", "Остров Херд и острова Макдональд", "M25371,23296 25347,23304 25325,23269 25384,23292Z"],
	[
		"HN",
		"Гондурас",
		"M9684,15483 9555,15519 9501,15508 9427,15600 9396,15581 9367,15610 9327,15610 9329,15657 9266,15691 9251,15652 9219,15648 9220,15597 9152,15601 9064,15543 9083,15478 9177,15407 9230,15388 9309,15403 9364,15401 9401,15376 9503,15380 9574,15397 9623,15441 9590,15441 9650,15460 9635,15444ZM9358,15339 9337,15347 9374,15334ZM9413,15331 9405,15337 9404,15334 9408,15328 9412,15325 9417,15326 9416,15328Z",
	],
	[
		"HR",
		"Хорватия",
		"M19358,11877 19437,11882 19459,11857 19479,11882 19534,11884 19527,11848 19565,11827 19564,11778 19652,11735 19781,11838 19836,11843 19891,11817 19900,11893 19940,11920 19906,11931 19901,11969 19866,11939 19781,11939 19692,11911 19629,11949 19579,11925 19574,11983 19630,12073 19725,12164 19759,12237 19690,12174 19599,12157 19512,12055 19547,12052 19498,12006 19485,11939 19455,11908 19431,11902 19386,11973ZM19481,11953 19445,11939 19457,11918ZM19761,12260 19774,12269 19734,12257ZM19844,12288 19852,12305 19705,12226 19767,12242Z",
	],
	[
		"HT",
		"Республика Гаити",
		"M10822,14988 10835,15047 10826,15092 10800,15107 10823,15166 10794,15146 10661,15143 10612,15165 10552,15122 10572,15100 10721,15124 10758,15111 10719,15057 10730,15017 10660,14979 10712,14966ZM10720,15088 10718,15095 10692,15086 10671,15075 10672,15069 10683,15068 10693,15071 10708,15079ZM10734,14954 10738,14957 10736,14960 10726,14958 10716,14954 10712,14955 10710,14955 10704,14951 10709,14949 10715,14948 10721,14948Z",
	],
	[
		"HU",
		"Венгрия",
		"M20213,11453 20288,11522 20200,11588 20112,11767 20024,11792 19961,11783 19891,11817 19836,11843 19781,11838 19652,11735 19628,11683 19609,11682 19645,11661 19644,11603 19668,11583 19642,11563 19707,11558 19715,11513 19776,11548 19872,11546 19879,11514 19956,11482 19995,11492 20049,11435 20145,11431 20172,11462Z",
	],
	[
		"ID",
		"Индонезия",
		"M27748,16853 27793,16903 27782,16944 27708,16857ZM27916,17178 27883,17161 27868,17097 27893,17095 27927,17163ZM29664,17865 29638,17897 29586,17882 29608,17878 29606,17847 29640,17823 29672,17837ZM29545,17818 29570,17844 29514,17888 29447,17819ZM28605,17167 28637,17247 28682,17257 28667,17307 28600,17283 28579,17218 28513,17204 28546,17157 28570,17173 28591,17151ZM30318,17456 30297,17515 30319,17534 30265,17567 30285,17462 30307,17439ZM30265,17528 30228,17533 30237,17477 30270,17462ZM28832,16631 28810,16629 28824,16619 28800,16601 28825,16578ZM28821,17300 28806,17323 28761,17321 28767,17257 28822,17270ZM31538,17065 31638,17109 31592,17118 31575,17082ZM31547,17159 31689,17180 31623,17189ZM31081,17000 31134,17029 31101,17036 31062,17009 31090,17034 31075,17044 31024,17021ZM30845,16795 30822,16770 30860,16740ZM30815,17166 30739,17165 30765,17133ZM30602,17179 30633,17182 30539,17184ZM30497,17171 30531,17188 30442,17201 30433,17186 30448,17164ZM31133,17803 31111,17802 31114,17771 31164,17713 31169,17746ZM30680,17769 30647,17798 30580,17801 30598,17769ZM30458,17817 30513,17836 30438,17845ZM31100,17132 31067,17096 31103,17092ZM27649,16476 27759,16482 27831,16590 27973,16682 28052,16781 28089,16805 28083,16776 28105,16774 28148,16831 28210,16864 28239,16916 28303,16942 28255,16978 28334,16949 28367,16971 28379,16995 28343,17019 28344,17058 28372,17089 28438,17107 28452,17182 28485,17209 28465,17260 28540,17238 28606,17316 28584,17362 28575,17583 28535,17556 28508,17576 28464,17553 28460,17592 28158,17317 28094,17235 28029,17080 27967,16995 27916,16965 27860,16814 27770,16764 27759,16715 27697,16642 27644,16618 27549,16523 27522,16447 27563,16438ZM30278,17864 30104,17897 29991,17889 29981,17873 29987,17845 30061,17827 30144,17861 30197,17849 30232,17866 30292,17813 30301,17836ZM30001,17942 30078,18001 30070,18026 30026,18030 29896,17956ZM29824,17835 29893,17833 29913,17870 29848,17889 29838,17871 29706,17914 29679,17904 29684,17856 29716,17840 29797,17876 29823,17862 29776,17818 29812,17815ZM30489,16900 30422,16962 30058,16947 30019,16973 30006,17056 30067,17137 30115,17134 30158,17083 30185,17095 30317,17057 30343,17078 30338,17100 30290,17090 30225,17156 30136,17188 30229,17291 30225,17362 30285,17407 30287,17440 30211,17454 30204,17484 30159,17477 30162,17410 30089,17352 30105,17275 30065,17267 30025,17305 30044,17371 30028,17510 30043,17560 29956,17562 29936,17532 29961,17400 29942,17348 29892,17348 29878,17272 29914,17238 29951,17091 29971,17068 29984,17086 29972,17009 30027,16903 30060,16915 30108,16867 30284,16915 30393,16915 30511,16831 30523,16850ZM28737,17602 28830,17628 28868,17681 29043,17696 29083,17644 29118,17670 29254,17694 29301,17768 29441,17782 29439,17844 29460,17876 29325,17832 29151,17833 28928,17773 28792,17775 28646,17739 28652,17707 28620,17694 28526,17685 28579,17647 28608,17592ZM28963,16797 28965,16838 29051,16914 29181,16899 29248,16844 29362,16876 29451,16855 29479,16775 29518,16748 29512,16710 29549,16687 29568,16580 29651,16562 29757,16583 29778,16631 29706,16637 29807,16768 29779,16797 29898,16902 29853,16919 29791,16890 29752,16976 29756,17077 29691,17122 29674,17104 29672,17138 29628,17179 29645,17192 29631,17214 29657,17230 29615,17299 29626,17313 29596,17360 29469,17417 29434,17324 29371,17346 29361,17320 29334,17325 29303,17293 29276,17332 29186,17355 29169,17289 29093,17307 29090,17291 29026,17297 28998,17127 28926,17081 28937,17064 28912,17027 28926,16997 28894,16964 28908,16850ZM30773,16915 30822,16860 30869,16843 30870,16889 30826,16927 30890,16978 30811,16954 30789,16970 30798,17025 30843,17089 30769,17024 30743,16886 30763,16816 30804,16780 30789,16809 30801,16867 30763,16902ZM30975,17287 31057,17313 31086,17357 31081,17386 30984,17333 30947,17346 30893,17323 30852,17345 30813,17316 30790,17350 30788,17322 30820,17287ZM30686,17309 30724,17347 30694,17377 30641,17371 30603,17336 30609,17311ZM30492,17898 30515,17908 30496,17925 30507,17956 30443,18020 30364,18037 30367,17975 30404,17938 30432,17946 30444,17923ZM31475,17572 31471,17631 31444,17635 31415,17607 31434,17584 31421,17572 31457,17544ZM31454,17646 31432,17687 31409,17685 31411,17620ZM31854,17830 31765,17842 31808,17759 31877,17741 31899,17772ZM32097,17261 32098,17916 32000,17822 32012,17795 31939,17822 31925,17801 31889,17827 31909,17761 31875,17727 31918,17721 31860,17695 31886,17687 31820,17582 31834,17568 31809,17572 31806,17547 31728,17495 31520,17446 31475,17420 31471,17396 31489,17394 31397,17382 31368,17348 31384,17306 31325,17407 31291,17406 31275,17330 31197,17279 31273,17279 31319,17244 31370,17263 31392,17210 31231,17224 31193,17156 31100,17138 31130,17083 31239,17036 31397,17074 31426,17136 31419,17231 31446,17283 31457,17251 31492,17325 31525,17337 31586,17300 31639,17227 31707,17211 31712,17184 31781,17148 31979,17235ZM31890,17842 31856,17834 31880,17820ZM28171,16792 28172,16821 28150,16827 28141,16798ZM28303,16925 28249,16914 28251,16891ZM28459,16878 28458,16917 28425,16899ZM28478,17018 28501,17028 28445,17019 28454,16998ZM28447,17033 28459,17047 28436,17066 28426,17046ZM28971,17118 28946,17128 28948,17099ZM29384,17712 29313,17724 29273,17709 29307,17690 29407,17698ZM30725,17050 30713,17028 30729,17028ZM30757,17032 30784,17085 30746,17081 30730,17050ZM31281,17586 31268,17592 31263,17562ZM30828,17368 30792,17370 30826,17351ZM30984,17798 30971,17807 30961,17783ZM31035,17169 31042,17197 31025,17205 30974,17187ZM28043,17318 28047,17333 28020,17279ZM28020,17274 28001,17282 28001,17251ZM27846,17053 27831,17053 27832,17000 27854,17026ZM27646,16764 27572,16717 27590,16711ZM30204,17545 30181,17526 30191,17508ZM30321,17117 30324,17139 30343,17124 30351,17145 30317,17162 30315,17130 30289,17159 30283,17128ZM30053,17631 30049,17648 30048,17579ZM29538,17699 29524,17688 29555,17696ZM29630,17387 29609,17406 29602,17361 29627,17325ZM30295,18098 30285,18083 30337,18053 30342,18071ZM30429,17836 30415,17856 30393,17848 30424,17823ZM30392,17830 30355,17860 30323,17856 30339,17831ZM30332,17838 30302,17843 30322,17826ZM30324,17412 30308,17423 30297,17403ZM29765,16583 29788,16581 29774,16599ZM29756,17840 29749,17821 29767,17818ZM30188,18065 30170,18062 30200,18051Z",
	],
	[
		"IE",
		"Ирландия",
		"M17005,10574 16973,10563 17000,10558ZM17278,10371 17188,10488 17215,10522 17264,10538 17299,10489 17335,10549 17378,10544 17365,10569 17397,10739 17354,10835 17368,10851 17311,10865 17303,10851 17194,10920 17159,10909 17165,10934 17068,10973 17016,10975 17048,10943 16988,10956 17040,10912 16966,10924 17009,10871 16964,10858 17023,10851 17009,10825 17037,10802 17122,10780 17101,10768 17008,10798 17070,10711 17107,10693 16991,10658 16988,10635 17028,10626 17010,10605 17042,10592 17009,10582 16994,10515 17145,10518 17138,10500 17187,10449 17124,10442 17162,10406 17173,10361 17237,10344 17234,10392 17269,10323 17304,10345Z",
	],
	[
		"IL",
		"Израиль",
		"M21584,13451 21579,13532 21555,13573 21507,13565 21495,13638 21520,13649 21487,13690 21545,13681 21497,13904 21490,13913 21425,13712 21448,13668 21511,13491 21541,13492Z",
	],
	["IM", "остров Мэн", "M17559,10527 17521,10547 17558,10489Z"],
	[
		"IN",
		"Индия",
		"M24817,14542 24872,14530 24878,14492 24993,14508 25049,14481 25066,14500 25104,14483 25065,14343 25010,14316 25015,14249 24948,14220 24954,14180 25040,14079 25080,14114 25187,14086 25234,13996 25295,13957 25338,13860 25389,13834 25390,13802 25463,13733 25456,13641 25532,13594 25469,13561 25466,13530 25435,13528 25400,13478 25415,13440 25400,13406 25425,13382 25390,13372 25379,13335 25396,13302 25430,13288 25571,13320 25670,13286 25705,13246 25780,13199 25804,13201 25828,13302 25897,13344 25873,13374 25880,13441 25914,13480 25922,13560 25892,13577 25870,13549 25839,13555 25874,13624 25874,13699 25911,13690 25949,13737 26015,13761 26019,13787 26101,13834 26040,13884 26007,13987 26273,14136 26329,14152 26409,14139 26524,14222 26565,14213 26579,14238 26800,14263 26816,14225 26798,14179 26811,14096 26876,14077 26889,14159 26874,14174 26886,14198 26961,14226 27035,14206 27200,14210 27208,14161 27159,14131 27163,14109 27255,14095 27325,14010 27376,13998 27462,13932 27535,13964 27604,13916 27636,13939 27614,13976 27644,13962 27658,13995 27628,14035 27732,14057 27734,14088 27688,14128 27710,14181 27673,14157 27619,14165 27513,14239 27513,14301 27462,14371 27471,14411 27413,14540 27333,14520 27315,14719 27296,14743 27269,14730 27257,14746 27225,14561 27193,14561 27162,14638 27140,14612 27132,14624 27116,14564 27137,14516 27188,14505 27223,14430 27247,14423 27205,14398 26983,14384 26967,14282 26937,14305 26902,14260 26883,14278 26842,14242 26808,14318 26895,14388 26846,14396 26802,14458 26872,14496 26857,14562 26872,14608 26893,14615 26905,14734 26905,14781 26871,14785 26864,14731 26858,14781 26812,14783 26820,14729 26794,14703 26816,14731 26795,14763 26686,14826 26698,14883 26675,14925 26628,14967 26525,14984 26518,15001 26544,14998 26410,15139 26236,15264 26226,15320 26129,15344 26098,15404 26065,15390 26029,15409 26005,15475 26031,15639 26016,15615 26006,15626 26034,15652 25969,15861 25984,15866 25984,15962 25931,15969 25894,16039 25902,16063 25941,16077 25842,16086 25806,16159 25752,16189 25655,16106 25635,16003 25495,15733 25438,15535 25334,15331 25287,15098 25301,15062 25280,15056 25281,15033 25299,15035 25267,14976 25289,14886 25261,14802 25311,14771 25254,14777 25270,14747 25252,14746 25255,14727 25281,14719 25218,14715 25231,14723 25204,14763 25225,14794 25202,14835 25072,14879 24897,14713 24905,14697 24928,14713 25018,14682 25049,14626 24966,14662 24924,14652 24864,14615 24842,14573 24878,14543 24823,14571ZM27389,16315 27366,16297 27382,16274ZM27250,15938 27235,15919 27251,15904ZM27272,15839 27253,15804 27279,15768 27274,15711 27306,15633ZM25307,16170 25308,16166 25308,16165 25308,16166Z",
	],
	[
		"IO",
		"Британская территория в Индийском океане",
		"M25249,17740 25247,17744 25243,17746 25241,17735 25235,17728 25237,17728 25243,17732 25245,17742 25247,17739 25246,17736 25247,17733 25247,17730 25244,17725 25245,17724 25249,17728 25250,17731Z",
	],
	[
		"IQ",
		"Ирак",
		"M22236,12999 22277,12966 22411,12974 22428,13015 22477,12994 22536,13135 22627,13165 22597,13195 22613,13244 22550,13310 22540,13384 22615,13473 22611,13506 22737,13569 22783,13644 22768,13736 22801,13738 22801,13799 22855,13857 22798,13855 22722,13848 22653,13957 22469,13944 22207,13727 22037,13627 21915,13605 21929,13591 21904,13583 21877,13456 22099,13329 22135,13181 22130,13089Z",
	],
	[
		"IR",
		"Иран",
		"M23619,14203 23595,14228 23531,14240 23576,14200ZM23391,12969 23470,12953 23538,12880 23719,12859 23735,12890 23826,12929 23927,12946 24034,13058 24112,13057 24126,13184 24108,13277 24073,13318 24089,13342 24049,13369 24051,13424 24092,13440 24056,13494 24082,13679 24166,13692 24181,13747 24084,13869 24189,14019 24276,14054 24275,14164 24331,14180 24316,14233 24244,14243 24184,14281 24159,14394 24124,14401 24051,14368 24040,14382 23905,14371 23733,14329 23698,14205 23636,14172 23476,14250 23371,14225 23248,14125 23159,14097 23128,14067 23007,13830 22955,13849 22900,13794 22892,13839 22855,13857 22801,13799 22801,13738 22768,13736 22783,13644 22737,13569 22611,13506 22615,13473 22540,13384 22550,13310 22613,13244 22597,13195 22627,13165 22536,13135 22477,12994 22459,12923 22421,12898 22445,12844 22402,12710 22439,12704 22459,12659 22482,12674 22548,12758 22611,12774 22649,12770 22800,12670 22832,12707 22810,12727 22828,12759 22802,12782 22859,12834 22887,12831 22917,12937 23013,12961 23112,13044 23219,13060 23377,13021 23392,13021 23368,13031 23397,13035Z",
	],
	[
		"IS",
		"Исландия",
		"M16446,8071 16540,8033 16488,8102 16533,8130 16517,8185 16561,8180 16553,8231 16583,8215 16638,8245 16620,8284 16643,8353 16615,8370 16596,8429 16561,8429 16537,8505 16417,8561 16336,8632 16218,8666 16205,8706 16170,8724 16135,8735 15980,8701 15951,8672 15959,8645 15935,8661 15885,8614 15855,8633 15735,8640 15730,8582 15749,8603 15794,8585 15854,8514 15795,8529 15805,8482 15841,8456 15784,8477 15753,8417 15665,8410 15618,8430 15597,8401 15820,8344 15822,8324 15790,8339 15749,8322 15815,8268 15799,8251 15710,8230 15610,8271 15552,8243 15575,8221 15614,8240 15591,8182 15638,8206 15671,8189 15617,8164 15648,8157 15622,8123 15657,8122 15640,8101 15655,8083 15694,8106 15698,8132 15734,8121 15738,8160 15756,8150 15755,8110 15705,8075 15752,8062 15688,8044 15711,8018 15757,8021 15859,8121 15863,8191 15834,8195 15887,8305 15920,8216 15955,8232 15979,8103 16051,8184 16062,8109 16115,8082 16186,8193 16170,8089 16209,8092 16245,8136 16285,8077 16316,8097 16351,8079 16346,8017 16375,7998 16401,8000Z",
	],
	[
		"IT",
		"Италия",
		"M18702,11818 18779,11819 18842,11743 18902,11830 18926,11739 19013,11773 19006,11728 19043,11728 19045,11682 19099,11695 19124,11666 19217,11650 19239,11706 19370,11732 19338,11770 19363,11782 19348,11806 19387,11863 19372,11867 19363,11840 19321,11840 19227,11887 19223,11916 19252,11955 19225,11989 19240,12059 19356,12150 19401,12271 19454,12331 19517,12373 19616,12378 19590,12429 19795,12543 19846,12600 19834,12652 19787,12592 19693,12569 19652,12662 19711,12709 19717,12759 19662,12784 19655,12834 19606,12894 19565,12882 19621,12766 19569,12630 19495,12598 19477,12541 19434,12550 19446,12533 19404,12522 19373,12466 19304,12462 19164,12325 19110,12308 19117,12291 19051,12233 19019,12098 18877,12031 18808,12102 18749,12123 18764,12067 18737,12073 18690,12044 18699,11974 18663,11940 18715,11896 18679,11845ZM19040,12248 19042,12267 19013,12263ZM19558,12858 19510,12955 19530,13005 19511,13051 19450,13037 19426,13006 19245,12915 19273,12863 19290,12882 19335,12863 19379,12889ZM18963,12513 18981,12563 18956,12737 18906,12728 18897,12763 18865,12768 18842,12732 18855,12650 18820,12514 18870,12511 18923,12463Z",
	],
	[
		"JE",
		"Джерси",
		"M17798,11328 17799,11336 17795,11337 17791,11335 17783,11335 17776,11336 17778,11322 17792,11324Z",
	],
	[
		"JM",
		"Ямайка",
		"M10274,15121 10365,15154 10379,15179 10315,15172 10280,15200 10166,15139 10213,15115Z",
	],
	[
		"JO",
		"Иордания",
		"M21579,13532 21682,13582 21877,13456 21904,13583 21929,13591 21915,13605 21696,13679 21798,13795 21747,13853 21676,13868 21607,13945 21495,13927 21497,13904 21545,13681 21555,13573Z",
	],
	[
		"JP",
		"Япония",
		"M31834,12909 31825,12876 31850,12846 31858,12878ZM31493,13346 31467,13345 31500,13315ZM31008,13592 31001,13558 31017,13555ZM30867,13527 30889,13542 30869,13548ZM31038,13569 31024,13565 31046,13558ZM32382,12074 32480,12099 32537,12045 32514,12137 32534,12187 32583,12175 32503,12224 32397,12244 32324,12364 32185,12286 32099,12318 32048,12288 32033,12324 32115,12390 32066,12389 32009,12440 31986,12285 32043,12234 32039,12187 32114,12204 32137,12190 32176,12023 32167,11893 32198,11881 32288,11997ZM31117,13429 31170,13429 31154,13468 31190,13470 31201,13510 31166,13564 31134,13689 31107,13686 31110,13707 31069,13735 31078,13654 31056,13671 31059,13716 31015,13689 31032,13666 31019,13609 31064,13546 31055,13521 31024,13480 31034,13536 31005,13528 30977,13552 30968,13494 30999,13518 30958,13473 31067,13391ZM31436,13350 31464,13353 31474,13402 31418,13471 31363,13440 31280,13530 31250,13511 31241,13449 31203,13460 31264,13418 31294,13369 31313,13390 31358,13379 31360,13351 31395,13339ZM32123,12448 32146,12444 32146,12549 32180,12591 32198,12703 32147,12835 32096,12867 32100,12998 32057,13108 32087,13171 32046,13197 32031,13241 31980,13265 32010,13188 31991,13178 31965,13209 31968,13241 31947,13223 31916,13234 31890,13305 31876,13296 31890,13256 31872,13244 31819,13309 31706,13310 31728,13287 31696,13280 31691,13295 31680,13253 31653,13299 31685,13342 31633,13360 31570,13443 31513,13380 31510,13346 31542,13306 31474,13288 31314,13344 31231,13342 31215,13400 31176,13375 31092,13384 31100,13333 31135,13331 31292,13197 31386,13199 31517,13168 31533,13195 31590,13185 31610,13165 31607,13122 31670,13045 31684,12964 31732,12947 31690,12998 31725,13043 31832,12985 31936,12874 31980,12774 32006,12678 31999,12648 31974,12639 32034,12470 32063,12471 32075,12520 32112,12513 32124,12470 32080,12479 32080,12464 32094,12430ZM30826,14233 30765,14295 30791,14228 30825,14207ZM30945,14058 30916,14053 30969,14023Z",
	],
	[
		"KE",
		"Кения",
		"M22099,17216 22096,17217 22098,17211 22109,17204 22113,17205 22114,17207 22114,17209 22112,17210ZM21390,17100 21394,16983 21498,16828 21487,16741 21398,16578 21527,16450 21575,16465 21576,16519 21602,16553 21691,16558 21809,16635 21954,16653 21984,16615 22077,16572 22114,16603 22188,16602 22096,16718 22098,17087 22153,17170 22022,17269 22012,17325 21922,17470 21761,17350 21764,17305Z",
	],
	[
		"KG",
		"Киргизия",
		"M25096,12598 25169,12609 25314,12522 25219,12494 25166,12425 25139,12481 25020,12429 25123,12342 25095,12330 25126,12265 25182,12252 25349,12309 25356,12228 25421,12195 25537,12250 25706,12232 25913,12259 25943,12299 25992,12308 26021,12338 26024,12358 25844,12442 25812,12487 25691,12494 25632,12583 25568,12589 25556,12547 25487,12564 25483,12586 25399,12623 25391,12684 25363,12701 25256,12710 25223,12732 25204,12713 25178,12723 25147,12680 25080,12708 25050,12683 24930,12691 24924,12651 24953,12616 24997,12602 25056,12635ZM25121,12643 25101,12609 25101,12643ZM25178,12635 25179,12629 25177,12630 25174,12631 25168,12633 25167,12636 25171,12640 25175,12641ZM25070,12652 25070,12649 25066,12648 25057,12646 25050,12644 25048,12644 25049,12647 25052,12651 25056,12656 25061,12657Z",
	],
	[
		"KH",
		"Камбоджа",
		"M28305,15864 28303,15865 28301,15865 28299,15864 28300,15858 28301,15854 28304,15853ZM28332,15922 28328,15926 28322,15918 28322,15915ZM28752,15513 28733,15573 28761,15644 28751,15754 28641,15796 28640,15823 28585,15828 28616,15914 28576,15894 28505,15902 28485,15941 28443,15953 28387,15928 28359,15939 28372,15904 28353,15878 28315,15902 28293,15821 28232,15633 28320,15552 28518,15550 28535,15575 28607,15594 28598,15550 28650,15526 28694,15552Z",
	],
	[
		"KI",
		"Кирибати",
		"M549,17468 548,17469 547,17469 548,17469ZM2266,16814 2282,16826 2242,16810 2256,16797Z",
	],
	[
		"KM",
		"Коморы",
		"M22448,18217 22450,18245 22422,18226ZM22379,18240 22386,18247 22366,18244 22363,18238 22363,18234 22370,18235ZM22347,18199 22323,18184 22330,18145Z",
	],
	[
		"KN",
		"Сент-Китс и Невис",
		"M11747,15262 11742,15264 11738,15261 11738,15254 11743,15253 11747,15257ZM11737,15249 11734,15251 11730,15245 11722,15243 11716,15239 11716,15238 11716,15236 11717,15234 11721,15232 11729,15238 11732,15244 11736,15247Z",
	],
	[
		"KP",
		"КНДР",
		"M30837,12807 30811,12845 30709,12850 30663,12914 30637,12902 30612,12919 30577,12888 30536,12921 30499,12895 30525,12879 30469,12870 30507,12815 30555,12799 30517,12783 30536,12690 30478,12660 30464,12679 30436,12628 30489,12569 30599,12510 30690,12393 30718,12427 30815,12446 30829,12416 30805,12365 30892,12359 30931,12308 30970,12303 30990,12228 31024,12243 31053,12291 31069,12323 31024,12339 30976,12402 30971,12516 30851,12612 30757,12657 30739,12732ZM30491,12689 30485,12693 30485,12686 30489,12681 30493,12680Z",
	],
	[
		"KR",
		"Южная Корея",
		"M30663,12914 30709,12850 30811,12845 30837,12807 30942,13005 30940,13130 30957,13130 30942,13199 30908,13245 30851,13247 30844,13275 30771,13265 30772,13294 30740,13281 30732,13325 30725,13289 30653,13343 30626,13299 30659,13281 30642,13281 30629,13241 30675,13152 30649,13051 30616,13041 30649,13011 30687,13034 30698,13020ZM30874,13284 30849,13276 30867,13258ZM30807,13283 30798,13296 30783,13275ZM30623,13336 30612,13327 30634,13315ZM30652,12920 30642,12934 30641,12909ZM30633,13474 30617,13464 30634,13446 30690,13439 30687,13460Z",
	],
	[
		"KW",
		"Кувейт",
		"M22828,13896 22808,13876 22818,13855ZM22844,14020 22767,14021 22743,13969 22653,13957 22722,13848 22798,13855 22814,13902 22772,13923 22805,13927Z",
	],
	[
		"KY",
		"острова Кайман",
		"M9863,15027 9866,15029 9870,15028 9872,15026 9887,15027 9889,15032 9878,15032 9872,15035 9870,15035 9860,15035 9858,15025 9861,15023ZM10002,14989 10001,14990 9998,14989 9991,14994 9987,14993 9988,14992 9990,14990 9992,14989 9993,14989 9998,14988 10001,14988ZM10018,14989 10013,14990 10009,14990 10018,14985 10020,14984 10021,14983 10023,14983 10026,14984 10026,14985Z",
	],
	[
		"KZ",
		"Казахстан",
		"M23018,11971 23000,11959 23011,11939ZM23031,11954 23028,11956 23026,11947 23029,11939 23035,11938 23033,11950ZM23268,11892 23266,11893 23260,11889 23255,11883 23261,11875 23266,11877 23269,11885ZM25095,12330 24915,12441 24842,12548 24805,12523 24794,12471 24671,12474 24650,12365 24601,12363 24610,12229 24580,12245 24491,12130 24444,12152 24321,12142 24199,12161 24101,12035 23856,11871 23598,11951 23598,12455 23543,12458 23485,12368 23412,12319 23301,12346 23249,12393 23260,12261 23196,12249 23162,12206 23130,12204 23083,12063 23025,12026 23041,12003 23154,12016 23102,11971 23142,11899 23320,11903 23277,11869 23314,11780 23307,11683 23248,11664 23214,11687 23118,11646 22935,11732 22923,11759 22854,11720 22856,11698 22896,11695 22817,11558 22729,11553 22706,11479 22666,11452 22670,11393 22703,11340 22680,11307 22689,11256 22750,11146 22833,11231 22876,11220 22863,11113 22932,11076 22950,11039 23025,11006 23079,10935 23140,10977 23222,10938 23257,10975 23334,10975 23430,11066 23452,11125 23464,11050 23569,11118 23649,11049 23701,11042 23756,11069 23784,11037 23836,11042 23888,11100 23945,11112 23952,11132 24001,11077 24042,11103 24094,11100 24139,11074 24155,11000 24046,10948 24003,10902 24094,10846 24077,10781 24105,10732 24208,10726 24116,10671 24153,10643 24098,10623 24123,10556 24193,10568 24446,10493 24509,10501 24548,10452 24816,10391 24821,10359 24898,10318 25018,10358 25074,10333 25119,10456 25109,10523 25200,10524 25219,10503 25245,10569 25262,10536 25323,10566 25367,10548 25331,10609 25341,10652 25386,10623 25435,10646 25544,10544 25684,10483 25665,10534 25642,10533 25648,10555 25786,10682 25999,11088 26042,11061 26045,11023 26074,11005 26113,11022 26107,11057 26139,11059 26147,11093 26249,11095 26336,11053 26395,11088 26432,11172 26499,11200 26523,11269 26618,11287 26668,11244 26663,11277 26732,11350 26675,11362 26655,11435 26575,11456 26553,11527 26566,11625 26548,11653 26479,11687 26467,11666 26303,11635 26231,11870 26261,11890 26252,11932 26194,11927 26169,11901 25987,11967 26048,11990 26036,12077 26079,12206 26037,12225 26054,12245 26020,12264 26021,12338 25992,12308 25943,12299 25913,12259 25706,12232 25537,12250 25421,12195 25356,12228 25349,12309 25182,12252 25126,12265Z",
	],
	[
		"LA",
		"Лаос",
		"M28213,14703 28266,14779 28282,14765 28295,14778 28285,14823 28310,14863 28364,14884 28410,14857 28458,14889 28437,14911 28493,14956 28459,14999 28403,14993 28389,15032 28512,15098 28511,15127 28650,15279 28666,15327 28740,15374 28717,15399 28765,15456 28752,15513 28694,15552 28650,15526 28598,15550 28607,15594 28535,15575 28518,15550 28548,15531 28564,15414 28482,15330 28474,15226 28395,15136 28337,15125 28266,15189 28210,15147 28117,15222 28096,15218 28129,15067 28121,15006 28051,15006 28052,14939 28032,14917 28012,14924 28025,14880 28062,14866 28070,14824 28114,14790 28128,14832 28180,14829 28152,14716 28174,14690Z",
	],
	["LB", "Ливан", "M21598,13305 21638,13301 21658,13354 21584,13451 21541,13492 21511,13491Z"],
	["LC", "Сент-Люсия", "M11910,15604 11893,15600 11909,15576Z"],
	[
		"LI",
		"Лихтенштейн",
		"M18958,11654 18950,11653 18949,11653 18948,11648 18948,11637 18953,11622 18954,11625 18954,11628 18955,11631 18956,11635 18957,11639 18960,11643 18961,11646 18960,11651Z",
	],
	[
		"LK",
		"Шри-Ланка",
		"M25997,16032 25991,16033 25986,16027 25985,16024 25986,16022 25987,16021 25989,16021 25991,16027ZM25987,16091 25990,16099 25982,16094 25977,16089 25975,16086 25986,16090ZM25998,16014 26071,16059 26187,16269 26164,16356 26072,16401 26010,16383 25986,16315 25971,16179 25978,16196 26009,16038 26043,16048Z",
	],
	[
		"LR",
		"Либерия",
		"M16849,16308 16935,16222 16972,16148 17023,16143 17048,16162 17054,16256 17088,16276 17111,16272 17134,16229 17151,16242 17170,16300 17141,16350 17255,16415 17246,16564 17087,16494Z",
	],
	[
		"LS",
		"Лесото",
		"M20874,20159 20839,20164 20806,20220 20775,20217 20736,20180 20706,20104 20774,20026 20863,19985 20939,20063 20910,20138Z",
	],
	[
		"LT",
		"Литва",
		"M20096,10338 20090,10337 20111,10278ZM20277,10498 20283,10415 20257,10376 20124,10341 20105,10198 20208,10137 20412,10163 20484,10136 20507,10174 20566,10191 20659,10269 20646,10327 20678,10339 20586,10401 20555,10502 20575,10532 20551,10532 20546,10509 20432,10577 20348,10569 20337,10525Z",
	],
	["LU", "Люксембург", "M18612,11190 18649,11240 18634,11294 18579,11281 18574,11222 18598,11183Z"],
	[
		"LV",
		"Латвия",
		"M20659,10269 20566,10191 20507,10174 20484,10136 20412,10163 20208,10137 20105,10198 20107,10061 20173,9923 20255,9895 20329,10012 20365,10034 20438,9983 20432,9867 20534,9835 20646,9928 20697,9916 20735,9931 20783,9975 20764,10057 20785,10056 20810,10112 20815,10185 20758,10246 20705,10240Z",
	],
	[
		"LY",
		"Ливия",
		"M18952,13826 19022,13762 19011,13682 19027,13656 19154,13563 19150,13479 19228,13518 19328,13511 19518,13573 19571,13687 19783,13745 19912,13822 19971,13796 20011,13741 19993,13641 20012,13594 20164,13508 20309,13546 20329,13594 20488,13621 20515,13660 20485,13698 20496,13774 20470,13829 20498,13947 20498,14744 20498,14958 20398,14959 20398,15012 19598,14587 19498,14636 19422,14677 19348,14616 19197,14579 19151,14492 19026,14462 18942,14290 18986,14244 18975,14157 18992,14106 18981,13947 18931,13839Z",
	],
	[
		"MA",
		"Марокко",
		"M17778,13247 17821,13293 17832,13463 17893,13564 17877,13607 17711,13611 17698,13639 17617,13659 17633,13741 17503,13799 17455,13858 17352,13873 17336,13902 17284,13897 17134,14000 17132,14120 17118,14120 17121,14181 17059,14184 17018,14211 16924,14192 16861,14207 16868,14230 16828,14294 16794,14306 16757,14435 16701,14475 16669,14529 16611,14560 16578,14710 16525,14798 16300,14806 16410,14544 16510,14448 16559,14278 16642,14224 16705,14091 16845,14046 16980,13924 17033,13840 17012,13770 17019,13687 17075,13552 17170,13456 17310,13385 17408,13163 17472,13149 17475,13184 17537,13234 17661,13234 17703,13210 17716,13244Z",
	],
	["MC", "Монако", "M18744,12125 18738,12128 18738,12125 18740,12123 18741,12122 18744,12123Z"],
	[
		"MD",
		"Молдавия",
		"M20662,11475 20755,11442 20913,11519 20913,11590 20954,11622 20957,11667 20988,11687 21013,11746 20896,11741 20895,11800 20850,11877 20821,11886 20807,11865 20824,11715 20807,11665 20698,11491Z",
	],
	[
		"ME",
		"Черногория",
		"M19919,12155 20034,12252 20005,12261 20006,12290 19979,12299 19965,12279 19928,12341 19934,12381 19852,12305 19844,12288 19846,12228 19885,12181 19903,12188 19897,12154Z",
	],
	["MF", "Сен-Мартен", "M11699,15162 11688,15162 11689,15160 11694,15158 11698,15158 11699,15159Z"],
	[
		"MG",
		"Мадагаскар",
		"M22954,18253 22994,18319 23040,18583 23018,18617 22989,18565 22966,18571 22977,18706 22945,18751 22930,18888 22718,19560 22673,19600 22521,19646 22404,19583 22367,19506 22370,19410 22326,19298 22350,19187 22380,19168 22440,19034 22398,18766 22448,18644 22616,18594 22640,18613 22639,18580 22688,18541 22710,18562 22735,18493 22748,18518 22777,18480 22796,18484 22777,18452 22794,18379 22826,18385 22880,18339 22880,18254 22921,18217ZM22834,18349 22834,18352 22821,18351 22819,18338 22826,18338 22827,18332 22831,18332 22835,18343ZM22994,18715 22982,18735 23002,18694Z",
	],
	[
		"MH",
		"Маршалловы Острова",
		"M34964,16416 34962,16419 34959,16419 34961,16417 34963,16413 34965,16404 34970,16401 34973,16397 34973,16401 34967,16405ZM34883,16267 34882,16269 34872,16268 34868,16266 34868,16264 34876,16266ZM35158,16293 35161,16296 35169,16295 35176,16301 35173,16301 35169,16298 35166,16297 35161,16298 35159,16297ZM35110,16284 35123,16289 35139,16287 35137,16289 35130,16290 35126,16291 35124,16291 35120,16291 35110,16287 35104,16283 35105,16281ZM34689,15878 34686,15878 34684,15878 34686,15876 34689,15876 34690,15876Z",
	],
	[
		"MK",
		"Северная Македония",
		"M20156,12330 20234,12321 20299,12396 20292,12453 20260,12479 20199,12480 20158,12515 20096,12517 20049,12461 20057,12381 20078,12354Z",
	],
	[
		"ML",
		"Мали",
		"M16861,15750 16861,15695 16795,15624 16798,15565 16772,15502 16798,15503 16850,15417 16905,15467 16930,15439 17055,15435 17065,15412 17082,15431 17449,15431 17464,15349 17437,15320 17341,14417 17518,14417 18115,14840 18117,14871 18175,14923 18313,14974 18326,15063 18423,15049 18423,15275 18382,15413 18350,15446 18130,15454 18096,15484 18022,15492 17924,15478 17803,15539 17794,15566 17741,15562 17705,15622 17675,15621 17653,15669 17585,15657 17567,15676 17577,15710 17552,15722 17557,15757 17471,15809 17448,15952 17380,15971 17374,15921 17332,15930 17331,15959 17298,15980 17250,15950 17201,15978 17166,15894 17133,15892 17160,15856 17118,15825 17096,15750 17063,15742 17064,15765 17025,15788 16973,15769 16929,15801 16907,15770 16869,15790 16850,15771Z",
	],
	[
		"MM",
		"Мьянма",
		"M28012,14924 27946,14919 27949,14942 27904,14950 27892,14982 27802,14985 27775,15108 27737,15115 27763,15139 27771,15191 27844,15277 27866,15344 27889,15342 27859,15374 27856,15444 27819,15461 27820,15485 27914,15615 27912,15686 27961,15817 27876,15928 27870,15976 27856,15991 27846,15926 27888,15820 27864,15818 27858,15672 27820,15588 27811,15615 27802,15519 27781,15497 27758,15377 27773,15320 27738,15324 27720,15265 27685,15233 27677,15305 27643,15326 27619,15299 27632,15333 27539,15408 27535,15369 27518,15397 27494,15398 27489,15360 27466,15389 27470,15325 27422,15377 27459,15215 27404,15034 27393,15075 27349,15025 27382,15039 27400,15017 27361,14982 27371,14967 27325,14951 27313,14973 27307,14918 27288,14942 27274,14898 27272,14927 27232,14874 27218,14820 27233,14804 27263,14819 27257,14746 27269,14730 27296,14743 27315,14719 27333,14520 27413,14540 27471,14411 27462,14371 27513,14301 27513,14239 27619,14165 27673,14157 27710,14181 27688,14128 27734,14088 27732,14057 27760,14023 27806,14060 27830,14132 27865,14130 27874,14218 27866,14321 27782,14389 27758,14441 27771,14502 27756,14536 27884,14513 27868,14544 27886,14615 27951,14640 27919,14730 27992,14741 28021,14802 28108,14770 28114,14790 28070,14824 28062,14866 28025,14880ZM27821,15898 27827,15920 27808,15905ZM27855,15817 27843,15835 27838,15812ZM27369,15098 27349,15078 27374,15078Z",
	],
	[
		"MN",
		"Монголия",
		"M26781,11338 26812,11324 26819,11294 26918,11282 27000,11198 27171,11105 27219,11099 27235,11074 27263,11101 27294,11087 27310,11115 27425,11122 27461,11206 27552,11223 27607,11209 27736,11249 27800,11207 27825,11162 27828,11126 27783,11054 27792,11007 27889,10872 27992,10931 28211,10996 28229,11118 28330,11178 28418,11183 28538,11135 28671,11160 28723,11211 28792,11217 28803,11272 28861,11314 29083,11338 29134,11309 29281,11283 29430,11166 29474,11173 29543,11225 29622,11208 29668,11237 29582,11427 29579,11477 29553,11495 29562,11533 29590,11561 29623,11535 29676,11534 29735,11566 29777,11516 29850,11517 29971,11640 29987,11710 29933,11719 29884,11697 29774,11732 29744,11723 29733,11755 29656,11766 29620,11845 29568,11885 29464,11891 29359,11986 29190,11941 29140,12039 29193,12130 29101,12181 29040,12259 28934,12305 28677,12325 28498,12418 28450,12410 28450,12380 28371,12397 28216,12343 28150,12291 27639,12266 27533,12085 27535,12052 27471,12041 27352,11958 27088,11922 27066,11875 27100,11802 27099,11699 27033,11565 26948,11510 26905,11514 26798,11431 26806,11408 26774,11381Z",
	],
	["MO", "Макао", "M29348,14723 29348,14720 29349,14718 29353,14717 29355,14720 29350,14722Z"],
	[
		"MP",
		"Северные Марианские острова",
		"M32571,15089 32568,15093 32565,15090 32565,15085 32569,15085 32571,15086Z",
	],
	[
		"MR",
		"Мавритания",
		"M16363,14989 16356,15000 16353,14996 16352,14989 16358,14979 16361,14974 16366,14972ZM16772,15502 16679,15419 16655,15369 16613,15363 16547,15310 16376,15323 16346,15396 16397,15181 16379,15064 16349,15026 16369,15010 16356,15014 16379,14934 16307,14839 16295,14872 16304,14816 16698,14816 16688,14648 16798,14585 16798,14306 17132,14306 17132,14162 17518,14417 17341,14417 17437,15320 17464,15349 17449,15431 17082,15431 17065,15412 17055,15435 16930,15439 16905,15467 16850,15417 16798,15503Z",
	],
	["MS", "Монтсеррат", "M11785,15302 11785,15308 11778,15306 11778,15300 11781,15295 11782,15294Z"],
	[
		"MT",
		"Мальта",
		"M19457,13155 19453,13159 19444,13159 19435,13152 19435,13139 19445,13142 19454,13151ZM19431,13133 19425,13135 19419,13131 19418,13129 19426,13127 19430,13129 19432,13132Z",
	],
	["MU", "Маврикий", "M23765,19094 23732,19087 23766,19041 23779,19065Z"],
	[
		"MV",
		"Мальдивы",
		"M25342,16677 25340,16677 25338,16675 25338,16673 25340,16671 25343,16671 25344,16672 25343,16675ZM25351,16583 25349,16584 25348,16584 25347,16583 25348,16581 25349,16579 25350,16576 25352,16575 25353,16575 25353,16577 25352,16579 25352,16581Z",
	],
	[
		"MW",
		"Малави",
		"M21472,18220 21468,18221 21466,18219 21467,18214 21468,18210 21471,18209 21474,18210 21476,18212 21476,18215 21475,18218ZM21464,18210 21462,18216 21458,18216 21454,18211 21455,18207 21459,18206 21462,18207ZM21320,18416 21267,18372 21297,18334 21302,18273 21351,18244 21325,18220 21326,18096 21366,18061 21292,17945 21389,17972 21400,17954 21432,17978 21457,18030 21461,18115 21496,18166 21462,18170 21436,18226 21456,18348 21525,18404 21589,18506 21576,18627 21532,18641 21517,18680 21527,18738 21506,18734 21508,18708 21425,18610 21454,18548 21451,18476 21433,18456 21364,18473Z",
	],
	[
		"MX",
		"Мексика",
		"M6287,13556 6528,13535 6516,13559 6896,13699 7179,13698 7179,13645 7355,13646 7508,13785 7560,13902 7658,13960 7691,13963 7727,13894 7766,13868 7862,13882 8049,14132 8089,14256 8262,14320 8285,14310 8233,14484 8216,14689 8269,14791 8259,14822 8262,14791 8225,14741 8281,14882 8422,15085 8408,15083 8482,15096 8554,15152 8756,15098 8803,15094 8809,15114 8847,15122 8872,15104 8854,15078 8926,15027 8965,14850 9153,14790 9275,14803 9261,14792 9297,14788 9323,14835 9231,14997 9258,15002 9234,15027 9250,15034 9224,15123 9212,15141 9197,15081 9170,15120 9084,15189 8901,15189 8901,15248 8859,15248 8958,15338 8955,15371 8826,15371 8781,15449 8793,15475 8776,15530 8563,15349 8600,15377 8510,15335 8498,15350 8520,15357 8379,15411 8225,15382 8124,15323 7915,15254 7808,15174 7656,15135 7609,15082 7506,15031 7433,14917 7474,14896 7449,14872 7479,14799 7435,14745 7421,14676 7292,14525 7224,14475 7247,14487 7249,14473 7205,14459 7172,14408 7195,14409 7121,14357 7097,14364 7111,14336 7070,14347 7057,14302 7088,14278 7072,14246 6962,14168 6938,14121 6947,14097 6888,14085 6784,13965 6694,13777 6692,13712 6507,13631 6545,13850 6713,14033 6727,14101 6767,14135 6814,14230 6830,14241 6820,14208 6843,14227 6871,14329 6931,14431 6934,14489 6963,14516 6970,14489 6998,14507 7058,14583 7050,14618 6999,14647 6964,14570 6793,14434 6793,14353 6762,14282 6698,14241 6684,14200 6640,14225 6501,14111 6570,14096 6593,14118 6573,14089 6595,14033 6506,13927 6433,13881 6394,13759ZM9306,14926 9302,14906 9324,14896ZM6684,13962 6641,13902 6680,13933ZM6483,14074 6465,14070 6477,14040ZM6780,13967 6772,13994 6749,13985 6758,13944ZM8832,15098 8818,15098 8845,15088ZM6794,14467 6770,14440 6784,14385Z",
	],
	[
		"MY",
		"Малайзия",
		"M28012,16354 28026,16330 28105,16375 28111,16435 28156,16408 28179,16421 28210,16375 28310,16458 28342,16514 28344,16707 28381,16742 28425,16861 28398,16838 28399,16855 28348,16867 28130,16711 28130,16674 28072,16603ZM29757,16583 29651,16562 29568,16580 29549,16687 29512,16710 29518,16748 29479,16775 29451,16855 29362,16876 29248,16844 29181,16899 29051,16914 28965,16838 28963,16797 28986,16824 29122,16860 29103,16844 29124,16756 29144,16762 29162,16718 29299,16684 29406,16540 29465,16596 29484,16560 29475,16528 29503,16509 29525,16565 29514,16509 29552,16494 29542,16458 29588,16438 29675,16301 29679,16338 29723,16304 29767,16356 29750,16410 29800,16394 29812,16413 29797,16428 29835,16418 29927,16468 29891,16497 29826,16500 29819,16517 29855,16562 29770,16565ZM27985,16352 27974,16372 27965,16357Z",
	],
	[
		"MZ",
		"Мозамбик",
		"M21129,19300 21243,19181 21249,19112 21299,19040 21270,18930 21300,18863 21295,18695 21124,18624 21044,18621 21040,18584 21023,18516 21320,18416 21364,18473 21433,18456 21451,18476 21454,18548 21425,18610 21508,18708 21506,18734 21527,18738 21517,18680 21532,18641 21576,18627 21589,18506 21525,18404 21456,18348 21436,18226 21462,18170 21496,18166 21591,18153 21631,18179 21754,18176 21792,18137 21849,18149 22046,18052 22061,18072 22040,18141 22058,18274 22044,18310 22065,18470 22078,18458 22084,18488 22056,18567 21984,18667 21908,18723 21751,18785 21640,18911 21585,18935 21495,19022 21465,19010 21471,19092 21512,19170 21538,19305 21546,19269 21553,19283 21549,19481 21499,19545 21279,19655 21259,19695 21285,19724 21295,19703 21289,19789 21211,19788 21195,19689 21199,19524ZM21464,18210 21462,18207 21459,18206 21455,18207 21454,18211 21458,18216 21462,18216ZM21472,18220 21475,18218 21476,18215 21476,18212 21474,18210 21471,18209 21468,18210 21467,18214 21466,18219 21468,18221Z",
	],
	[
		"NA",
		"Намибия",
		"M20338,18793 20427,18776 20493,18782 20526,18809 20424,18833 20360,18879 20322,18830 20097,18864 20098,19252 19998,19256 19998,19559 19998,19970 19916,20025 19810,20018 19745,19998 19736,19949 19706,19922 19645,19989 19534,19849 19497,19730 19484,19587 19450,19496 19446,19305 19178,18831 19174,18752 19255,18748 19310,18722 19399,18768 19840,18767 19896,18810 20075,18832Z",
	],
	[
		"NC",
		"Новая Каледония",
		"M34420,19068 34519,19124 34694,19266 34697,19291 34647,19284 34524,19205 34437,19121 34404,19060ZM34801,19195 34812,19215 34797,19218 34782,19191ZM34740,19166 34707,19148 34706,19119 34730,19120Z",
	],
	[
		"NE",
		"Нигер",
		"M19361,15616 19246,15679 19141,15652 19048,15655 18962,15708 18875,15698 18783,15654 18694,15688 18630,15621 18549,15599 18466,15613 18415,15642 18404,15695 18365,15737 18360,15822 18281,15752 18237,15768 18239,15802 18207,15759 18223,15743 18210,15719 18156,15726 18099,15684 18099,15651 18120,15652 18043,15589 18016,15535 18022,15492 18096,15484 18130,15454 18350,15446 18382,15413 18423,15275 18423,15049 18584,15013 18748,14865 19197,14579 19348,14616 19422,14677 19498,14636 19518,14795 19596,14921 19574,14968 19547,15284 19437,15405 19345,15547Z",
	],
	[
		"NF",
		"Норфолк",
		"M34794,20034 34796,20036 34798,20036 34799,20037 34799,20039 34798,20041 34797,20042 34796,20042 34796,20043 34795,20042 34794,20041 34793,20041 34793,20042 34792,20042 34792,20041 34791,20039 34791,20038 34792,20038 34792,20036 34792,20035 34791,20036 34792,20034Z",
	],
	[
		"NG",
		"Нигерия",
		"M18730,16558 18720,16561 18714,16560 18723,16547 18727,16550 18733,16551ZM19361,15616 19406,15681 19420,15752 19462,15776 19458,15839 19370,15906 19278,16115 19223,16169 19186,16287 19124,16354 19061,16292 18978,16322 18900,16407 18856,16524 18825,16507 18829,16544 18780,16547 18708,16528 18715,16548 18692,16561 18677,16527 18686,16562 18608,16571 18549,16516 18536,16473 18555,16452 18520,16446 18546,16438 18511,16435 18443,16364 18345,16356 18372,16339 18271,16362 18277,16091 18304,16088 18383,15933 18349,15853 18360,15822 18365,15737 18404,15695 18415,15642 18466,15613 18549,15599 18630,15621 18694,15688 18783,15654 18875,15698 18962,15708 19048,15655 19141,15652 19246,15679Z",
	],
	[
		"NI",
		"Никарагуа",
		"M9684,15483 9659,15501 9681,15551 9643,15656 9649,15749 9641,15718 9617,15805 9635,15828 9613,15863 9636,15902 9608,15920 9537,15889 9426,15887 9233,15699 9266,15691 9329,15657 9327,15610 9367,15610 9396,15581 9427,15600 9501,15508 9555,15519Z",
	],
	[
		"NL",
		"Нидерланды",
		"M18599,11092 18564,11077 18580,11028 18521,11008 18503,10977 18423,10990 18345,10966 18427,10977 18395,10922 18448,10841 18477,10737 18606,10659 18682,10653 18720,10680 18703,10785 18671,10790 18675,10816 18704,10829 18672,10878 18678,10901 18595,10923 18620,10980 18613,11029 18586,11047ZM18423,10990 18390,11019 18343,11013 18335,10992ZM18533,10663 18519,10662 18558,10654ZM18489,10715 18471,10721 18489,10697ZM18395,10934 18408,10948 18370,10938Z",
	],
	[
		"NO",
		"Норвегия",
		"M20062,7332 20012,7337 20035,7384 19997,7469 20024,7486 19997,7519 19830,7465 19792,7625 19732,7588 19678,7643 19659,7714 19613,7767 19640,7863 19542,8006 19548,8052 19454,8096 19448,8297 19365,8467 19408,8494 19414,8561 19396,8598 19320,8584 19279,8601 19218,8692 19200,8761 19230,8981 19216,9101 19288,9178 19271,9239 19229,9251 19259,9364 19249,9433 19168,9535 19180,9595 19164,9666 19147,9669 19139,9644 19083,9616 19060,9501 19018,9650 18984,9659 18956,9630 18966,9657 18817,9815 18747,9839 18700,9838 18688,9814 18659,9824 18666,9793 18605,9772 18552,9704 18561,9649 18610,9677 18636,9651 18610,9661 18589,9632 18595,9593 18642,9544 18536,9619 18513,9607 18530,9525 18577,9522 18622,9491 18573,9482 18614,9408 18652,9372 18653,9424 18700,9351 18615,9385 18515,9526 18521,9437 18569,9430 18529,9413 18514,9365 18565,9315 18524,9339 18512,9326 18501,9243 18678,9222 18704,9261 18704,9232 18760,9208 18740,9205 18744,9161 18728,9214 18666,9209 18660,9191 18638,9224 18532,9229 18502,9199 18500,9161 18534,9150 18493,9103 18493,9068 18602,9087 18673,9069 18516,9051 18514,9008 18536,9009 18591,8952 18608,8967 18662,8951 18614,8954 18635,8910 18757,8924 18754,8897 18810,8884 18673,8886 18694,8840 18757,8803 18810,8805 18862,8859 18816,8789 18827,8762 18864,8749 18836,8714 18858,8691 18914,8693 18916,8723 18970,8686 19002,8738 19076,8723 19073,8686 19137,8645 19118,8624 19146,8600 19131,8590 19091,8619 19093,8653 19006,8711 18957,8668 19057,8505 19163,8413 19130,8426 19149,8374 19216,8326 19251,8345 19292,8288 19242,8325 19213,8302 19269,8151 19303,8138 19278,8103 19367,8083 19403,8054 19312,8071 19321,7968 19362,7929 19396,7929 19365,7900 19411,7846 19542,7825 19444,7807 19496,7728 19559,7787 19569,7742 19525,7721 19530,7678 19485,7705 19480,7666 19513,7623 19562,7629 19532,7597 19601,7554 19631,7647 19620,7530 19639,7510 19695,7520 19755,7500 19743,7485 19658,7490 19651,7471 19739,7398 19770,7314 19810,7299 19826,7210 19886,7254 19861,7204 19899,7184 19920,7130 19969,7114 19964,7223 19996,7108 20032,7073 20034,7168 20011,7246 20049,7189 20074,7195 20053,7146 20062,7082 20116,7089 20143,7053 20197,7105 20180,7037 20136,6988 20222,6966 20232,6979 20268,6946 20335,7062 20338,6984 20404,6913 20442,6848 20426,6810 20476,6755 20526,6805 20544,6784 20577,6802 20499,6993 20504,7025 20521,7017 20666,6776 20659,6936 20699,6905 20718,6835 20755,6817 20724,6773 20760,6729 20839,6765 20833,6811 20790,6855 20827,6858 20819,6984 20883,6799 20910,6800 20974,6865 21007,6848 21021,6896 21060,6902 21093,6938 21094,6976 21026,7020 20878,7014 20960,7064 20969,7131 21009,7139 21024,7097 21043,7137 21048,7116 21087,7120 21086,7190 21018,7162 21009,7220 20939,7259 20897,7336 20885,7293 20933,7209 20914,7152 20775,7038 20711,7085 20658,7078 20607,7146 20575,7345 20494,7455 20400,7398 20332,7440 20241,7420 20162,7266 20114,7273 20107,7331ZM18496,9234 18480,9234 18486,9211ZM18509,9393 18509,9417 18496,9364ZM20996,7116 20974,7117 20984,7084 21006,7104ZM19197,8219 19178,8224 19180,8205 19197,8200ZM18847,8676 18829,8672 18876,8645 18879,8668ZM18810,8750 18780,8733 18807,8721ZM20344,6813 20283,6896 20236,6904 20199,6862 20296,6845ZM20559,6713 20595,6725 20613,6758 20558,6769 20531,6747ZM20362,6894 20355,6936 20316,6974 20294,6925 20355,6874ZM20402,6889 20383,6901 20367,6880 20378,6834 20408,6864ZM19387,7544 19410,7557 19323,7617 19330,7572ZM19297,7649 19282,7663 19307,7596ZM19521,7358 19540,7402 19522,7449 19440,7436 19455,7393 19480,7400 19487,7366 19504,7372 19504,7342ZM19977,6993 20008,7019 20001,7034 19978,7034 19960,6978ZM20078,7031 20046,7034 20049,6997 20079,6992ZM19926,7037 19961,7051 19933,7109 19901,7127 19878,7179 19813,7185 19835,7124 19867,7120 19905,7046 19913,6985ZM19251,8152 19248,8133 19275,8125ZM19242,8117 19253,8075 19262,8097ZM19123,8400 19074,8399 19113,8374ZM19750,7174 19800,7200 19795,7287 19749,7287 19708,7339 19681,7323 19700,7241 19736,7235 19723,7208ZM19576,7464 19633,7377 19652,7444 19598,7507 19544,7531 19528,7515 19463,7562 19426,7564 19459,7507 19510,7496 19541,7449 19548,7330 19605,7258ZM17105,6806 17090,6802 17166,6714 17200,6702 17200,6744ZM19922,5614 19910,5628 19892,5606 19886,5568 19918,5566ZM20688,3772 20646,3735 20646,3689 20701,3747ZM21253,2972 21158,2994 21148,2979 21310,2908 21363,2915ZM20161,3799 20204,3808 20230,3982 20299,3970 20345,4020 20315,4050 20312,4096 20368,4152 20424,4141 20490,4208 20413,4254 20374,4345 20338,4383 20310,4381 20280,4431 20255,4435 20243,4413 20269,4303 20240,4296 20206,4328 20093,4347 20087,4298 20120,4273 20165,4129 20104,4064 20053,3934 20056,3887 20037,3891 20023,3858ZM20090,2896 20155,2900 20170,2949 20229,3013 20245,2805 20301,2762 20332,2791 20311,2933 20369,2921 20430,2830 20461,2874 20479,2866 20584,2940 20686,2948 20715,3007 20720,3095 20601,3258 20564,3375 20515,3410 20475,3396 20395,3488 20290,3468 20270,3415 20287,3371 20086,3378 20076,3354 20013,3328 19967,3272 19982,3249 20049,3249 20078,3184 20012,3167 19940,3197 19872,3178 19826,3082 19886,3020 19834,3007 19792,2958 19878,2929 19934,2974 19954,2947 19935,2934 19918,2847 19975,2909 19973,2759 20036,2806ZM19679,3095 19697,3065 19722,3075 19783,3155 19796,3209 19767,3385 19840,3264 19882,3362 19868,3452 19909,3508 19975,3513 19989,3561 20011,3550 20016,3514 20061,3534 20077,3559 20050,3600 20139,3725 20110,3758 19965,3798 19906,3937 19900,4053 19844,4080 19830,4292 19762,4374 19715,4533 19706,4704 19670,4739 19555,4605 19512,4517 19437,4449 19400,4324 19407,4298 19438,4291 19470,4316 19492,4240 19703,4189 19691,4141 19606,4165 19559,4155 19485,4198 19409,4201 19379,4162 19368,4079 19394,4051 19431,4090 19425,4058 19534,3985 19570,3982 19578,3933 19700,3912 19717,3888 19681,3898 19645,3845 19678,3764 19653,3768 19594,3850 19542,3860 19525,3802 19538,3709 19502,3781 19469,3735 19447,3758 19443,3851 19464,3890 19411,3961 19315,3977 19187,3759 19186,3678 19137,3616 19155,3599 19227,3640 19240,3615 19198,3577 19198,3435 19158,3440 19152,3511 19134,3533 19121,3522 19074,3311 19068,3179 19087,3157 19115,3202 19125,3164 19170,3144 19229,3204 19228,3146 19275,3169 19369,3121 19393,3159 19378,3203 19304,3220 19256,3284 19333,3281 19338,3333 19396,3410 19404,3275 19459,3156 19505,3225 19576,3498 19634,3603 19582,3222 19625,3013ZM19125,3791 19126,3826 19142,3822 19183,3879 19212,3979 19197,3983 19159,3903 19112,3865 19056,3641 19096,3670ZM19874,2865 19852,2898 19816,2873 19829,2831ZM20905,3636 20970,3640 20931,3667 20849,3649 20804,3680 20789,3667 20851,3608 20885,3606Z",
	],
	[
		"NP",
		"Непал",
		"M26811,14096 26798,14179 26816,14225 26800,14263 26579,14238 26565,14213 26524,14222 26409,14139 26329,14152 26273,14136 26007,13987 26040,13884 26101,13834 26118,13848 26142,13814 26204,13815 26358,13947 26410,13942 26423,13978 26480,14018 26516,14014 26512,14046 26568,14050 26599,14092 26614,14068 26641,14089 26669,14071 26714,14100Z",
	],
	[
		"NR",
		"Науру",
		"M34696,17052 34694,17055 34692,17055 34691,17052 34691,17050 34694,17049 34696,17050Z",
	],
	["NU", "Ниуэ", "M1020,18945 1010,18950 1005,18944 1009,18935 1014,18932 1017,18932 1021,18940Z"],
	[
		"NZ",
		"Новая Зеландия",
		"M35312,21540 35395,21493 35380,21539 35400,21502 35430,21505 35404,21535 35437,21516 35407,21560 35408,21592 35428,21601 35322,21769 35262,21809 35273,21820 35253,21836 35307,21865 35307,21892 35250,21888 35248,21872 35230,21891 35204,21868 35218,21895 35124,21946 35078,22174 35042,22184 34969,22272 34934,22282 34838,22280 34823,22248 34784,22245 34754,22214 34673,22221 34692,22186 34665,22199 34672,22177 34649,22187 34649,22168 34700,22151 34680,22142 34699,22125 34674,22116 34691,22093 34716,22108 34702,22075 34726,22062 34719,22045 34741,22026 34747,22044 34779,21993 34791,22003 34786,21980 34846,21914 34918,21898 34917,21879 34983,21846 35040,21797 35030,21787 35074,21776 35097,21733 35104,21753 35149,21609 35195,21574 35214,21496 35264,21439 35294,21439 35270,21459 35299,21483ZM35391,21485 35378,21492 35396,21465ZM34814,22318 34824,22348 34752,22376 34778,22294ZM35327,20733 35345,20721 35414,20777 35432,20771 35458,20837 35440,20838 35480,20902 35472,20968 35554,21013 35546,20922 35577,20955 35611,21069 35727,21113 35801,21057 35854,21075 35827,21184 35798,21206 35791,21272 35752,21251 35703,21276 35694,21313 35711,21329 35684,21392 35598,21531 35531,21584 35517,21558 35488,21559 35487,21532 35464,21544 35516,21453 35516,21386 35376,21283 35384,21259 35460,21214 35493,21089 35459,21000 35473,21015 35493,20998 35448,20980 35419,20924 35440,20938 35439,20893 35391,20852 35405,20908 35341,20807 35363,20780 35331,20795 35271,20674 35304,20671ZM34622,22910 34624,22924 34589,22918 34610,22875 34627,22878ZM382,21874 348,21880 367,21916 348,21926 344,21889 315,21885ZM752,17861 751,17859 750,17858 751,17859ZM881,17940 881,17939 881,17939Z",
	],
	[
		"OM",
		"Оман",
		"M23872,14935 23866,14936 23864,14936 23864,14922 23879,14905 23888,14886 23895,14903 23884,14913 23877,14930ZM23309,15311 23198,15065 23498,14959 23564,14744 23519,14668 23547,14533 23599,14520 23576,14500 23582,14426 23600,14422 23606,14445 23639,14419 23712,14529 23877,14579 23943,14672 23982,14689 23980,14720 23847,14915 23817,14895 23786,14932 23781,15062 23683,15090 23638,15171 23548,15186 23506,15270 23407,15274ZM23630,14345 23608,14299 23643,14269ZM23628,14391 23624,14394 23621,14393 23622,14387 23623,14383 23628,14383 23629,14386Z",
	],
	[
		"PA",
		"Панама",
		"M10263,16131 10252,16147 10280,16200 10241,16244 10225,16226 10210,16275 10158,16191 10186,16158 10224,16184 10190,16147 10159,16161 10138,16125 10075,16094 9954,16176 9999,16248 9956,16271 9915,16276 9894,16208 9873,16235 9827,16183 9776,16166 9722,16167 9712,16190 9697,16163 9727,16105 9706,16090 9706,16051 9744,16038 9776,16093 9822,16101 9811,16082 9865,16118 10042,16036 10192,16072ZM10110,16170 10108,16174 10104,16164 10104,16162 10104,16153 10108,16151 10112,16151 10114,16152 10116,16162 10115,16167ZM9840,16265 9834,16265 9823,16261 9815,16253 9814,16250 9814,16247 9819,16239 9825,16236 9827,16236 9833,16245 9829,16249 9831,16255 9839,16260ZM9777,16058 9776,16062 9768,16054 9772,16053 9774,16053ZM10093,16172 10089,16176 10087,16172 10090,16168 10091,16168Z",
	],
	[
		"PE",
		"Перу",
		"M11003,17424 10920,17418 10711,17513 10676,17611 10686,17648 10624,17692 10628,17733 10600,17758 10703,17903 10679,17945 10762,17955 10786,18006 10876,18002 10946,17948 10936,18108 11042,18102 11131,18260 11102,18299 11093,18381 11113,18432 11064,18496 11083,18542 11058,18580 11078,18637 11116,18656 11038,18746 11049,18778 11015,18799 11007,18852 10958,18867 10866,18797 10847,18756 10490,18560 10371,18428 10378,18349 10237,18136 10124,17865 10001,17678 9886,17607 9912,17564 9866,17467 9872,17433 9968,17339 9982,17388 9951,17401 9965,17421 9952,17443 9986,17430 10036,17446 10067,17493 10097,17498 10131,17457 10165,17340 10184,17347 10214,17298 10332,17256 10443,17153 10474,17056 10437,17012 10472,17011 10520,17020 10575,17097 10634,17125 10706,17239 10903,17221 10990,17266 10926,17378 10966,17382Z",
	],
	[
		"PF",
		"Французская Полинезия",
		"M3068,18798 3082,18816 3036,18785 3062,18780ZM4098,17974 4117,17979 4087,17988Z",
	],
	[
		"PG",
		"Папуа — Новая Гвинея",
		"M33297,17476 33274,17464 33267,17414 33228,17358 33075,17274 33083,17257 33302,17411ZM33192,17430 33241,17434 33235,17483 33198,17508 33208,17547 33152,17556 33123,17593 33047,17628 32965,17630 32834,17568 32843,17548 32983,17553 33009,17502 33018,17553 33090,17546 33133,17497 33167,17489 33159,17420ZM32098,17916 32097,17261 32448,17383 32577,17483 32575,17541 32752,17603 32785,17668 32695,17685 32726,17749 32813,17813 32858,17909 32920,17907 32926,17954 33001,17973 32976,17985 32987,18006 33085,18029 33045,18036 33065,18058 33032,18072 32975,18041 32777,18012 32603,17810 32451,17759 32414,17778 32365,17748 32394,17797 32352,17803 32361,17823 32221,17822 32311,17851 32337,17900 32265,17937ZM32803,17584 32779,17550 32808,17566ZM33108,18007 33130,18001 33123,18025 33078,17976ZM33035,17954 33013,17930 33032,17930ZM32718,17544 32701,17526 32721,17526ZM32707,17196 32744,17206 32655,17221 32666,17197ZM33044,17266 32996,17247 33023,17238ZM33053,17939 33089,17971 33044,17967ZM33354,18155 33376,18167 33329,18160 33320,18140ZM33596,17670 33572,17688 33534,17674 33476,17594 33473,17545Z",
	],
	[
		"PH",
		"Филиппины",
		"M30110,15105 30185,15139 30227,15121 30215,15205 30252,15261 30214,15360 30160,15386 30139,15449 30177,15569 30221,15593 30220,15571 30263,15553 30293,15566 30310,15612 30332,15580 30382,15603 30355,15622 30379,15677 30414,15685 30406,15733 30388,15721 30395,15697 30331,15684 30316,15643 30260,15595 30260,15669 30178,15592 30134,15622 30064,15606 30062,15566 30094,15519 30058,15495 30044,15539 30008,15498 29977,15352 30037,15367 30036,15208 30060,15116ZM29731,16153 29735,16125 29929,15937 29955,15861 29969,15944 29878,16003 29850,16063ZM30250,15830 30316,15839 30308,15873 30277,15911 30195,15950 30210,15824 30192,15806ZM30313,16090 30240,16013 30286,15986 30298,15905 30326,15894 30357,15916 30316,16009 30332,16069ZM30457,15858 30503,15872 30527,15964 30514,15976 30499,15958 30503,15992 30478,15978 30479,15915 30445,15901 30433,15839ZM30524,15737 30554,15772 30549,15833 30574,15888 30503,15858 30500,15815 30445,15776 30429,15733ZM30070,15639 30120,15644 30152,15675 30154,15726 30124,15769 30034,15646ZM30601,16064 30630,16101 30614,16137 30637,16148 30658,16273 30619,16313 30619,16368 30582,16265 30569,16272 30538,16329 30567,16376 30546,16433 30529,16436 30523,16392 30498,16412 30421,16375 30398,16305 30421,16258 30367,16216 30349,16217 30339,16257 30310,16228 30284,16245 30262,16221 30210,16307 30190,16291 30224,16203 30291,16182 30343,16126 30385,16154 30380,16192 30420,16174 30440,16137 30473,16140 30487,16099 30550,16095 30547,16020ZM30337,16051 30339,15998 30404,15865 30400,15954ZM30116,16391 30141,16405 30088,16404ZM30010,15774 30031,15790 30001,15790 29989,15760ZM30459,16016 30412,16036 30382,16013 30434,15979ZM30209,16356 30183,16332 30232,16338ZM30569,16004 30549,15983 30565,15950ZM30191,15633 30211,15641 30200,15668ZM30209,15755 30201,15780 30192,15757 30215,15724ZM30328,15704 30337,15719 30296,15678ZM30372,15762 30405,15816 30347,15769 30316,15799 30324,15731ZM30435,15624 30404,15621 30422,15578 30442,15599ZM30203,15482 30193,15518 30182,15486Z",
	],
	[
		"PK",
		"Пакистан",
		"M25677,13178 25705,13246 25670,13286 25571,13320 25430,13288 25396,13302 25379,13335 25390,13372 25425,13382 25400,13406 25415,13440 25400,13478 25435,13528 25466,13530 25469,13561 25532,13594 25456,13641 25463,13733 25390,13802 25389,13834 25338,13860 25295,13957 25234,13996 25187,14086 25080,14114 25040,14079 24954,14180 24948,14220 25015,14249 25010,14316 25065,14343 25104,14483 25066,14500 25049,14481 24993,14508 24878,14492 24872,14530 24817,14542 24756,14540 24717,14444 24670,14432 24670,14392 24632,14350 24613,14362 24647,14367 24466,14396 24406,14372 24349,14393 24159,14394 24184,14281 24244,14243 24316,14233 24331,14180 24275,14164 24276,14054 24189,14019 24084,13869 24248,13921 24410,13923 24618,13872 24640,13747 24683,13706 24745,13709 24774,13696 24758,13677 24816,13643 24887,13662 24928,13627 24924,13568 24950,13498 25026,13466 24989,13380 25105,13375 25097,13317 25162,13237 25123,13122 25225,13045 25404,13034 25454,13010 25577,13050 25591,13131Z",
	],
	[
		"PL",
		"Польша",
		"M20361,10969 20410,11072 20409,11126 20271,11270 20285,11354 20254,11352 20164,11300 20036,11304 20006,11336 19976,11332 19944,11272 19915,11302 19883,11285 19852,11224 19763,11191 19770,11161 19742,11169 19688,11142 19699,11172 19664,11193 19621,11143 19636,11112 19539,11084 19513,11053 19481,11074 19502,11012 19460,10919 19475,10880 19462,10805 19413,10747 19441,10694 19426,10605 19458,10620 19456,10589 19421,10581 19421,10567 19619,10509 19656,10464 19784,10419 19832,10415 19876,10442 19844,10431 19884,10496 19960,10480 20277,10498 20337,10525 20348,10569 20392,10765 20318,10845 20365,10885Z",
	],
	[
		"PM",
		"Сен-Пьер и Микелон",
		"M12385,11697 12383,11698 12376,11696 12379,11692 12381,11690 12385,11690 12386,11691 12386,11695ZM12373,11686 12365,11692 12362,11689 12362,11684 12367,11674 12367,11672 12361,11652 12362,11649 12364,11648 12371,11652 12372,11657 12369,11669 12371,11677 12374,11683Z",
	],
	[
		"PN",
		"Острова Питкэрн",
		"M5171,19517 5170,19519 5168,19517 5166,19514 5165,19511 5167,19509 5170,19510 5171,19513Z",
	],
	[
		"PR",
		"Пуэрто-Рико",
		"M11387,15123 11437,15129 11438,15144 11386,15175 11280,15170 11284,15117ZM11457,15159 11443,15155 11471,15156ZM11213,15163 11212,15163 11211,15163 11210,15163 11210,15162 11207,15160 11206,15159 11207,15158 11208,15157 11214,15157 11216,15158 11216,15159 11215,15159 11214,15161 11214,15162 11213,15162Z",
	],
	[
		"PS",
		"Палестина",
		"M21448,13668 21425,13712 21420,13699ZM21555,13573 21545,13681 21487,13690 21520,13649 21495,13638 21507,13565Z",
	],
	[
		"PT",
		"Португалия",
		"M16281,13516 16331,13530 16298,13541ZM17122,12372 17173,12345 17185,12389 17338,12372 17346,12408 17379,12427 17308,12492 17319,12584 17297,12607 17302,12655 17246,12673 17300,12751 17266,12828 17304,12862 17256,12921 17259,12990 17217,13012 17100,13008 17119,12958 17112,12829 17133,12832 17079,12829 17075,12803 17121,12748 17086,12791 17052,12784 17132,12530ZM15292,12804 15261,12789 15287,12785ZM15435,12906 15481,12916 15415,12900Z",
	],
	[
		"PW",
		"Палау",
		"M31117,16697 31115,16698 31113,16697 31114,16696 31115,16694 31117,16694 31119,16694 31119,16696ZM31460,16260 31453,16262 31451,16254 31452,16245 31456,16238 31460,16236 31461,16235 31465,16226 31466,16231 31463,16248 31460,16254Z",
	],
	[
		"PY",
		"Парагвай",
		"M12184,19059 12217,19148 12204,19268 12316,19285 12355,19264 12415,19289 12458,19468 12537,19453 12576,19479 12538,19647 12524,19754 12429,19853 12393,19840 12356,19868 12140,19841 12189,19714 12243,19642 12236,19620 12011,19484 11897,19447 11735,19281 11772,19102 11824,19004 12091,18966 12182,19023Z",
	],
	[
		"QA",
		"Катар",
		"M23127,14460 23097,14464 23080,14440 23076,14368 23126,14289 23154,14317 23161,14411Z",
	],
	[
		"RO",
		"Румыния",
		"M20821,11886 20876,11917 20940,11891 20971,11913 20956,11972 20905,11984 20910,11954 20889,11962 20859,12126 20709,12067 20622,12089 20550,12136 20292,12113 20303,12079 20271,12057 20249,12030 20264,11999 20209,12015 20136,11975 20149,11929 20079,11884 20078,11843 20024,11792 20112,11767 20200,11588 20288,11522 20320,11501 20458,11524 20498,11555 20616,11515 20631,11484 20662,11475 20698,11491 20807,11665 20824,11715 20807,11865Z",
	],
	[
		"RS",
		"Сербия",
		"M20136,11975 20209,12015 20264,11999 20249,12030 20271,12057 20237,12121 20298,12202 20247,12250 20253,12299 20234,12321 20156,12330 20175,12273 20139,12262 20080,12192 20034,12252 19919,12155 19950,12140 19925,12095 19958,12084 19912,12040 19935,11967 19901,11969 19906,11931 19940,11920 19900,11893 19891,11817 19961,11783 20024,11792 20078,11843 20079,11884 20149,11929Z",
	],
	[
		"RU",
		"Россия",
		"M31718,10369 31706,10399 31671,10394ZM33059,9648 33047,9641 33067,9620ZM30026,6078 29979,6094 29964,6067 29996,6052ZM30454,5811 30443,5778 30464,5793ZM28627,3992 28602,3986 28606,3964 28664,3928 28672,3964ZM28741,4446 28727,4425 28749,4398 28768,4434ZM27759,4730 27734,4717 27738,4684ZM27685,4900 27688,4835 27705,4857ZM28014,3259 27992,3266 28007,3211 28030,3228ZM25676,5955 25608,5928 25625,5916ZM26271,5724 26261,5737 26233,5709 26253,5698ZM26476,5588 26471,5610 26439,5590 26487,5567ZM26665,5390 26705,5389 26693,5448 26626,5424ZM23931,2236 23872,2231 23863,2200 23908,2175ZM20,7359 113,7411 146,7457 125,7436 131,7468 190,7501 194,7544 220,7524 163,7462 232,7518 241,7555 270,7556 465,7701 477,7761 463,7785 500,7764 515,7787 523,7932 508,7972 550,7994 561,8042 592,8010 593,8071 623,8020 580,7983 591,7891 545,7853 632,7839 684,7859 665,7915 682,7911 681,7878 745,7894 699,7860 820,7894 949,8042 940,8066 970,8055 976,8086 1022,8092 1017,8128 984,8125 946,8160 933,8220 858,8174 889,8247 809,8250 722,8205 758,8261 777,8260 769,8303 734,8310 771,8320 779,8357 691,8412 720,8418 710,8456 751,8476 760,8506 726,8506 710,8480 704,8526 672,8535 667,8477 633,8519 543,8435 460,8415 415,8366 391,8256 294,8222 251,8248 159,8250 150,8191 106,8119 125,8124 147,8028 113,8081 89,8070 86,8035 67,8087 32,8082 21,8152 65,8245 0,8353 0,7347ZM31069,12323 31053,12291 31042,12265 31107,12242 31126,12176 31098,11972 31185,11904 31294,11946 31311,11932 31319,11880 31386,11772 31417,11618 31475,11557 31467,11476 31429,11458 31314,11498 31248,11557 31096,11557 31055,11384 31020,11380 30950,11304 30907,11306 30870,11271 30800,11276 30755,11240 30759,11177 30734,11155 30731,11098 30692,11036 30634,10832 30565,10720 30508,10693 30481,10705 30361,10636 30099,10680 30004,10774 30066,10799 30075,10876 30007,10956 29916,11146 29935,11166 29926,11199 29845,11233 29787,11285 29668,11237 29622,11208 29543,11225 29474,11173 29430,11166 29281,11283 29134,11309 29083,11338 28861,11314 28803,11272 28792,11217 28723,11211 28671,11160 28538,11135 28418,11183 28330,11178 28229,11118 28211,10996 27992,10931 27889,10872 27792,11007 27783,11054 27828,11126 27825,11162 27800,11207 27736,11249 27607,11209 27552,11223 27461,11206 27425,11122 27310,11115 27294,11087 27263,11101 27235,11074 27219,11099 27171,11105 27000,11198 26918,11282 26819,11294 26812,11324 26781,11338 26732,11350 26663,11277 26668,11244 26618,11287 26523,11269 26499,11200 26432,11172 26395,11088 26336,11053 26249,11095 26147,11093 26139,11059 26107,11057 26113,11022 26074,11005 26045,11023 26042,11061 25999,11088 25786,10682 25648,10555 25642,10533 25665,10534 25684,10483 25544,10544 25435,10646 25386,10623 25341,10652 25331,10609 25367,10548 25323,10566 25262,10536 25245,10569 25219,10503 25200,10524 25109,10523 25119,10456 25074,10333 25018,10358 24898,10318 24821,10359 24816,10391 24548,10452 24509,10501 24446,10493 24193,10568 24123,10556 24098,10623 24153,10643 24123,10653 24120,10679 24208,10726 24105,10732 24077,10781 24094,10846 24003,10902 24046,10948 24155,11000 24139,11074 24094,11100 24042,11103 24001,11077 23952,11132 23945,11112 23888,11100 23836,11042 23784,11037 23756,11069 23701,11042 23649,11049 23569,11118 23464,11050 23452,11125 23430,11066 23334,10975 23257,10975 23222,10938 23140,10977 23079,10935 23025,11006 22950,11039 22932,11076 22863,11113 22876,11220 22833,11231 22750,11146 22689,11256 22680,11307 22703,11340 22670,11393 22666,11452 22706,11479 22729,11553 22817,11558 22896,11695 22856,11698 22854,11720 22923,11759 22868,11795 22873,11822 22849,11817 22763,11867 22746,11853 22735,11919 22671,12020 22731,12076 22746,12152 22765,12106 22746,12223 22857,12385 22779,12471 22732,12460 22675,12389 22643,12378 22564,12336 22571,12297 22487,12261 22477,12280 22451,12262 22383,12287 22378,12263 22276,12205 22158,12198 22065,12155 22015,12150 21998,12171 21872,12050 21663,11929 21694,11909 21672,11897 21687,11889 21721,11911 21765,11897 21793,11807 21849,11794 21777,11715 21850,11711 21844,11690 21929,11652 21902,11622 21821,11649 21829,11580 21882,11538 21978,11531 21996,11474 21964,11425 22000,11390 21969,11362 22011,11325 22008,11275 21826,11201 21805,11222 21742,11145 21662,11177 21612,11145 21559,11152 21531,11045 21506,11020 21421,11011 21412,10943 21440,10927 21374,10835 21244,10841 21212,10883 21176,10875 21156,10767 21126,10724 21142,10694 21214,10712 21271,10657 21245,10611 21175,10591 21183,10554 21140,10526 21107,10475 21115,10452 21080,10424 21098,10378 21081,10338 21091,10287 21023,10238 20948,10266 20938,10221 20909,10206 20879,10220 20815,10185 20810,10112 20785,10056 20764,10057 20783,9975 20735,9931 20778,9870 20750,9801 20743,9693 20815,9578 20801,9557 20806,9498 20833,9516 20852,9484 20895,9489 20915,9454 21012,9480 21017,9463 20972,9415 20907,9416 20864,9379 20851,9318 20780,9346 21094,8972 21154,8842 21118,8779 20999,8661 21053,8583 21049,8547 21004,8499 21011,8432 20960,8376 20983,8334 20961,8313 20972,8217 21010,8205 21009,8180 20907,7894 20999,7703 20934,7599 20869,7564 20856,7521 20848,7470 20878,7394 20841,7369 20897,7336 20939,7259 21009,7220 21018,7162 21086,7190 21087,7120 21155,7145 21179,7110 21200,7112 21198,7070 21294,7129 21292,7172 21209,7163 21238,7207 21300,7210 21298,7239 21345,7222 21314,7323 21368,7255 21501,7280 21529,7265 21586,7289 21773,7428 21843,7520 21883,7528 21957,7596 21982,7600 21981,7575 22038,7660 22097,7691 22113,7808 22136,7823 22119,7921 22010,8053 21865,8110 21551,8029 21482,7975 21448,7991 21445,7965 21315,7916 21293,7854 21190,7835 21250,7876 21286,7948 21318,7958 21322,7995 21366,8018 21336,8046 21411,8072 21469,8139 21478,8184 21441,8274 21504,8500 21565,8514 21636,8600 21744,8643 21797,8613 21806,8580 21795,8528 21718,8507 21662,8427 21653,8383 21679,8372 21688,8328 21714,8323 21801,8397 21976,8468 22006,8423 22044,8421 21980,8285 21982,8226 22069,8136 22148,8097 22221,7998 22260,8023 22323,8024 22365,8065 22354,8097 22384,8092 22410,8125 22449,7960 22443,7893 22429,7851 22378,7811 22423,7616 22420,7547 22333,7433 22405,7467 22508,7459 22589,7486 22669,7656 22553,7680 22490,7770 22556,7829 22599,7914 22649,7928 22766,7883 22787,7725 22883,7700 22875,7643 22916,7650 23084,7521 23199,7470 23240,7521 23272,7485 23234,7451 23380,7344 23449,7345 23380,7368 23397,7386 23376,7444 23393,7498 23326,7543 23397,7554 23448,7536 23472,7566 23542,7462 23604,7440 23713,7466 23817,7373 23824,7389 23892,7341 23937,7415 23911,7449 23910,7496 23973,7521 23990,7502 23990,7424 24049,7418 24093,7346 24017,7175 24091,7101 24336,7151 24419,7191 24493,7251 24490,7273 24700,7378 24773,7477 24837,7531 24850,7522 24914,7356 24854,7352 24801,7207 24762,7177 24706,7146 24690,7186 24693,7053 24724,7025 24728,6837 24714,6807 24670,6813 24685,6738 24664,6732 24692,6670 24827,6544 24939,6124 24969,6117 24974,6149 25150,6139 25281,6214 25257,6438 25187,6615 25258,6711 25270,6768 25270,6922 25247,6976 25258,7351 25359,7485 25314,7567 25307,7677 25259,7725 25185,7875 25137,7886 25154,7957 25072,7998 25038,7978 25063,7939 25028,7957 24988,7916 24901,7931 24919,7984 24998,8028 25136,8038 25207,8065 25232,8045 25242,7988 25379,7878 25407,7770 25477,7677 25474,7596 25439,7502 25458,7411 25512,7381 25646,7348 25724,7489 25717,7674 25777,7729 25892,7724 25759,7681 25766,7564 25800,7546 25765,7369 25600,7276 25542,7275 25481,7317 25398,7310 25378,7287 25389,7225 25358,7114 25434,6885 25358,6690 25309,6619 25367,6492 25499,6395 25510,6304 25486,6164 25537,6178 25560,6251 25574,6345 25527,6455 25550,6553 25528,6624 25533,6651 25573,6675 25674,6695 25693,6718 25700,6701 25759,6705 25832,6778 25902,6772 25908,6757 25849,6749 25821,6675 25748,6661 25643,6585 25603,6471 25687,6431 25755,6493 25819,6472 25802,6412 25741,6407 25797,6335 25848,6313 25942,6317 26076,6413 26086,6452 26166,6533 26276,6518 26311,6532 26323,6548 26298,6617 26232,6677 26216,6879 26222,6940 26259,6791 26287,6771 26306,6850 26268,6993 26308,7030 26307,6975 26350,6955 26374,6895 26315,6725 26353,6543 26320,6482 26265,6466 26209,6355 26128,6325 26083,6282 26066,6207 26084,6127 26042,6030 26058,5912 26182,5880 26354,5877 26474,5843 26545,5853 26561,5821 26689,5798 26703,5821 26579,5957 26582,5996 26668,6073 26597,5989 26594,5951 26638,5911 26712,5895 26757,5825 26721,5801 26657,5668 26600,5641 26640,5592 26690,5638 26723,5624 26643,5541 26579,5518 26620,5453 26665,5504 26686,5491 26742,5406 26747,5378 26694,5356 26701,5317 26767,5332 26873,5238 26931,5198 26960,5203 27018,5150 27148,5126 27185,5096 27408,5019 27416,5000 27369,5016 27357,5001 27341,5024 27318,5000 27289,5020 27297,4952 27310,4973 27326,4942 27365,4961 27410,4932 27451,4938 27458,4920 27558,4926 27608,4949 27565,5028 27651,4981 27650,5028 27735,4969 27750,4991 27767,4951 27866,4882 27977,4971 27954,5066 27985,5012 27983,4927 27887,4769 27958,4785 28084,4762 28160,4799 28168,4779 28093,4748 28110,4685 28099,4559 28261,4324 28313,4269 28356,4267 28418,4221 28571,4316 28606,4378 28538,4448 28420,4509 28565,4510 28582,4556 28615,4534 28694,4539 28743,4587 28664,4741 28638,4734 28641,4768 28762,4769 28818,4670 28998,4681 29047,4661 29111,4677 29194,4750 29209,4781 29194,4824 29230,4801 29262,4823 29280,4929 29266,4961 29309,4928 29299,4883 29327,4878 29356,5028 29386,5016 29357,5159 29339,5115 29245,5053 29296,5158 29324,5142 29373,5206 29361,5268 29292,5377 28984,5639 28981,5695 28908,5745 28820,5867 28727,5893 28668,5995 28619,6003 28568,6123 28514,6185 28571,6165 28648,6061 28775,6050 28835,6002 28909,5978 28933,5940 28986,5945 29077,5869 29072,5836 29009,5862 28971,5849 28987,5782 29026,5751 29106,5779 29113,5738 29155,5747 29123,5768 29140,5819 29215,5862 29280,5849 29284,5771 29303,5788 29342,5884 29316,5950 29349,5990 29347,6093 29313,6167 29331,6225 29366,6233 29322,6175 29356,6029 29389,5990 29351,5934 29406,5906 29482,5898 29534,5864 29845,5904 29894,5942 29846,5948 29843,6024 29896,6069 29975,6116 30175,6120 30254,6151 30275,6141 30253,6104 30316,6125 30362,6043 30332,5960 30342,5887 30380,5891 30402,5861 30454,5847 30562,5929 30560,5954 30625,5919 30629,5973 30655,5994 30703,5919 30774,5942 30828,5995 30826,6017 30859,6019 30891,6071 30910,6071 30860,6145 30902,6153 30925,6209 30842,6266 30928,6299 30928,6412 30893,6416 30773,6307 30891,6521 30912,6457 30921,6469 30946,6526 30884,6550 30913,6572 30976,6720 31054,6790 31076,6769 31102,6835 31143,6810 31204,6682 31223,6556 31265,6466 31313,6568 31369,6622 31470,6637 31556,6567 31609,6564 31712,6628 31794,6716 31784,6687 31831,6656 31792,6638 31823,6571 31853,6582 31878,6561 31921,6619 31998,6604 31970,6538 31972,6479 31936,6458 32019,6380 31962,6368 31918,6389 31914,6334 31960,6279 32045,6280 32108,6249 32065,6163 32081,6146 32206,6204 32352,6212 32625,6297 32623,6328 32478,6317 32417,6358 32447,6385 32504,6357 32683,6346 32611,6460 32623,6397 32576,6368 32576,6461 32541,6477 32506,6466 32499,6521 32519,6540 32607,6504 32726,6335 32840,6340 32950,6389 33002,6476 32905,6508 32897,6541 32950,6550 33006,6598 33060,6595 33067,6616 33010,6687 33097,6639 33158,6668 33209,6750 33176,6763 33251,6808 33379,6794 33590,6728 33745,6734 33870,6777 33935,6821 33991,6907 33983,7119 34091,7171 34104,7315 34134,7369 34086,7470 34110,7463 34157,7369 34154,7236 34217,7169 34320,7140 34395,7134 34451,7170 34688,7201 34763,7132 34786,7136 34815,7179 34830,7266 34931,7320 34961,7402 35054,7391 35100,7305 35058,7177 35016,7165 35050,7099 35049,7025 35256,7066 35328,7108 35344,7072 35479,7099 35592,7087 35692,7159 35885,7233 35927,7270 36000,7347 36000,8353 35945,8411 35852,8462 35775,8435 35688,8349 35634,8357 35704,8369 35722,8401 35707,8419 35606,8378 35578,8405 35455,8443 35568,8420 35606,8391 35635,8438 35614,8466 35743,8424 35743,8499 35795,8550 35823,8517 35845,8598 35865,8609 35873,8676 35847,8697 35871,8709 35874,8738 35879,8705 35892,8749 35939,8793 35926,8823 35957,8894 35912,8973 35729,8913 35734,8873 35702,8874 35716,8921 35451,9079 35362,9102 35313,9167 35286,9154 35291,9187 35240,9217 35239,9239 35061,9367 35035,9461 34998,9441 34962,9366 34923,9334 34814,9339 34723,9373 34627,9483 34614,9459 34635,9357 34508,9435 34495,9486 34453,9442 34411,9475 34414,9458 34374,9449 34336,9498 34327,9592 34214,9758 34196,9828 34239,9896 34265,9853 34323,9882 34276,9984 34280,10063 34326,10086 34334,10168 34297,10204 34263,10168 34304,10116 34249,10138 34253,10163 34208,10194 34172,10300 34211,10430 34162,10471 34077,10466 34007,10527 33984,10596 34003,10706 33959,10687 33875,10742 33847,10722 33861,10748 33849,10829 33810,10922 33675,11057 33556,10352 33598,10085 33685,9975 33698,9943 33683,9884 33745,9881 33767,9839 33828,9841 33921,9744 33985,9627 34175,9424 34207,9360 34371,9268 34355,9246 34401,9180 34380,9155 34421,8979 34460,8941 34521,8962 34540,8936 34442,8890 34333,8923 34302,9065 34326,9105 34309,9133 34286,9104 34239,9113 34077,9302 34017,9325 34038,9246 33979,9260 34031,9064 33955,9101 33919,9057 33807,9094 33747,9084 33668,9151 33663,9195 33572,9316 33497,9379 33429,9488 33421,9557 33458,9546 33497,9564 33516,9614 33446,9609 33401,9637 33370,9608 33336,9610 33282,9666 33232,9645 33209,9669 33133,9676 33112,9635 33199,9620 33226,9608 33217,9597 33135,9542 33048,9555 33067,9543 32964,9500 32907,9528 32920,9556 32880,9547 32874,9579 32896,9579 32873,9601 32826,9571 32751,9599 32654,9562 32605,9618 32555,9571 32387,9571 32319,9579 32233,9622 32160,9719 32079,9785 32045,9878 31918,9981 31769,10185 31521,10414 31585,10459 31680,10452 31680,10596 31716,10589 31714,10528 31767,10511 31734,10542 31783,10568 31725,10636 31795,10626 31853,10566 31825,10639 31845,10637 31870,10581 31870,10504 31932,10526 31971,10512 32137,10678 32118,10725 32084,10712 32126,10754 32113,10820 32149,10862 32093,10953 32052,11084 32062,11196 32011,11451 31859,11654 31769,11834 31587,12038 31513,12156 31316,12270 31230,12244 31231,12185 31187,12215 31194,12187 31116,12279 31071,12275ZM22744,2528 22845,2558 22868,2665 22804,2643 22771,2583 22730,2681 22668,2709 22651,2761 22614,2778 22597,2704 22564,2724 22490,2678 22680,2589ZM23028,2481 23080,2490 23170,2631 23096,2721 22985,2747 22959,2820 22881,2834 22868,2866 22896,2886 22898,2947 22858,2928 22839,2986 22817,2964 22774,2994 22763,2977 22798,2918 22789,2902 22699,2935 22664,2866 22790,2728 22840,2704 22863,2741 22909,2736 22924,2548ZM24777,4884 24628,4990 24136,5260 24072,5356 24028,5380 24050,5419 24008,5476 23975,5480 23967,5532 23924,5500 23904,5578 23853,5573 23862,5674 23844,5710 23777,5752 23776,5840 23731,5816 23754,5880 23696,5983 23643,6007 23501,5952 23430,5988 23420,5921 23376,5841 23464,5772 23534,5603 23614,5574 23566,5552 23558,5525 23650,5399 23634,5378 23600,5381 23581,5334 23604,5307 23657,5345 23688,5288 23684,5245 23761,5249 23806,5121 23888,5043 24004,4990 24028,4943 24094,4954 24120,4865 24297,4885 24446,4825 24576,4739 24606,4666 24683,4588 24765,4550 24849,4584 24894,4683 24890,4742 24817,4864ZM23532,6003 23643,6040 23612,6175 23572,6189 23540,6262 23552,6370 23530,6463 23645,6724 23763,6840 23715,6882 23639,6838 23626,6844 23650,6889 23614,6861 23580,6874 23569,6851 23505,6859 23465,6836 23460,6855 23338,6796 23361,6783 23367,6730 23416,6718 23341,6652 23341,6592 23242,6590 23194,6610 23151,6555 23158,6419 23189,6392 23225,6400 23266,6332 23292,6221 23260,6210 23258,6180 23291,6143 23337,6138 23325,6046 23375,6008 23420,6012 23480,5975ZM27653,2386 27675,2462 27770,2545 27787,2584 27786,2625 27722,2653 27711,2677 27703,2724 27742,2852 27730,2882 27718,2901 27457,2968 27365,3036 27164,2884 27152,2831 27190,2760 27258,2726 27326,2567 27259,2573 27276,2503 27336,2415 27484,2345 27516,2259 27580,2253ZM27767,2949 27802,3028 27763,3127 27765,3178 27806,3098 27835,3108 27860,3011 27929,3032 28006,3168 27978,3252 27968,3419 27954,3444 27904,3435 27981,3540 27993,3611 27944,3677 27841,3701 27756,3681 27681,3598 27580,3590 27553,3539 27502,3563 27465,3523 27422,3376 27307,3325 27499,2985 27528,3024 27550,2980 27616,2985ZM28288,3456 28241,3676 28295,3561 28380,3512 28409,3584 28445,3609 28445,3653 28463,3676 28488,3666 28515,3685 28531,3847 28474,3927 28430,3929 28372,3967 28300,3968 28280,4001 28262,3983 28120,3999 28008,4104 27950,4104 27929,4074 28002,3927 28042,3718 28062,3696 28096,3700 28086,3629 28105,3526 28154,3456 28159,3404 28182,3393 28201,3451 28225,3455 28218,3391 28240,3359 28304,3414ZM32005,5054 32039,5067 32060,5129 32082,5134 32099,4998 32149,4926 32267,5039 32319,5060 32369,5039 32536,5174 32480,5220 32488,5278 32402,5365 32317,5337 32282,5278 32270,5207 32294,5101 32231,5109 32209,5122 32220,5229 32262,5331 32313,5394 32247,5452 32199,5386 32027,5442 31968,5397 31933,5503 31910,5514 31809,5461 31701,5291 31698,5240 31729,5247 31727,5086 31771,5082 31750,5020 31763,4988 31881,4900ZM32680,5238 32750,5210 32843,5221 32859,5291 33010,5297 33053,5344 33082,5322 33065,5404 32960,5470 32809,5450 32763,5399 32615,5306 32654,5154ZM35886,6810 35868,6725 36000,6590 36000,6759ZM32276,10492 32332,10733 32319,10900 32382,11165 32471,11418 32405,11325 32310,11333 32256,11553 32322,11692 32349,11698 32358,11755 32343,11803 32328,11727 32258,11706 32208,11819 32183,11742 32218,11512 32187,11401 32214,11276 32221,11017 32172,10934 32166,10847 32182,10670 32214,10644 32253,10652 32271,10577 32233,10511ZM112,6577 187,6612 247,6676 248,6706 218,6736 58,6782 0,6759 0,6590ZM21582,8325 21578,8374 21553,8333ZM23290,6644 23321,6708 23302,6767 23274,6701 23225,6669 23251,6638ZM34072,6811 34050,6812 34045,6777ZM34147,7370 34114,7312 34108,7228 34151,7161 34161,7201 34135,7238ZM33289,4933 33279,4948 33256,4924 33280,4902ZM32915,4704 32840,4709 32872,4666 32941,4651ZM31796,6599 31771,6626 31706,6592 31782,6574ZM28770,4029 28748,4065 28734,4045 28642,4025 28751,4001ZM29248,4721 29266,4769 29253,4794 29197,4719ZM27653,4867 27659,4891 27635,4895 27630,4933 27531,4894 27538,4863 27559,4879 27579,4860ZM27629,4543 27585,4566 27568,4545 27527,4546 27653,4463ZM26951,4470 26914,4453 26928,4419 26962,4415ZM25466,6152 25418,6118 25420,6072 25496,6088 25474,6098ZM25550,5951 25534,5960 25557,5921 25604,5915 25583,5950ZM26355,5731 26282,5724 26315,5702ZM24734,7193 24726,7218 24705,7211 24722,7180ZM25002,8003 24965,7987 24950,7940 25008,7954ZM23005,2998 22956,2949 22988,2907 23031,2933ZM23141,3073 23143,3087 23045,3085 23009,3053 23094,2987 23125,3013ZM23075,2405 23052,2406 23038,2369 23059,2326 23095,2365ZM23548,2881 23520,2909 23498,2892 23524,2851ZM23442,2762 23428,2793 23381,2760 23388,2682 23441,2722ZM23969,3067 23933,3085 23892,3050 23900,3010 23954,2972 23991,3045ZM23862,2408 23893,2542 23886,2574 23829,2583 23794,2566 23775,2505 23741,2489 23721,2424 23741,2405 23766,2415 23805,2359ZM23027,7290 23022,7329 23009,7307 22963,7381 22891,7414 22844,7397 22832,7267 22884,7203 22923,7198ZM24337,2624 24300,2616 24252,2548 24259,2528 24312,2456 24410,2436 24431,2322 24480,2307 24531,2373 24544,2479 24455,2589ZM23796,2970 23780,2981 23733,2950 23708,2750 23848,2767 23926,2840 23828,2867 23826,2924ZM24217,2540 24208,2675 24168,2693 24105,2795 24028,2749 23965,2788 23929,2702 23959,2551 24009,2531 24048,2559 24160,2503ZM24114,2467 24083,2480 24008,2435 24059,2379 24146,2368 24157,2403ZM23352,2934 23286,2941 23234,2917 23221,2887 23258,2868 23285,2805 23333,2805 23385,2885ZM23708,2836 23699,3000 23581,2991 23602,2841ZM23781,2075 23786,2102 23844,2130 23856,2161 23786,2195 23802,2270 23777,2325 23745,2348 23682,2281 23651,2322 23619,2290 23572,2313 23547,2232 23578,2220 23616,2238 23709,2078ZM23472,2360 23547,2422 23617,2416 23647,2436 23757,2549 23758,2589 23681,2646 23588,2668 23512,2591 23467,2600 23407,2553 23405,2516 23437,2496ZM24365,2032 24288,2032 24211,1984 24279,1956 24371,1978ZM23830,1959 23792,1962 23813,1880 23926,1861 23936,1928ZM27268,3220 27215,3220 27138,3135 27107,3052 27123,3024 27217,3015 27380,3096 27360,3146ZM27157,2344 27122,2394 26998,2362 26990,2325 27007,2297 27111,2306 27148,2316ZM32101,5757 32041,5785 32018,5755 32019,5671 32104,5668ZM32218,5795 32334,5912 32345,6030 32160,6002 32066,5953 31979,5987 31969,5962 32038,5942 32108,5806ZM31595,5222 31545,5230 31570,5047 31617,5144ZM31620,5788 31612,5799 31539,5664 31604,5724ZM31794,10371 31821,10381 31772,10445 31746,10409 31723,10423 31758,10352ZM34920,7178 34814,7140 34779,7104 34786,7086 34836,7052 34937,7091ZM34364,9728 34347,9746 34376,9649 34457,9608 34462,9674ZM34665,10415 34665,10440 34575,10335 34628,10332ZM33481,11315 33461,11318 33482,11264ZM33641,11106 33617,11094 33646,11074ZM33592,11162 33540,11203 33524,11194 33522,11163 33568,11147 33610,11088ZM33200,11677 33172,11687 33229,11641ZM32969,11859 32945,11866 32996,11804 33055,11777ZM32860,11905 32766,11953 32690,12034 32792,11896 32832,11910 32877,11875 32884,11899ZM32671,12126 32662,12116 32690,12117ZM32621,12021 32657,12029 32591,12076 32556,12137 32546,12108ZM29339,5610 29278,5723 29211,5698 29150,5628 29188,5624 29208,5555ZM25625,3239 25736,3291 25759,3321 25665,3326 25664,3298 25615,3279 25605,3242ZM26003,2531 25910,2554 25898,2531 25922,2460 26028,2467 26034,2519ZM25067,6077 25004,6097 25000,5985 25015,5955 25094,5931 25159,6012 25163,6049ZM25763,6347 25687,6338 25738,6256 25775,6234 25837,6284ZM25950,6204 25888,6194 25863,6160 25916,6077 25954,6137ZM26217,5218 26198,5287 26186,5259 26165,5270 26150,5239 26171,5206 26193,5222 26191,5187 26217,5180ZM24045,7076 24044,7136 23964,7138 23950,7096 23895,7088 23852,6963 23905,6921ZM20096,10338 20059,10390 20100,10404 20119,10398 20124,10341 20257,10376 20283,10415 20277,10498 19960,10480 19997,10400 20052,10388 20090,10337Z",
	],
	[
		"RW",
		"Руанда",
		"M20958,17139 20999,17145 21051,17107 21088,17214 21055,17240 20993,17234 20970,17280 20901,17272 20888,17240Z",
	],
	[
		"SA",
		"Саудовская Аравия",
		"M21690,14374 21688,14374 21681,14367 21676,14361 21672,14358 21653,14350 21650,14345 21653,14340 21655,14345 21659,14348 21675,14355 21692,14370 21695,14371ZM22199,15304 22216,15319 22180,15298 22186,15274ZM23198,15065 22904,15108 22817,15153 22714,15280 22668,15246 22475,15229 22392,15241 22342,15220 22319,15237 22317,15307 22280,15340 22229,15229 22123,15098 22076,14984 21973,14917 21928,14854 21899,14757 21901,14661 21846,14558 21754,14495 21718,14437 21715,14385 21518,14077 21462,14074 21495,13927 21607,13945 21676,13868 21747,13853 21798,13795 21696,13679 21915,13605 22037,13627 22207,13727 22469,13944 22653,13957 22743,13969 22767,14021 22844,14020 22880,14113 23015,14232 23001,14230 23021,14272 23008,14310 23080,14440 23097,14464 23127,14460 23142,14468 23131,14489 23157,14495 23256,14643 23519,14668 23564,14744 23498,14959ZM21660,14338 21659,14339 21654,14335 21655,14327 21658,14322 21658,14329 21660,14335Z",
	],
	[
		"SB",
		"Соломоновы Острова",
		"M34155,17967 34155,17982 34136,17940ZM33776,17827 33782,17864 33756,17830 33722,17829 33749,17799ZM33739,17875 33721,17860 33738,17845ZM33669,17795 33656,17760 33681,17775ZM33975,17931 34035,17946 34082,17991 33985,17984 33962,17958ZM33988,17857 33846,17757 33943,17806ZM33749,17735 33710,17734 33645,17665ZM34075,17834 34137,17966 34077,17900 34059,17840ZM34172,18044 34211,18051 34237,18089 34179,18078 34130,18026Z",
	],
	[
		"SC",
		"Сейшельские Острова",
		"M23554,17470 23554,17479 23549,17476 23548,17470 23542,17466 23538,17461 23546,17456Z",
	],
	[
		"SD",
		"Судан",
		"M21408,16050 21387,16045 21391,15976 21313,15919 21320,15769 21272,15768 21274,15790 21207,15790 21234,15820 21243,15882 21115,16018 21077,16023 21000,15967 20884,16063 20805,16063 20788,16035 20666,16047 20586,15954 20521,15961 20482,16011 20453,16108 20415,16130 20354,16115 20365,16013 20286,15901 20292,15858 20259,15834 20241,15735 20183,15710 20223,15655 20211,15606 20254,15569 20238,15529 20293,15466 20293,15427 20311,15410 20397,15409 20398,15012 20398,14959 20498,14958 20498,14744 21126,14744 21140,14722 21143,14744 21687,14744 21726,14840 21719,14945 21747,15083 21861,15169 21741,15268 21701,15268 21643,15469 21652,15559 21613,15714 21567,15727 21511,15810 21493,15907 21457,15905 21434,15928Z",
	],
	[
		"SE",
		"Швеция",
		"M19908,9874 19881,9898 19891,9955 19815,10044 19829,10014 19814,9926 19854,9875 19890,9859ZM19653,10158 19641,10108 19703,9965ZM19139,9644 19147,9669 19164,9666 19180,9595 19168,9535 19249,9433 19259,9364 19229,9251 19271,9239 19288,9178 19216,9101 19230,8981 19200,8761 19218,8692 19279,8601 19320,8584 19396,8598 19414,8561 19408,8494 19365,8467 19448,8297 19454,8096 19548,8052 19542,8006 19640,7863 19613,7767 19659,7714 19678,7643 19732,7588 19792,7625 19830,7465 19997,7519 20024,7486 19997,7469 20035,7384 20012,7337 20062,7332 20200,7475 20285,7516 20364,7627 20345,7758 20373,7767 20364,7843 20399,7925 20370,8065 20416,8175 20310,8192 20275,8159 20254,8178 20240,8161 20225,8226 20192,8241 20188,8268 20157,8271 20161,8307 20141,8293 20157,8339 20114,8414 20152,8494 20076,8631 19972,8722 19935,8719 19903,8773 19861,8786 19831,8826 19850,8828 19846,8848 19817,8871 19788,8853 19804,8912 19783,8934 19741,8932 19763,8992 19737,9070 19747,9109 19720,9100 19713,9131 19725,9313 19766,9346 19796,9335 19879,9438 19897,9503 19796,9581 19856,9574 19829,9630 19698,9718 19621,9722 19692,9749 19665,9760 19665,9936 19635,10082 19583,10188 19478,10181 19475,10204 19440,10214 19417,10317 19289,10315 19297,10255 19247,10158 19280,10163 19266,10131 19286,10129 19288,10099 19242,10046 19143,9778 19125,9773 19115,9654 19120,9636Z",
	],
	[
		"SG",
		"Сингапур",
		"M28397,16867 28382,16873 28365,16867 28371,16858 28382,16855 28391,16858 28396,16861 28400,16863Z",
	],
	[
		"SH",
		"Остров Святой Елены",
		"M17431,18621 17422,18622 17422,18617 17429,18611 17434,18612 17434,18618ZM16564,17800 16560,17800 16559,17799 16559,17797 16560,17793 16562,17791 16564,17791 16567,17794 16570,17796 16568,17798Z",
	],
	[
		"SI",
		"Словения",
		"M19652,11735 19564,11778 19565,11827 19527,11848 19534,11884 19479,11882 19459,11857 19437,11882 19358,11877 19372,11867 19387,11863 19348,11806 19363,11782 19338,11770 19370,11732 19455,11750 19489,11720 19596,11709 19609,11682 19628,11683Z",
	],
	[
		"SK",
		"Словакия",
		"M20254,11352 20213,11453 20172,11462 20145,11431 20049,11435 19995,11492 19956,11482 19879,11514 19872,11546 19776,11548 19715,11513 19687,11456 19695,11424 19714,11387 19776,11380 19816,11324 19883,11285 19915,11302 19944,11272 19976,11332 20006,11336 20036,11304 20164,11300Z",
	],
	[
		"SL",
		"Сьерра-Леоне",
		"M16972,16148 16935,16222 16849,16308 16751,16259 16752,16222 16715,16216 16673,16154 16710,16131 16682,16139 16694,16108 16671,16091 16717,16066 16757,16005 16873,15995 16932,16067 16950,16131 16929,16164ZM16747,16254 16705,16241 16738,16234Z",
	],
	["SM", "Сан-Марино", "M19249,12104 19243,12105 19240,12099 19244,12093 19250,12092 19251,12097Z"],
	[
		"SN",
		"Сенегал",
		"M16772,15502 16798,15565 16795,15624 16861,15695 16861,15750 16771,15758 16627,15722 16480,15722 16329,15755 16324,15737 16356,15729 16323,15727 16324,15682 16417,15673 16419,15655 16485,15632 16575,15664 16617,15647 16489,15605 16449,15628 16344,15628 16323,15596 16338,15582 16321,15585 16283,15520 16246,15508 16285,15491 16346,15396 16376,15323 16547,15310 16613,15363 16655,15369 16679,15419Z",
	],
	[
		"SO",
		"Сомали",
		"M22153,17170 22098,17087 22096,16718 22188,16602 22286,16567 22354,16515 22494,16508 22798,16198 22894,16051 22894,15867 23011,15839 23079,15793 23125,15808 23103,15950 23139,15952 23093,15961 23082,16053 22985,16201 22905,16381 22798,16550 22688,16671 22583,16769 22372,16914ZM22894,15867 22894,16051 22798,16198 22698,16198 22402,16098 22284,15974 22266,15932 22292,15893 22325,15842 22439,15951 22494,15951 22582,15910 22657,15919 22740,15875Z",
	],
	[
		"SR",
		"Суринам",
		"M12584,16463 12552,16516 12599,16655 12580,16718 12538,16767 12502,16740 12402,16748 12386,16774 12407,16811 12352,16806 12280,16715 12270,16662 12235,16660 12195,16589 12208,16517 12267,16497 12281,16444 12303,16400 12410,16429 12417,16403 12517,16400 12595,16418Z",
	],
	[
		"SS",
		"Южный Судан",
		"M21398,16578 21349,16624 21300,16612 21214,16648 21180,16619 21115,16621 21084,16651 20968,16541 20819,16565 20740,16488 20714,16427 20651,16392 20636,16335 20519,16246 20525,16225 20485,16183 20429,16168 20415,16130 20453,16108 20482,16011 20521,15961 20586,15954 20666,16047 20788,16035 20805,16063 20884,16063 21000,15967 21077,16023 21115,16018 21243,15882 21234,15820 21207,15790 21274,15790 21272,15768 21320,15769 21313,15919 21391,15976 21387,16045 21408,16050 21407,16142 21328,16153 21300,16208 21398,16254 21471,16332 21527,16450Z",
	],
	[
		"ST",
		"Сан-Томе и Принсипи",
		"M18742,16843 18739,16846 18734,16844 18733,16840 18739,16832 18741,16830 18744,16832 18745,16834 18745,16837ZM18666,16988 18647,16977 18669,16960Z",
	],
	[
		"SV",
		"Сальвадор",
		"M9064,15543 9152,15601 9220,15597 9219,15648 9207,15670 9131,15660 9149,15670 8990,15613Z",
	],
	[
		"SX",
		"Синт-Мартен",
		"M11688,15162 11699,15162 11699,15165 11698,15168 11691,15165 11688,15163Z",
	],
	[
		"SY",
		"Сирия",
		"M21589,13147 21615,13157 21638,13115 21664,13108 21666,13037 21744,13057 21819,13025 21936,13052 22071,13000 22152,13001 22220,12975 22236,12999 22130,13089 22135,13181 22099,13329 21877,13456 21682,13582 21579,13532 21584,13451 21658,13354 21638,13301 21598,13305 21576,13189Z",
	],
	[
		"SZ",
		"Эсватини",
		"M21195,19689 21211,19788 21196,19840 21174,19841 21127,19833 21079,19779 21080,19740 21121,19677 21142,19666Z",
	],
	[
		"TC",
		"Тёркс и Кайкос",
		"M10834,14769 10833,14771 10828,14766 10817,14766 10815,14761 10819,14760 10833,14762 10836,14767ZM10812,14761 10810,14762 10804,14758 10804,14755 10802,14755 10798,14753 10799,14749 10807,14749 10810,14759ZM10767,14760 10778,14766 10785,14765 10786,14766 10782,14768 10781,14769 10770,14770 10766,14770 10766,14766Z",
	],
	[
		"TD",
		"Чад",
		"M20398,15012 20397,15409 20311,15410 20293,15427 20293,15466 20238,15529 20254,15569 20211,15606 20223,15655 20183,15710 20241,15735 20259,15834 20292,15858 20286,15901 20249,15894 20177,15930 20163,15971 20034,16083 19896,16102 19911,16131 19856,16193 19765,16199 19678,16243 19655,16211 19596,16247 19548,16245 19555,16219 19512,16141 19400,16037 19424,15997 19565,15994 19513,15929 19485,15740 19446,15686 19406,15681 19361,15616 19345,15547 19437,15405 19547,15284 19574,14968 19596,14921 19518,14795 19498,14636 19598,14587Z",
	],
	[
		"TF",
		"Французские Южные и Антарктические территории",
		"M24918,22654 24959,22632 24964,22655 24941,22665 24954,22676 25032,22646 25056,22668 25039,22703 25017,22689 24976,22703 24999,22726 25025,22718 25012,22745 24915,22718 24881,22744 24877,22647 24900,22585ZM24928,22646 24917,22619 24937,22620ZM23183,22256 23176,22257 23170,22254 23166,22247 23174,22240 23178,22244 23182,22250Z",
	],
	[
		"TG",
		"Того",
		"M18090,15894 18076,15956 18133,15995 18160,16091 18153,16299 18178,16369 18162,16377 18119,16390 18053,16313 18069,16162 18037,16121 18053,16056 18023,16049 18038,15965 17991,15926 17993,15881Z",
	],
	[
		"TH",
		"Таиланд",
		"M27841,16207 27830,16220 27832,16181ZM28012,14924 28032,14917 28052,14939 28051,15006 28121,15006 28129,15067 28096,15218 28117,15222 28210,15147 28266,15189 28337,15125 28395,15136 28474,15226 28482,15330 28564,15414 28548,15531 28518,15550 28320,15552 28232,15633 28293,15821 28259,15770 28184,15726 28090,15724 28096,15644 28024,15639 27999,15664 27999,15774 27917,15962 27925,16069 27984,16067 28055,16275 28026,16220 28020,16248 28102,16312 28150,16312 28210,16375 28179,16421 28156,16408 28111,16435 28105,16375 28026,16330 28012,16354 27970,16311 27960,16262 27936,16261 27870,16171 27831,16175 27824,16120 27870,15976 27876,15928 27961,15817 27912,15686 27914,15615 27820,15485 27819,15461 27856,15444 27859,15374 27889,15342 27866,15344 27844,15277 27771,15191 27763,15139 27737,15115 27775,15108 27802,14985 27892,14982 27904,14950 27949,14942 27946,14919Z",
	],
	[
		"TJ",
		"Таджикистан",
		"M24776,12991 24835,12859 24809,12826 24813,12768 24736,12731 24743,12698 24772,12678 24851,12686 24897,12617 24863,12607 24927,12603 24936,12528 24971,12543 25040,12493 25075,12534 25037,12579 25065,12603 25096,12598 25056,12635 24997,12602 24953,12616 24924,12651 24930,12691 25050,12683 25080,12708 25147,12680 25178,12723 25204,12713 25223,12732 25256,12710 25363,12701 25380,12809 25428,12802 25481,12828 25489,12937 25512,12964 25489,12983 25435,12960 25365,12982 25372,12960 25338,12954 25167,13050 25143,12996 25158,12898 25128,12897 25126,12847 25088,12828 25021,12896 25019,12939 24949,12943 24930,12998 24891,12970 24807,13019ZM25065,12506 25062,12506 25057,12500 25055,12495 25057,12494 25062,12497 25065,12503ZM25070,12652 25061,12657 25056,12656 25052,12651 25049,12647 25048,12644 25050,12644 25057,12646 25066,12648 25070,12649Z",
	],
	[
		"TL",
		"Восточный Тимор",
		"M30565,17817 30558,17834 30551,17830 30558,17821 30562,17818ZM30507,17956 30496,17925 30515,17908 30492,17898 30532,17862 30697,17835 30730,17846ZM30404,17938 30444,17923 30432,17946Z",
	],
	[
		"TM",
		"Туркмения",
		"M23311,12784 23310,12790 23305,12772 23302,12752 23305,12746 23309,12746 23306,12754ZM23598,12455 23702,12462 23696,12383 23729,12347 23781,12338 23803,12298 23846,12324 23815,12279 23859,12258 23935,12320 23999,12335 23994,12367 24020,12390 24009,12444 24045,12468 24150,12461 24190,12485 24248,12632 24376,12738 24561,12856 24661,12888 24652,12969 24577,12941 24555,12981 24482,12996 24451,13094 24404,13134 24313,13156 24306,13205 24269,13228 24231,13239 24198,13205 24126,13184 24112,13057 24034,13058 23927,12946 23826,12929 23735,12890 23719,12859 23538,12880 23470,12953 23391,12969 23387,12765 23370,12731 23316,12724 23324,12680 23360,12688 23349,12641 23299,12630 23304,12658 23273,12577 23294,12492 23315,12521 23362,12521 23387,12544 23438,12538 23432,12519 23466,12516 23472,12496 23409,12428 23380,12348 23297,12367 23285,12471 23249,12393 23301,12346 23412,12319 23485,12368 23543,12458Z",
	],
	[
		"TN",
		"Тунис",
		"M19150,13479 19154,13563 19027,13656 19011,13682 19022,13762 18952,13826 18904,13611 18833,13555 18750,13401 18751,13371 18825,13292 18839,13235 18821,13072 18858,13020 18969,12970 18983,12995 19020,12986 19041,13046 19105,13003 19113,13028 19048,13115 19112,13230 19004,13364 19031,13414 19071,13418 19072,13439 19096,13426 19120,13471ZM19128,13290 19112,13298 19115,13291 19125,13281 19128,13284ZM19096,13414 19072,13412 19075,13394Z",
	],
	[
		"TO",
		"Тонга",
		"M484,19167 485,19167 487,19164 492,19162 492,19166 484,19177 480,19173 466,19166 464,19160 468,19156 468,19159 470,19161 477,19161 484,19164 480,19165ZM605,18898 601,18904 599,18904 595,18900 593,18898 600,18890 603,18890 608,18892 608,18894ZM509,19181 508,19197 503,19190 503,19186 508,19181Z",
	],
	[
		"TR",
		"Турция",
		"M20597,12611 20574,12615 20567,12611 20574,12603 20587,12598 20592,12598 20598,12606ZM22151,12428 22247,12439 22275,12420 22344,12483 22372,12534 22367,12612 22440,12629 22477,12667 22482,12674 22459,12659 22439,12704 22402,12710 22445,12844 22421,12898 22459,12923 22477,12994 22428,13015 22411,12974 22277,12966 22236,12999 22220,12975 22152,13001 22071,13000 21936,13052 21819,13025 21744,13057 21666,13037 21664,13108 21638,13115 21615,13157 21589,13147 21581,13098 21619,13055 21605,13023 21539,13065 21470,13035 21369,13114 21279,13132 21124,13035 21064,13029 21045,13103 20969,13117 20922,13096 20897,13048 20745,13048 20824,13009 20726,13015 20754,12992 20707,12930 20723,12889 20629,12851 20644,12805 20667,12844 20714,12829 20676,12796 20701,12773 20668,12721 20690,12687 20611,12698 20618,12630 20674,12576 20773,12586 20787,12562 20796,12580 20901,12578 20879,12559 20896,12546 20985,12529 20911,12506 20915,12468 21125,12483 21231,12400 21338,12361 21475,12370 21501,12355 21556,12413 21605,12406 21641,12461 21678,12449 21838,12507 21943,12483 22027,12502ZM20801,12368 20820,12424 20906,12467 20896,12496 20750,12501 20620,12619 20625,12588 20679,12547 20611,12549 20604,12533 20662,12444 20632,12402 20658,12371 20724,12351 20753,12374Z",
	],
	[
		"TT",
		"Тринидад и Тобаго",
		"M11924,15875 11919,15876 11920,15872 11929,15865 11944,15860 11947,15860 11945,15866ZM11899,15981 11809,15988 11850,15968 11835,15922 11908,15909Z",
	],
	[
		"TV",
		"Тувалу",
		"M35921,17856 35920,17857 35920,17854 35920,17852 35920,17850 35921,17852 35922,17855Z",
	],
	[
		"TW",
		"Тайвань",
		"M30101,14677 30084,14752 30023,14666 30013,14565 30104,14413 30159,14386 30193,14420 30140,14617ZM29841,14469 29845,14477 29843,14481 29830,14479 29829,14474 29834,14475Z",
	],
	[
		"TZ",
		"Танзания",
		"M21950,17619 21948,17647 21918,17618 21931,17573ZM21987,17491 21971,17544 21967,17493ZM21292,17945 21103,17863 21075,17822 21021,17706 20954,17633 20940,17445 20995,17431 21079,17328 21078,17299 21043,17288 21055,17240 21088,17214 21051,17107 21390,17100 21764,17305 21761,17350 21922,17470 21880,17608 21955,17704 21929,17754 21944,17804 21930,17847 21973,18005 22046,18052 21849,18149 21792,18137 21754,18176 21631,18179 21591,18153 21496,18166 21461,18115 21457,18030 21432,17978 21400,17954 21389,17972ZM21971,17800 21966,17802 21964,17800 21960,17796 21966,17793 21972,17786 21985,17775 21989,17769 21991,17767 21990,17775 21982,17793 21976,17794Z",
	],
	[
		"UA",
		"Украина",
		"M21821,11649 21754,11651 21679,11704 21583,11717 21501,11792 21528,11767 21523,11744 21485,11780 21500,11846 21546,11905 21658,11894 21639,11941 21547,11936 21509,11978 21472,11977 21376,12035 21345,12013 21356,11936 21251,11893 21366,11815 21359,11794 21248,11795 21183,11767 21201,11745 21155,11727 21236,11739 21258,11718 21204,11714 21176,11631 21187,11713 21153,11711 21156,11695 21080,11728 21022,11827 20963,11847 20971,11913 20940,11891 20876,11917 20821,11886 20850,11877 20895,11800 20896,11741 21013,11746 20988,11687 20957,11667 20954,11622 20913,11590 20913,11519 20755,11442 20662,11475 20631,11484 20616,11515 20498,11555 20458,11524 20320,11501 20288,11522 20213,11453 20254,11352 20285,11354 20271,11270 20409,11126 20410,11072 20361,10969 20436,10913 20579,10904 20714,10932 20770,10976 20818,10955 20873,10983 20910,10952 20935,10991 21016,10976 21054,11010 21076,10908 21108,10879 21176,10875 21222,10878 21244,10841 21374,10835 21440,10927 21412,10943 21421,11011 21506,11020 21531,11045 21559,11152 21612,11145 21662,11177 21742,11145 21805,11222 21826,11201 22008,11275 22011,11325 21969,11362 22000,11390 21964,11425 21996,11474 21978,11531 21882,11538 21829,11580ZM21201,11778 21215,11785 21151,11754Z",
	],
	[
		"UG",
		"Уганда",
		"M21390,17100 21051,17107 20999,17145 20958,17139 20994,16918 21125,16795 21073,16754 21084,16651 21115,16621 21180,16619 21214,16648 21300,16612 21349,16624 21398,16578 21487,16741 21498,16828 21394,16983Z",
	],
	[
		"US",
		"США",
		"M4725,10116 4705,10108 4716,10067 4743,10106ZM4722,10166 4696,10149 4710,10129 4736,10132ZM3198,9441 3173,9444 3192,9424ZM854,8683 897,8695 970,8673 1045,8742 1128,8756 1124,8778 1064,8787 1032,8835 1018,8798 947,8741 905,8725 848,8752 826,8738 825,8668ZM1386,9377 1427,9391 1441,9472 1385,9501 1286,9453 1256,9413 1316,9411 1352,9377ZM2710,9876 2757,9876 2752,9899 2778,9922 2759,9945 2706,9937 2732,9965 2627,10019 2636,10036 2597,10070 2620,10029 2568,10005 2582,10028 2566,10043 2533,9947 2588,9908 2631,9973 2616,9869 2651,9893 2678,9881 2684,9848ZM4997,10230 4979,10382 4942,10427 4915,10420 4895,10359 4925,10335 4887,10217 4897,10194 4822,10232 4805,10289 4788,10287 4779,10254 4816,10181 4845,10173 4782,10135 4718,10019 4653,9997 4635,9910 4686,9926 4646,9874 4681,9866 4628,9872 4597,9829 4612,9744 4579,9799 4522,9757 4464,9569 4450,9612 4491,9796 4410,9767 4395,9692 4417,9671 4398,9676 4385,9642 4377,9697 4301,9645 4294,9676 4339,9688 4394,9757 4339,9797 4244,9731 4149,9619 4020,9545 4049,9514 4049,9464 4071,9532 4078,9490 4101,9487 4057,9452 3958,9512 3859,9474 3859,9431 3833,9460 3705,9435 3585,9451 3581,9424 3510,9387 3531,9319 3475,9378 3415,9360 3433,9323 3343,9307 3361,9290 3336,9272 3340,9240 3372,9228 3211,9274 3199,9258 3223,9206 3161,9244 3179,9245 3166,9281 3144,9287 3174,9318 3136,9356 3188,9338 3204,9357 3157,9457 3073,9455 3060,9433 3039,9501 3029,9470 3020,9507 2999,9497 2980,9541 2939,9541 2907,9603 2882,9593 2826,9615 2805,9600 2812,9576 2895,9500 2849,9524 2815,9498 2860,9399 2864,9308 2956,9246 3092,9277 2995,9216 3057,9147 3002,9193 2943,9188 2905,9210 2827,9270 2825,9302 2773,9348 2763,9387 2735,9407 2697,9395 2737,9446 2681,9483 2691,9512 2652,9510 2591,9581 2587,9628 2667,9679 2571,9785 2575,9813 2499,9840 2422,9924 2356,9963 2337,10027 2159,10132 2145,10154 2172,10175 2048,10244 2034,10277 2026,10238 1862,10322 1856,10297 1880,10291 1848,10278 1793,10362 1761,10378 1737,10344 1733,10387 1688,10375 1666,10415 1672,10365 1709,10353 1830,10227 1878,10206 1910,10211 1899,10230 1920,10254 1929,10233 1971,10245 1946,10209 1970,10154 2108,10051 2132,10067 2134,10022 2168,9974 2215,9931 2254,9935 2230,9903 2239,9833 2281,9806 2251,9795 2248,9763 2303,9702 2319,9625 2286,9675 2181,9726 2152,9663 2192,9656 2149,9637 2132,9665 2119,9657 2123,9744 2105,9766 2033,9669 2008,9686 1964,9641 1875,9690 1864,9715 1786,9720 1828,9691 1836,9630 1802,9623 1817,9536 1758,9397 1804,9314 1732,9400 1743,9456 1632,9494 1586,9475 1497,9353 1465,9345 1519,9274 1568,9298 1563,9335 1600,9299 1627,9335 1658,9301 1609,9281 1641,9271 1625,9258 1601,9279 1493,9268 1482,9258 1513,9228 1472,9216 1473,9194 1462,9229 1443,9230 1409,9167 1415,9140 1385,9138 1383,9116 1419,9106 1392,9083 1439,9069 1429,9020 1488,8932 1524,8935 1516,8917 1541,8889 1521,8908 1520,8843 1562,8818 1559,8778 1606,8770 1638,8797 1626,8821 1650,8802 1671,8815 1738,8766 1772,8707 1803,8725 1890,8701 1922,8642 1901,8543 1851,8501 1859,8480 1907,8467 1914,8426 1887,8386 1853,8417 1824,8412 1719,8515 1680,8450 1686,8504 1629,8465 1570,8466 1502,8497 1386,8467 1352,8433 1358,8386 1307,8331 1347,8332 1384,8301 1260,8268 1191,8211 1293,8158 1360,8092 1437,8095 1422,8049 1554,7981 1636,7985 1611,7984 1597,8074 1630,8107 1807,8117 1854,8058 1897,8081 1888,8045 1808,8025 1781,7955 1746,7926 1739,7904 1764,7890 1809,7988 1841,8013 1884,8005 1935,8035 1977,8023 1977,8001 1964,7975 1914,7960 1860,7990 1843,7980 1814,7953 1828,7871 1761,7872 1759,7850 1742,7872 1700,7870 1647,7850 1587,7719 1461,7603 1321,7519 1362,7501 1379,7374 1496,7375 1613,7332 1684,7233 1705,7127 1812,6959 1824,6981 1793,7009 1900,6967 1988,6881 2004,6888 1990,6959 2013,6975 2019,6910 2061,6901 2025,6900 1992,6868 2032,6822 2069,6794 2075,6834 2209,6800 2353,6631 2353,6667 2442,6720 2385,6779 2403,6806 2442,6790 2483,6727 2506,6732 2533,6761 2521,6790 2580,6818 2677,6778 2770,6804 2753,6863 2783,6892 2823,6891 2806,6923 2878,6933 2934,6906 2973,6928 3013,6906 3073,6909 3152,6963 3186,6952 3229,6993 3418,7010 3480,7054 3538,7062 3678,7023 3859,7157 3900,7158 3900,9394 4003,9418 4032,9388 4092,9385 4081,9438 4241,9607 4256,9670 4342,9622 4368,9533 4452,9496 4495,9538 4509,9599 4660,9765 4777,9992 4766,10014 4797,10024 4790,10055 4813,10067 4818,10104 4990,10191ZM1652,10390 1692,10444 1664,10433 1583,10456 1554,10486 1513,10480 1552,10403 1619,10378ZM4669,10291 4635,10340 4626,10300ZM4866,10373 4867,10406 4841,10382 4843,10341ZM4789,10191 4771,10223 4734,10196 4762,10120ZM4902,10301 4881,10351 4855,10315 4824,10358 4815,10314 4838,10240 4873,10218ZM4663,10028 4700,10042 4704,10088 4667,10060 4684,10121 4640,10127 4632,10066 4602,10027ZM4714,10405 4738,10405 4729,10442 4657,10334 4690,10349ZM3361,9364 3390,9372 3338,9399 3333,9367ZM3226,9492 3223,9466 3288,9381 3301,9403ZM3234,9364 3221,9419 3211,9394ZM2699,10006 2663,10019 2671,9995ZM2751,9751 2736,9740 2760,9725ZM2443,10242 2426,10241 2441,10224ZM2579,10117 2568,10107 2589,10101ZM1932,10332 1945,10320 1952,10352 1920,10361 1928,10316ZM1770,10413 1757,10399 1774,10390ZM2013,10364 1977,10400 2011,10339ZM1416,10547 1394,10550 1391,10530 1411,10524 1431,10542ZM1444,10536 1445,10510 1459,10525ZM1908,9733 1887,9716 1928,9691ZM726,9362 777,9394 736,9388 695,9340 708,9332ZM754,10847 738,10847 753,10828 769,10838ZM285,10937 233,10940 289,10903ZM35372,10833 35340,10825 35378,10810ZM4503,9964 4538,10080 4532,10171 4502,10117 4512,10088 4467,10062 4480,10024 4455,9983 4419,10027 4418,9977 4455,9930ZM4532,9812 4576,9816 4618,9913 4571,9834 4609,9964 4548,10021 4551,9940 4508,9776ZM4427,9797 4433,9841 4465,9819 4505,9840 4503,9877 4466,9886 4502,9895 4507,9940 4444,9905 4431,9951 4409,9946 4343,9848 4368,9801 4386,9824ZM4643,10149 4680,10153 4690,10194 4740,10229 4783,10302 4749,10282 4737,10304 4758,10302 4779,10347 4802,10350 4794,10437 4688,10329 4697,10283 4632,10248 4676,10224 4663,10204 4626,10216ZM4601,10057 4626,10093 4605,10187 4581,10196 4592,10128 4563,10059 4586,10041ZM2758,9775 2787,9772 2802,9797 2789,9812 2773,9795 2769,9818 2740,9812 2707,9844 2662,9826 2723,9790 2716,9764ZM1204,10669 1091,10755 1131,10689 1162,10680 1171,10643 1217,10642ZM1338,10576 1377,10570 1345,10605 1365,10614 1323,10648 1222,10677 1286,10639 1298,10610 1319,10619 1289,10591 1296,10569 1333,10558ZM645,10869 698,10878 601,10874ZM532,10886 470,10888 595,10831 588,10869ZM341,10913 355,10934 304,10955 330,10894ZM212,10948 183,10907 236,10920ZM35973,10907 35950,10895 35963,10886ZM35742,10910 35725,10907 35764,10873ZM35281,10725 35344,10752 35294,10768 35249,10737ZM2442,15063 2412,15057 2395,14985 2417,14929 2480,14959 2520,15009ZM2279,14828 2329,14835 2271,14839ZM2351,14859 2399,14882 2359,14894 2330,14857ZM2220,14802 2236,14818 2192,14818 2173,14789 2204,14776ZM2063,14751 2021,14739 2065,14720ZM10529,11950 10848,11949 10867,11909 10913,11912 10970,11821 10999,11705 11076,11594 11106,11631 11176,11611 11219,11650 11220,11847 11257,11864 11263,11925 11288,11926 11301,11974 11281,11996 11216,12010 11194,12037 11155,12019 11147,12054 11119,12043 11124,12011 11086,12085 11038,12107 11035,12091 11019,12122 11003,12110 10973,12136 10917,12252 10939,12280 10895,12319 10926,12333 10957,12396 11000,12387 10989,12353 11005,12407 10934,12426 10930,12402 10883,12432 10885,12398 10861,12391 10848,12447 10708,12459 10601,12530 10603,12464 10607,12509 10574,12560 10603,12576 10592,12656 10594,12630 10521,12758 10505,12765 10510,12740 10448,12695 10458,12656 10493,12631 10441,12676 10496,12832 10407,12993 10434,12892 10415,12890 10414,12840 10395,12851 10374,12831 10374,12810 10398,12807 10366,12796 10383,12777 10367,12770 10376,12734 10413,12692 10343,12724 10361,12839 10333,12818 10366,12875 10277,12834 10297,12773 10274,12810 10273,12841 10374,12900 10351,12926 10289,12865 10369,12940 10374,12967 10355,12978 10324,12952 10372,13006 10275,12971 10333,12991 10351,13025 10400,13023 10447,13159 10405,13055 10418,13123 10385,13102 10344,13135 10327,13108 10327,13142 10393,13140 10395,13175 10419,13142 10426,13166 10383,13216 10296,13195 10349,13226 10322,13261 10293,13241 10303,13256 10354,13261 10356,13279 10270,13308 10259,13292 10262,13317 10207,13388 10205,13360 10199,13391 10116,13414 10072,13485 9998,13546 9937,13559 9953,13569 9942,13585 9920,13566 9931,13594 9862,13695 9848,13760 9875,13876 9948,14026 9954,14093 9916,13995 9995,14216 9987,14324 9952,14391 9889,14401 9886,14382 9906,14387 9864,14325 9828,14308 9804,14251 9817,14229 9796,14244 9799,14198 9771,14209 9729,14138 9759,14097 9732,14085 9726,14114 9716,14099 9735,13980 9631,13861 9569,13845 9562,13863 9468,13890 9432,13839 9440,13820 9421,13833 9355,13795 9280,13813 9300,13787 9272,13813 9199,13826 9221,13819 9199,13772 9186,13810 9109,13805 9041,13834 8987,13810 8967,13821 8959,13836 8982,13849 9026,13833 9018,13852 9037,13864 9060,13847 9065,13873 9028,13897 9098,13944 9062,13970 9056,13945 8984,13906 8979,13956 8962,13934 8925,13953 8871,13935 8875,13903 8811,13872 8774,13904 8682,13878 8617,13884 8616,13855 8611,13889 8524,13924 8547,13905 8522,13905 8526,13882 8498,13887 8511,13925 8473,13972 8377,14026 8399,14010 8336,14001 8358,14029 8284,14065 8293,14083 8257,14100 8271,14119 8256,14157 8223,14143 8251,14167 8256,14252 8285,14310 8262,14320 8089,14256 8049,14132 7862,13882 7766,13868 7727,13894 7691,13963 7658,13960 7560,13902 7508,13785 7355,13646 7179,13645 7179,13698 6896,13699 6516,13559 6528,13535 6287,13556 6253,13465 6192,13414 6159,13412 6149,13379 5936,13311 5937,13250 5812,13096 5819,13031 5761,12986 5750,12944 5762,12913 5793,12952 5769,12885 5847,12879 5761,12868 5748,12908 5700,12888 5709,12861 5630,12770 5617,12658 5568,12596 5593,12436 5546,12254 5585,12133 5601,11776 5678,11785 5593,11767 5611,11712 5589,11682 5616,11668 5586,11669 5529,11457 5602,11489 5722,11494 5734,11532 5686,11610 5747,11526 5742,11619 5723,11630 5717,11613 5697,11642 5730,11646 5765,11607 5776,11513 5748,11490 5759,11470 5733,11444 5749,11413 5721,11364 8484,11364 8484,11307 8515,11317 8538,11402 8629,11435 8700,11422 8759,11473 8783,11463 8848,11505 8908,11483 9054,11515 9162,11469 9512,11677 9544,11741 9585,11729 9602,11795 9638,11791 9653,11808 9641,11834 9745,11901 9786,12150 9745,12279 9685,12345 9697,12386 9731,12407 10096,12255 10108,12237 10083,12164 10128,12142 10318,12142 10385,12048 10482,11964ZM10749,12499 10810,12489 10681,12543 10599,12553 10643,12508 10773,12477ZM11181,12044 11159,12049 11170,12027ZM11002,12462 10977,12459 10996,12445ZM10446,13230 10431,13232 10450,13165ZM9962,14401 9942,14422 9974,14378ZM5743,11491 5762,11526 5725,11478 5737,11456ZM9509,13894 9488,13895 9526,13884Z",
	],
	[
		"UY",
		"Уругвай",
		"M12663,20588 12583,20700 12510,20732 12433,20713 12361,20724 12283,20674 12217,20677 12160,20609 12164,20521 12192,20487 12180,20436 12213,20216 12239,20169 12279,20180 12317,20160 12396,20237 12400,20273 12440,20246 12475,20290 12624,20387 12687,20468 12647,20520Z",
	],
	[
		"UZ",
		"Узбекистан",
		"M25095,12330 25123,12342 25020,12429 25139,12481 25166,12425 25219,12494 25314,12522 25169,12609 25096,12598 25065,12603 25037,12579 25075,12534 25040,12493 24971,12543 24936,12528 24927,12603 24863,12607 24897,12617 24851,12686 24772,12678 24743,12698 24736,12731 24813,12768 24809,12826 24835,12859 24776,12991 24652,12969 24661,12888 24561,12856 24376,12738 24248,12632 24190,12485 24150,12461 24045,12468 24009,12444 24020,12390 23994,12367 23999,12335 23935,12320 23859,12258 23815,12279 23846,12324 23803,12298 23781,12338 23729,12347 23696,12383 23702,12462 23598,12455 23598,11951 23856,11871 24101,12035 24199,12161 24321,12142 24444,12152 24491,12130 24580,12245 24610,12229 24601,12363 24650,12365 24671,12474 24794,12471 24805,12523 24842,12548 24915,12441ZM25065,12506 25065,12503 25062,12497 25057,12494 25055,12495 25057,12500 25062,12506ZM25121,12643 25101,12643 25101,12609ZM25178,12635 25175,12641 25171,12640 25167,12636 25168,12633 25174,12631 25177,12630 25179,12629Z",
	],
	["VA", "Ватикан", "M19244,12377 19243,12378 19243,12377 19244,12376Z"],
	[
		"VC",
		"Сент-Винсент и Гренадины",
		"M11883,15672 11880,15674 11872,15667 11873,15659 11878,15655 11882,15652 11886,15652 11888,15659 11887,15668ZM11877,15689 11876,15690 11877,15690 11876,15691 11875,15690 11874,15690 11873,15690 11872,15690 11872,15689 11874,15689 11876,15689 11876,15688 11875,15687 11876,15686 11879,15684 11880,15683 11880,15684 11881,15685 11879,15686ZM11867,15720 11867,15718 11867,15718Z",
	],
	[
		"VE",
		"Венесуэла",
		"M11918,16082 11906,16086 11906,16083 11909,16078 11916,16077 11918,16075 11922,16074 11924,16074 11926,16076 11921,16078ZM11615,15880 11608,15905 11560,15895ZM11479,15903 11473,15905 11463,15903 11459,15900 11462,15896 11470,15896 11477,15900ZM11900,16110 11894,16112 11893,16102 11895,16099 11906,16091 11908,16089 11911,16091 11910,16093 11915,16097 11914,16101 11908,16106ZM11998,16142 12015,16172 11928,16244 11965,16298 11885,16329 11887,16377 11861,16405 11926,16479 11940,16504 11900,16546 11729,16598 11714,16640 11666,16605 11598,16607 11521,16572 11578,16641 11595,16750 11661,16759 11657,16784 11599,16807 11579,16847 11497,16884 11453,16931 11432,16902 11370,16925 11312,16878 11279,16761 11214,16721 11269,16658 11214,16549 11252,16381 11057,16386 10987,16303 10799,16295 10753,16245 10764,16182 10720,16085 10663,16077 10731,15910 10804,15825 10868,15805 10804,15835 10841,15928 10789,16014 10831,16089 10891,16061 10853,15897 10990,15840 11020,15845 11018,15825 10981,15829 10971,15803 11000,15773 11037,15844 11117,15849 11160,15877 11186,15945 11375,15931 11415,15969 11487,15988 11627,15944 11570,15930 11812,15920 11709,15941 11726,15989 11745,15975 11768,16017 11792,15997 11826,16032 11841,16006 11921,16060 11875,16137 11838,16137 11870,16156Z",
	],
	[
		"VG",
		"Британские Виргинские острова",
		"M11560,15121 11558,15121 11556,15121 11556,15120 11557,15116 11568,15115ZM11541,15127 11533,15128 11530,15126 11535,15123 11543,15123 11545,15124ZM11571,15092 11573,15095 11572,15095 11566,15093 11562,15092 11560,15092 11559,15090 11568,15090Z",
	],
	[
		"VI",
		"Американские Виргинские острова",
		"M11515,15135 11508,15136 11498,15131 11506,15129 11511,15130ZM11534,15132 11527,15135 11523,15135 11521,15134 11525,15130ZM11523,15191 11542,15196 11511,15201Z",
	],
	[
		"VN",
		"Вьетнам",
		"M28406,15955 28402,15992 28385,15957ZM28797,14797 28741,14821 28716,14857 28668,14851 28675,14880 28652,14927 28598,14965 28562,15068 28650,15175 28637,15196 28783,15345 28803,15344 28882,15443 28942,15693 28944,15730 28922,15725 28920,15819 28899,15859 28800,15922 28726,15954 28701,15928 28695,15954 28661,15948 28676,15965 28646,15965 28679,15983 28660,16009 28614,15972 28651,16013 28648,16040 28583,15995 28617,16056 28550,16087 28511,16134 28477,16137 28485,16035 28508,15995 28443,15953 28485,15941 28505,15902 28576,15894 28616,15914 28585,15828 28640,15823 28641,15796 28751,15754 28761,15644 28733,15573 28752,15513 28765,15456 28717,15399 28740,15374 28666,15327 28650,15279 28511,15127 28512,15098 28389,15032 28403,14993 28459,14999 28493,14956 28437,14911 28458,14889 28410,14857 28364,14884 28310,14863 28285,14823 28295,14778 28282,14765 28266,14779 28213,14703 28247,14663 28298,14695 28330,14661 28349,14680 28362,14659 28392,14686 28414,14657 28469,14655 28528,14598 28584,14644 28678,14660 28655,14690 28666,14746Z",
	],
	[
		"VU",
		"Вануату",
		"M34675,18500 34681,18534 34708,18511 34709,18578 34676,18583 34663,18560 34657,18480ZM34741,18631 34784,18668 34745,18679 34720,18609ZM34830,18656 34793,18645 34816,18630ZM34845,18782 34852,18809 34816,18800ZM34791,18563 34767,18564 34800,18547ZM34949,18993 34935,19002 34925,18972ZM34933,18929 34899,18922 34902,18898Z",
	],
	[
		"WF",
		"Уоллис и Футуна",
		"M384,18345 382,18346 380,18342 383,18336 385,18334 387,18339ZM195,18447 190,18448 184,18446 181,18440 182,18438 186,18439 189,18443 196,18445Z",
	],
	[
		"WS",
		"Самоа",
		"M767,18359 778,18394 746,18393 722,18364ZM855,18419 827,18419 814,18414 809,18414 797,18405 795,18399 802,18396 814,18394 840,18402 843,18408 849,18409 854,18412 855,18416Z",
	],
	[
		"XK",
		"Республика Косово",
		"M20034,12252 20080,12192 20139,12262 20175,12273 20156,12330 20078,12354 20057,12381 20049,12334 20006,12290 20005,12261Z",
	],
	["XS", "Сиачен", "M25705,13246 25677,13178 25780,13199Z"],
	[
		"YE",
		"Йемен",
		"M23309,15311 23233,15348 23222,15415 23160,15448 22935,15520 22867,15581 22799,15581 22679,15641 22566,15654 22504,15708 22401,15729 22349,15720 22323,15661 22294,15489 22266,15458 22280,15340 22317,15307 22319,15237 22342,15220 22392,15241 22475,15229 22668,15246 22714,15280 22817,15153 22904,15108 23198,15065ZM22259,15451 22256,15453 22255,15449 22257,15440 22260,15438 22262,15444 22261,15448ZM22276,15616 22269,15619 22273,15611 22278,15610 22279,15610ZM22279,15589 22277,15591 22276,15591 22269,15585 22276,15579 22280,15585ZM23376,15726 23451,15735 23372,15758 23332,15737Z",
	],
	[
		"ZA",
		"ЮАР",
		"M20936,19277 21129,19300 21199,19524 21195,19689 21142,19666 21121,19677 21080,19740 21079,19779 21127,19833 21174,19841 21196,19840 21211,19788 21289,19789 21229,19989 21134,20076 20997,20301 20736,20542 20643,20590 20581,20587 20557,20623 20500,20616 20460,20640 20255,20620 20179,20664 20053,20675 20002,20714 19883,20663 19875,20629 19841,20655 19843,20585 19785,20479 19833,20440 19821,20350 19645,19989 19706,19922 19736,19949 19745,19998 19810,20018 19916,20025 19998,19970 19998,19559 20035,19587 20079,19685 20069,19786 20165,19790 20260,19709 20302,19619 20339,19616 20475,19674 20552,19657 20591,19555 20684,19500 20715,19421 20821,19331ZM20874,20159 20910,20138 20939,20063 20863,19985 20774,20026 20706,20104 20736,20180 20775,20217 20806,20220 20839,20164ZM21786,22330 21759,22324 21779,22314Z",
	],
	[
		"ZM",
		"Замбия",
		"M21040,18584 20973,18584 20891,18620 20876,18677 20793,18715 20702,18826 20526,18809 20493,18782 20427,18776 20338,18793 20215,18683 20204,18649 20198,18311 20396,18310 20397,18094 20437,18120 20438,18149 20529,18128 20541,18176 20603,18198 20682,18205 20716,18166 20753,18229 20841,18262 20901,18349 20955,18337 20978,18356 20980,18225 20951,18232 20949,18252 20906,18245 20838,18165 20865,18061 20840,17926 20887,17882 20890,17852 21075,17822 21103,17863 21292,17945 21366,18061 21326,18096 21325,18220 21351,18244 21302,18273 21297,18334 21267,18372 21320,18416 21023,18516Z",
	],
	[
		"ZW",
		"Зимбабве",
		"M21129,19300 20936,19277 20904,19258 20903,19234 20801,19208 20767,19156 20770,19098 20728,19093 20718,19053 20617,18993 20526,18809 20702,18826 20793,18715 20876,18677 20891,18620 20973,18584 21040,18584 21044,18621 21124,18624 21295,18695 21300,18863 21270,18930 21299,19040 21249,19112 21243,19181Z",
	],
];
