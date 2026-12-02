import type { ProfileConfig } from "@/types/config";
import { withUserConfig } from "../utils/config-overlay.ts";

/**
 * 博主资料：头像 / 名称 / 简介 / 社交链接（侧栏 Profile 卡片、页脚、RSS 作者等消费）。
 * 类型见 src/types/config.ts。
 */
export const profileConfig: ProfileConfig = withUserConfig("profile", {
	avatar: "assets/images/luuton.jpg", // Relative to the /src directory. Relative to the /public directory if it starts with '/'
	name: "Luuton",
	bio: "Proletarier aller Länder, vereinigt euch!",
	links: [
		{
			name: "Bilibili",
			icon: "fa7-brands:bilibili", // Visit https://icones.js.org/ for icon codes
			// You will need to install the corresponding icon set if it's not already included
			// `pnpm add @iconify-json/<icon-set-name>`
			url: "https://space.bilibili.com/445991023",
		},
		{
			name: "Steam",
			icon: "fa7-brands:steam",
			url: "https://steamcommunity.com/id/luutong/",
		},
		{
			name: "GitHub",
			icon: "fa7-brands:github",
			url: "https://github.com/luuton",
		},
		{
			name: "X",
			icon: "fa7-brands:x-twitter",
			url: "https://x.com/TungT68655?s=09",
		},
	],
});
