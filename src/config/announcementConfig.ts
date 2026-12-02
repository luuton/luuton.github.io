import type { AnnouncementConfig } from "@/types/announcementConfig";
import { withUserConfig } from "../utils/config-overlay.ts";

/**
 * 公告栏配置
 * 组件显示由 sidebarConfig 统一控制
 */
export const announcementConfig: AnnouncementConfig = withUserConfig(
	"announcement",
	{
		title: "免责声明", // 公告标题，填空使用 i18n 字符串 Key.announcement
		content:
			"在您使用本网站前，请务必仔细阅读并理解以下免责声明。如果您不同意本声明的任何内容，请立即停止访问或使用本网站。", // 公告内容
		closable: false, // 允许用户关闭公告
		link: {
			enable: true, // 启用链接
			text: "Learn More", // 链接文本
			url: "/posts/announcement/", // 链接 URL
			external: false, // 外部链接
		},
	},
);
