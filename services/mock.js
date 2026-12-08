// 演示数据：完全本地返回，不产生任何模型调用
// 成员改界面时可以随意改这里的文案，不影响真实调用逻辑
const DEMO = {
  summary: '演示结果：基础知识有缺口，中档题失分集中，建议先补基础再练综合题。',
  stages: [
    {
      title: '第 1 阶段 · 补基础',
      focus: '把常错的概念和公式重新过一遍',
      actions: ['整理最近两次试卷的错题，按知识点归类', '每天用 20 分钟重做 5 道基础题', '把仍不会的公式抄成一页清单']
    },
    {
      title: '第 2 阶段 · 练中档题',
      focus: '基础稳固后提升解题速度',
      actions: ['每天限时完成一组中档题并计时', '对答案时写出每一步的依据', '把反复卡住的步骤单独记下来']
    },
    {
      title: '第 3 阶段 · 做整套卷',
      focus: '按考试节奏完成整卷并复盘',
      actions: ['每周完整做 1 套卷，严格计时', '考后统计各题型失分，找出最贵的一类', '按失分排序决定下周重点']
    }
  ],
  tip: '这是演示数据，用于跑通界面和流程；接入真实模型后会替换为本内容。'
}

function buildDemoPlan(mode, content, inputBrief) {
  return {
    success: true,
    source: 'demo',
    mode: mode,
    content: content,
    fileIDs: [],
    inputBrief: inputBrief,
    plan: DEMO,
    rawText: '',
    usage: null
  }
}

module.exports = { buildDemoPlan }
