/**
 * 将题库 Markdown 解析为刷题页可用的结构化 JSON。
 *
 * 用法：
 *   node scripts/parse-quiz.mjs
 *   node scripts/parse-quiz.mjs --source "src/content/posts/computer network/计算机网络-题库-2026.md" --out src/data/quiz/computer-network
 *
 * 解析范围：默认只解析「选择题」，因为其选项与答案可以自动判分。
 * 综合计算题、简答题的参考答案是整段文字/图片，暂不生成刷题数据。
 */

import { mkdir, readdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function getArg(name, fallback) {
	const index = process.argv.indexOf(`--${name}`);
	if (index !== -1 && process.argv[index + 1]) {
		return process.argv[index + 1];
	}
	return fallback;
}

const sourceFile = path.resolve(
	root,
	getArg(
		"source",
		"src/content/posts/computer network/计算机网络-题库-2026.md",
	),
);
const outDir = path.resolve(
	root,
	getArg("out", "src/data/quiz/computer-network"),
);

/** 去掉 Markdown 转义，题库里主要出现在下划线填空处 */
function unescapeMarkdown(text) {
	const escapable = new Set(["_", "*", "`", "[", "]"]);
	const backslash = String.fromCharCode(92);
	let out = "";
	for (let i = 0; i < text.length; i++) {
		if (
			text[i] === backslash &&
			i + 1 < text.length &&
			escapable.has(text[i + 1])
		) {
			out += text[i + 1];
			i++;
		} else {
			out += text[i];
		}
	}
	return out;
}

function clean(text) {
	return unescapeMarkdown(text).trim();
}

/** "L01-选择题-网络组成与分类" -> { id: "L01", title: "网络组成与分类" } */
function parseChapterTitle(heading) {
	const match = heading.match(/^(L\d+)-[^-]+-(.+)$/);
	if (!match) {
		return { id: heading, title: heading };
	}
	return { id: match[1], title: match[2] };
}

function parseChoiceSection(sectionBody) {
	const questions = [];

	for (const block of sectionBody.split(/\n(?=\*\*\d+\.\*\* )/)) {
		const head = block.match(
			/^\*\*(\d+)\.\*\*\s*([\s\S]*?)(?=\n- \*\*A\.\*\*)/,
		);
		if (!head) continue;

		const number = Number.parseInt(head[1], 10);
		const stem = clean(head[2]);

		const options = {};
		for (const [, key, text] of block.matchAll(
			/^- \*\*([A-D])\.\*\*\s*(.+)$/gm,
		)) {
			options[key] = clean(text);
		}

		const answer = block.match(/^\*\*答案：\*\*\s*([A-D])/m)?.[1];
		const explanation = block.match(
			/\*\*解析：\*\*\s*([\s\S]*?)\n\n<\/details>/,
		)?.[1];

		if (Object.keys(options).length !== 4 || !answer || !explanation) {
			throw new Error(
				`第 ${number} 题解析失败（选项 ${Object.keys(options).length} 个，答案 ${answer ?? "缺失"}）`,
			);
		}

		questions.push({
			id: `Q${number}`,
			number,
			stem,
			options,
			answer,
			explanation: clean(explanation),
		});
	}

	return questions;
}

const markdown = (
	await import("node:fs/promises").then((fs) => fs.readFile(sourceFile, "utf8"))
).replace(/\r\n/g, "\n");

const start = markdown.indexOf("## 一、选择题");
const end = markdown.indexOf("## 二、综合计算题");
if (start === -1 || end === -1 || end <= start) {
	throw new Error("未找到「一、选择题」到「二、综合计算题」之间的内容");
}

const choiceBody = markdown.slice(start, end);
const chapters = [];

for (const section of choiceBody.split(/\n### /).slice(1)) {
	const [heading, ...rest] = section.split("\n");
	const { id, title } = parseChapterTitle(heading.trim());
	const questions = parseChoiceSection(rest.join("\n"));

	// 题目在本章内重新编号，保证 id 在整个题库中唯一
	for (const question of questions) {
		question.id = `${id}-${question.number}`;
	}

	chapters.push({ id, title, count: questions.length, questions });
}

const total = chapters.reduce((sum, chapter) => sum + chapter.count, 0);
if (total !== 340) {
	throw new Error(`解析到 ${total} 道选择题，预期 340 道`);
}

await mkdir(outDir, { recursive: true });

// 清理旧的章节文件，避免改章节后残留
for (const file of await readdir(outDir)) {
	if (/^l\d+\.json$/i.test(file)) {
		await unlink(path.join(outDir, file));
	}
}

// 与仓库的 biome 格式保持一致（制表符缩进），避免生成文件被 lint 判为未格式化
function toJson(value) {
	return `${JSON.stringify(value, null, "\t")}\n`;
}

for (const chapter of chapters) {
	await writeFile(
		path.join(outDir, `${chapter.id.toLowerCase()}.json`),
		toJson(chapter),
		"utf8",
	);
}

const index = {
	title: "计算机网络题库（2026 秋）",
	source: path.relative(root, sourceFile).split(path.sep).join("/"),
	total,
	chapters: chapters.map(({ id, title, count }) => ({ id, title, count })),
};
await writeFile(path.join(outDir, "index.json"), toJson(index), "utf8");

console.log(
	`已解析 ${chapters.length} 个章节、${total} 道选择题 -> ${path.relative(root, outDir)}/`,
);
for (const chapter of chapters) {
	console.log(`  ${chapter.id} ${chapter.title}: ${chapter.count} 题`);
}
