/**
 * 计算机网络选择题题库入口。
 *
 * JSON 文件由 `node scripts/parse-quiz.mjs` 从 Markdown 题库生成，
 * 章节按需拆分，这里显式登记，便于构建期静态导入与类型检查。
 */

import type { QuizCatalogue, QuizChapter } from "../types";
import catalogue from "./index.json";
import l01 from "./l01.json";
import l02 from "./l02.json";
import l03 from "./l03.json";
import l04 from "./l04.json";
import l05 from "./l05.json";
import l06 from "./l06.json";
import l07 from "./l07.json";
import l08 from "./l08.json";
import l09 from "./l09.json";
import l10 from "./l10.json";
import l11 from "./l11.json";
import l12 from "./l12.json";
import l13 from "./l13.json";
import l14 from "./l14.json";
import l15 from "./l15.json";

export const quizCatalogue: QuizCatalogue = catalogue;
export const quizChapters: QuizChapter[] = [
	l01,
	l02,
	l03,
	l04,
	l05,
	l06,
	l07,
	l08,
	l09,
	l10,
	l11,
	l12,
	l13,
	l14,
	l15,
] as QuizChapter[];
