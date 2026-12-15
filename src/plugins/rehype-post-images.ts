import fs from "node:fs";
import path from "node:path";
import type { Root } from "hast";
import { h } from "hastscript";
import type { Plugin } from "unified";
import { SKIP, visit } from "unist-util-visit";

// Run after rehypePublicImages so the full image dimensions are known before
// substituting a thumbnail. Note previews already wrap the whole note in a link.
export const rehypePostImages: Plugin<[], Root> = () => (tree, file) => {
	const filePath = file.path || file.history[0] || "";
	if (!/[\\/]content[\\/]post[\\/]/.test(filePath)) return;

	visit(tree, "element", (node, index, parent) => {
		if (node.tagName === "a" || node.tagName === "button") return SKIP;
		if (node.tagName !== "img" || !parent || index === undefined) return;
		const { src, width, height, className } = node.properties;
		if (typeof src !== "string" || !src.startsWith("/") || src.startsWith("//")) return;
		if (typeof width !== "number" || typeof height !== "number") return;

		const classes = parent.type === "element" && parent.properties.className;
		const cropped = Array.isArray(classes) && classes.includes("image-grid");
		const wide = width / height >= 1.5 || (Array.isArray(className) && className.includes("wide"));
		if (cropped) {
			const thumbnail = path.posix.join(
				path.posix.dirname(src),
				"thumbs",
				path.posix.basename(src),
			);
			if (fs.existsSync(path.join(process.cwd(), "public", thumbnail))) {
				node.properties.src = thumbnail;
			}
		} else if (width < 840) {
			node.properties.className = [...(Array.isArray(className) ? className : []), "pixelated"];
		}

		parent.children[index] = h(
			"a",
			{
				href: src,
				className: wide && !cropped ? ["image-link", "wide"] : ["image-link"],
				"data-astro-reload": "",
				"data-pswp-width": width,
				"data-pswp-height": height,
				"data-pswp-cropped": cropped ? "true" : undefined,
				"aria-label": node.properties.alt || "Открыть изображение",
			},
			[node],
		);
		return SKIP;
	});
};
