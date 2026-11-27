/**
 * 前端交付链（Design → Code → Test）Host 插件。
 *
 * 两件事：
 * 1. 把 `frontend-d2c-chain` 技能注册进 `ctx.skills`，技能正文随包发布在
 *    `assets/frontend-d2c-chain.md`，模型和用户（`/frontend-d2c-chain`）都能调用。
 * 2. 注册五个阶段斜杠命令，把对应阶段的完整规范作为一条用户消息投给当前 Agent，
 *    由模型按该阶段执行；命令本身不直接改文件。
 *
 * 不 import 任何 `@deepseek-ai/*` 运行时模块：本包以目录链接方式安装，
 * 只依赖 Host 注入的服务（`skills`、`commands`）与 `agent.followup()`。
 */

import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** Cordis 插件名，用于加载诊断。 */
export const name = 'frontend-d2c-chain'

/** 需要的 Host 服务。 */
export const inject = ['skills', 'commands']

/** 技能名（kebab-case，与斜杠手势 `/frontend-d2c-chain` 同名）。 */
const SKILL_NAME = 'frontend-d2c-chain'

/** 技能正文随包发布，读取失败即视为安装损坏。 */
const ASSET_URL = new URL('./assets/frontend-d2c-chain.md', import.meta.url)

/** 阶段标记 → 命令与阶段元数据。 */
const STAGES = [
  {
    mark: '①',
    command: 'd2c',
    title: '转码：MasterGo 设计稿 → Vue3 页面骨架',
    description: '把 MasterGo 设计稿转成 Vue3 页面骨架',
    hint: '<MasterGo 设计稿链接或节点说明>',
  },
  {
    mark: '②',
    command: 'd2c-interact',
    title: '交互：原型 + PRD → 交互逻辑',
    description: '按原型 + PRD 补齐页面交互与校验',
    hint: '<原型地址> <PRD 地址>',
  },
  {
    mark: '③',
    command: 'd2c-api',
    title: '接口：Swagger → api 层 + 页面调用',
    description: '按 Swagger 接接口，替换 mock 调用',
    hint: '<Swagger/OpenAPI 地址或文件路径>',
  },
  {
    mark: '④',
    command: 'd2c-test',
    title: '自测：原型 + PRD → 自测报告',
    description: '按原型 + PRD 逐条自测并出报告',
    hint: '<原型地址> <PRD 地址> <本地页面地址>',
  },
  {
    mark: '⑤',
    command: 'd2c-bug',
    title: '改 bug：禅道 → 修复 + 状态流转',
    description: '按禅道链接修 bug，先出改动清单',
    hint: '<禅道链接> <负责人姓名>',
  },
]

/** 完整流程按 ①②③④ 执行，⑤ 独立触发。 */
const FLOW_MARKS = ['①', '②', '③', '④']

/**
 * 把技能正文按 `### ` 标题切成阶段段落，命令与技能共用同一份正文。
 * @param content 技能 Markdown 正文。
 * @returns 阶段标记到段落正文的映射。
 */
function splitStages(content) {
  const sections = new Map()
  for (const chunk of content.split(/^### /mu).slice(1)) {
    const newline = chunk.indexOf('\n')
    if (newline < 0) continue
    // 标题行自身由命令另写，正文从下一行开始，避免同一条指令里出现两个标题。
    const mark = chunk.slice(0, 1)
    const body = chunk.slice(newline + 1).trim()
    if (mark.length > 0 && body.length > 0) sections.set(mark, body)
  }
  return sections
}

/**
 * 构造一条普通用户消息；`id` 由 Host 侧的 inbox 去重，必须唯一。
 * @param text 消息正文。
 * @returns 可投递给 `agent.followup()` 的用户消息。
 */
function userMessage(text) {
  return {
    id: randomUUID(),
    role: 'user',
    content: [{ type: 'text', text }],
    source: { kind: 'user' },
  }
}

/**
 * 拼一段阶段指令：规范正文 + 本轮素材。
 * @param heading 指令标题。
 * @param body 阶段规范正文。
 * @param request 用户在本轮命令后面附带的素材说明。
 * @returns 投递给模型的正文。
 */
function stageInstruction(heading, body, request) {
  const target = request.trim()
  return [
    heading,
    '',
    body,
    '',
    '## 本轮素材',
    target.length > 0 ? target : '（用户未附加素材说明，按上文要求先向用户索取缺失的链接或文件。）',
    '',
    '## 执行要求',
    `- 这是「${heading.replace(/^#+ /u, '')}」阶段，只做该阶段的事，不要顺手推进其它阶段。`,
    `- 完整交付链规范见技能 ${SKILL_NAME}；需要其它阶段原文时用 skill 工具加载它。`,
    '- 开始前先说明你要做的第一步；缺少必要素材时直接问用户，不要臆造。',
  ].join('\n')
}

/**
 * 注册技能与五个阶段命令。
 * @param ctx Host 插件上下文，需已注入 `skills` 与 `commands`。
 */
export function apply(ctx) {
  const content = readFileSync(ASSET_URL, 'utf8')
  const stages = splitStages(content)

  ctx.skills.register({
    name: SKILL_NAME,
    description: '前端「设计稿→页面→交互→接口→自测→改bug」交付链指令集：MasterGo 设计稿转 Vue3、按原型+PRD 实现交互、读 Swagger 对接接口、按 PRD 自测、按禅道修 bug。',
    whenToUse: '用户提到转设计稿/转码/MasterGo、实现交互、接接口/读 Swagger、自测、改 bug/禅道、D2C、前端交付链时使用。',
    content,
    source: 'bundled',
    resourceBase: { kind: 'directory', path: fileURLToPath(new URL('./assets/', import.meta.url)) },
    invocation: { modelInvocable: true, userInvocable: true },
  })

  for (const stage of STAGES) {
    const body = stages.get(stage.mark)
    if (body === undefined) {
      ctx.logger.warn(`frontend-d2c-chain: 技能正文缺少阶段 ${stage.mark}，命令 /${stage.command} 未注册`)
      continue
    }
    ctx.commands.register({
      name: stage.command,
      description: stage.description,
      input: { hint: stage.hint },
      handler: (invocation) => {
        invocation.agent.followup(userMessage(stageInstruction(`# 前端交付链 · ${stage.title}`, body, invocation.rawInput)))
        return { kind: 'success', text: `已进入「${stage.title}」阶段。` }
      },
    })
  }

  const flowBody = FLOW_MARKS
    .map(mark => stages.get(mark))
    .filter(body => body !== undefined)
    .join('\n\n')
  if (flowBody.length === 0) {
    ctx.logger.warn('frontend-d2c-chain: 技能正文缺少阶段段落，命令 /d2c-flow 未注册')
    return
  }
  ctx.commands.register({
    name: 'd2c-flow',
    description: '按 ①②③④ 顺序走完整前端交付链',
    input: { hint: '<MasterGo 设计稿链接> <原型地址> <PRD 地址> <Swagger 地址>' },
    handler: (invocation) => {
      const request = invocation.rawInput.trim()
      invocation.agent.followup(userMessage([
        '# 前端交付链 · 完整流程（①②③④）',
        '',
        '按下面四个阶段的顺序执行，每完成一个阶段先汇报结果再进入下一阶段；⑤ 改 bug 不在本流程内。',
        '',
        flowBody,
        '',
        '## 本轮素材',
        request.length > 0 ? request : '（用户未附加素材说明，先向用户索取设计稿、原型、PRD、Swagger 的链接。）',
        '',
        '## 执行要求',
        `- 阶段之间不要跳步：没有设计稿就不进入交互，没有接口文档就不做真实请求。`,
        `- 完整交付链规范见技能 ${SKILL_NAME}。`,
      ].join('\n')))
      return { kind: 'success', text: '已进入完整交付链（①②③④）。' }
    },
  })
}
