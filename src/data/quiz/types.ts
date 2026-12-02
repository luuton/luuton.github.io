/** 刷题页共用类型定义 */

export interface QuizQuestion {
	/** 全题库唯一 id，如 L01-12 */
	id: string;
	/** 章节内的题号 */
	number: number;
	stem: string;
	options: Record<"A" | "B" | "C" | "D", string>;
	answer: "A" | "B" | "C" | "D";
	explanation: string;
}

export interface QuizChapter {
	id: string;
	title: string;
	count: number;
	questions: QuizQuestion[];
}

export interface QuizCatalogue {
	title: string;
	source: string;
	total: number;
	chapters: { id: string; title: string; count: number }[];
}

export interface QuizOptionKey {
	key: "A" | "B" | "C" | "D";
	text: string;
}
