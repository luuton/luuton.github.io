<script lang="ts">
import Button from "@components/atoms/action/Button.svelte";
import { onMount } from "svelte";
import { quizCatalogue, quizChapters } from "@/data/quiz/computer-network";
import type { QuizQuestion } from "@/data/quiz/types";
import {
	type ChapterProgress,
	getChapterProgress,
	getQuestionAnswer,
	getWrongQuestions,
	loadState,
	type OptionKey,
	type QuizState,
	recordAnswer,
	resetState,
	shuffle,
} from "@/utils/quiz-storage";

const catalogue = quizCatalogue;
const chapters = quizChapters;

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];

type Mode = "practice" | "random" | "wrong";

function createEmptyState(): QuizState {
	return {
		version: 1,
		attempts: {},
		stats: { answered: 0, correct: 0 },
		wrong: {},
	};
}

let quizState = $state<QuizState>(createEmptyState());
let loaded = $state(false);

let mode = $state<Mode>("practice");
let chapterId = $state<string>(chapters[0]?.id ?? "");
let pool = $state<QuizQuestion[]>([]);
let index = $state(0);
let selected = $state<OptionKey | null>(null);
let revealed = $state(false);
let showExplanation = $state(false);
let summaryOpen = $state(false);
let listOpen = $state(false);
let chapterListOpen = $state(false);

const chapterMap = new Map(chapters.map((chapter) => [chapter.id, chapter]));
const chapterOf = new Map(
	chapters.flatMap((chapter) =>
		chapter.questions.map((question) => [question.id, chapter] as const),
	),
);

const current = $derived<QuizQuestion | undefined>(pool[index]);
const total = $derived(pool.length);
const progressPct = $derived(
	total ? Math.round(((index + 1) / total) * 100) : 0,
);

function buildPool(): QuizQuestion[] {
	if (mode === "random") return shuffle(chapters.flatMap((c) => c.questions));
	if (mode === "wrong") return getWrongQuestions(quizState, chapters);
	const chapter = chapterMap.get(chapterId);
	return chapter ? chapter.questions.slice() : [];
}

function setMode(next: Mode) {
	mode = next;
	pool = buildPool();
	index = 0;
	syncFromState();
}

function selectChapter(id: string) {
	mode = "practice";
	chapterId = id;
	pool = buildPool();
	index = 0;
	syncFromState();
}

function syncFromState() {
	const question = pool[index];
	if (!question) {
		selected = null;
		revealed = false;
		showExplanation = false;
		return;
	}
	const previous = getQuestionAnswer(quizState, question.id);
	selected = previous ?? null;
	revealed = previous !== undefined;
	showExplanation = revealed;
}

function choose(choice: OptionKey) {
	if (!current || revealed) return;
	selected = choice;
	recordAnswer(quizState, current, choice);
	revealed = true;
	showExplanation = true;
	quizState = { ...quizState };
}

const poolComplete = $derived(
	pool.every((question) => getQuestionAnswer(quizState, question.id)),
);

function next() {
	if (index < total - 1) {
		index += 1;
		syncFromState();
		return;
	}
	if (poolComplete) summaryOpen = true;
}

function prev() {
	if (index > 0) {
		index -= 1;
		syncFromState();
	}
}

function jumpTo(question: QuizQuestion) {
	const position = pool.findIndex((item) => item.id === question.id);
	if (position !== -1) {
		index = position;
		syncFromState();
	}
	listOpen = false;
}

function isCorrect(question: QuizQuestion, choice: OptionKey | null): boolean {
	return choice !== null && choice === question.answer;
}

function optionTone(key: OptionKey): "neutral" | "correct" | "wrong" | "muted" {
	if (!current || !revealed) return "neutral";
	if (key === current.answer) return "correct";
	if (key === selected) return "wrong";
	return "muted";
}

function resetProgress() {
	if (!confirm("确定清空本机保存的全部刷题记录吗？")) return;
	quizState = resetState();
	if (mode === "wrong") pool = [];
	syncFromState();
}

const progressByChapter = $derived.by((): Record<string, ChapterProgress> => {
	const map: Record<string, ChapterProgress> = {};
	for (const chapter of chapters) {
		map[chapter.id] = getChapterProgress(quizState, chapter);
	}
	return map;
});

const correctInPool = $derived(
	pool.filter((question) =>
		isCorrect(question, getQuestionAnswer(quizState, question.id) ?? null),
	).length,
);
const accuracy = $derived(
	quizState.stats.answered
		? Math.round((quizState.stats.correct / quizState.stats.answered) * 100)
		: 0,
);

function chapterLabel(question: QuizQuestion): string {
	return chapterOf.get(question.id)?.id ?? "";
}

function handleKeydown(event: KeyboardEvent) {
	const target = event.target as HTMLElement | null;
	if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
	const key = event.key.toUpperCase();
	if (key === "A" || key === "B" || key === "C" || key === "D") {
		event.preventDefault();
		choose(key as OptionKey);
	} else if (event.key === "Enter" || event.key === "ArrowRight") {
		if (revealed) {
			event.preventDefault();
			next();
		}
	} else if (event.key === "ArrowLeft" && index > 0) {
		event.preventDefault();
		prev();
	} else if (key === "E") {
		showExplanation = !showExplanation;
	}
}

onMount(() => {
	quizState = loadState();
	pool = buildPool();
	syncFromState();
	loaded = true;
	window.addEventListener("keydown", handleKeydown);
	return () => window.removeEventListener("keydown", handleKeydown);
});
</script>

<section class="quiz-root" aria-label={catalogue.title}>
	<div class="quiz-summary">
		<div class="quiz-accuracy">
			<span class="quiz-accuracy__value">{accuracy}%</span>
			<span class="quiz-accuracy__label">正确率</span>
		</div>
		<div class="quiz-summary__stats">
			<span>累计作答 <b>{quizState.stats.answered}</b> 次</span>
			<span>答对 <b>{quizState.stats.correct}</b> 次</span>
			<span>错题本 <b>{Object.keys(quizState.wrong).length}</b> 题</span>
			<span class="quiz-summary__total">题库共 {catalogue.total} 题</span>
		</div>
		<Button variant="text" size="xsmall" onclick={resetProgress}>
			清空记录
		</Button>
	</div>

	<div class="quiz-layout">
		<aside class="quiz-sidebar">
			<div class="quiz-modes">
				<button
					type="button"
					class="quiz-mode"
					class:quiz-mode--active={mode === "practice"}
					aria-pressed={mode === "practice"}
					onclick={() => setMode("practice")}
				>
					顺序练习
				</button>
				<button
					type="button"
					class="quiz-mode"
					class:quiz-mode--active={mode === "random"}
					aria-pressed={mode === "random"}
					onclick={() => setMode("random")}
				>
					随机抽题
				</button>
				<button
					type="button"
					class="quiz-mode"
					class:quiz-mode--active={mode === "wrong"}
					aria-pressed={mode === "wrong"}
					onclick={() => setMode("wrong")}
				>
					错题本
				</button>
			</div>

			<div class="quiz-chapters">
				<button
					type="button"
					class="quiz-chapters__toggle"
					onclick={() => (chapterListOpen = !chapterListOpen)}
					aria-expanded={chapterListOpen}
				>
					<span>
						章节
						<span class="quiz-chapters__current">
							· {chapterMap.get(chapterId)?.id ?? ""}
							{chapterMap.get(chapterId)?.title ?? ""}
						</span>
					</span>
					<span class="quiz-chapters__action">
						{chapterListOpen ? "收起" : "展开"}
					</span>
				</button>
				<ul class="quiz-chapters__list" class:is-collapsed={!chapterListOpen}>
					{#each chapters as chapter (chapter.id)}
						{@const progress = progressByChapter[chapter.id]}
						<li>
							<button
								type="button"
								class="quiz-chapter"
								class:quiz-chapter--active={mode === "practice" && chapterId === chapter.id}
								onclick={() => selectChapter(chapter.id)}
							>
								<span class="quiz-chapter__name">
									<span class="quiz-chapter__id">{chapter.id}</span>
									<span class="quiz-chapter__title">{chapter.title}</span>
								</span>
								<span class="quiz-chapter__count">
									{progress?.answered ?? 0}/{progress?.total ?? chapter.count}
								</span>
							</button>
							<div class="quiz-chapter__bar">
								<div
									class="quiz-chapter__bar-fill"
									style={`width: ${progress && progress.total ? (progress.answered / progress.total) * 100 : 0}%`}
								></div>
							</div>
						</li>
					{/each}
				</ul>
			</div>
		</aside>

		<div class="quiz-main">
			{#if !loaded}
				<div class="quiz-placeholder">正在加载题库…</div>
			{:else if mode === "wrong" && pool.length === 0}
				<div class="quiz-placeholder">
					<span class="quiz-placeholder__emoji">🎉</span>
					<p>错题本是空的，继续保持！</p>
				</div>
			{:else if current}
				<div class="quiz-progress">
					<div class="quiz-progress__label">
						{mode === "practice"
							? (chapterMap.get(chapterId)?.id ?? "")
							: mode === "random"
								? "随机"
								: "错题"}
						· {index + 1}/{total}
					</div>
					<div class="quiz-progress__track">
						<div
							class="quiz-progress__fill"
							style={`width: ${progressPct}%`}
						></div>
					</div>
					<Button variant="text" size="xsmall" onclick={() => (listOpen = !listOpen)}>
						题目列表
					</Button>
				</div>

				{#if listOpen}
					<div class="quiz-list">
						{#each pool as question, i (question.id)}
							{@const answer = getQuestionAnswer(quizState, question.id)}
							<button
								type="button"
								class="quiz-list__item"
								class:quiz-list__item--current={i === index}
								class:quiz-list__item--correct={i !== index && answer !== undefined && answer === question.answer}
								class:quiz-list__item--wrong={i !== index && answer !== undefined && answer !== question.answer}
								onclick={() => jumpTo(question)}
							>
								{i + 1}
							</button>
						{/each}
					</div>
				{/if}

				<div class="quiz-stem">
					<span class="quiz-stem__tag">
						{chapterLabel(current)}-{current.number}
					</span>
					<p class="quiz-stem__text">{current.stem}</p>
				</div>

				<div class="quiz-options">
					{#each OPTION_KEYS as key (key)}
						{@const tone = optionTone(key)}
						<button
							type="button"
							class="quiz-option"
							class:quiz-option--correct={tone === "correct"}
							class:quiz-option--wrong={tone === "wrong"}
							class:quiz-option--muted={tone === "muted"}
							disabled={revealed}
							onclick={() => choose(key)}
						>
							<span class="quiz-option__key">{key}</span>
							<span class="quiz-option__text">{current.options[key]}</span>
							{#if revealed && key === current.answer}
								<span class="quiz-option__mark quiz-option__mark--correct"
									>正确答案</span
								>
							{:else if revealed && key === selected}
								<span class="quiz-option__mark quiz-option__mark--wrong"
									>你的选择</span
								>
							{/if}
						</button>
					{/each}
				</div>

				{#if revealed}
					<div class="quiz-explanation">
						<Button
							variant="text"
							size="xsmall"
							onclick={() => (showExplanation = !showExplanation)}
						>
							{showExplanation ? "收起解析" : "查看解析"}
						</Button>
						{#if showExplanation}
							<div class="quiz-explanation__body">
								<p class="quiz-explanation__verdict">
									正确答案：<b class="is-correct">{current.answer}</b>
									<span class="quiz-explanation__divider">|</span>
									你的选择：<b
										class={isCorrect(current, selected)
											? "is-correct"
											: "is-wrong"}>{selected ?? "未作答"}</b
									>
								</p>
								<p class="quiz-explanation__text">{current.explanation}</p>
							</div>
						{/if}
					</div>
				{/if}

				<div class="quiz-actions">
					<Button
						variant="text"
						size="small"
						disabled={index === 0}
						onclick={prev}
					>
						上一题
					</Button>
					<span class="quiz-actions__hint">
						快捷键：A–D 作答 · E 解析 · ←/→ 切题
					</span>
					<Button
						variant="filled"
						size="small"
						disabled={index === total - 1 && !poolComplete}
						onclick={next}
					>
						{index === total - 1
							? poolComplete
								? "查看本轮结果"
								: "已是最后一题"
							: "下一题"}
					</Button>
				</div>
			{:else}
				<div class="quiz-placeholder">
					<p>该模式没有题目，换个章节或模式试试。</p>
				</div>
			{/if}
		</div>
	</div>

	{#if summaryOpen}
		<div class="quiz-dialog" role="dialog" aria-modal="true">
			<div class="quiz-dialog__panel">
				<h3 class="quiz-dialog__title">本轮完成</h3>
				<p class="quiz-dialog__subtitle">
					{mode === "practice"
						? (chapterMap.get(chapterId)?.title ?? "")
						: mode === "random"
							? "随机抽题"
							: "错题本"}
				</p>
				<div class="quiz-dialog__stats">
					<div>
						<div class="quiz-dialog__value">{pool.length}</div>
						<div class="quiz-dialog__caption">本轮题数</div>
					</div>
					<div>
						<div class="quiz-dialog__value is-correct">{correctInPool}</div>
						<div class="quiz-dialog__caption">答对</div>
					</div>
					<div>
						<div class="quiz-dialog__value is-wrong">
							{pool.length - correctInPool}
						</div>
						<div class="quiz-dialog__caption">答错</div>
					</div>
				</div>
				<div class="quiz-dialog__actions">
					<Button
						variant="text"
						size="small"
						onclick={() => {
							summaryOpen = false;
							index = 0;
							syncFromState();
						}}
					>
						再练一遍
					</Button>
					<Button
						variant="filled"
						size="small"
						onclick={() => (summaryOpen = false)}
					>
						关闭
					</Button>
				</div>
			</div>
		</div>
	{/if}
</section>

<style>
	.quiz-root {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		color: var(--on-surface);
	}

	/* ── 顶部统计 ───────────────────────────────────────────── */
	.quiz-summary {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.5rem;
		padding: 1rem 1.25rem;
		border-radius: var(--shape-corner-l);
		background: var(--surface-container);
	}

	.quiz-accuracy {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
	}

	.quiz-accuracy__value {
		font-size: 1.75rem;
		font-weight: 700;
		color: var(--primary);
	}

	.quiz-accuracy__label,
	.quiz-summary__total {
		font-size: 0.8125rem;
		color: var(--on-surface-variant);
	}

	.quiz-summary__stats {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.5rem;
		font-size: 0.8125rem;
		color: var(--on-surface-variant);
	}

	.quiz-summary__stats b {
		color: var(--on-surface);
	}

	.quiz-summary :global(.m3-button) {
		margin-left: auto;
	}

	/* ── 两栏布局 ───────────────────────────────────────────── */
	.quiz-layout {
		display: grid;
		grid-template-columns: 280px minmax(0, 1fr);
		gap: 1rem;
		align-items: start;
	}

	@media (max-width: 1023px) {
		.quiz-layout {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	.quiz-sidebar {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 0.75rem;
		border-radius: var(--shape-corner-l);
		background: var(--surface-container);
	}

	@media (min-width: 1024px) {
		.quiz-sidebar {
			position: sticky;
			top: 5.5rem;
		}
	}

	.quiz-modes {
		display: grid;
		gap: 0.375rem;
	}

	@media (max-width: 1023px) {
		.quiz-modes {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}

	.quiz-mode {
		padding: 0.5rem 0.75rem;
		border: none;
		border-radius: var(--shape-corner-s);
		background: transparent;
		color: var(--on-surface-variant);
		font-size: 0.8125rem;
		text-align: center;
		cursor: pointer;
		transition:
			background-color 150ms,
			color 150ms;
	}

	.quiz-mode:hover {
		background: color-mix(
			in oklab,
			var(--on-surface) 8%,
			transparent
		);
	}

	.quiz-mode--active {
		background: var(--primary);
		color: var(--on-primary);
	}

	.quiz-mode--active:hover {
		background: var(--primary);
	}

	.quiz-mode:focus-visible {
		outline: 2px solid var(--primary);
		outline-offset: 2px;
	}

	/* ── 章节列表 ───────────────────────────────────────────── */
	.quiz-chapters__toggle {
		display: flex;
		width: 100%;
		align-items: center;
		justify-content: space-between;
		padding: 0.25rem 0.5rem;
		border: none;
		background: none;
		color: var(--on-surface-variant);
		font-size: 0.75rem;
		cursor: pointer;
	}

	.quiz-chapters__current {
		color: color-mix(in oklab, var(--on-surface-variant) 70%, transparent);
	}

	.quiz-chapters__action {
		display: none;
	}

	@media (max-width: 1023px) {
		.quiz-chapters__action {
			display: inline;
		}

		.quiz-chapters__list.is-collapsed {
			display: none;
		}
	}

	.quiz-chapters__list {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		max-height: 22rem;
		overflow-y: auto;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.quiz-chapter {
		display: flex;
		width: 100%;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		padding: 0.4rem 0.5rem;
		border: none;
		border-radius: var(--shape-corner-s);
		background: transparent;
		color: var(--on-surface-variant);
		font-size: 0.8125rem;
		text-align: left;
		cursor: pointer;
		transition: background-color 150ms;
	}

	.quiz-chapter:hover {
		background: color-mix(in oklab, var(--on-surface) 8%, transparent);
	}

	.quiz-chapter--active {
		background: color-mix(in oklab, var(--primary) 16%, transparent);
		color: var(--primary);
	}

	.quiz-chapter__name {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.5rem;
	}

	.quiz-chapter__id,
	.quiz-chapter__count {
		flex-shrink: 0;
		font-size: 0.6875rem;
		font-variant-numeric: tabular-nums;
		opacity: 0.7;
	}

	.quiz-chapter__title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.quiz-chapter__bar {
		height: 3px;
		margin: 0.125rem 0.5rem 0;
		border-radius: var(--shape-corner-full);
		background: color-mix(in oklab, var(--on-surface) 10%, transparent);
		overflow: hidden;
	}

	.quiz-chapter__bar-fill {
		height: 100%;
		border-radius: var(--shape-corner-full);
		background: var(--primary);
		transition: width 200ms;
	}

	/* ── 主答题区 ───────────────────────────────────────────── */
	.quiz-main {
		display: flex;
		min-height: 24rem;
		flex-direction: column;
		padding: 1.25rem;
		border-radius: var(--shape-corner-l);
		background: var(--surface-container);
	}

	.quiz-placeholder {
		display: flex;
		flex: 1;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		padding: 4rem 0;
		color: var(--on-surface-variant);
	}

	.quiz-placeholder__emoji {
		font-size: 2rem;
	}

	.quiz-progress {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 1rem;
	}

	.quiz-progress__label {
		flex-shrink: 0;
		font-size: 0.8125rem;
		color: var(--on-surface-variant);
		font-variant-numeric: tabular-nums;
	}

	.quiz-progress__track {
		flex: 1;
		height: 4px;
		border-radius: var(--shape-corner-full);
		background: color-mix(in oklab, var(--on-surface) 10%, transparent);
		overflow: hidden;
	}

	.quiz-progress__fill {
		height: 100%;
		border-radius: var(--shape-corner-full);
		background: var(--primary);
		transition: width 250ms;
	}

	.quiz-list {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(2.25rem, 1fr));
		gap: 0.25rem;
		max-height: 10rem;
		overflow-y: auto;
		margin-bottom: 1rem;
		padding: 0.5rem;
		border-radius: var(--shape-corner-m);
		background: var(--surface-container-high);
	}

	.quiz-list__item {
		height: 2rem;
		border: none;
		border-radius: var(--shape-corner-xs);
		background: color-mix(in oklab, var(--on-surface) 8%, transparent);
		color: var(--on-surface-variant);
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		cursor: pointer;
		transition:
			background-color 150ms,
			color 150ms;
	}

	.quiz-list__item--current {
		background: var(--primary);
		color: var(--on-primary);
	}

	.quiz-list__item--correct {
		background: color-mix(in oklab, var(--success, #2e7d32) 24%, transparent);
		color: var(--success, #2e7d32);
	}

	.quiz-list__item--wrong {
		background: color-mix(in oklab, var(--error) 24%, transparent);
		color: var(--error);
	}

	.quiz-stem {
		margin-bottom: 1.25rem;
	}

	.quiz-stem__tag {
		display: inline-block;
		margin-bottom: 0.5rem;
		padding: 0.125rem 0.5rem;
		border-radius: var(--shape-corner-xs);
		background: var(--surface-container-high);
		color: var(--on-surface-variant);
		font-size: 0.6875rem;
		font-variant-numeric: tabular-nums;
	}

	.quiz-stem__text {
		margin: 0;
		font-size: 1.0625rem;
		line-height: 1.7;
		white-space: pre-wrap;
	}

	/* ── 选项 ──────────────────────────────────────────────── */
	.quiz-options {
		display: grid;
		gap: 0.5rem;
		margin-bottom: 1rem;
	}

	.quiz-option {
		display: flex;
		width: 100%;
		align-items: flex-start;
		gap: 0.75rem;
		padding: 0.7rem 0.9rem;
		border: 1px solid var(--outline-variant);
		border-radius: var(--shape-corner-m);
		background: var(--surface-container-high);
		color: var(--on-surface);
		font-size: 0.9375rem;
		line-height: 1.6;
		text-align: left;
		cursor: pointer;
		transition:
			border-color 150ms,
			background-color 150ms,
			opacity 150ms;
	}

	.quiz-option:not(:disabled):hover {
		border-color: var(--primary);
		background: color-mix(in oklab, var(--primary) 8%, var(--surface-container-high));
	}

	.quiz-option:focus-visible {
		outline: 2px solid var(--primary);
		outline-offset: 2px;
	}

	.quiz-option:disabled {
		cursor: default;
	}

	.quiz-option--correct {
		border-color: var(--success, #2e7d32);
		background: color-mix(in oklab, var(--success, #2e7d32) 12%, var(--surface-container-high));
	}

	.quiz-option--wrong {
		border-color: var(--error);
		background: color-mix(in oklab, var(--error) 12%, var(--surface-container-high));
	}

	.quiz-option--muted {
		opacity: 0.55;
	}

	.quiz-option__key {
		display: inline-flex;
		flex-shrink: 0;
		align-items: center;
		justify-content: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: var(--shape-corner-xs);
		background: color-mix(in oklab, var(--on-surface) 10%, transparent);
		font-size: 0.75rem;
		font-weight: 600;
	}

	.quiz-option__text {
		flex: 1;
		white-space: pre-wrap;
	}

	.quiz-option__mark {
		flex-shrink: 0;
		font-size: 0.75rem;
	}

	.quiz-option__mark--correct {
		color: var(--success, #2e7d32);
	}

	.quiz-option__mark--wrong {
		color: var(--error);
	}

	/* ── 解析 ──────────────────────────────────────────────── */
	.quiz-explanation {
		margin-bottom: 1rem;
	}

	.quiz-explanation__body {
		margin-top: 0.75rem;
		padding: 0.9rem 1rem;
		border-radius: var(--shape-corner-m);
		background: var(--surface-container-high);
		font-size: 0.875rem;
		line-height: 1.7;
		color: var(--on-surface-variant);
	}

	.quiz-explanation__verdict {
		margin: 0 0 0.5rem;
	}

	.quiz-explanation__divider {
		margin: 0 0.75rem;
		opacity: 0.4;
	}

	.quiz-explanation__text {
		margin: 0;
		white-space: pre-wrap;
	}

	.is-correct {
		color: var(--success, #2e7d32);
	}

	.is-wrong {
		color: var(--error);
	}

	/* ── 底部操作 ───────────────────────────────────────────── */
	.quiz-actions {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: auto;
		padding-top: 0.75rem;
		border-top: 1px solid var(--outline-variant);
	}

	.quiz-actions__hint {
		font-size: 0.75rem;
		opacity: 0.55;
	}

	@media (max-width: 767px) {
		.quiz-actions__hint {
			display: none;
		}
	}

	.quiz-actions :global(.m3-button:last-child) {
		margin-left: auto;
	}

	/* ── 小结弹窗 ───────────────────────────────────────────── */
	.quiz-dialog {
		position: fixed;
		inset: 0;
		z-index: 100;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1rem;
		background: color-mix(in oklab, var(--scrim, #000) 40%, transparent);
	}

	.quiz-dialog__panel {
		width: 100%;
		max-width: 24rem;
		padding: 1.5rem;
		border-radius: var(--shape-corner-xl);
		background: var(--surface-container-high);
		text-align: center;
	}

	.quiz-dialog__title {
		margin: 0 0 0.25rem;
		font-size: 1.125rem;
		font-weight: 700;
	}

	.quiz-dialog__subtitle {
		margin: 0 0 1rem;
		font-size: 0.8125rem;
		color: var(--on-surface-variant);
	}

	.quiz-dialog__stats {
		display: flex;
		justify-content: center;
		gap: 2rem;
		margin-bottom: 1.25rem;
	}

	.quiz-dialog__value {
		font-size: 1.5rem;
		font-weight: 700;
		color: var(--primary);
	}

	.quiz-dialog__caption {
		font-size: 0.75rem;
		color: var(--on-surface-variant);
	}

	.quiz-dialog__actions {
		display: flex;
		justify-content: center;
		gap: 0.5rem;
	}
</style>
